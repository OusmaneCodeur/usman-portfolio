import { useState } from "react";
import { Navigate } from "react-router-dom";
import { isAdminUser, useAuth } from "../auth/AuthContext";
import { supabaseConfigurationError } from "../lib/supabase";
import { useLanguage } from "../i18n/LanguageContext";
import LanguageSwitcher from "../components/LanguageSwitcher";
import ThemeToggle from "../components/ThemeToggle";

export default function AdminLoginPage({ theme, onToggleTheme }) {
  const { t } = useLanguage();
  const { session, loading, signIn, signOut, sessionError } = useAuth();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [formError, setFormError] = useState("");

  if (loading) {
    return <div className="admin-screen-state" role="status">{t("Chargement de la session…")}</div>;
  }
  if (session && isAdminUser(session.user)) return <Navigate to="/usmangeek866" replace />;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setFormError("");
    setSubmitting(true);
    try {
      await signIn(email.trim(), password);
    } catch {
      setFormError("La connexion a échoué. Réessayez.");
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    setFormError("");
    try {
      await signOut();
    } catch {
      setFormError("La déconnexion a échoué.");
    }
  };

  return (
    <main className="admin-auth-page">
      <section className="admin-auth-card" aria-labelledby="admin-login-title">
        <div className="admin-auth-actions">
          <LanguageSwitcher />
          <ThemeToggle theme={theme} onToggle={onToggleTheme} />
        </div>
        <a className="admin-back-link" href="/">{t("← Retour au portfolio")}</a>
        <span className="admin-eyebrow">{t("Espace sécurisé")}</span>
        <h1 id="admin-login-title">{t("Connexion Admin")}</h1>
        <p className="admin-muted">{t("Connectez-vous avec un compte Supabase autorisé.")}</p>
        {(supabaseConfigurationError || sessionError) && (
          <p className="admin-alert" role="alert">
            {supabaseConfigurationError ? t(supabaseConfigurationError) : t("La session n'a pas pu être vérifiée.")}
          </p>
        )}
        {session && !isAdminUser(session.user) && (
          <>
            <p className="admin-alert" role="alert">
              {t("Ce compte est connecté, mais ne possède pas le rôle Admin.")}
            </p>
            <button className="admin-button admin-button--secondary" type="button" onClick={handleSignOut}>
              {t("Se déconnecter")}
            </button>
          </>
        )}
        {formError && <p className="admin-alert" role="alert">{t(formError)}</p>}
        <form className="admin-login-form" onSubmit={handleSubmit}>
          <label htmlFor="admin-email">{t("Adresse e-mail")}</label>
          <input
            id="admin-email"
            type="email"
            autoComplete="username"
            value={email}
            onChange={(event) => setEmail(event.target.value)}
            required
          />
          <label htmlFor="admin-password">{t("Mot de passe")}</label>
          <input
            id="admin-password"
            type="password"
            autoComplete="current-password"
            value={password}
            onChange={(event) => setPassword(event.target.value)}
            required
          />
          <button
            className="admin-button"
            type="submit"
            disabled={submitting || !!supabaseConfigurationError || !!session}
          >
            {submitting ? t("Connexion…") : t("Se connecter")}
          </button>
        </form>
        <p className="admin-security-note">
          {t("L'accès aux données devra aussi être protégé par les politiques RLS de Supabase.")}
        </p>
      </section>
    </main>
  );
}
