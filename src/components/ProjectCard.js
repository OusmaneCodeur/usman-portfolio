import Button from "./Button";
import { FiExternalLink } from "react-icons/fi";
import { FaFigma, FaGithub } from "react-icons/fa";
import { useLanguage } from "../i18n/LanguageContext";

export default function ProjectCard({ project, onOpen }) {
  const { t } = useLanguage();
  const tech = project.tech || [];
  const links = project.links || {};
  const resources = [
    { key: "demo", label: "Démonstration", Icon: FiExternalLink },
    { key: "figma", label: "Figma", Icon: FaFigma },
    { key: "github", label: "GitHub", Icon: FaGithub },
  ].filter(({ key }) => links[key]);

  return (
    <article className="card project-card">
      <div className="project-card__img">
        <img src={project.image} alt={t("Aperçu du projet {{title}}", { title: project.title })} loading="lazy" width="800" height="500" style={{ objectPosition: project.imagePosition || "center" }} />
      </div>
      <div className="project-card__body">
        <span className="eyebrow">{t(project.categoryLabel)}</span>
        <h3>{project.title}</h3>
        <p>{project.description}</p>
        <ul className="tags">{tech.map((t) => <li key={t}>{t}</li>)}</ul>
        <div className="project-card__actions">
          <Button variant="outline" data-analytics-key={`project:${project.id}:view`} onClick={() => onOpen(project)}>{t("Voir les détails")}</Button>
          {resources.length > 0 && (
            <div className="project-card__links" aria-label={t("Ressources du projet {{title}}", { title: project.title })}>
              {resources.map(({ key, label, Icon }) => (
                <a key={key} data-analytics-key={`project:${project.id}:${key}`} className="icon-btn project-card__link" href={links[key]} target="_blank" rel="noopener noreferrer" aria-label={t(label)} title={t(label)}>
                  <Icon aria-hidden="true" />
                </a>
              ))}
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
