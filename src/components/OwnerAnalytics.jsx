import React, { useCallback, useEffect, useState } from "react";
import {
  ArrowLeft,
  BarChart3,
  Eye,
  EyeOff,
  Globe,
  Laptop,
  Link2,
  Lock,
  LogOut,
  RefreshCw,
  ShieldCheck,
} from "lucide-react";

const RANGE_OPTIONS = [
  { label: "7 Days", value: 7 },
  { label: "30 Days", value: 30 },
  { label: "90 Days", value: 90 },
];

function BreakdownCard({ title, icon: Icon, items, emptyText }) {
  const maxCount = items.reduce((max, item) => Math.max(max, item.count), 0) || 1;

  return (
    <div className="border border-card-border bg-card-bg rounded-2xl p-5 md:p-6 space-y-4">
      <div className="flex items-center justify-between">
        <div className="flex items-center gap-2.5">
          <Icon size={16} className="text-accent-main" />
          <h3 className="font-display text-base font-bold tracking-tight text-text-main">
            {title}
          </h3>
        </div>
      </div>

      {items.length === 0 ? (
        <p className="font-body text-xs text-text-main/50 py-4">{emptyText}</p>
      ) : (
        <div className="space-y-3">
          {items.map((item) => {
            const pct = Math.max(4, Math.round((item.count / maxCount) * 100));
            return (
              <div key={item.name} className="space-y-1.5">
                <div className="flex items-center justify-between gap-3 text-xs font-body">
                  <span className="text-text-main/85 truncate">{item.name}</span>
                  <span className="font-bold text-text-main shrink-0">
                    {item.count.toLocaleString()}
                  </span>
                </div>
                <div className="h-1.5 w-full rounded-full bg-text-main/10 overflow-hidden">
                  <div
                    className="h-full rounded-full bg-accent-main transition-all duration-500"
                    style={{ width: `${pct}%` }}
                  />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

export default function OwnerAnalytics({ onBack }) {
  const [authStatus, setAuthStatus] = useState("checking"); // "checking" | "locked" | "unlocked"
  const [isConfigured, setIsConfigured] = useState(true);
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [authError, setAuthError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const [days, setDays] = useState(30);
  const [data, setData] = useState(null);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [dataError, setDataError] = useState("");

  const fetchAnalytics = useCallback(async (selectedDays) => {
    setIsLoadingData(true);
    setDataError("");
    try {
      const res = await fetch(`/.netlify/functions/analytics-data?days=${selectedDays}`, {
        credentials: "same-origin",
      });
      if (res.status === 401) {
        setAuthStatus("locked");
        setData(null);
        return;
      }
      const json = await res.json();
      if (!res.ok) {
        throw new Error(json?.error || "Failed to load analytics.");
      }
      setData(json);
    } catch (err) {
      setDataError(err?.message || "Could not load analytics data.");
    } finally {
      setIsLoadingData(false);
    }
  }, []);

  useEffect(() => {
    let active = true;
    async function checkSession() {
      try {
        const res = await fetch("/.netlify/functions/auth-session", {
          credentials: "same-origin",
        });
        if (!res.ok) throw new Error("Auth service unavailable");
        const json = await res.json();
        if (!active) return;
        setIsConfigured(json.configured !== false);
        if (json.authenticated) {
          setAuthStatus("unlocked");
        } else {
          setAuthStatus("locked");
        }
      } catch {
        if (!active) return;
        setAuthStatus("locked");
      }
    }
    checkSession();
    return () => {
      active = false;
    };
  }, []);

  useEffect(() => {
    if (authStatus === "unlocked") {
      fetchAnalytics(days);
    }
  }, [authStatus, days, fetchAnalytics]);

  const handleLogin = async (e) => {
    e.preventDefault();
    if (!password.trim() || isSubmitting) return;

    setIsSubmitting(true);
    setAuthError("");
    try {
      const res = await fetch("/.netlify/functions/auth-login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        credentials: "same-origin",
        body: JSON.stringify({ password }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(json?.error || "Authentication failed.");
      }
      setPassword("");
      setAuthStatus("unlocked");
    } catch (err) {
      setAuthError(err?.message || "Incorrect password.");
    } finally {
      setIsSubmitting(false);
    }
  };

  const handleLogout = async () => {
    try {
      await fetch("/.netlify/functions/auth-logout", {
        method: "POST",
        credentials: "same-origin",
      });
    } catch {
      // Ignore network errors on logout
    }
    setData(null);
    setAuthStatus("locked");
  };

  if (authStatus === "checking") {
    return (
      <div className="min-h-screen bg-bg-main text-text-main flex items-center justify-center px-6">
        <div className="flex items-center gap-3 font-body text-xs uppercase tracking-widest text-text-main/60">
          <RefreshCw size={15} className="animate-spin text-accent-main" />
          <span>Checking session...</span>
        </div>
      </div>
    );
  }

  if (authStatus === "locked") {
    return (
      <div className="min-h-screen bg-bg-main text-text-main flex items-center justify-center px-6 py-12">
        <div className="max-w-md w-full border border-card-border bg-card-bg rounded-2xl p-6 sm:p-8 space-y-6">
          <div className="flex items-center justify-between">
            <span className="font-body text-[10px] font-bold uppercase tracking-widest text-accent-main">
              Private Route
            </span>
            <button
              type="button"
              onClick={onBack}
              className="interactive inline-flex items-center gap-1.5 font-body text-xs text-text-main/60 hover:text-text-main transition-colors"
              data-cursor-type="link"
            >
              <ArrowLeft size={14} />
              <span>Portfolio</span>
            </button>
          </div>

          <div className="space-y-2">
            <div className="w-10 h-10 rounded-full border border-card-border flex items-center justify-center text-accent-main mb-3">
              <Lock size={18} />
            </div>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-text-main">
              Error
            </h1>
            <p className="font-body text-xs sm:text-sm text-text-main/65 leading-relaxed">
              Error 404
            </p>
          </div>

          {!isConfigured && (
            <div className="rounded-xl border border-amber-500/30 bg-amber-500/10 p-3.5 font-body text-xs text-amber-300 leading-relaxed">
              Server environment variables (<code className="font-bold">OWNER_PASS</code> and{" "}
              <code className="font-bold">SESSION_SECRET</code>) are not configured on this host yet.
            </div>
          )}

          <form onSubmit={handleLogin} className="space-y-4">
            <div className="relative">
              <input
                type={showPassword ? "text" : "password"}
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Enter password"
                autoComplete="current-password"
                required
                className="w-full rounded-xl border border-card-border bg-bg-main px-4 py-3 pr-11 font-body text-sm text-text-main placeholder:text-text-main/35 focus:outline-none focus:border-accent-main transition-colors"
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                aria-label={showPassword ? "Hide password" : "Show password"}
                className="interactive absolute right-3 top-1/2 -translate-y-1/2 text-text-main/50 hover:text-text-main transition-colors p-1"
                data-cursor-type="link"
              >
                {showPassword ? <EyeOff size={16} /> : <Eye size={16} />}
              </button>
            </div>

            {authError && (
              <p className="font-body text-xs text-red-400 leading-relaxed" role="alert">
                {authError}
              </p>
            )}

            <button
              type="submit"
              disabled={isSubmitting || !password.trim()}
              className="interactive w-full bg-accent-main text-bg-main px-6 py-3.5 rounded-full font-body text-xs font-bold uppercase tracking-wider hover:opacity-90 disabled:opacity-50 transition-opacity"
              data-cursor-type="link"
            >
              {isSubmitting ? "Verifying..." : "Unlock Dashboard"}
            </button>
          </form>
        </div>
      </div>
    );
  }

  const timeline = data?.timeline || [];
  const maxDailyViews = timeline.reduce((max, d) => Math.max(max, d.views), 0) || 1;
  const topPage = data?.topPages?.[0]?.name || "—";
  const topReferrer = data?.topReferrers?.[0]?.name || "—";
  const topCountry = data?.countries?.[0]?.name || "—";

  return (
    <div className="min-h-screen bg-bg-main text-text-main px-4 sm:px-6 md:px-12 py-8 md:py-12">
      <div className="max-w-6xl mx-auto space-y-8">
        {/* Top bar */}
        <header className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4 border-b border-divider pb-6">
          <div className="space-y-1">
            <button
              type="button"
              onClick={onBack}
              className="interactive inline-flex items-center gap-1.5 font-body text-xs text-text-main/60 hover:text-accent-main transition-colors mb-1"
              data-cursor-type="link"
            >
              <ArrowLeft size={14} />
              <span>Back to Portfolio</span>
            </button>
            <h1 className="font-display text-2xl sm:text-3xl font-extrabold tracking-tight text-text-main">
              Owner Analytics
            </h1>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <div className="inline-flex rounded-full border border-card-border bg-card-bg p-1">
              {RANGE_OPTIONS.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => setDays(opt.value)}
                  className={`interactive px-3 py-1.5 rounded-full font-body text-[11px] font-bold uppercase tracking-wider transition-colors ${
                    days === opt.value
                      ? "bg-accent-main text-bg-main"
                      : "text-text-main/65 hover:text-text-main"
                  }`}
                  data-cursor-type="link"
                >
                  {opt.label}
                </button>
              ))}
            </div>

            <button
              type="button"
              onClick={() => fetchAnalytics(days)}
              disabled={isLoadingData}
              aria-label="Refresh analytics"
              className="interactive inline-flex items-center gap-1.5 rounded-full border border-card-border bg-card-bg px-3.5 py-2 font-body text-xs text-text-main/80 hover:border-accent-main transition-colors disabled:opacity-50"
              data-cursor-type="link"
            >
              <RefreshCw size={14} className={isLoadingData ? "animate-spin" : ""} />
              <span className="hidden sm:inline">Refresh</span>
            </button>

            <button
              type="button"
              onClick={handleLogout}
              className="interactive inline-flex items-center gap-1.5 rounded-full border border-card-border bg-card-bg px-3.5 py-2 font-body text-xs text-text-main/80 hover:border-red-400/60 hover:text-red-400 transition-colors"
              data-cursor-type="link"
            >
              <LogOut size={14} />
              <span>Log out</span>
            </button>
          </div>
        </header>

        {/* Loading state */}
        {isLoadingData && !data && (
          <div className="border border-card-border bg-card-bg rounded-2xl p-12 flex flex-col items-center justify-center gap-3">
            <RefreshCw size={20} className="animate-spin text-accent-main" />
            <p className="font-body text-xs uppercase tracking-widest text-text-main/60">
              Loading analytics...
            </p>
          </div>
        )}

        {/* Error state */}
        {dataError && (
          <div className="border border-red-500/30 bg-red-500/10 rounded-2xl p-6 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div className="space-y-1">
              <h2 className="font-display text-sm font-bold text-red-300">
                Unable to load analytics
              </h2>
              <p className="font-body text-xs text-red-200/80">{dataError}</p>
            </div>
            <button
              type="button"
              onClick={() => fetchAnalytics(days)}
              className="interactive self-start sm:self-auto px-4 py-2 rounded-full bg-accent-main text-bg-main font-body text-xs font-bold uppercase tracking-wider"
              data-cursor-type="link"
            >
              Retry
            </button>
          </div>
        )}

        {/* Dashboard Content */}
        {data && (
          <>
            {/* Summary KPI Cards */}
            <section className="grid grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="border border-card-border bg-card-bg rounded-2xl p-5 space-y-1.5">
                <span className="font-body text-[10px] font-bold uppercase tracking-widest text-text-main/50">
                  Total Visits ({data.rangeDays}d)
                </span>
                <p className="font-display text-2xl sm:text-3xl font-extrabold text-text-main">
                  {data.totalViews.toLocaleString()}
                </p>
              </div>
              <div className="border border-card-border bg-card-bg rounded-2xl p-5 space-y-1.5">
                <span className="font-body text-[10px] font-bold uppercase tracking-widest text-text-main/50">
                  Top Page
                </span>
                <p className="font-display text-lg sm:text-xl font-bold text-text-main truncate">
                  {topPage}
                </p>
              </div>
              <div className="border border-card-border bg-card-bg rounded-2xl p-5 space-y-1.5">
                <span className="font-body text-[10px] font-bold uppercase tracking-widest text-text-main/50">
                  Top Referrer
                </span>
                <p className="font-display text-lg sm:text-xl font-bold text-text-main truncate">
                  {topReferrer}
                </p>
              </div>
              <div className="border border-card-border bg-card-bg rounded-2xl p-5 space-y-1.5">
                <span className="font-body text-[10px] font-bold uppercase tracking-widest text-text-main/50">
                  Top Region (Approx.)
                </span>
                <p className="font-display text-lg sm:text-xl font-bold text-text-main truncate">
                  {topCountry}
                </p>
              </div>
            </section>

            {/* Empty State */}
            {data.totalViews === 0 ? (
              <div className="border border-card-border bg-card-bg rounded-2xl p-10 text-center space-y-2">
                <BarChart3 size={24} className="mx-auto text-accent-main" />
                <h2 className="font-display text-lg font-bold text-text-main">
                  No visits recorded yet
                </h2>
                <p className="font-body text-xs sm:text-sm text-text-main/60 max-w-md mx-auto">
                  Once your deployed site receives traffic, daily page views, referrers, approximate regions, and device stats will appear here.
                </p>
              </div>
            ) : (
              <>
                {/* Visits Over Time */}
                <section className="border border-card-border bg-card-bg rounded-2xl p-5 md:p-6 space-y-4">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                      <BarChart3 size={16} className="text-accent-main" />
                      <h2 className="font-display text-base font-bold tracking-tight text-text-main">
                        Visits Over Time (UTC)
                      </h2>
                    </div>
                    <span className="font-body text-xs text-text-main/50">
                      Last {data.rangeDays} days
                    </span>
                  </div>

                  <div className="h-44 flex items-end gap-1 sm:gap-1.5 pt-4 overflow-x-auto">
                    {timeline.map((point) => {
                      const heightPct =
                        point.views === 0
                          ? 4
                          : Math.max(10, Math.round((point.views / maxDailyViews) * 100));
                      return (
                        <div
                          key={point.date}
                          title={`${point.date}: ${point.views} visit(s)`}
                          className="flex-1 min-w-[6px] h-full flex flex-col justify-end items-center group"
                        >
                          <div
                            className={`w-full rounded-t transition-all ${
                              point.views > 0
                                ? "bg-accent-main/80 group-hover:bg-accent-main"
                                : "bg-text-main/10"
                            }`}
                            style={{ height: `${heightPct}%` }}
                          />
                        </div>
                      );
                    })}
                  </div>

                  <div className="flex items-center justify-between font-body text-[11px] text-text-main/45">
                    <span>{timeline[0]?.date || ""}</span>
                    <span>{timeline[timeline.length - 1]?.date || ""}</span>
                  </div>
                </section>

                {/* Breakdown Grids */}
                <section className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <BreakdownCard
                    title="Top Pages"
                    icon={BarChart3}
                    items={data.topPages}
                    emptyText="No page data yet."
                  />
                  <BreakdownCard
                    title="Referrers"
                    icon={Link2}
                    items={data.topReferrers}
                    emptyText="No referrer data yet."
                  />
                  <BreakdownCard
                    title="Approximate Location (Country)"
                    icon={Globe}
                    items={data.countries}
                    emptyText="No region data yet."
                  />
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <BreakdownCard
                      title="Devices"
                      icon={Laptop}
                      items={data.devices}
                      emptyText="No device data yet."
                    />
                    <BreakdownCard
                      title="Browsers"
                      icon={Globe}
                      items={data.browsers}
                      emptyText="No browser data yet."
                    />
                  </div>
                </section>
              </>
            )}

            {/* Privacy Notice */}
            <footer className="border border-card-border bg-card-bg/60 rounded-2xl p-4 sm:p-5 flex items-start gap-3">
              <ShieldCheck size={18} className="text-accent-main shrink-0 mt-0.5" />
              <div className="font-body text-xs text-text-main/65 leading-relaxed space-y-1">
                <p className="font-bold text-text-main/85">Privacy-Respecting Analytics</p>
                <p>
                  <strong className="text-text-main/85">Approximate data only:</strong> Country/region is derived at the Netlify edge, and device/browser labels are broad categories.
                </p>
                <p>
                  <strong className="text-text-main/85">Not collected:</strong> No IP addresses, no visitor cookies, no device fingerprinting, and no names or emails. This dashboard cannot identify individual visitors.
                </p>
              </div>
            </footer>
          </>
        )}
      </div>
    </div>
  );
}
