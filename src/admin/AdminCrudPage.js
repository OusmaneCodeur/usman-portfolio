import { useCallback, useEffect, useMemo, useState } from "react";
import { supabase } from "../lib/supabase";
import {
  deleteAdminRecord,
  enablePublicContentSource,
  listAdminRecords,
  saveAdminRecord,
  uploadPortfolioAsset,
} from "../services/portfolioAdminService";
import { draftFromRecord, recordFromDraft } from "./adminFormData";
import { localizeRecord, useLanguage } from "../i18n/LanguageContext";

const configs = {
  profile: {
    title: "Profil",
    table: "portfolio_profile",
    singleton: true,
    orderColumn: null,
    search: ["full_name", "professional_title", "email"],
    translationKeys: ["full_name", "professional_title", "hero_intro", "about_paragraphs", "about_facts", "location", "languages", "qualities"],
    fields: [
      { key: "full_name", label: "Nom complet", required: true, group: "Présentation" },
      { key: "professional_title", label: "Titre professionnel", required: true, group: "Présentation" },
      { key: "hero_intro", label: "Introduction de l’accueil", type: "textarea", required: true, group: "Présentation" },
      { key: "about_paragraphs", label: "Texte de la section À propos", type: "paragraphs", help: "Saisissez un paragraphe par bloc et laissez une ligne vide entre deux paragraphes.", group: "Présentation" },
      { key: "about_facts", label: "Informations en bref", type: "facts", help: "Une information par ligne, au format : Libellé | Valeur.", group: "Présentation" },
      { key: "email", label: "Adresse e-mail", type: "email", group: "Contact et liens" },
      { key: "phone", label: "Téléphone", group: "Contact et liens" },
      { key: "location", label: "Localisation", group: "Contact et liens" },
      { key: "github_url", label: "URL GitHub", type: "url", group: "Contact et liens" },
      { key: "linkedin_url", label: "URL LinkedIn", type: "url", group: "Contact et liens" },
      { key: "avatar_path", label: "Photo de profil (URL ou chemin actuel)", help: "Vous pouvez conserver la valeur actuelle ou choisir une nouvelle image.", uploadBucket: "portfolio-public", accept: "image/*", group: "Photo" },
      { key: "languages", label: "Langues", type: "languages", help: "Une langue par ligne, au format : Langue | Niveau.", group: "Langues et qualités" },
      { key: "qualities", label: "Qualités personnelles", type: "qualities", help: "Saisissez une qualité par ligne.", group: "Langues et qualités" },
      { key: "is_published", label: "Afficher le profil sur le site", type: "checkbox", defaultValue: true, group: "Publication" },
    ],
  },
  projects: {
    title: "Projets",
    table: "portfolio_projects",
    search: ["title", "description", "category_label"],
    translationKeys: ["title", "categories", "category_label", "description", "details", "features", "method", "contribution"],
    fields: [
      { key: "slug", label: "Identifiant du projet dans l’URL", required: true, group: "Informations principales" },
      { key: "title", label: "Titre du projet", required: true, group: "Informations principales" },
      { key: "categories", label: "Catégories (séparées par des virgules)", type: "array", required: true, group: "Informations principales" },
      { key: "category_label", label: "Libellé affiché", required: true, group: "Informations principales" },
      { key: "description", label: "Description courte", type: "textarea", required: true, group: "Informations principales" },
      { key: "details", label: "Description détaillée", type: "textarea", group: "Détails du projet" },
      { key: "features", label: "Fonctionnalités", type: "lines", help: "Une fonctionnalité par ligne.", group: "Détails du projet" },
      { key: "method", label: "Étapes de la méthode", type: "steps", help: "Une étape par ligne : Étape | Explication.", group: "Détails du projet" },
      { key: "contribution", label: "Ma contribution", type: "lines", help: "Une contribution par ligne.", group: "Détails du projet" },
      { key: "technologies", label: "Technologies et outils", type: "array", help: "Séparez les éléments par des virgules, par exemple : React, JavaScript, Tailwind CSS.", group: "Détails du projet" },
      { key: "image_path", label: "Image du projet (URL ou chemin actuel)", help: "Conservez la valeur actuelle ou téléversez une image.", uploadBucket: "portfolio-public", accept: "image/*", group: "Image et liens" },
      { key: "image_position", label: "Position de l’image", help: "Exemples : center, top, bottom.", group: "Image et liens" },
      { key: "github_url", label: "URL GitHub", type: "url", group: "Image et liens" },
      { key: "demo_url", label: "URL de démonstration", type: "url", group: "Image et liens" },
      { key: "figma_url", label: "URL Figma", type: "url", group: "Image et liens" },
      { key: "display_order", label: "Ordre d’affichage", type: "number", defaultValue: 0, group: "Publication" },
      { key: "is_published", label: "Afficher sur le site", type: "checkbox", defaultValue: false, group: "Publication" },
    ],
  },
  skills: {
    title: "Compétences",
    table: "portfolio_skills",
    search: ["title", "category", "description"],
    translationKeys: ["category", "title", "description"],
    fields: [
      { key: "category", label: "Catégorie", required: true, group: "Compétence" },
      { key: "title", label: "Nom de la compétence", required: true, group: "Compétence" },
      { key: "description", label: "Description", type: "textarea", group: "Compétence" },
      { key: "icon_key", label: "Icône", type: "select", options: [["", "Aucune icône"], ["code", "Développement"], ["pen-tool", "Design"], ["trending-up", "Marketing"], ["users", "Communauté"], ["layers", "Gestion de projet"], ["file-text", "Bureautique"], ["video", "Vidéo"]], group: "Compétence" },
      { key: "tools", label: "Outils et technologies", type: "array", help: "Séparez les outils par des virgules.", group: "Outils et affichage" },
      { key: "level", label: "Niveau (1 à 5)", type: "number", nullable: true, group: "Outils et affichage" },
      { key: "display_order", label: "Ordre d’affichage", type: "number", defaultValue: 0, group: "Publication" },
      { key: "is_published", label: "Afficher sur le site", type: "checkbox", defaultValue: false, group: "Publication" },
    ],
  },
  journey: {
    title: "Parcours",
    table: "portfolio_journey",
    search: ["title", "organization", "period_label"],
    translationKeys: ["title", "organization", "location", "period_label", "description"],
    fields: [
      { key: "entry_type", label: "Type de parcours", type: "select", options: [["education", "Formation"], ["experience", "Expérience"]], required: true, group: "Parcours" },
      { key: "title", label: "Intitulé", required: true, group: "Parcours" },
      { key: "organization", label: "Établissement ou employeur", group: "Parcours" },
      { key: "location", label: "Lieu", group: "Parcours" },
      { key: "period_label", label: "Période affichée", required: true, group: "Parcours" },
      { key: "description", label: "Description", type: "textarea", group: "Parcours" },
      { key: "start_date", label: "Date de début (facultative)", type: "date", nullable: true, group: "Dates précises" },
      { key: "end_date", label: "Date de fin (facultative)", type: "date", nullable: true, group: "Dates précises" },
      { key: "is_current", label: "Parcours en cours", type: "checkbox", defaultValue: false, group: "Dates précises" },
      { key: "display_order", label: "Ordre d’affichage", type: "number", defaultValue: 0, group: "Publication" },
      { key: "is_published", label: "Afficher sur le site", type: "checkbox", defaultValue: false, group: "Publication" },
    ],
  },
  certifications: {
    title: "Certifications",
    table: "portfolio_certifications",
    search: ["title", "issuer", "credential_id"],
    translationKeys: ["title", "issuer", "description"],
    fields: [
      { key: "title", label: "Nom de la certification", required: true, group: "Certification" },
      { key: "issuer", label: "Organisme délivrant", group: "Certification" },
      { key: "issued_on", label: "Date d’obtention", type: "date", nullable: true, group: "Certification" },
      { key: "description", label: "Description", type: "textarea", group: "Certification" },
      { key: "credential_id", label: "Identifiant de certification (facultatif)", nullable: true, group: "Vérification et publication" },
      { key: "verification_url", label: "Lien de vérification", type: "url", nullable: true, group: "Vérification et publication" },
      { key: "asset_path", label: "Document ou image (URL ou chemin actuel)", help: "Conservez la valeur actuelle ou téléversez un nouveau fichier.", uploadBucket: "portfolio-public", accept: "image/*,.pdf,application/pdf", group: "Vérification et publication" },
      { key: "display_order", label: "Ordre d’affichage", type: "number", defaultValue: 0, group: "Vérification et publication" },
      { key: "is_published", label: "Afficher sur le site", type: "checkbox", defaultValue: false, group: "Vérification et publication" },
    ],
  },
  resources: {
    title: "Ressources documentaires",
    table: "portfolio_resources",
    search: ["title", "category", "module", "skill"],
    translationKeys: ["title", "description", "category", "module", "skill"],
    fields: [
      { key: "title", label: "Titre de la ressource", required: true, group: "Description" },
      { key: "description", label: "Description", type: "textarea", group: "Description" },
      { key: "category", label: "Catégorie", required: true, group: "Description" },
      { key: "module", label: "Module (facultatif)", nullable: true, group: "Description" },
      { key: "skill", label: "Compétence associée (facultatif)", nullable: true, group: "Description" },
      { key: "resource_type", label: "Type de ressource", type: "select", options: [["pdf", "PDF"], ["document", "Document"], ["link", "Lien"], ["documentation", "Documentation"]], required: true, group: "Fichier et visibilité" },
      { key: "external_url", label: "Lien externe (laisser vide pour téléverser un fichier)", type: "url", nullable: true, group: "Fichier et visibilité" },
      {
        key: "storage_path",
        label: "Fichier (chemin actuel)",
        nullable: true,
        uploadBucket: (values) => values.visibility === "public" ? "portfolio-public" : "portfolio-private",
        accept: ".pdf,.doc,.docx,image/*,application/pdf",
        group: "Fichier et visibilité",
      },
      { key: "visibility", label: "Visibilité", type: "select", options: [["public", "Public"], ["private", "Privé"]], defaultValue: "public", group: "Fichier et visibilité" },
      { key: "is_published", label: "Afficher sur le site", type: "checkbox", defaultValue: false, group: "Fichier et visibilité" },
      { key: "display_order", label: "Ordre d’affichage", type: "number", defaultValue: 0, group: "Fichier et visibilité" },
    ],
  },
  settings: {
    title: "Paramètres",
    table: "portfolio_settings",
    singleton: true,
    orderColumn: null,
    search: [],
    translationKeys: ["maintenance_message", "professional_status_label"],
    fields: [
      { key: "maintenance_enabled", label: "Activer le mode maintenance", type: "checkbox", defaultValue: false, group: "Maintenance" },
      { key: "maintenance_message", label: "Message affiché pendant la maintenance", type: "textarea", required: true, group: "Maintenance" },
      { key: "professional_status", label: "Statut professionnel", type: "select", options: [["employed", "En poste"], ["internship", "En stage"], ["available", "Disponible"], ["freelance", "Disponible en freelance"]], required: true, group: "Statut professionnel" },
      { key: "professional_status_visible", label: "Afficher le statut sur le site", type: "checkbox", defaultValue: false, group: "Statut professionnel" },
      { key: "professional_status_label", label: "Libellé personnalisé (facultatif)", nullable: true, group: "Statut professionnel" },
    ],
  },
};

