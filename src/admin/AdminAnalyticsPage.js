import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  Legend,
  Line,
  LineChart,
  Pie,
  PieChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { supabase } from "../lib/supabase";
import {
  getAdminAccessAttemptSummary,
  listAdminAccessAttemptPage,
  getAnalyticsChartData,
  getAnalyticsSummary,
} from "../services/portfolioAdminService";
import { useLanguage } from "../i18n/LanguageContext";

const DAY_IN_MS = 24 * 60 * 60 * 1000;
const ACCESS_ATTEMPT_PAGE_SIZE = 10;
const PIE_COLORS = ["#f39200", "#4c78a8", "#54a24b", "#e45756", "#b279a2", "#72b7b2"];
const tooltipStyle = {
  backgroundColor: "var(--admin-surface)",
  border: "1px solid var(--admin-border)",
  borderRadius: 10,
  color: "var(--admin-text)",
  boxShadow: "0 8px 24px rgba(0, 0, 0, .12)",
};

function dakarDate(date) {
  return new Intl.DateTimeFormat("en-CA", {
    timeZone: "Africa/Dakar",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
  }).format(date);
}

export function rangeFor(period, customStart, customEnd) {
  const now = new Date();
  const today = dakarDate(now);
  const [year, month, day] = today.split("-").map(Number);
  let start;
  let end;

  if (period === "custom") {
    if (!customStart || !customEnd || customStart > customEnd) return null;
    start = new Date(`${customStart}T00:00:00Z`);
    if (customEnd === today) {
      end = now;
    } else {
      end = new Date(`${customEnd}T00:00:00Z`);
      end.setUTCDate(end.getUTCDate() + 1);
    }
    return [start, end];
  }
  if (period === "today") {
    start = new Date(Date.UTC(year, month - 1, day));
    end = now;
  } else if (period === "yesterday") {
    end = new Date(Date.UTC(year, month - 1, day));
    start = new Date(end);
    start.setUTCDate(start.getUTCDate() - 1);
  } else if (period === "7d" || period === "30d") {
    end = now;
    start = new Date(Date.UTC(year, month - 1, day));
    start.setUTCDate(start.getUTCDate() - (period === "7d" ? 6 : 29));
  } else if (period === "12m") {
    start = new Date(Date.UTC(year, month - 12, 1));
    end = now;
  } else if (period === "month" || period === "previous-month") {
    const shift = period === "month" ? 0 : -1;
    start = new Date(Date.UTC(year, month - 1 + shift, 1));
    end = period === "month" ? now : new Date(Date.UTC(year, month + shift, 1));
  } else if (period === "year" || period === "previous-year") {
    const shift = period === "year" ? 0 : -1;
    start = new Date(Date.UTC(year + shift, 0, 1));
    end = period === "year" ? now : new Date(Date.UTC(year + shift + 1, 0, 1));
  } else {
    return null;
  }
  return [start, end];
}

function dateKey(date) {
  return date.toISOString().slice(0, 10);
}

function monthKey(date) {
  return date.toISOString().slice(0, 7);
}

function createBuckets(range, monthly) {
  const buckets = [];
  let cursor = new Date(range[0]);
  if (monthly) cursor = new Date(Date.UTC(cursor.getUTCFullYear(), cursor.getUTCMonth(), 1));

  while (cursor < range[1]) {
    const key = monthly ? monthKey(cursor) : dateKey(cursor);
    buckets.push({
      key,
      timestamp: cursor.getTime(),
      labelDate: monthly ? `${key}-01T00:00:00Z` : `${key}T00:00:00Z`,
    });
    if (monthly) cursor.setUTCMonth(cursor.getUTCMonth() + 1);
    else cursor.setUTCDate(cursor.getUTCDate() + 1);
  }
  return buckets;
}

function formatChartDate(value, language, monthly) {
  return new Intl.DateTimeFormat(language === "fr" ? "fr-FR" : "en-GB", monthly
    ? { month: "short", year: "2-digit", timeZone: "Africa/Dakar" }
    : { day: "2-digit", month: "short", timeZone: "Africa/Dakar" }
  ).format(new Date(value));
}

