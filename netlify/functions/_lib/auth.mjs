import crypto from "node:crypto";
import { getStore } from "@netlify/blobs";

const COOKIE_NAME = "owner_analytics_session";
const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000; // 7 days
const RATE_LIMIT_MAX_ATTEMPTS = 5;
const RATE_LIMIT_WINDOW_MS = 15 * 60 * 1000; // 15 minutes

export function getAuthConfig() {
  const ownerPassword = process.env.OWNER_PASSWORD || process.env.OWNER_PASS || "";
  const sessionSecret = process.env.SESSION_SECRET || "";
  return {
    ownerPassword,
    sessionSecret,
    isConfigured: Boolean(ownerPassword && sessionSecret),
  };
}

export function verifyPassword(submitted, expected) {
  if (typeof submitted !== "string" || !submitted || !expected) return false;
  const submittedHash = crypto.createHash("sha256").update(submitted).digest();
  const expectedHash = crypto.createHash("sha256").update(expected).digest();
  return crypto.timingSafeEqual(submittedHash, expectedHash);
}

export function createSessionToken(secret) {
  const now = Date.now();
  const payload = Buffer.from(
    JSON.stringify({ sub: "owner", iat: now, exp: now + SESSION_TTL_MS })
  ).toString("base64url");
  const signature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");
  return `${payload}.${signature}`;
}

export function verifySessionToken(token, secret) {
  if (!token || !secret || typeof token !== "string") return false;
  const parts = token.split(".");
  if (parts.length !== 2) return false;

  const [payload, signature] = parts;
  const expectedSig = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("base64url");

  const sigBuf = Buffer.from(signature);
  const expectedBuf = Buffer.from(expectedSig);
  if (sigBuf.length !== expectedBuf.length) return false;
  if (!crypto.timingSafeEqual(sigBuf, expectedBuf)) return false;

  try {
    const data = JSON.parse(Buffer.from(payload, "base64url").toString("utf8"));
    return data.sub === "owner" && typeof data.exp === "number" && data.exp > Date.now();
  } catch {
    return false;
  }
}

export function parseCookies(cookieHeader) {
  if (!cookieHeader) return {};
  const cookies = {};
  for (const part of cookieHeader.split(";")) {
    const idx = part.indexOf("=");
    if (idx === -1) continue;
    const key = part.slice(0, idx).trim();
    const val = part.slice(idx + 1).trim();
    if (key) cookies[key] = decodeURIComponent(val);
  }
  return cookies;
}

export function isAuthenticated(req) {
  const { sessionSecret, isConfigured } = getAuthConfig();
  if (!isConfigured) return false;
  const cookies = parseCookies(req.headers.get("cookie"));
  return verifySessionToken(cookies[COOKIE_NAME], sessionSecret);
}

function isSecureRequest(req) {
  const proto = req.headers.get("x-forwarded-proto");
  if (proto) return proto.split(",")[0].trim() === "https";
  try {
    return new URL(req.url).protocol === "https:";
  } catch {
    return true;
  }
}

export function buildSessionCookie(token, req) {
  const maxAge = Math.floor(SESSION_TTL_MS / 1000);
  const parts = [
    `${COOKIE_NAME}=${encodeURIComponent(token)}`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    `Max-Age=${maxAge}`,
  ];
  if (isSecureRequest(req)) parts.push("Secure");
  return parts.join("; ");
}

export function buildClearSessionCookie(req) {
  const parts = [
    `${COOKIE_NAME}=`,
    "Path=/",
    "HttpOnly",
    "SameSite=Strict",
    "Max-Age=0",
  ];
  if (isSecureRequest(req)) parts.push("Secure");
  return parts.join("; ");
}

function getRateLimitKey(req, context, secret) {
  const rawIp =
    context?.ip ||
    req.headers.get("x-nf-client-connection-ip") ||
    req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ||
    "unknown";
  // One-way HMAC so no raw IP is ever stored
  return `rl:${crypto.createHmac("sha256", secret).update(rawIp).digest("hex")}`;
}

export async function checkRateLimit(req, context, secret) {
  try {
    const store = getStore("portfolio-auth-ratelimit");
    const key = getRateLimitKey(req, context, secret);
    const record = await store.get(key, { type: "json" });
    const now = Date.now();
    if (!record || now - record.windowStart > RATE_LIMIT_WINDOW_MS) {
      return { allowed: true, remaining: RATE_LIMIT_MAX_ATTEMPTS, retryAfterSec: 0 };
    }
    if (record.attempts >= RATE_LIMIT_MAX_ATTEMPTS) {
      const retryAfterSec = Math.max(
        1,
        Math.ceil((record.windowStart + RATE_LIMIT_WINDOW_MS - now) / 1000)
      );
      return { allowed: false, remaining: 0, retryAfterSec };
    }
    return {
      allowed: true,
      remaining: RATE_LIMIT_MAX_ATTEMPTS - record.attempts,
      retryAfterSec: 0,
    };
  } catch {
    return { allowed: true, remaining: RATE_LIMIT_MAX_ATTEMPTS, retryAfterSec: 0 };
  }
}

export async function recordFailedAttempt(req, context, secret) {
  try {
    const store = getStore("portfolio-auth-ratelimit");
    const key = getRateLimitKey(req, context, secret);
    const now = Date.now();
    const record = await store.get(key, { type: "json" });
    if (!record || now - record.windowStart > RATE_LIMIT_WINDOW_MS) {
      await store.setJSON(key, { attempts: 1, windowStart: now });
    } else {
      await store.setJSON(key, {
        attempts: record.attempts + 1,
        windowStart: record.windowStart,
      });
    }
  } catch {
    // Ignore if Blobs store is unavailable in plain local Vite dev
  }
}

export async function clearRateLimit(req, context, secret) {
  try {
    const store = getStore("portfolio-auth-ratelimit");
    const key = getRateLimitKey(req, context, secret);
    await store.delete(key);
  } catch {
    // Ignore if Blobs store is unavailable
  }
}

export function jsonResponse(body, status = 200, extraHeaders = {}) {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      "Content-Type": "application/json; charset=utf-8",
      "Cache-Control": "no-store",
      ...extraHeaders,
    },
  });
}
