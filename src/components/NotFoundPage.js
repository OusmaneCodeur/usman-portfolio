import { Link } from "react-router-dom";
import { useLanguage } from "../i18n/LanguageContext";

export default function NotFoundPage() {
  const { t } = useLanguage();

  return (
    <main className="maintenance-page">
      <span className="eyebrow">404</span>
      <h1>{t("Page introuvable")}</h1>
      <p>{t("La page que vous recherchez n’existe pas.")}</p>
      <Link className="btn btn--primary" to="/">{t("Retour à l'accueil")}</Link>
    </main>
  );
}
