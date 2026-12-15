import { useEffect, useState } from "react";
import { Outlet, useLocation } from "react-router-dom";
import { isAdminUser, useAuth } from "../auth/AuthContext";
import { useLanguage } from "../i18n/LanguageContext";
import LanguageSwitcher from "../components/LanguageSwitcher";
import ThemeToggle from "../components/ThemeToggle";
import { reportAdminAccessAttempt } from "../services/portfolioAdminService";
import AdminLoginPage from "./AdminLoginPage";

export default function RequireAdmin({ theme, onToggleTheme }) {
  const { t } = useLanguage();
  const { session, loading, signOut } = useAuth();
  const location = useLocation();
  const [error, setError] = useState("");

  useEffect(() => {
    if (loading || (session && isAdminUser(session.user))) return;
    reportAdminAccessAttempt(location.pathname)
      .catch((recordError) => console.warn("La tentative d’accès Admin n’a pas pu être enregistrée.", recordError.message));
  }, [loading, location.pathname, session]);

  if (loading) {
    return <div className="admin-screen-state" role="status">{t("Vérification de la session…")}</div>;
  }
  if (!session) return <AdminLoginPage theme={theme} onToggleTheme={onToggleTheme} />;
  if (!isAdminUser(session.user)) {
    const handleSignOut = async () => {
      setError("");
      try {
        await signOut();
      } catch {
        setError("La déconnexion a échoué.");
      }
    };

    return (
      <main className="admin-auth-page">
        <section className="admin-auth-card" aria-labelledby="access-denied-title">
          <div className="admin-auth-actions">
            <LanguageSwitcher />
            <ThemeToggle theme={theme} onToggle={onToggleTheme} />
          </div>
          <span className="admin-eyebrow">{t("Accès restreint")}</span>
          <h1 id="access-denied-title">{t("Compte non autorisé")}</h1>
          <p>{t("Cette session n'a pas le rôle Admin requis. Contactez un administrateur Supabase pour obtenir les permissions appropriées.")}</p>
          {error && <p className="admin-alert" role="alert">{t(error)}</p>}
          <button className="admin-button admin-button--secondary" type="button" onClick={handleSignOut}>
            {t("Se déconnecter")}
          </button>
        </section>
      </main>
    );
  }

  return <Outlet />;
}
