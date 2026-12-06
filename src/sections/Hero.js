import { FiMapPin, FiArrowRight, FiArrowDown, FiMail } from "react-icons/fi";
import Button from "../components/Button";
import Socials from "../components/Socials";
import { usePortfolioData } from "../context/PortfolioDataContext";
import { useLanguage } from "../i18n/LanguageContext";

const base = process.env.PUBLIC_URL || "";

export default function Hero() {
  const { profile, settings } = usePortfolioData();
  const { t } = useLanguage();
  const statusLabels = {
    employed: t("En poste"),
    internship: t("En stage"),
    available: t("Disponible"),
    freelance: t("Disponible en freelance"),
  };
  const statusLabel = settings?.professionalStatusLabel || statusLabels[settings?.professionalStatus];

  return (
    <section id="accueil" className="section hero" style={{ "--hero-watermark": `url("${base}/images/FauconPèlerin.png")` }}>
      <div className="container hero__grid">
        <div className="hero__text">
          <span className="eyebrow anim anim-1">{t("Bonjour, je suis")}</span>
          <h1 className="anim anim-2">{profile.name}</h1>
          <p className="hero__role anim anim-3">{profile.role}</p>
          <p className="hero__intro anim anim-3">{profile.heroIntro}</p>
          {settings?.professionalStatusVisible && statusLabel && (
            <span className="professional-status">{statusLabel}</span>
          )}
          <div className="hero__cta anim anim-4">
            <Button href="#projets" data-analytics-key="projects:discover" icon={<FiArrowRight />}>{t("Découvrir mes projets")}</Button>
            <Button href="#contact" data-analytics-key="contact:hero" variant="outline" icon={<FiMail />}>{t("Me contacter")}</Button>
          </div>
          <div className="hero__meta anim anim-4">
            <Socials />
            <span><FiMapPin /> {profile.location}</span>
          </div>
        </div>
        <div className="hero__photo anim anim-photo">
          <div className="hero__frame">
            <img src={profile.photo} alt={t("Portrait de {{name}}", { name: profile.name })} width="480" height="600" />
          </div>
        </div>
      </div>
      <a className="hero__scroll" href="#apropos" aria-label={t("Défiler vers la suite")} data-analytics-key="nav:apropos">
        <FiArrowDown aria-hidden="true" />
      </a>
    </section>
  );
}
