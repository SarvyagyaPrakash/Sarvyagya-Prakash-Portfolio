import { buildClearSessionCookie, jsonResponse } from "./_lib/auth.mjs";

export default async (req) => {
  if (req.method !== "POST") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  return jsonResponse(
    { authenticated: false },
    200,
    { "Set-Cookie": buildClearSessionCookie(req) }
  );
};
