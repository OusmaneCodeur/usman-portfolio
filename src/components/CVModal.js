import { useEffect, useState } from "react";
import { FiDownload, FiX } from "react-icons/fi";
import { useLanguage } from "../i18n/LanguageContext";

export default function CVModal({ cv, loading = false, error = "", onClose }) {
  const { t } = useLanguage();
  const [previewError, setPreviewError] = useState(false);
  const [previewReady, setPreviewReady] = useState(false);

  useEffect(() => {
    const previousOverflow = document.body.style.overflow;
    const handleKeyDown = (event) => {
      if (event.key === "Escape") onClose();
    };
    document.body.style.overflow = "hidden";
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.body.style.overflow = previousOverflow;
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [onClose]);

  useEffect(() => {
    if (!cv?.url) return undefined;
    let active = true;
    setPreviewReady(false);
    setPreviewError(false);
    fetch(cv.url, { method: "HEAD" })
      .then((response) => {
        if (!response.ok) throw new Error(`CV preview request failed with status ${response.status}`);
        if (active) setPreviewReady(true);
      })
      .catch((previewLoadError) => {
        if (!active) return;
        console.warn("CV preview could not be loaded:", previewLoadError);
        setPreviewError(true);
      });
    return () => { active = false; };
  }, [cv?.url]);

  const unavailableMessage = error
    ? t(error)
    : t("Aucun CV n’est actuellement disponible.");

  return (
    <div
      className="modal cv-modal"
      role="dialog"
      aria-modal="true"
      aria-labelledby="cv-modal-title"
      onClick={onClose}
    >
      <div className="modal__box cv-modal__box" onClick={(event) => event.stopPropagation()}>
        <header className="cv-modal__header">
          <div>
            <span className="eyebrow">{t("Document professionnel")}</span>
            <h2 id="cv-modal-title">{t("Mon CV")}</h2>
          </div>
          <div className="cv-modal__actions">
            {cv?.downloadUrl && (
              <a className="btn btn--primary" href={cv.downloadUrl} download={cv.file_name}>
                {t("Télécharger le CV")} <FiDownload aria-hidden="true" />
              </a>
            )}
            <button className="icon-btn" type="button" onClick={onClose} aria-label={t("Fermer")}>
              <FiX aria-hidden="true" />
            </button>
          </div>
        </header>
        {loading ? (
          <p className="cv-modal__message" role="status">{t("Chargement du CV…")}</p>
        ) : !cv || error || previewError ? (
          <div className="cv-modal__message" role="alert">
            <p>{previewError ? t("L’aperçu du CV n’a pas pu être chargé.") : unavailableMessage}</p>
            {cv?.downloadUrl && (
              <a className="btn btn--outline" href={cv.downloadUrl} download={cv.file_name}>
                {t("Télécharger le CV")} <FiDownload aria-hidden="true" />
              </a>
            )}
          </div>
        ) : !previewReady ? (
          <p className="cv-modal__message" role="status">{t("Chargement de l’aperçu…")}</p>
        ) : (
          <iframe
            className="cv-modal__frame"
            src={cv.url}
            title={t("Aperçu du CV")}
            onError={() => setPreviewError(true)}
          />
        )}
      </div>
    </div>
  );
}
