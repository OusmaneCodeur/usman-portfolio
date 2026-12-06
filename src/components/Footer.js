import { FiArrowUp } from "react-icons/fi";
import Logo from "./Logo";
import Socials from "./Socials";
import { usePortfolioData } from "../context/PortfolioDataContext";
import { useLanguage } from "../i18n/LanguageContext";

const baseLinks = [["accueil", "Accueil"], ["apropos", "À propos"], ["competences", "Compétences"], ["projets", "Projets"], ["parcours", "Parcours"], ["contact", "Contact"]];

export default function Footer() {
  const { profile, certifications, resources } = usePortfolioData();
  const { t } = useLanguage();
  const links = [
    ...baseLinks,
    ...(certifications.length ? [["certifications", "Certifications"]] : []),
    ...(resources.length ? [["ressources", "Ressources"]] : []),
  ];

  return (
    <footer className="section section--black footer">
      <div className="container footer__grid">
        <div>
          <Logo forceDark height={44} />
          <p className="footer__name">{profile.name}</p>
          <p className="muted">{profile.role}</p>
          <p className="footer__quote">{t("« Créativité, précision et vision au service du digital. »")}</p>
        </div>
        <nav aria-label={t("Liens du pied de page")} className="footer__links">
          {links.map(([id, label]) => <a key={id} href={`#${id}`}>{t(label)}</a>)}
        </nav>
        <div>
          <a href={`mailto:${profile.email}`} className="footer__mail">{profile.email}</a>
          <Socials includeFooterNetworks />
        </div>
      </div>
      <div className="container footer__bottom">
        <p>{t("© 2026 USMAN – Digital Geek. Tous droits réservés.")}</p>
        <a className="icon-btn" href="#accueil" aria-label={t("Retour en haut de la page")}><FiArrowUp /></a>
      </div>
    </footer>
  );
}
