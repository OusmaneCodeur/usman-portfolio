import { useCallback, useEffect, useState } from "react";
import { FiBarChart2, FiBookOpen, FiBriefcase, FiAward, FiChevronsLeft, FiChevronsRight, FiFileText, FiHome, FiLogOut, FiMenu, FiMessageSquare, FiSettings, FiUser, FiX, FiZap } from "react-icons/fi";
import AdminDashboard from "./AdminDashboard";
import AdminPlaceholderPage from "./AdminPlaceholderPage";
import { useAuth } from "../auth/AuthContext";
import { supabase } from "../lib/supabase";
import { getAdminDashboardStats } from "../services/portfolioAdminService";
import { useLanguage } from "../i18n/LanguageContext";
import LanguageSwitcher from "../components/LanguageSwitcher";
import ThemeToggle from "../components/ThemeToggle";
import profile from "../data/profile";

const publicBase = process.env.PUBLIC_URL || "";

const navigation = [
  { id: "dashboard", label: "Tableau de bord", Icon: FiHome },
  { id: "profile", label: "Profil", Icon: FiUser },
  { id: "projects", label: "Projets", Icon: FiBriefcase },
  { id: "skills", label: "Compétences", Icon: FiZap },
  { id: "journey", label: "Parcours", Icon: FiBookOpen },
  { id: "resources", label: "Ressources documentaires", Icon: FiBookOpen },
  { id: "certifications", label: "Certifications", Icon: FiAward },
  { id: "cv", label: "Gestion du CV", Icon: FiFileText },
  { id: "messages", label: "Messages", Icon: FiMessageSquare },
  { id: "analytics", label: "Statistiques", Icon: FiBarChart2 },
  { id: "settings", label: "Paramètres", Icon: FiSettings },
];

const pageTitles = Object.fromEntries(navigation.map(({ id, label }) => [id, label]));

export default function AdminLayout({ theme, onToggleTheme }) {
  const { session, signOut } = useAuth();
  const { t } = useLanguage();
  const [activeSection, setActiveSection] = useState("dashboard");
  const [sidebarOpen, setSidebarOpen] = useState(false);
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);
  const [logoutError, setLogoutError] = useState("");
  const [unansweredCount, setUnansweredCount] = useState(null);
  const [messageCountError, setMessageCountError] = useState("");
  const title = t(pageTitles[activeSection] || "Administration");
  const user = session.user;
  const userMetadata = user.user_metadata || {};
  const displayName = userMetadata.full_name || userMetadata.name || "Admin";

  const loadMessageCount = useCallback(async () => {
    try {
      const stats = await getAdminDashboardStats();
      setUnansweredCount(Number(stats.unanswered_messages));
      setMessageCountError("");
    } catch {
      setUnansweredCount(null);
      setMessageCountError("Compteur de messages indisponible.");
    }
  }, []);

  useEffect(() => {
    loadMessageCount();
    if (!supabase) return undefined;
    const channel = supabase
      .channel("admin-sidebar-message-count")
      .on("postgres_changes", { event: "*", schema: "public", table: "portfolio_messages" }, loadMessageCount)
      .on("postgres_changes", { event: "*", schema: "public", table: "portfolio_message_replies" }, loadMessageCount)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [loadMessageCount]);

  const handleSignOut = async () => {
    setLogoutError("");
    try {
      await signOut();
    } catch {
      setLogoutError("La déconnexion a échoué.");
    }
  };

  return (
    <div className={`admin-shell${sidebarCollapsed ? " is-collapsed" : ""}`}>
      {sidebarOpen && (
        <button
          className="admin-sidebar-backdrop"
          type="button"
          aria-label={t("Fermer le menu")}
          onClick={() => setSidebarOpen(false)}
        />
      )}
      <aside className={`admin-sidebar${sidebarOpen ? " is-open" : ""}`}>
        <div className="admin-brand">
          <img className="admin-brand-logo" src={profile.logoDark} alt="USMAN Administration" />
          <button
            className="admin-icon-button admin-sidebar-close"
            type="button"
            aria-label={t("Fermer le menu")}
            onClick={() => setSidebarOpen(false)}
          >
            <FiX />
          </button>
        </div>
        <nav className="admin-navigation" aria-label={t("Navigation Admin")}>
          {navigation.map(({ id, label, Icon }) => (
            <button
              key={id}
              type="button"
              className={`admin-nav-link${activeSection === id ? " is-active" : ""}`}
              aria-label={t(label)}
              aria-current={activeSection === id ? "page" : undefined}
              title={label === "Messages" && messageCountError ? t(messageCountError) : sidebarCollapsed ? t(label) : undefined}
              onClick={() => {
                setActiveSection(id);
                setSidebarOpen(false);
              }}
            >
              <Icon aria-hidden="true" />
              <span>{t(label)}</span>
              {label === "Messages" && unansweredCount > 0 && (
                <span className="admin-nav-badge" aria-label={t("{{count}} message(s) sans réponse", { count: unansweredCount })}>{unansweredCount}</span>
              )}
              {label === "Messages" && messageCountError && (
                <span className="admin-nav-badge is-error" aria-label={t("Compteur de messages indisponible.")}>!</span>
              )}
            </button>
          ))}
        </nav>
        <div className="admin-sidebar-footer">
          <div className="admin-sidebar-profile">
            <img className="admin-avatar-logo" src={`${publicBase}/IconeUsman.png`} alt="" aria-hidden="true" />
            <span className="admin-sidebar-user-copy">
              <strong>{displayName}</strong>
            </span>
          </div>
          <button className="admin-logout-button" type="button" onClick={handleSignOut}>
            <FiLogOut aria-hidden="true" /><span>{t("Déconnexion")}</span>
          </button>
        </div>
      </aside>
      <div className="admin-main">
        <header className="admin-header">
          <button
            className="admin-icon-button admin-collapse-toggle"
            type="button"
            aria-label={t(sidebarCollapsed ? "Développer la barre latérale" : "Réduire la barre latérale")}
            aria-expanded={!sidebarCollapsed}
            title={t(sidebarCollapsed ? "Développer la navigation" : "Réduire la navigation")}
            onClick={() => setSidebarCollapsed((collapsed) => !collapsed)}
          >
            {sidebarCollapsed ? <FiChevronsRight /> : <FiChevronsLeft />}
          </button>
          <button
            className="admin-icon-button admin-menu-toggle"
            type="button"
            aria-label={t("Ouvrir la navigation")}
            aria-expanded={sidebarOpen}
            onClick={() => setSidebarOpen(true)}
          >
            <FiMenu />
          </button>
          <div>
            <span className="admin-eyebrow">USMAN · ADMIN</span>
            <h1>{title}</h1>
          </div>
          <div className="admin-header-actions">
            <LanguageSwitcher />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
        </header>
        {logoutError && <p className="admin-alert admin-alert--global" role="alert">{t(logoutError)}</p>}
        <main className="admin-content">
          {activeSection === "dashboard"
            ? <AdminDashboard />
            : <AdminPlaceholderPage section={activeSection} />}
        </main>
      </div>
    </div>
  );
}
