import { useLanguage } from "../i18n/LanguageContext";

export default function SectionTitle({ eyebrow, title, subtitle }) {
  const { t } = useLanguage();
  return (
    <header className="section-title reveal">
      {eyebrow && <span className="eyebrow">{t(eyebrow)}</span>}
      <h2>{t(title)}</h2>
      {subtitle && <p>{t(subtitle)}</p>}
    </header>
  );
}