function createVisitsSeries(dailyRows, buckets, monthly) {
  const counts = new Map();
  (dailyRows || []).forEach((row) => {
    const key = monthly ? row.day.slice(0, 7) : row.day;
    counts.set(key, (counts.get(key) || 0) + Number(row.page_views || 0));
  });
  return buckets.map((bucket) => ({
    ...bucket,
    visits: counts.get(bucket.key) || 0,
  }));
}

export function createAccessAttemptSeries(dailyRows, buckets, monthly) {
  const counts = new Map();
  (dailyRows || []).forEach((row) => {
    const key = monthly ? row.day.slice(0, 7) : row.day;
    counts.set(key, (counts.get(key) || 0) + Number(row.attempts || 0));
  });
  return buckets.map((bucket) => ({
    ...bucket,
    attempts: counts.get(bucket.key) || 0,
  }));
}

function createMessagesSeries(messages, buckets, monthly) {
  const counts = new Map();
  (messages || []).forEach((message) => {
    const day = dakarDate(new Date(message.received_at));
    const key = monthly ? day.slice(0, 7) : day;
    counts.set(key, (counts.get(key) || 0) + 1);
  });
  return buckets.map((bucket) => ({
    ...bucket,
    messages: counts.get(bucket.key) || 0,
  }));
}

function groupByLabel(rows, getLabel, type, emptyLabel) {
  const counts = new Map();
  rows.forEach((row) => {
    const label = getLabel(row) || emptyLabel;
    counts.set(label, (counts.get(label) || 0) + 1);
  });
  return Array.from(counts, ([name, count]) => ({ name: `${type} · ${name}`, count }))
    .sort((left, right) => right.count - left.count || left.name.localeCompare(right.name));
}

function formatDate(value, language) {
  return new Intl.DateTimeFormat(language === "fr" ? "fr-FR" : "en-GB", {
    dateStyle: "medium",
    timeZone: "Africa/Dakar",
  }).format(new Date(value));
}

function formatDateTime(value, language) {
  return new Intl.DateTimeFormat(language === "fr" ? "fr-FR" : "en-GB", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: "Africa/Dakar",
  }).format(new Date(value));
}

function ChartEmpty({ children }) {
  return <p className="admin-empty-copy admin-chart-empty">{children}</p>;
}

function ChartCard({ title, children }) {
  return (
    <section className="admin-table-card admin-chart-card">
      <h3>{title}</h3>
      {children}
    </section>
  );
}

