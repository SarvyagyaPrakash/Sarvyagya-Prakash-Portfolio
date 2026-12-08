import { getAuthConfig, isAuthenticated, jsonResponse } from "./_lib/auth.mjs";

export default async (req) => {
  if (req.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  const { isConfigured } = getAuthConfig();
  return jsonResponse({
    configured: isConfigured,
    authenticated: isAuthenticated(req),
  });
};
