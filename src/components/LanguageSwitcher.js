import { useEffect, useRef, useState } from "react";
import { FiCheck } from "react-icons/fi";
import { TbLanguage } from "react-icons/tb";
import { useLanguage } from "../i18n/LanguageContext";

const languageOptions = [
  { value: "fr", label: "Français", flag: "🇫🇷" },
  { value: "en", label: "English", flag: "🇬🇧" },
];

export default function LanguageSwitcher() {
  const { language, setLanguage, t } = useLanguage();
  const [open, setOpen] = useState(false);
  const containerRef = useRef(null);
  const triggerRef = useRef(null);
  const menuId = "portfolio-language-menu";
  const orderedOptions = [
    ...languageOptions.filter((option) => option.value === language),
    ...languageOptions.filter((option) => option.value !== language),
  ];

  useEffect(() => {
    if (!open) return undefined;

    const handlePointerDown = (event) => {
      if (!containerRef.current?.contains(event.target)) setOpen(false);
    };
    const handleKeyDown = (event) => {
      if (event.key === "Escape") {
        setOpen(false);
        triggerRef.current?.focus();
      }
    };

    document.addEventListener("pointerdown", handlePointerDown);
    document.addEventListener("keydown", handleKeyDown);
    return () => {
      document.removeEventListener("pointerdown", handlePointerDown);
      document.removeEventListener("keydown", handleKeyDown);
    };
  }, [open]);

  const chooseLanguage = (value) => {
    setLanguage(value);
    setOpen(false);
    triggerRef.current?.focus();
  };

  return (
    <div className={`language-control${open ? " is-open" : ""}`} ref={containerRef}>
      <button
        ref={triggerRef}
        type="button"
        className="icon-btn language-switch"
        aria-label={t("Choisir la langue")}
        title={t("Choisir la langue")}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((isOpen) => !isOpen)}
      >
        <TbLanguage aria-hidden="true" />
      </button>
      <div
        id={menuId}
        className="language-menu"
        role="menu"
        aria-label={t("Langue")}
        aria-hidden={!open}
      >
        {orderedOptions.map(({ value, label, flag }) => {
          const selected = language === value;
          return (
            <button
              key={value}
              type="button"
              className={`language-menu__option${selected ? " is-selected" : ""}`}
              role="menuitemradio"
              aria-checked={selected}
              tabIndex={open ? 0 : -1}
              onClick={() => chooseLanguage(value)}
            >
              <span className="language-menu__flag" aria-hidden="true">{flag}</span>
              <span>{label}</span>
              {selected && <FiCheck className="language-menu__check" aria-hidden="true" />}
            </button>
          );
        })}
      </div>
    </div>
  );
}
