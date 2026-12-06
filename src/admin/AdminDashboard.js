import { useCallback, useEffect, useState } from "react";
import { FiAward, FiBookOpen, FiBriefcase, FiEye, FiFileText, FiMessageSquare, FiUserCheck, FiZap } from "react-icons/fi";
import { supabase } from "../lib/supabase";
import { getAdminDashboardStats } from "../services/portfolioAdminService";
import { useLanguage } from "../i18n/LanguageContext";

const statistics = [
  { key: "projects", label: "Projets", Icon: FiBriefcase },
  { key: "skills", label: "Compétences", Icon: FiZap },
  { key: "education", label: "Formations", Icon: FiBookOpen },
  { key: "certifications", label: "Certifications", Icon: FiAward },
  { key: "resources", label: "Ressources documentaires", Icon: FiFileText },
  { key: "messages", label: "Messages reçus", Icon: FiMessageSquare },
  { key: "unanswered_messages", label: "Messages sans réponse", Icon: FiUserCheck },
  { key: "unique_visitors", label: "Visiteurs uniques estimés", Icon: FiEye },
];

export default function AdminDashboard() {
  const { t } = useLanguage();
  const [stats, setStats] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const load = useCallback(async () => {
    setError("");
    try {
      setStats(await getAdminDashboardStats());
    } catch {
      setStats(null);
      setError("Impossible de charger les indicateurs.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    if (!supabase) return undefined;
    const channel = supabase.channel("admin-dashboard-refresh");
    [
      "portfolio_projects",
      "portfolio_skills",
      "portfolio_journey",
      "portfolio_certifications",
      "portfolio_resources",
      "portfolio_messages",
      "portfolio_message_replies",
      "portfolio_analytics_events",
    ].forEach((table) => {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, load);
    });
    channel.subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  return (
    <section className="admin-dashboard" aria-labelledby="admin-dashboard-heading">
      <div className="admin-dashboard-intro">
        <div>
          <span className="admin-eyebrow">{t("Vue d'ensemble")}</span>
          <h2 id="admin-dashboard-heading">{t("Activité du portfolio")}</h2>
          <p>{t("Les indicateurs sont calculés depuis les tables Supabase autorisées.")}</p>
        </div>
        <p className="admin-dashboard-status" role="status">
          {error ? t("Données indisponibles") : loading ? t("Chargement des données") : t("Données Supabase")}
        </p>
      </div>

      {error && <p className="admin-alert" role="alert">{t(error)}</p>}
      <div className="admin-stats-grid">
        {statistics.map(({ key, label, Icon }) => (
          <article className="admin-stat-card" key={label}>
            <div className="admin-stat-card-top">
              <span className="admin-stat-icon"><Icon aria-hidden="true" /></span>
              <span className="admin-stat-value">{loading ? "…" : stats ? stats[key] : "—"}</span>
            </div>
            <h3>{t(label)}</h3>
            <p>{stats ? t("Valeur réelle de la base") : error ? t("Vérifie le schéma et les permissions RLS") : t("Aucune statistique chargée")}</p>
          </article>
        ))}
      </div>
    </section>
  );
}