function recordTitle(section, record) {
  if (section === "profile") return record.full_name || "Profil principal";
  if (section === "settings") return "Paramètres du portfolio";
  return record.title || record.slug || "Sans titre";
}

export default function AdminCrudPage({ section }) {
  const { language, t } = useLanguage();
  const isValidSection = Boolean(configs[section]);
  const config = configs[section] || configs.projects;
  const translationConfig = useMemo(() => ({
    ...config,
    fields: config.fields.filter((field) => config.translationKeys.includes(field.key)),
  }), [config]);
  const fieldGroups = useMemo(() => {
    const groups = [];
    config.fields.forEach((field) => {
      const title = field.group || "Informations";
      let group = groups.find((item) => item.title === title);
      if (!group) {
        group = { title, fields: [] };
        groups.push(group);
      }
      group.fields.push(field);
    });
    return groups;
  }, [config]);
  const [records, setRecords] = useState([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [search, setSearch] = useState("");
  const [editing, setEditing] = useState(null);
  const [formOpen, setFormOpen] = useState(false);
  const [draft, setDraft] = useState({});
  const [englishDraft, setEnglishDraft] = useState({});
  const [files, setFiles] = useState({});
  const [resourceFilters, setResourceFilters] = useState({
    category: "all",
    resource_type: "all",
    is_published: "all",
    visibility: "all",
  });

  const load = useCallback(async (showLoading = true) => {
    if (!isValidSection) return;
    if (showLoading) setLoading(true);
    setError("");
    try {
      const rows = await listAdminRecords(config.table, config.orderColumn);
      setRecords(config.singleton ? rows.filter((row) => row.id === 1).slice(0, 1) : rows);
    } catch {
      setError("Les données n’ont pas pu être chargées.");
    } finally {
      setLoading(false);
    }
  }, [config, isValidSection]);

  useEffect(() => {
    if (!isValidSection) return undefined;
    setEditing(null);
    setFormOpen(false);
    setRecords([]);
    setSearch("");
    load();
    if (!supabase) return undefined;
    const channel = supabase
      .channel(`admin-${section}-records`)
      .on("postgres_changes", { event: "*", schema: "public", table: config.table }, () => load(false))
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [config, isValidSection, load, section]);

  const visibleRecords = useMemo(() => {
    const normalized = search.trim().toLocaleLowerCase();
    return records.filter((record) => {
      const matchesSearch = !normalized || config.search.some((key) =>
        String(record[key] || "").toLocaleLowerCase().includes(normalized)
      );
      if (!matchesSearch || section !== "resources") return matchesSearch;
      return Object.entries(resourceFilters).every(([key, value]) =>
        value === "all" || String(record[key]) === value
      );
    });
  }, [config, records, resourceFilters, search, section]);

  const beginCreate = () => {
    setError("");
    setNotice("");
    setEditing(null);
    setFormOpen(true);
    setDraft(draftFromRecord(config, null));
    setEnglishDraft(draftFromRecord(translationConfig, null));
    setFiles({});
  };

  const beginEdit = (record) => {
    setError("");
    setNotice("");
    setEditing(record.id ?? 1);
    setFormOpen(true);
    setDraft(draftFromRecord(config, record));
    setEnglishDraft(draftFromRecord(translationConfig, {
      ...record,
      ...(record.translations?.en || {}),
    }));
    setFiles({});
  };

  const handleSave = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    let uploadedPaths = [];
    try {
      const existingRecord = records.find((record) => (record.id ?? 1) === editing);
      const payload = recordFromDraft(config, draft, files, existingRecord);
      const englishValues = recordFromDraft(translationConfig, englishDraft, {}, existingRecord, false);
      const previousTranslations = existingRecord?.translations || {};
      const translations = {
        ...previousTranslations,
        fr: { ...(previousTranslations.fr || {}) },
        en: { ...(previousTranslations.en || {}) },
      };
      config.translationKeys.forEach((key) => {
        translations.fr[key] = payload[key];
        const translatedValue = englishValues[key];
        const hasValue = Array.isArray(translatedValue)
          ? translatedValue.length > 0
          : translatedValue && typeof translatedValue === "object"
            ? Object.keys(translatedValue).length > 0
            : String(translatedValue || "").trim().length > 0;
        if (hasValue) translations.en[key] = translatedValue;
        else delete translations.en[key];
      });
      payload.translations = translations;
      for (const field of config.fields) {
        const file = files[field.key];
        if (!file) continue;
        const bucket = typeof field.uploadBucket === "function" ? field.uploadBucket(draft) : field.uploadBucket;
        const path = await uploadPortfolioAsset(file, bucket, config.table);
        payload[field.key] = path;
        uploadedPaths.push({ bucket, path });
      }
      if (config.table === "portfolio_resources" && payload.storage_path) payload.external_url = null;
      if (config.table === "portfolio_resources" && payload.external_url) payload.storage_path = null;
      await saveAdminRecord({
        table: config.table,
        record: payload,
        id: editing,
        singleton: config.singleton,
      });
      let sourceWarning = "";
      try {
        await enablePublicContentSource(section);
      } catch {
        sourceWarning = "Le contenu est enregistré, mais l’activation de cette source publique a échoué.";
      }
      setEditing(null);
      setFormOpen(false);
      setFiles({});
      await load(false);
      setNotice({ section: config.title, status: "Enregistré" });
      if (sourceWarning) setError(sourceWarning);
    } catch {
      setError(uploadedPaths.length
        ? "Impossible d'enregistrer. Le fichier a été téléversé mais la ligne n'a pas été confirmée ; vérifie Storage avant de le réutiliser."
        : "Impossible d'enregistrer");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async (record) => {
    const label = recordTitle(section, record);
    const confirmation = section === "profile"
      ? t("Supprimer le profil principal « {{label}} » ? Le site public retombera sur les données locales.", { label })
      : t("Supprimer définitivement « {{label}} » ?", { label });
    if (!window.confirm(confirmation)) return;
    setError("");
    setNotice("");
    try {
      await deleteAdminRecord(config.table, record.id ?? 1);
      let sourceWarning = "";
      try {
        await enablePublicContentSource(section);
      } catch {
        sourceWarning = "La suppression est faite, mais le mode source publique n’a pas pu être activé.";
      }
      setEditing(null);
      setFormOpen(false);
      await load(false);
      setNotice({ section: config.title, status: "Supprimé" });
      if (sourceWarning) setError(sourceWarning);
    } catch {
      setError("Impossible de supprimer");
    }
  };

  if (!isValidSection) {
    return <section className="admin-empty-state"><h2>{t("Page introuvable")}</h2><p>{t("Ce module Admin n’existe pas.")}</p></section>;
  }

  const editingRecord = records.find((record) => (record.id ?? 1) === editing);
  const isEnglishTranslationMissing = (record) => config.translationKeys.some((key) => {
    const frenchValue = record[key];
    const englishValue = record.translations?.en?.[key];
    const hasFrench = Array.isArray(frenchValue)
      ? frenchValue.length > 0
      : String(frenchValue || "").trim().length > 0;
    const hasEnglish = Array.isArray(englishValue)
      ? englishValue.length > 0
      : String(englishValue || "").trim().length > 0;
    return hasFrench && !hasEnglish;
  });

  return (
    <section className="admin-module" aria-labelledby="admin-module-title">
      <div className="admin-module-heading">
        <div>
          <span className="admin-eyebrow">{t("Gestion du contenu")}</span>
          <h2 id="admin-module-title">{t(config.title)}</h2>
          <p>{t("Les données enregistrées ici sont celles utilisées par le portfolio public.")}</p>
        </div>
        {!config.singleton && (
          <button className="admin-button" type="button" onClick={beginCreate}>{t("Ajouter")}</button>
        )}
        {config.singleton && !records.length && !loading && (
          <button className="admin-button" type="button" onClick={beginCreate}>{t("Créer")}</button>
        )}
      </div>

      {notice && (
        <p className="admin-notice" role="status">
          {typeof notice === "string"
            ? t(notice)
            : t("{{section}} · {{status}}", { section: t(notice.section), status: t(notice.status) })}
        </p>
      )}
      {error && <p className="admin-alert" role="alert">{t(error)}</p>}

      {formOpen ? (
        <form className="admin-record-form" onSubmit={handleSave}>
          <div className="admin-record-form-heading">
            <h3>{editingRecord ? t("Modifier") : t("Créer")} : {t(config.title)}</h3>
            <button type="button" className="admin-button admin-button--secondary" onClick={() => { setEditing(null); setFormOpen(false); setDraft({}); setEnglishDraft({}); setFiles({}); }} disabled={saving}>
              {t("Annuler")}
            </button>
          </div>
          {fieldGroups.map((group, groupIndex) => (
            <details className="admin-form-section" key={group.title} open={groupIndex === 0}>
              <summary>{t(group.title)}</summary>
              <div className="admin-form-grid">
                {group.fields.map((field) => {
                  const multilineTypes = ["textarea", "lines", "paragraphs", "facts", "languages", "qualities", "steps"];
                  const isMultiline = multilineTypes.includes(field.type);
                  return (
                    <label className={`admin-form-field${isMultiline ? " is-wide" : ""}`} key={field.key}>
                      <span>
                        {t(field.label)}
                        {config.translationKeys.includes(field.key) && <> ({t("Français")})</>}
                        {field.required ? " *" : ""}
                      </span>
                      {isMultiline ? (
                        <textarea
                          rows={field.type === "paragraphs" ? 8 : 5}
                          required={field.required}
                          value={draft[field.key] ?? ""}
                          onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                        />
                      ) : field.type === "select" ? (
                        <select
                          required={field.required}
                          value={draft[field.key] ?? ""}
                          onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                        >
                          {field.options.map(([value, label]) => <option value={value} key={value}>{t(label)}</option>)}
                        </select>
                      ) : field.type === "checkbox" ? (
                        <input
                          type="checkbox"
                          checked={Boolean(draft[field.key])}
                          onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.checked }))}
                        />
                      ) : (
                        <input
                          type={field.type || "text"}
                          min={field.type === "number" ? (field.key === "level" ? 1 : undefined) : undefined}
                          max={field.key === "level" ? 5 : undefined}
                          required={field.required}
                          value={draft[field.key] ?? ""}
                          onChange={(event) => setDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                        />
                      )}
                      {field.help && <small>{t(field.help)}</small>}
                      {field.uploadBucket && (
                        <span className="admin-file-input">
                          <input
                            type="file"
                            accept={field.accept}
                            onChange={(event) => setFiles((current) => ({ ...current, [field.key]: event.target.files?.[0] || null }))}
                          />
                          {files[field.key] && <small>{t("À téléverser : {{name}}", { name: files[field.key].name })}</small>}
                        </span>
                      )}
                    </label>
                  );
                })}
              </div>
            </details>
          ))}
          <details className="admin-form-section admin-translation-section">
            <summary>{t("Traduction anglaise")}</summary>
            <p className="admin-muted">{t("Les visiteurs verront le contenu français si la traduction anglaise est absente.")}</p>
            {isEnglishTranslationMissing(editingRecord || {}) && (
              <p className="admin-alert" role="status">{t("Traduction anglaise manquante : le site utilisera le texte français pour les champs non traduits.")}</p>
            )}
            <div className="admin-form-grid">
              {translationConfig.fields.map((field) => {
                const multilineTypes = ["textarea", "lines", "paragraphs", "facts", "languages", "qualities", "steps"];
                const isMultiline = multilineTypes.includes(field.type);
                return (
                  <label className={`admin-form-field${isMultiline ? " is-wide" : ""}`} key={`en-${field.key}`}>
                    <span>{t(field.label)} ({t("English")})</span>
                    {isMultiline ? (
                      <textarea
                        rows={field.type === "paragraphs" ? 8 : 5}
                        value={englishDraft[field.key] ?? ""}
                        onChange={(event) => setEnglishDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                      />
                    ) : (
                      <input
                        type="text"
                        value={englishDraft[field.key] ?? ""}
                        onChange={(event) => setEnglishDraft((current) => ({ ...current, [field.key]: event.target.value }))}
                      />
                    )}
                  </label>
                );
              })}
            </div>
          </details>
          <div className="admin-form-actions">
            <button className="admin-button" type="submit" disabled={saving}>
              {saving ? t("Enregistrement…") : t("Enregistrer")}
            </button>
            {editingRecord && section !== "settings" && (
              <button className="admin-button admin-button--danger" type="button" onClick={() => handleDelete(editingRecord)} disabled={saving}>
                {t("Supprimer")}
              </button>
            )}
          </div>
        </form>
      ) : (
        <>
          {!config.singleton && (
            <label className="admin-search">
              <span>{t("Rechercher")}</span>
              <input value={search} onChange={(event) => setSearch(event.target.value)} placeholder={t("Rechercher dans {{section}}…", { section: t(config.title).toLowerCase() })} />
            </label>
          )}
          {section === "resources" && (
            <div className="admin-resource-filters">
              {[
                ["category", "Catégorie", [...new Set(records.map((record) => record.category).filter(Boolean))]],
                ["resource_type", "Type", ["pdf", "document", "link", "documentation"]],
                ["is_published", "Statut", ["true", "false"]],
                ["visibility", "Visibilité", ["public", "private"]],
              ].map(([key, label, options]) => (
                <label className="admin-search" key={key}>
                  <span>{t(label)}</span>
                  <select value={resourceFilters[key]} onChange={(event) => setResourceFilters((current) => ({ ...current, [key]: event.target.value }))}>
                    <option value="all">{t("Tous")}</option>
                    {options.map((option) => (
                      <option key={String(option)} value={String(option)}>
                        {key === "is_published" ? (option === "true" ? t("Publié") : t("Brouillon")) : t(String(option))}
                      </option>
                    ))}
                  </select>
                </label>
              ))}
              <button
                className="admin-button admin-button--secondary admin-filter-reset"
                type="button"
                onClick={() => setResourceFilters({ category: "all", resource_type: "all", is_published: "all", visibility: "all" })}
              >
                {t("Réinitialiser les filtres")}
              </button>
            </div>
          )}
          <div className="admin-record-list">
            {loading ? (
              <p className="admin-empty-copy" role="status">{t("Chargement des données…")}</p>
            ) : section === "resources" && visibleRecords.length ? (
              <div className="admin-table-scroll admin-resource-table">
                <table>
                  <thead>                  <tr><th>{t("Titre")}</th><th>{t("Catégorie")}</th><th>{t("Type")}</th><th>{t("Ajout")}</th><th>{t("Visibilité")}</th><th>{t("Statut")}</th><th>{t("Actions")}</th></tr></thead>
                  <tbody>{visibleRecords.map((record) => (
                    <tr key={record.id}>
                      <td>
                        {localizeRecord(record, language, config.translationKeys).title}
                        {isEnglishTranslationMissing(record) && <span className="admin-status-pill is-warning">{t("Traduction anglaise manquante")}</span>}
                      </td>
                      <td>{t(localizeRecord(record, language, config.translationKeys).category)}</td>
                      <td>{t(record.resource_type)}</td>
                      <td>{record.created_at ? new Date(record.created_at).toLocaleDateString(language === "fr" ? "fr-FR" : "en-GB", { timeZone: "Africa/Dakar" }) : "—"}</td>
                      <td>{t(record.visibility === "public" ? "Public" : "Privé")}</td>
                      <td>{t(record.is_published ? "Publié" : "Brouillon")}</td>
                      <td>
                        <div className="admin-record-actions">
                          <button className="admin-button admin-button--secondary" type="button" onClick={() => beginEdit(record)}>{t("Modifier")}</button>
                          <button className="admin-button admin-button--danger" type="button" onClick={() => handleDelete(record)}>{t("Supprimer")}</button>
                        </div>
                      </td>
                    </tr>
                  ))}</tbody>
                </table>
              </div>
            ) : visibleRecords.length ? visibleRecords.map((record) => {
              const displayRecord = localizeRecord(record, language, config.translationKeys);
              return (
                <article className="admin-record-row" key={record.id ?? 1}>
                  <div>
                    <h3>{t(recordTitle(section, displayRecord))}</h3>
                    <p>{displayRecord.category_label || displayRecord.category || displayRecord.issuer || displayRecord.organization || displayRecord.email || displayRecord.professional_title || displayRecord.period_label || ""}</p>
                    <span className={`admin-status-pill${record.is_published ? " is-published" : ""}`}>
                      {t(record.is_published ? "Publié" : config.singleton ? "Profil" : "Brouillon")}
                    </span>
                    {isEnglishTranslationMissing(record) && (
                      <span className="admin-status-pill is-warning">{t("Traduction anglaise manquante")}</span>
                    )}
                  </div>
                  {!config.singleton && (
                    <div className="admin-record-actions">
                      <button className="admin-button admin-button--secondary" type="button" onClick={() => beginEdit(record)}>{t("Modifier")}</button>
                      <button className="admin-button admin-button--danger" type="button" onClick={() => handleDelete(record)}>{t("Supprimer")}</button>
                    </div>
                  )}
                </article>
              );
            }) : (
              <p className="admin-empty-copy">{error ? t("Les données n’ont pas pu être chargées.") : t("Aucune donnée enregistrée pour le moment.")}</p>
            )}
          </div>
          {config.singleton && records.length > 0 && (
            <div className="admin-record-actions admin-singleton-actions">
              <button className="admin-button admin-button--secondary" type="button" onClick={() => beginEdit(records[0])}>{t("Modifier")}</button>
              {section === "profile" && (
                <button className="admin-button admin-button--danger" type="button" onClick={() => handleDelete(records[0])}>{t("Supprimer le profil")}</button>
              )}
            </div>
          )}
        </>
      )}
    </section>
  );
}
