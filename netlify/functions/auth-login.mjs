import {
  buildSessionCookie,
  checkRateLimit,
  clearRateLimit,
  createSessionToken,
  getAuthConfig,
  jsonResponse,
  recordFailedAttempt,
  verifyPassword,
} from "./_lib/auth.mjs";

export default async (req, context) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const { ownerPassword, sessionSecret, isConfigured } = getAuthConfig();
  if (!isConfigured) {
    return jsonResponse(
      {
        error:
          "Server authentication is not configured yet. Add OWNER_PASS (or OWNER_PASSWORD) and SESSION_SECRET in Netlify Environment Variables.",
      },
      503
    );
  }

  const rate = await checkRateLimit(req, context, sessionSecret);
  if (!rate.allowed) {
    return jsonResponse(
      {
        error: `Too many failed attempts. Try again in ${Math.ceil(rate.retryAfterSec / 60)} minute(s).`,
      },
      429,
      { "Retry-After": String(rate.retryAfterSec) }
    );
  }

  let body;
  try {
    body = await req.json();
  } catch {
    return jsonResponse({ error: "Invalid request body" }, 400);
  }

  const submitted = typeof body?.password === "string" ? body.password : "";
  if (!verifyPassword(submitted, ownerPassword)) {
    await recordFailedAttempt(req, context, sessionSecret);
    return jsonResponse({ error: "Incorrect password" }, 401);
  }

  await clearRateLimit(req, context, sessionSecret);
  const token = createSessionToken(sessionSecret);
  return jsonResponse(
    { authenticated: true },
    200,
    { "Set-Cookie": buildSessionCookie(token, req) }
  );
};
