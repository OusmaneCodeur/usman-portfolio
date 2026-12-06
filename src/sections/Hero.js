import { useEffect, useState } from "react";
import { FiMapPin, FiArrowRight, FiArrowDown, FiMail } from "react-icons/fi";
import Button from "../components/Button";
import Socials from "../components/Socials";
import { usePortfolioData } from "../context/PortfolioDataContext";
import { useLanguage } from "../i18n/LanguageContext";

const base = process.env.PUBLIC_URL || "";

export function getHeroGreeting(hour = new Date().getHours()) {
  return hour >= 5 && hour < 18 ? "Bonjour, je suis" : "Bonsoir, je suis";
}

export default function Hero() {
  const { profile, settings } = usePortfolioData();
  const { t } = useLanguage();
  const [greeting, setGreeting] = useState(getHeroGreeting);
  const statusLabels = {
    employed: t("En poste"),
    internship: t("En stage"),
    available: t("Disponible"),
    freelance: t("Disponible en freelance"),
  };
  const statusLabel = settings?.professionalStatusLabel || statusLabels[settings?.professionalStatus];

  useEffect(() => {
    let timeoutId;
    const updateGreeting = () => {
      const now = new Date();
      const hour = now.getHours();
      setGreeting(getHeroGreeting(hour));

      const nextChange = new Date(now);
      if (hour < 5) {
        nextChange.setHours(5, 0, 0, 0);
      } else if (hour < 18) {
        nextChange.setHours(18, 0, 0, 0);
      } else {
        nextChange.setDate(nextChange.getDate() + 1);
        nextChange.setHours(5, 0, 0, 0);
      }

      timeoutId = window.setTimeout(updateGreeting, nextChange.getTime() - now.getTime());
    };

    updateGreeting();
    return () => window.clearTimeout(timeoutId);
  }, []);

  return (
    <section id="accueil" className="section hero" style={{ "--hero-watermark": `url("${base}/images/FauconPèlerin.png")` }}>
      <div className="container hero__grid">
        <div className="hero__text">
          <span className="eyebrow anim anim-1">{t(greeting)}</span>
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
