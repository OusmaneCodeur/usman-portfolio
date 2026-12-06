import AdminAnalyticsPage from "./AdminAnalyticsPage";
import AdminCrudPage from "./AdminCrudPage";
import AdminMessagesPage from "./AdminMessagesPage";
import AdminCVPage from "./AdminCVPage";
import { useLanguage } from "../i18n/LanguageContext";

const crudSections = new Set(["profile", "projects", "skills", "journey", "resources", "certifications", "settings"]);

export default function AdminPlaceholderPage({ section }) {
  const { t } = useLanguage();

  if (section === "messages") return <AdminMessagesPage />;
  if (section === "cv") return <AdminCVPage />;
  if (section === "analytics") return <AdminAnalyticsPage />;
  if (crudSections.has(section)) return <AdminCrudPage section={section} />;

  return (
    <section className="admin-empty-state">
      <span className="admin-eyebrow">{t("Administration")}</span>
      <h2>{t("Page introuvable")}</h2>
      <p>{t("Ce module Admin n’existe pas.")}</p>
    </section>
  );
}
