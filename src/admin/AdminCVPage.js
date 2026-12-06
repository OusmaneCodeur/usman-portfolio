import { useCallback, useEffect, useRef, useState } from "react";
import { FiDownload, FiEye, FiFileText, FiTrash2, FiUpload } from "react-icons/fi";
import { useAuth } from "../auth/AuthContext";
import CVModal from "../components/CVModal";
import { useLanguage } from "../i18n/LanguageContext";
import { supabase } from "../lib/supabase";
import {
  CV_MAX_FILE_SIZE,
  deletePortfolioCV,
  getAdminPortfolioCV,
  getPortfolioCVUrl,
  replacePortfolioCV,
} from "../services/cvService";

export default function AdminCVPage() {
  const { session } = useAuth();
  const { language, t } = useLanguage();
  const [record, setRecord] = useState(null);
  const [file, setFile] = useState(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [previewOpen, setPreviewOpen] = useState(false);
  const fileInput = useRef(null);

  const load = useCallback(async () => {
    setLoading(true);
    setError("");
    try {
      setRecord(await getAdminPortfolioCV());
    } catch (loadError) {
      console.error("Admin CV record could not be loaded:", loadError);
      setError("Impossible de charger le CV. Vérifie la configuration Supabase et les politiques.");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    load();
    if (!supabase) return undefined;
    const channel = supabase
      .channel("admin-portfolio-cv")
      .on("postgres_changes", { event: "*", schema: "public", table: "portfolio_cv" }, load)
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [load]);

  const handleUpload = async (event) => {
    event.preventDefault();
    setSaving(true);
    setError("");
    setNotice("");
    try {
      const result = await replacePortfolioCV(file, session.user.id);
      setRecord(result.record);
      setFile(null);
      if (fileInput.current) fileInput.current.value = "";
      setNotice(result.warning || "Le CV a été importé et publié.");
    } catch (uploadError) {
      console.error("Admin CV replacement failed:", uploadError);
      setError(uploadError.message || "L’importation du CV a échoué.");
    } finally {
      setSaving(false);
    }
  };

  const handleDelete = async () => {
    if (!window.confirm(t("Supprimer définitivement le CV publié ?"))) return;
    setError("");
    setNotice("");
    setSaving(true);
    try {
      const result = await deletePortfolioCV();
      setRecord(null);
      setNotice(result.warning || "Le CV a été supprimé.");
    } catch (deleteError) {
      console.error("Admin CV deletion failed:", deleteError);
      setError(deleteError.message || "La suppression du CV a échoué.");
    } finally {
      setSaving(false);
    }
  };

  const formattedDate = record?.updated_at
    ? new Intl.DateTimeFormat(language === "fr" ? "fr-FR" : "en-GB", {
      dateStyle: "long",
      timeStyle: "short",
    }).format(new Date(record.updated_at))
    : "—";
  const cv = record
    ? {
      ...record,
      url: getPortfolioCVUrl(record),
      downloadUrl: getPortfolioCVUrl(record, true),
    }
    : null;

  return (
    <section className="admin-module" aria-labelledby="admin-cv-title">
      <div className="admin-module-heading">
        <div>
          <span className="admin-eyebrow">{t("Gestion des documents")}</span>
          <h2 id="admin-cv-title">{t("Gestion du CV")}</h2>
          <p>{t("Publie ici le PDF utilisé par le portfolio public.")}</p>
        </div>
      </div>

      {notice && <p className="admin-notice" role="status">{t(notice)}</p>}
      {error && <p className="admin-alert" role="alert">{t(error)}</p>}

      <div className="admin-cv-card">
        <h3>{t("CV actuellement publié")}</h3>
        {loading ? (
          <p role="status">{t("Chargement du CV…")}</p>
        ) : record ? (
          <>
            <div className="admin-cv-details">
              <FiFileText aria-hidden="true" />
              <div>
                <strong>{record.file_name}</strong>
                <span>{t("Dernière mise à jour")} : {formattedDate}</span>
              </div>
            </div>
            <div className="admin-cv-actions">
              <button className="admin-button" type="button" onClick={() => setPreviewOpen(true)}>
                <FiEye aria-hidden="true" /> {t("Prévisualiser")}
              </button>
              <a className="admin-button admin-button--secondary" href={cv.downloadUrl} download={record.file_name}>
                <FiDownload aria-hidden="true" /> {t("Télécharger")}
              </a>
              <button className="admin-button admin-button--danger" type="button" onClick={handleDelete} disabled={saving}>
                <FiTrash2 aria-hidden="true" /> {t("Supprimer")}
              </button>
            </div>
          </>
        ) : (
          <p>{t("Aucun CV n’est actuellement disponible.")}</p>
        )}
      </div>

      <form className="admin-record-form admin-cv-upload" onSubmit={handleUpload}>
        <h3>{record ? t("Remplacer le CV") : t("Importer un CV")}</h3>
        <label className="admin-form-field">
          <span>{t("Fichier PDF (10 Mo maximum)")}</span>
          <input
            ref={fileInput}
            type="file"
            accept=".pdf,application/pdf"
            onChange={(event) => setFile(event.target.files?.[0] || null)}
            disabled={saving}
          />
        </label>
        {file && <p className="admin-cv-selected-file">{file.name}</p>}
        <button className="admin-button" type="submit" disabled={!file || saving}>
          <FiUpload aria-hidden="true" />
          {saving ? t("Importation en cours…") : t("Importer et publier")}
        </button>
        <p className="admin-cv-help">
          {t("Seuls les fichiers PDF valides sont acceptés. Taille maximale : {{size}} Mo.", {
            size: CV_MAX_FILE_SIZE / (1024 * 1024),
          })}
        </p>
      </form>

      {previewOpen && cv && (
        <CVModal cv={cv} onClose={() => setPreviewOpen(false)} />
      )}
    </section>
  );
}
