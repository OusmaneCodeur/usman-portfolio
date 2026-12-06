import { FiAward, FiExternalLink } from "react-icons/fi";
import SectionTitle from "../components/SectionTitle";
import { usePortfolioData } from "../context/PortfolioDataContext";
import { useLanguage } from "../i18n/LanguageContext";

export default function Certifications() {
  const { certifications } = usePortfolioData();
  const { t } = useLanguage();
  if (!certifications.length) return null;

  return (
    <section id="certifications" className="section">
      <div className="container">
        <SectionTitle eyebrow="Certifications" title="Certifications et attestations." />
        <div className="grid grid--3">
          {certifications.map((certification) => (
            <article className="card certification-card" key={certification.id}>
              <FiAward aria-hidden="true" />
              <h3>{certification.title}</h3>
              <p>{certification.issuer}</p>
              {certification.issuedOn && <p className="muted">{certification.issuedOn}</p>}
              {certification.description && <p>{certification.description}</p>}
              {certification.verificationUrl && (
                <a href={certification.verificationUrl} target="_blank" rel="noopener noreferrer">
                  {t("Vérifier")} <FiExternalLink aria-hidden="true" />
                </a>
              )}
              {certification.assetUrl && (
                <a href={certification.assetUrl} target="_blank" rel="noopener noreferrer">{t("Consulter le document")}</a>
              )}
            </article>
          ))}
        </div>
      </div>
    </section>
  );
}
