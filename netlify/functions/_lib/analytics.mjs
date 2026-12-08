import { getStore } from "@netlify/blobs";

const STORE_NAME = "portfolio-analytics";
const BOT_REGEX = /bot|crawler|spider|slurp|lighthouse|pagespeed|headless|preview|facebookexternalhit|whatsapp/i;

export function isBotUserAgent(ua) {
  if (!ua) return true;
  return BOT_REGEX.test(ua);
}

export function parseDeviceType(ua) {
  if (!ua) return "Unknown";
  if (/ipad|tablet|playbook|silk/i.test(ua)) return "Tablet";
  if (/mobile|iphone|ipod|android.*mobile|windows phone/i.test(ua)) return "Mobile";
  return "Desktop";
}

export function parseBrowserFamily(ua) {
  if (!ua) return "Other";
  if (/edg\//i.test(ua)) return "Edge";
  if (/opr\/|opera/i.test(ua)) return "Opera";
  if (/chrome|crios/i.test(ua) && !/edg\//i.test(ua)) return "Chrome";
  if (/firefox|fxios/i.test(ua)) return "Firefox";
  if (/safari/i.test(ua) && !/chrome|crios/i.test(ua)) return "Safari";
  return "Other";
}

export function normalizePath(rawPath) {
  if (!rawPath || typeof rawPath !== "string") return "/";
  const clean = rawPath.split("?")[0].split("#")[0].trim();
  if (!clean.startsWith("/")) return "/";
  return clean.slice(0, 120) || "/";
}

export function normalizeReferrer(rawReferrer, siteHost) {
  if (!rawReferrer || typeof rawReferrer !== "string") return "Direct";
  try {
    const url = new URL(rawReferrer);
    const host = url.hostname.replace(/^www\./i, "").toLowerCase();
    const ownHost = (siteHost || "").replace(/^www\./i, "").toLowerCase();
    if (!host || host === ownHost || host === "localhost" || host === "127.0.0.1") {
      return "Direct";
    }
    return host.slice(0, 100);
  } catch {
    return "Direct";
  }
}

export function getCountryLabel(context) {
  const name = context?.geo?.country?.name;
  const code = context?.geo?.country?.code;
  if (name && typeof name === "string") return name;
  if (code && typeof code === "string") return code;
  return "Unknown";
}

function getDateKey(dateObj = new Date()) {
  return dateObj.toISOString().slice(0, 10); // YYYY-MM-DD (UTC)
}

function incrementCounter(map, key) {
  map[key] = (map[key] || 0) + 1;
}

export async function recordPageView({ path, referrer, country, device, browser }) {
  const store = getStore(STORE_NAME);
  const dateStr = getDateKey();
  const blobKey = `day:${dateStr}`;

  const existing = (await store.get(blobKey, { type: "json" })) || {
    date: dateStr,
    views: 0,
    pages: {},
    referrers: {},
    countries: {},
    devices: {},
    browsers: {},
  };

  existing.views += 1;
  incrementCounter(existing.pages, path);
  incrementCounter(existing.referrers, referrer);
  incrementCounter(existing.countries, country);
  incrementCounter(existing.devices, device);
  incrementCounter(existing.browsers, browser);

  await store.setJSON(blobKey, existing);
}

function mergeCounts(target, source) {
  if (!source) return;
  for (const [key, count] of Object.entries(source)) {
    target[key] = (target[key] || 0) + count;
  }
}

function toSortedList(map, limit = 10) {
  return Object.entries(map)
    .sort((a, b) => b[1] - a[1])
    .slice(0, limit)
    .map(([name, count]) => ({ name, count }));
}

export async function getAnalyticsSummary(days = 30) {
  const clampedDays = Math.min(Math.max(Number(days) || 30, 1), 90);
  const store = getStore(STORE_NAME);

  const dateKeys = [];
  const today = new Date();
  for (let i = clampedDays - 1; i >= 0; i--) {
    const d = new Date(today);
    d.setUTCDate(today.getUTCDate() - i);
    dateKeys.push(getDateKey(d));
  }

  const dailyRecords = await Promise.all(
    dateKeys.map(async (dateStr) => {
      const record = await store.get(`day:${dateStr}`, { type: "json" });
      return record || { date: dateStr, views: 0 };
    })
  );

  let totalViews = 0;
  const pages = {};
  const referrers = {};
  const countries = {};
  const devices = {};
  const browsers = {};

  const timeline = dailyRecords.map((rec) => {
    totalViews += rec.views || 0;
    mergeCounts(pages, rec.pages);
    mergeCounts(referrers, rec.referrers);
    mergeCounts(countries, rec.countries);
    mergeCounts(devices, rec.devices);
    mergeCounts(browsers, rec.browsers);
    return {
      date: rec.date,
      views: rec.views || 0,
    };
  });

  return {
    rangeDays: clampedDays,
    totalViews,
    timeline,
    topPages: toSortedList(pages, 10),
    topReferrers: toSortedList(referrers, 10),
    countries: toSortedList(countries, 10),
    devices: toSortedList(devices, 10),
    browsers: toSortedList(browsers, 10),
  };
}
