import { useMemo, useState } from "react";
import SectionTitle from "../components/SectionTitle";
import ProjectCard from "../components/ProjectCard";
import ProjectModal from "../components/ProjectModal";
import { usePortfolioData } from "../context/PortfolioDataContext";
import { useLanguage } from "../i18n/LanguageContext";

export default function Projects() {
  const { projects } = usePortfolioData();
  const { t } = useLanguage();
  const [filter, setFilter] = useState(null);
  const [selected, setSelected] = useState(null);
  const filters = useMemo(
    () => [...new Set(projects.flatMap((project) => project.categories || []))],
    [projects]
  );
  const shown = filter === null
    ? projects
    : projects.filter((project) => (project.categories || []).includes(filters[filter]));

  return (
    <section id="projets" className="section section--alt">
      <div className="container">
        <SectionTitle eyebrow="Projets" title="Des idées transformées en réalisations." subtitle="Découvrez une sélection de projets personnels, académiques et créatifs auxquels j'ai contribué." />
        <div className="filters reveal" role="group" aria-label={t("Filtrer les projets")}>
          {[{ label: "Tous", value: null }, ...filters.map((label, index) => ({ label, value: index }))].map(({ label, value }) => (
            <button key={label} className={`chip ${filter === value ? "chip--active" : ""}`} aria-pressed={filter === value} onClick={() => setFilter(value)}>{t(label)}</button>
          ))}
        </div>
        <div className="grid grid--3">
          {shown.map((p) => <ProjectCard key={p.id} project={p} onOpen={setSelected} />)}
        </div>
      </div>
      {selected && <ProjectModal project={selected} onClose={() => setSelected(null)} />}
    </section>
  );
}
