import { FiExternalLink, FiFileText } from "react-icons/fi";
import SectionTitle from "../components/SectionTitle";
import { usePortfolioData } from "../context/PortfolioDataContext";
import { useLanguage } from "../i18n/LanguageContext";

export default function Resources() {
  const { resources } = usePortfolioData();
  const { t } = useLanguage();
  if (!resources.length) return null;

  return (
    <section id="ressources" className="section section--alt">
      <div className="container">
        <SectionTitle eyebrow="Ressources" title="Ressources documentaires." />
        <div className="grid grid--3">
          {resources.map((resource) => (
            <article className="card resource-card" key={resource.id}>
              <FiFileText aria-hidden="true" />
              <h3>{resource.title}</h3>
              {resource.category && <span className="eyebrow">{resource.category}</span>}
              {resource.description && <p>{resource.description}</p>}
              {resource.url && (
                <a href={resource.url} target="_blank" rel="noopener noreferrer">
                  {t("Consulter")} <FiExternalLink aria-hidden="true" />
                </a>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