function AdminAccessAttemptsSection({
  language,
  t,
  range,
  monthly,
  rangeLabel,
  summary,
  tableData,
  loading,
  error,
  search,
  page,
  pageSize,
  sortAscending,
  onSearchChange,
  onPageChange,
  onSort,
  onRefresh,
}) {
  const buckets = useMemo(() => (range ? createBuckets(range, monthly) : []), [range, monthly]);
  const attemptsSeries = useMemo(
    () => createAccessAttemptSeries(summary?.daily, buckets, monthly),
    [summary, buckets, monthly]
  );
  const pageCount = Math.max(1, Math.ceil((tableData?.total || 0) / pageSize));
  const deviceLabels = {
    desktop: t("Ordinateur"),
    tablet: t("Tablette"),
    mobile: t("Smartphone"),
    unknown: t("Inconnu"),
  };
  const statusLabels = {
    route_not_found: t("Route introuvable"),
    session_missing: t("Session absente"),
    admin_role_missing: t("Rôle Admin manquant"),
  };

  return (
    <section className="admin-access-attempts" aria-labelledby="admin-access-attempts-title">
      <div className="admin-module-heading">
        <div>
          <span className="admin-eyebrow">{t("Sécurité")}</span>
          <h3 id="admin-access-attempts-title">{t("Tentatives d'accès à l'Admin")}</h3>
          <p className="admin-muted">
            {t("Période : {{range}}", { range: rangeLabel })}
            {" · "}
            {t("Visiteurs distincts estimés à partir d'une adresse réseau pseudonymisée.")}
          </p>
        </div>
        <button
          className="admin-button admin-button--secondary"
          type="button"
          onClick={onRefresh}
          disabled={loading}
        >
          {t("Actualiser")}
        </button>
      </div>

      {error && <p className="admin-alert" role="alert">{t(error)}</p>}
      {loading ? (
        <p className="admin-empty-copy" role="status">{t("Chargement des tentatives d'accès…")}</p>
      ) : summary && tableData ? (
        <>
          <div className="admin-analytics-kpis admin-access-attempts-kpis">
            {[
              [t("Tentatives sur la période"), summary.total_attempts],
              [t("Visiteurs distincts estimés"), summary.unique_visitors],
              [t("Aujourd'hui"), summary.today],
              [t("7 derniers jours"), summary.last_7_days],
              [t("30 derniers jours"), summary.last_30_days],
            ].map(([label, value]) => (
              <article className="admin-stat-card" key={label}>
                <h3>{label}</h3>
                <strong className="admin-stat-value">{value}</strong>
              </article>
            ))}
          </div>

          <ChartCard title={t("Évolution des tentatives d'accès")}>
            {attemptsSeries.some((point) => point.attempts > 0) ? (
              <div className="admin-chart" role="img" aria-label={t("Évolution des tentatives d'accès à l'Admin sur la période sélectionnée")}>
                <ResponsiveContainer width="100%" height={280}>
                  <LineChart data={attemptsSeries} margin={{ top: 12, right: 12, left: -18, bottom: 4 }}>
                    <CartesianGrid stroke="var(--admin-border)" strokeDasharray="3 3" vertical={false} />
                    <XAxis dataKey="timestamp" tickFormatter={(value) => formatChartDate(value, language, monthly)} minTickGap={24} tick={{ fill: "var(--admin-muted)", fontSize: 12 }} />
                    <YAxis allowDecimals={false} tick={{ fill: "var(--admin-muted)", fontSize: 12 }} />
                    <Tooltip
                      contentStyle={tooltipStyle}
                      labelFormatter={(value) => formatChartDate(value, language, monthly)}
                      formatter={(value) => [value, t("Tentatives")]}
                    />
                    <Line type="monotone" dataKey="attempts" name={t("Tentatives")} stroke="#e45756" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
                  </LineChart>
                </ResponsiveContainer>
              </div>
            ) : <ChartEmpty>{t("Aucune tentative enregistrée sur cette période.")}</ChartEmpty>}
          </ChartCard>

          <section className="admin-table-card admin-access-attempts-table">
            <h3>{t("Historique des tentatives")}</h3>
            <label className="admin-search admin-access-attempts-search">
              <span>{t("Rechercher route, visiteur, appareil, navigateur ou statut")}</span>
              <input
                type="search"
                value={search}
                maxLength={120}
                onChange={(event) => onSearchChange(event.target.value)}
                placeholder={t("Rechercher…")}
              />
            </label>
            {tableData.items.length ? (
              <div className="admin-table-scroll">
                <table>
                  <thead>
                    <tr>
                      <th aria-sort={sortAscending ? "ascending" : "descending"}>
                        <button className="admin-access-attempts-sort" type="button" onClick={onSort}>
                          {t("Date et heure")} {sortAscending ? "↑" : "↓"}
                        </button>
                      </th>
                      <th>{t("Visiteur pseudonymisé")}</th>
                      <th>{t("Route")}</th>
                      <th>{t("Appareil")}</th>
                      <th>{t("Navigateur")}</th>
                      <th>{t("Statut")}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {tableData.items.map((attempt) => (
                      <tr key={attempt.id}>
                        <td>{formatDateTime(attempt.created_at, language)}</td>
                        <td title={attempt.visitor_hash || ""}>
                          {attempt.visitor_hash
                            ? `${attempt.visitor_hash.slice(0, 12)}…`
                            : t("Identifiant indisponible")}
                        </td>
                        <td>{attempt.requested_route}</td>
                        <td>{deviceLabels[attempt.device_type] || deviceLabels.unknown}</td>
                        <td>{attempt.browser}</td>
                        <td>{statusLabels[attempt.status] || attempt.status}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            ) : (
              <p className="admin-empty-copy">{t("Aucune tentative enregistrée sur cette période.")}</p>
            )}
            {tableData.total > 0 && (
              <div className="admin-access-attempts-pagination">
                <span>
                  {t("Page {{page}} sur {{pages}}", { page, pages: pageCount })}
                  {" · "}
                  {t("{{count}} résultats", { count: tableData.total })}
                </span>
                <div className="admin-form-actions">
                  <button
                    className="admin-button admin-button--secondary"
                    type="button"
                    onClick={() => onPageChange(page - 1)}
                    disabled={page <= 1}
                  >
                    {t("Précédent")}
                  </button>
                  <button
                    className="admin-button admin-button--secondary"
                    type="button"
                    onClick={() => onPageChange(page + 1)}
                    disabled={page >= pageCount}
                  >
                    {t("Suivant")}
                  </button>
                </div>
              </div>
            )}
          </section>
        </>
      ) : null}
    </section>
  );
}

export default function AdminAnalyticsPage() {
  const { language, t } = useLanguage();
  const [period, setPeriod] = useState("30d");
  const [customStart, setCustomStart] = useState("");
  const [customEnd, setCustomEnd] = useState("");
  const [summary, setSummary] = useState(null);
  const [chartData, setChartData] = useState(null);
  const [loadedRangeKey, setLoadedRangeKey] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const requestSequence = useRef(0);
  const accessAttemptRequestSequence = useRef(0);
  const loadAccessAttemptsRef = useRef(null);
  const [accessAttemptSummary, setAccessAttemptSummary] = useState(null);
  const [accessAttemptPageData, setAccessAttemptPageData] = useState(null);
  const [accessAttemptLoading, setAccessAttemptLoading] = useState(true);
  const [accessAttemptError, setAccessAttemptError] = useState("");
  const [accessAttemptSearch, setAccessAttemptSearch] = useState("");
  const [accessAttemptPage, setAccessAttemptPage] = useState(1);
  const [accessAttemptSortAscending, setAccessAttemptSortAscending] = useState(false);

  const range = useMemo(
    () => rangeFor(period, customStart, customEnd),
    [period, customEnd, customStart]
  );
  const rangeKey = range ? range.map((date) => date.toISOString()).join("|") : "";
  const load = useCallback(async () => {
    const requestId = requestSequence.current + 1;
    requestSequence.current = requestId;
    if (!range) {
      setSummary(null);
      setChartData(null);
      setLoadedRangeKey(null);
      setLoading(false);
      setError("Choisis des dates valides pour la période personnalisée.");
      return;
    }

    setLoading(true);
    setError("");
    try {
      const startAt = range[0].toISOString();
      const endAt = range[1].toISOString();
      const [analytics, charts] = await Promise.all([
        getAnalyticsSummary(startAt, endAt),
        getAnalyticsChartData(startAt, endAt),
      ]);
      if (requestId !== requestSequence.current) return;
      setSummary(analytics);
      setChartData(charts);
      setLoadedRangeKey(`${startAt}|${endAt}`);
    } catch (loadError) {
      if (requestId !== requestSequence.current) return;
      console.error("Échec du chargement des statistiques Admin.", loadError);
      setSummary(null);
      setChartData(null);
      setLoadedRangeKey(null);
      setError("Impossible de charger les statistiques réelles.");
    } finally {
      if (requestId === requestSequence.current) setLoading(false);
    }
  }, [range]);

  useEffect(() => {
    load();
  }, [load]);

  const loadAccessAttempts = useCallback(async () => {
    const requestId = accessAttemptRequestSequence.current + 1;
    accessAttemptRequestSequence.current = requestId;
    const attemptRange = rangeFor(period, customStart, customEnd);
    if (!attemptRange) {
      setAccessAttemptSummary(null);
      setAccessAttemptPageData(null);
      setAccessAttemptLoading(false);
      setAccessAttemptError("Choisis des dates valides pour la période personnalisée.");
      return;
    }

    setAccessAttemptLoading(true);
    setAccessAttemptError("");
    setAccessAttemptSummary(null);
    setAccessAttemptPageData(null);
    try {
      const startAt = attemptRange[0].toISOString();
      const endAt = attemptRange[1].toISOString();
      const [attemptSummary, attemptPageData] = await Promise.all([
        getAdminAccessAttemptSummary({ startAt, endAt }),
        listAdminAccessAttemptPage({
          startAt,
          endAt,
          search: accessAttemptSearch,
          pageSize: ACCESS_ATTEMPT_PAGE_SIZE,
          pageOffset: (accessAttemptPage - 1) * ACCESS_ATTEMPT_PAGE_SIZE,
          sortAscending: accessAttemptSortAscending,
        }),
      ]);
      if (requestId !== accessAttemptRequestSequence.current) return;
      setAccessAttemptSummary(attemptSummary);
      setAccessAttemptPageData(attemptPageData);
    } catch (loadError) {
      if (requestId !== accessAttemptRequestSequence.current) return;
      console.error("Échec du chargement des tentatives d’accès Admin.", loadError);
      setAccessAttemptSummary(null);
      setAccessAttemptPageData(null);
      setAccessAttemptError("Impossible de charger les tentatives d'accès Admin.");
    } finally {
      if (requestId === accessAttemptRequestSequence.current) setAccessAttemptLoading(false);
    }
  }, [accessAttemptPage, accessAttemptSearch, accessAttemptSortAscending, customEnd, customStart, period]);

  useEffect(() => {
    loadAccessAttempts();
  }, [loadAccessAttempts]);

  loadAccessAttemptsRef.current = loadAccessAttempts;

  useEffect(() => {
    if (!supabase) return undefined;
    const channel = supabase.channel("admin-analytics-refresh");
    [
      "portfolio_analytics_events",
      "portfolio_projects",
      "portfolio_skills",
      "portfolio_journey",
      "portfolio_certifications",
      "portfolio_messages",
    ].forEach((table) => {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, load);
    });
    channel.on(
      "postgres_changes",
      { event: "*", schema: "public", table: "admin_access_attempts" },
      () => loadAccessAttemptsRef.current?.()
    );
    channel.subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  const monthly = Boolean(range && (period === "12m" || range[1] - range[0] > 90 * DAY_IN_MS));
  const buckets = useMemo(() => (range ? createBuckets(range, monthly) : []), [range, monthly]);
  const visitsSeries = useMemo(
    () => createVisitsSeries(summary?.daily, buckets, monthly),
    [summary, buckets, monthly]
  );
  const messagesSeries = useMemo(
    () => createMessagesSeries(chartData?.messages, buckets, monthly),
    [chartData, buckets, monthly]
  );
  const projectCategories = useMemo(() => {
    const counts = new Map();
    (chartData?.projects || []).forEach((project) => {
      const categories = Array.isArray(project.categories) && project.categories.length
        ? project.categories
        : [project.category_label?.trim() || "Sans catégorie"];
      categories.forEach((value) => {
        const category = value?.trim() || "Sans catégorie";
        const label = t(category);
        counts.set(label, (counts.get(label) || 0) + 1);
      });
    });
    return Array.from(counts, ([name, value]) => ({ name, value }))
      .sort((left, right) => right.value - left.value);
  }, [chartData, t]);
  const skillLevels = useMemo(() => (chartData?.skills || [])
    .filter((skill) => skill.level != null && Number.isFinite(Number(skill.level)))
    .map((skill) => ({ name: skill.title, level: Number(skill.level) }))
    .sort((left, right) => right.level - left.level || left.name.localeCompare(right.name)),
  [chartData]);
  const educationAndCertifications = useMemo(() => [
    ...groupByLabel(chartData?.education || [], (row) => row.organization?.trim(), t("Formation"), t("Non renseigné")),
    ...groupByLabel(chartData?.certifications || [], (row) => row.issuer?.trim(), t("Certification"), t("Non renseigné")),
  ].sort((left, right) => right.count - left.count || left.name.localeCompare(right.name)),
  [chartData, t]);

  const rangeLabel = range
    ? `${formatDate(range[0], language)} – ${formatDate(new Date(range[1].getTime() - 1), language)}`
    : "";
  const totalTraining = (chartData?.education.length || 0) + (chartData?.certifications.length || 0);
  const currentRangeLoaded = loadedRangeKey === rangeKey && summary && chartData;

  return (
    <section className="admin-module admin-analytics-module" aria-labelledby="admin-analytics-title">
      <div className="admin-module-heading">
        <div>
          <span className="admin-eyebrow">{t("Mesure d’audience")}</span>
          <h2 id="admin-analytics-title">{t("Statistiques")}</h2>
          <p>{t("Événements réels enregistrés, fuseau horaire Africa/Dakar.")}</p>
        </div>
      </div>
      <div className="admin-analytics-filters">
        <label className="admin-search">
          <span>{t("Période des statistiques")}</span>
          <select value={period} onChange={(event) => {
            setPeriod(event.target.value);
            setAccessAttemptPage(1);
          }}>
            <option value="today">{t("Aujourd’hui")}</option>
            <option value="7d">{t("7 derniers jours")}</option>
            <option value="30d">{t("30 derniers jours")}</option>
            <option value="12m">{t("12 derniers mois")}</option>
            <option value="yesterday">{t("Hier")}</option>
            <option value="month">{t("Ce mois")}</option>
            <option value="previous-month">{t("Mois précédent")}</option>
            <option value="year">{t("Cette année")}</option>
            <option value="previous-year">{t("Année précédente")}</option>
            <option value="custom">{t("Période personnalisée")}</option>
          </select>
        </label>
        {period === "custom" && (
          <>
            <label className="admin-search">
              <span>{t("Du")}</span>
              <input type="date" value={customStart} onChange={(event) => {
                setCustomStart(event.target.value);
                setAccessAttemptPage(1);
              }} />
            </label>
            <label className="admin-search">
              <span>{t("Au")}</span>
              <input type="date" value={customEnd} onChange={(event) => {
                setCustomEnd(event.target.value);
                setAccessAttemptPage(1);
              }} />
            </label>
          </>
        )}
      </div>
      {error && <p className="admin-alert" role="alert">{t(error)}</p>}
      {rangeLabel && <p className="admin-muted">{t("Période : {{range}}", { range: rangeLabel })}</p>}

      {loading || (range && !currentRangeLoaded && !error) ? (
        <p className="admin-empty-copy" role="status">{t("Chargement des statistiques…")}</p>
      ) : currentRangeLoaded ? (
        <>
          <div className="admin-analytics-kpis">
            {[
              [t("Projets enregistrés sur la période"), chartData.projects.length],
              [t("Compétences enregistrées sur la période"), chartData.skills.length],
              [t("Formations et certifications enregistrées sur la période"), totalTraining],
              [t("Messages reçus"), chartData.messages.length],
              [t("Visites du portfolio"), summary.page_views],
            ].map(([label, value]) => (
              <article className="admin-stat-card" key={label}>
                <h3>{label}</h3>
                <strong className="admin-stat-value">{value}</strong>
              </article>
            ))}
          </div>
          <div className="admin-analytics-stats">
            {[
              [t("Visiteurs uniques estimés"), summary.unique_visitors],
              [t("Sessions"), summary.sessions],
              [t("Pages vues sur la période"), summary.page_views],
              [t("Clics"), summary.clicks],
              [t("Taux clics / pages vues"), summary.click_rate == null ? "—" : `${summary.click_rate}%`],
            ].map(([label, value]) => (
              <article className="admin-stat-card admin-stat-card--compact" key={label}>
                <h3>{label}</h3>
                <strong className="admin-stat-value">{value}</strong>
              </article>
            ))}
          </div>

          <div className="admin-analytics-grid">
            <ChartCard title={t("Évolution des visites")}>
              {visitsSeries.some((point) => point.visits > 0) ? (
                <div className="admin-chart" role="img" aria-label={t("Évolution des visites du portfolio sur la période sélectionnée")}>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={visitsSeries} margin={{ top: 12, right: 12, left: -18, bottom: 4 }}>
                      <CartesianGrid stroke="var(--admin-border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="timestamp" tickFormatter={(value) => formatChartDate(value, language, monthly)} minTickGap={24} tick={{ fill: "var(--admin-muted)", fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fill: "var(--admin-muted)", fontSize: 12 }} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelFormatter={(value) => formatChartDate(value, language, monthly)}
                        formatter={(value) => [value, t("Visites")]}
                      />
                      <Line type="monotone" dataKey="visits" name={t("Visites")} stroke="#f39200" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : <ChartEmpty>{t("Aucune visite enregistrée sur cette période.")}</ChartEmpty>}
            </ChartCard>

            <ChartCard title={t("Projets enregistrés sur la période par catégorie")}>
              {projectCategories.length ? (
                <div className="admin-chart admin-chart--pie" role="img" aria-label={t("Projets enregistrés sur la période par catégorie")}>
                  <ResponsiveContainer width="100%" height={300}>
                    <PieChart>
                      <Pie data={projectCategories} dataKey="value" nameKey="name" cx="50%" cy="46%" outerRadius={94} paddingAngle={2}>
                        {projectCategories.map((entry, index) => (
                          <Cell key={entry.name} fill={PIE_COLORS[index % PIE_COLORS.length]} />
                        ))}
                      </Pie>
                      <Tooltip
                        contentStyle={tooltipStyle}
                        formatter={(value, name) => [`${value} ${t(Number(value) === 1 ? "projet" : "Projets")}`, name]}
                      />
                      <Legend wrapperStyle={{ color: "var(--admin-muted)", fontSize: 12 }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
              ) : <ChartEmpty>{t("Aucun projet enregistré sur la période.")}</ChartEmpty>}
            </ChartCard>

            <ChartCard title={t("Niveaux des compétences enregistrées sur la période")}>
              {skillLevels.length ? (
                <div className="admin-chart" role="img" aria-label={t("Niveaux des compétences enregistrées sur la période")}>
                  <ResponsiveContainer width="100%" height={Math.max(300, skillLevels.length * 38)}>
                    <BarChart data={skillLevels} layout="vertical" margin={{ top: 4, right: 18, left: 8, bottom: 4 }}>
                      <CartesianGrid stroke="var(--admin-border)" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" domain={[0, 5]} allowDecimals={false} tick={{ fill: "var(--admin-muted)", fontSize: 12 }} />
                      <YAxis type="category" dataKey="name" width={120} tick={{ fill: "var(--admin-muted)", fontSize: 11 }} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(value) => [`${value} / 5`, t("Niveau enregistré")]} />
                      <Bar dataKey="level" name={t("Niveau")} fill="#f39200" radius={[0, 5, 5, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <ChartEmpty>{t("Aucun niveau de maîtrise n’est renseigné pour les compétences enregistrées sur la période.")}</ChartEmpty>}
            </ChartCard>

            <ChartCard title={t("Formations et certifications enregistrées sur la période par établissement")}>
              {educationAndCertifications.length ? (
                <div className="admin-chart" role="img" aria-label={t("Formations et certifications enregistrées sur la période par établissement")}>
                  <ResponsiveContainer width="100%" height={Math.max(300, educationAndCertifications.length * 38)}>
                    <BarChart data={educationAndCertifications} layout="vertical" margin={{ top: 4, right: 18, left: 8, bottom: 4 }}>
                      <CartesianGrid stroke="var(--admin-border)" strokeDasharray="3 3" horizontal={false} />
                      <XAxis type="number" allowDecimals={false} tick={{ fill: "var(--admin-muted)", fontSize: 12 }} />
                      <YAxis type="category" dataKey="name" width={150} tick={{ fill: "var(--admin-muted)", fontSize: 11 }} />
                      <Tooltip contentStyle={tooltipStyle} formatter={(value) => [value, t("Éléments")]} />
                      <Bar dataKey="count" name={t("Nombre")} fill="#f39200" radius={[0, 5, 5, 0]} />
                    </BarChart>
                  </ResponsiveContainer>
                </div>
              ) : <ChartEmpty>{t("Aucune formation ou certification enregistrée.")}</ChartEmpty>}
            </ChartCard>

            <ChartCard title={t("Évolution des messages reçus")}>
              {messagesSeries.some((point) => point.messages > 0) ? (
                <div className="admin-chart" role="img" aria-label={t("Évolution du nombre de messages reçus sur la période sélectionnée")}>
                  <ResponsiveContainer width="100%" height={300}>
                    <LineChart data={messagesSeries} margin={{ top: 12, right: 12, left: -18, bottom: 4 }}>
                      <CartesianGrid stroke="var(--admin-border)" strokeDasharray="3 3" vertical={false} />
                      <XAxis dataKey="timestamp" tickFormatter={(value) => formatChartDate(value, language, monthly)} minTickGap={24} tick={{ fill: "var(--admin-muted)", fontSize: 12 }} />
                      <YAxis allowDecimals={false} tick={{ fill: "var(--admin-muted)", fontSize: 12 }} />
                      <Tooltip
                        contentStyle={tooltipStyle}
                        labelFormatter={(value) => formatChartDate(value, language, monthly)}
                        formatter={(value) => [value, t("Messages reçus")]}
                      />
                      <Line type="monotone" dataKey="messages" name={t("Messages reçus")} stroke="var(--admin-chart-secondary)" strokeWidth={3} dot={false} activeDot={{ r: 5 }} />
                    </LineChart>
                  </ResponsiveContainer>
                </div>
              ) : <ChartEmpty>{t("Aucun message reçu sur cette période.")}</ChartEmpty>}
            </ChartCard>

            <section className="admin-table-card">
              <h3>{t("Pages les plus visitées")}</h3>
              {summary.top_pages?.length ? (
                <div className="admin-table-scroll">
                  <table>
                    <thead><tr><th>{t("Rang")}</th><th>{t("URL")}</th><th>{t("Vues")}</th><th>{t("Visiteurs")}</th><th>{t("Part")}</th></tr></thead>
                    <tbody>{summary.top_pages.map((row, index) => <tr key={row.url}><td>{index + 1}</td><td>{row.url}</td><td>{row.views}</td><td>{row.unique_visitors}</td><td>{row.share_percent ?? "—"}%</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="admin-empty-copy">{t("Aucune page vue sur cette période.")}</p>}
            </section>
            <section className="admin-table-card">
              <h3>{t("Liens et boutons les plus cliqués")}</h3>
              {summary.top_clicks?.length ? (
                <div className="admin-table-scroll">
                  <table>
                    <thead><tr><th>{t("Rang")}</th><th>{t("Élément")}</th><th>{t("Clics")}</th></tr></thead>
                    <tbody>{summary.top_clicks.map((row, index) => <tr key={row.target}><td>{index + 1}</td><td>{row.target}</td><td>{row.clicks}</td></tr>)}</tbody>
                  </table>
                </div>
              ) : <p className="admin-empty-copy">{t("Aucun clic enregistré sur cette période.")}</p>}
            </section>
          </div>
        </>
      ) : !error ? (
        <p className="admin-empty-copy">{t("Aucune donnée statistique disponible.")}</p>
      ) : null}

      <AdminAccessAttemptsSection
        language={language}
        t={t}
        range={range}
        monthly={monthly}
        rangeLabel={rangeLabel}
        summary={accessAttemptSummary}
        tableData={accessAttemptPageData}
        loading={accessAttemptLoading}
        error={accessAttemptError}
        search={accessAttemptSearch}
        page={accessAttemptPage}
        pageSize={ACCESS_ATTEMPT_PAGE_SIZE}
        sortAscending={accessAttemptSortAscending}
        onSearchChange={(value) => {
          setAccessAttemptPage(1);
          setAccessAttemptSearch(value);
        }}
        onPageChange={setAccessAttemptPage}
        onSort={() => {
          setAccessAttemptPage(1);
          setAccessAttemptSortAscending((current) => !current);
        }}
        onRefresh={() => {
          load();
          loadAccessAttempts();
        }}
      />
    </section>
  );
}
