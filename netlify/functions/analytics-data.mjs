import { getAnalyticsSummary } from "./_lib/analytics.mjs";
import { isAuthenticated, jsonResponse } from "./_lib/auth.mjs";

export default async (req) => {
  if (req.method !== "GET") {
    return jsonResponse({ error: "Method not allowed" }, 405);
  }

  if (!isAuthenticated(req)) {
    return jsonResponse({ error: "Unauthorized" }, 401);
  }

  const url = new URL(req.url);
  const days = Number(url.searchParams.get("days")) || 30;

  try {
    const summary = await getAnalyticsSummary(days);
    return jsonResponse(summary, 200);
  } catch (err) {
    return jsonResponse(
      {
        error: "Unable to load analytics data from Netlify Blobs.",
        details: err?.message || "Unknown error",
      },
      500
    );
  }
};
