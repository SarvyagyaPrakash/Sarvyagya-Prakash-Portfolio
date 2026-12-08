import {
  getCountryLabel,
  isBotUserAgent,
  normalizePath,
  normalizeReferrer,
  parseBrowserFamily,
  parseDeviceType,
  recordPageView,
} from "./_lib/analytics.mjs";
import { jsonResponse } from "./_lib/auth.mjs";

export default async (req, context) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const ua = req.headers.get("user-agent") || "";
  if (isBotUserAgent(ua)) {
    return new Response(null, { status: 204 });
  }

  let payload = {};
  try {
    payload = await req.json();
  } catch {
    payload = {};
  }

  const path = normalizePath(payload?.path);
  // Never track private owner analytics route visits
  if (path.startsWith("/owner-analytics")) {
    return new Response(null, { status: 204 });
  }

  const siteHost = req.headers.get("host") || "";
  const referrer = normalizeReferrer(payload?.referrer, siteHost);
  const country = getCountryLabel(context);
  const device = parseDeviceType(ua);
  const browser = parseBrowserFamily(ua);

  try {
    await recordPageView({ path, referrer, country, device, browser });
  } catch {
    // Do not break visitor experience if storage is unavailable locally
  }

  return new Response(null, { status: 204 });
};
