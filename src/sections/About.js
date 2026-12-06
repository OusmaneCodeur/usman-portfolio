import { useState } from "react";
import { FiMapPin, FiCode, FiMonitor, FiTarget, FiEye } from "react-icons/fi";
import SectionTitle from "../components/SectionTitle";
import Button from "../components/Button";
import { usePortfolioData } from "../context/PortfolioDataContext";
import { useLanguage } from "../i18n/LanguageContext";
import CVModal from "../components/CVModal";

const factIcons = {
  "map-pin": FiMapPin,
  code: FiCode,
  monitor: FiMonitor,
  target: FiTarget,
};

export default function About() {
  const { profile, cv, cvLoading, cvError } = usePortfolioData();
  const { t } = useLanguage();
  const [cvModalOpen, setCvModalOpen] = useState(false);

  return (
    <section id="apropos" className="section section--dark">
      <div className="container about__grid">
        <div className="reveal">
          <SectionTitle eyebrow="À propos" title="Derrière les idées, une passion pour le digital." />
          {profile.aboutParagraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>)}
          <Button
            onClick={() => setCvModalOpen(true)}
            data-analytics-key="cv:view"
            icon={<FiEye />}
          >
            {t("Consulter mon CV")}
          </Button>
        </div>
        <div className="about__infos">
          {profile.aboutFacts.map((fact) => {
            const Icon = factIcons[fact.icon_key] || FiTarget;
            return (
            <div key={fact.label} className="card info-card reveal">
              <Icon />
              <span className="muted">{t(fact.label)}</span>
              <strong>{fact.value}</strong>
            </div>
            );
          })}
        </div>
      </div>
      {cvModalOpen && (
        <CVModal
          cv={cv}
          loading={cvLoading}
          error={cvError}
          onClose={() => setCvModalOpen(false)}
        />
      )}
    </section>
  );
}
