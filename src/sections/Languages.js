import { FiGlobe, FiStar, FiSearch, FiCheckCircle, FiLayout } from "react-icons/fi";
import SectionTitle from "../components/SectionTitle";
import { usePortfolioData } from "../context/PortfolioDataContext";
import { useLanguage } from "../i18n/LanguageContext";

const qualityIcons = {
  star: FiStar,
  search: FiSearch,
  "check-circle": FiCheckCircle,
  layout: FiLayout,
};

export default function Languages() {
  const { profile } = usePortfolioData();
  const { t } = useLanguage();

  return (
    <section id="langues" className="section">
      <div className="container">
        <SectionTitle eyebrow="Langues & qualités" title="Ce qui me caractérise." />
        <div className="grid grid--2">
          <div className="card block reveal">
            <h3><FiGlobe /> {t("Langues")}</h3>
            <ul className="plain">{profile.languages.map(({ name, level }) => <li key={name}><strong>{t(name)}</strong><span className="muted">{t(level)}</span></li>)}</ul>
          </div>
          <div className="card block reveal">
            <h3><FiStar /> {t("Qualités personnelles")}</h3>
            <ul className="plain">{profile.qualities.map((quality) => {
              const Icon = qualityIcons[quality.icon_key] || FiStar;
              return <li key={quality.label}><Icon className="accent" /><strong>{t(quality.label)}</strong></li>;
            })}</ul>
          </div>
        </div>
      </div>
    </section>
  );
}
