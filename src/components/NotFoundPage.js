import { useEffect, useMemo, useState } from "react";
import { FiArrowLeft, FiHome } from "react-icons/fi";
import { Link, useLocation, useNavigate } from "react-router-dom";
import profile from "../data/profile";
import { useLanguage } from "../i18n/LanguageContext";
import { reportAdminAccessAttempt } from "../services/portfolioAdminService";
import "./NotFoundPage.css";

export default function NotFoundPage() {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const location = useLocation();
  const canGoBack = window.history.length > 1;
  const [typedCharacterCount, setTypedCharacterCount] = useState(0);
  const terminalLines = useMemo(() => [
    { kind: "command", text: "root@usman:~$ locate requested_page" },
    { kind: "output", text: t("Recherche de la page...") },
    { kind: "command", text: "root@usman:~$ scan_directory" },
    { kind: "output", text: t("Page introuvable ❌") },
    { kind: "command", text: "root@usman:~$ analyze_intruder" },
    { kind: "output", text: t("Tentative de piratage détectée ? 👀") },
    { kind: "command", text: "root@usman:~$ system_status" },
    { kind: "output", text: t("Niveau de patience du système : 0%") },
    { kind: "command", text: "root@usman:~$ final_warning" },
    { kind: "output", text: t("Conseil : retourne à l'accueil, champion ! 😂") },
    { kind: "command", text: "root@usman:~$ exit" },
    { kind: "output", text: t("Tu perds ton temps, chef ! 😎") },
    { kind: "output", text: t("Fii mousse douffi nané niékh") },
  ], [t]);

  useEffect(() => {
    if (location.pathname === "/admin" || location.pathname.startsWith("/admin/")) {
      reportAdminAccessAttempt(location.pathname)
        .catch((error) => console.warn("La tentative d’accès Admin n’a pas pu être enregistrée.", error.message));
    }
  }, [location.pathname]);

  useEffect(() => {
    const totalCharacters = terminalLines.reduce((total, line) => total + line.text.length, 0);
    setTypedCharacterCount(0);

    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
      setTypedCharacterCount(totalCharacters);
      return undefined;
    }

    let lineIndex = 0;
    let charactersInLine = 0;
    let typedCharacters = 0;
    let timeoutId;

    const typeNextCharacter = () => {
      const line = terminalLines[lineIndex];
      if (charactersInLine < line.text.length) {
        charactersInLine += 1;
        typedCharacters += 1;
        setTypedCharacterCount(typedCharacters);
        timeoutId = window.setTimeout(typeNextCharacter, line.kind === "command" ? 17 : 22);
        return;
      }

      lineIndex += 1;
      charactersInLine = 0;
      if (lineIndex < terminalLines.length) {
        const pause = terminalLines[lineIndex].kind === "command" ? 340 : 150;
        timeoutId = window.setTimeout(typeNextCharacter, pause);
      }
    };

    timeoutId = window.setTimeout(typeNextCharacter, 220);
    return () => window.clearTimeout(timeoutId);
  }, [location.pathname, terminalLines]);

  let remainingCharacters = typedCharacterCount;
  let activeCharactersRemaining = typedCharacterCount;
  let activeLineIndex = terminalLines.length - 1;
  for (let index = 0; index < terminalLines.length; index += 1) {
    if (activeCharactersRemaining <= terminalLines[index].text.length) {
      activeLineIndex = index;
      break;
    }
    activeCharactersRemaining -= terminalLines[index].text.length;
  }

  return (
    <main className="not-found-page">
      <article className="not-found-card" aria-labelledby="not-found-title">
        <div className="not-found-visual" aria-hidden="true">
          <span className="not-found-orbit not-found-orbit--one" />
          <span className="not-found-orbit not-found-orbit--two" />
          <span className="not-found-number" data-code="404">404</span>
        </div>

        <div className="not-found-copy">
          <h1 id="not-found-title">{t("Oups ! Tu t'es perdu ?")}</h1>
          <p className="not-found-intro">
            {t("Cette page n'existe pas… ou alors tu essaies de fouiller là où il ne faut pas. 👀")}
          </p>
          <p className="not-found-taunt">
            {t("Hé, pirate ! Tu crois vraiment que tu vas trouver quelque chose ici ? 😂 Même ton GPS a abandonné. Tu perds ton temps, chef !")}
          </p>
          <p className="not-found-punchline">{t("Fii mousse douffi nané niékh")}</p>
        </div>

        <section className="not-found-terminal" aria-label={t("Terminal décoratif")}>
          <div className="not-found-terminal-bar">
            <div className="not-found-terminal-lights" aria-hidden="true">
              <span /><span /><span />
            </div>
            <span className="not-found-terminal-label">USMAN_TERMINAL.exe</span>
            <img className="not-found-terminal-logo" src={profile.logoLight} alt="USMAN – Digital Geek" />
          </div>
          <img className="not-found-terminal-falcon" src="/images/FauconPèlerin.png" alt="" aria-hidden="true" />
          <div className="not-found-terminal-overlay" aria-hidden="true" />
          <div className="not-found-terminal-meta" aria-hidden="true">
            <span>root@usman:~$</span>
            <span>SYSTEM_STATUS <b>ACCESS_DENIED</b></span>
            <span className="not-found-terminal-binary">010010 101101 0101</span>
          </div>
          <ul aria-hidden="true">
            {terminalLines.map((line, index) => {
              const visibleLength = Math.max(0, Math.min(line.text.length, remainingCharacters));
              const visibleText = line.text.slice(0, visibleLength);
              remainingCharacters -= line.text.length;
              const promptEnd = line.kind === "command" ? line.text.indexOf("$ ") + 2 : 0;
              const isPunchline = index === terminalLines.length - 1;

              return (
                <li
                  className={`not-found-terminal-line not-found-terminal-line--${line.kind}${isPunchline ? " not-found-terminal-line--punchline" : ""}`}
                  key={`${line.kind}-${index}`}
                >
                  {line.kind === "command" ? (
                    <>
                      <span className="not-found-terminal-prompt">{visibleText.slice(0, promptEnd)}</span>
                      {visibleText.slice(promptEnd)}
                    </>
                  ) : visibleText}
                  {index === activeLineIndex && <span className="not-found-cursor">▌</span>}
                </li>
              );
            })}
          </ul>
          <p className="not-found-terminal-disclaimer">
            {t("Simulation décorative uniquement — aucune tentative n'est détectée.")}
          </p>
        </section>

        <nav className="not-found-actions" aria-label={t("Navigation de la page introuvable")}>
          <Link className="btn btn--primary" to="/">
            <FiHome aria-hidden="true" />
            {t("Retour à l'accueil")}
          </Link>
          <button
            className="btn btn--outline"
            type="button"
            onClick={() => navigate(-1)}
            disabled={!canGoBack}
          >
            <FiArrowLeft aria-hidden="true" />
            {t("Page précédente")}
          </button>
        </nav>
      </article>
    </main>
  );
}
