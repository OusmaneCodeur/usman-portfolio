import { FiSun, FiMoon } from "react-icons/fi";
import { useLanguage } from "../i18n/LanguageContext";

export default function ThemeToggle({ theme, onToggle }) {
  const { t } = useLanguage();
  const dark = theme === "dark";
  return (
    <button
      type="button"
      className="icon-btn theme-toggle"
      onClick={onToggle}
      aria-label={dark ? t("Activer le thème clair") : t("Activer le thème sombre")}
      title={t("Changer de thème")}
      aria-pressed={dark}
    >
      {dark ? <FiSun aria-hidden="true" /> : <FiMoon aria-hidden="true" />}
    </button>
  );
}
