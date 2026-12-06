import { useEffect, useRef, useState } from "react";
import Navbar from "./components/Navbar";
import Footer from "./components/Footer";
import Hero from "./sections/Hero";
import About from "./sections/About";
import Skills from "./sections/Skills";
import Projects from "./sections/Projects";
import Education from "./sections/Education";
import Languages from "./sections/Languages";
import Contact from "./sections/Contact";
import Certifications from "./sections/Certifications";
import Resources from "./sections/Resources";
import useReveal from "./hooks/useReveal";
import { BrowserRouter, Route, Routes } from "react-router-dom";
import { AuthProvider } from "./auth/AuthContext";
import AdminLayout from "./admin/AdminLayout";
import RequireAdmin from "./admin/RequireAdmin";
import NotFoundPage from "./components/NotFoundPage";
import { PortfolioDataProvider, usePortfolioData } from "./context/PortfolioDataContext";
import { trackPortfolioEvent } from "./lib/analytics";
import "./styles/admin.css";
import { LanguageProvider, useLanguage } from "./i18n/LanguageContext";

function PortfolioContent({ theme, onToggleTheme }) {
  const { loading, error, settings, certifications, resources } = usePortfolioData();
  const { t } = useLanguage();
  const pageViewTracked = useRef(false);

  useReveal(`${certifications.length}:${resources.length}`);

  useEffect(() => {
    if (!pageViewTracked.current) {
      pageViewTracked.current = true;
      trackPortfolioEvent("page_view", window.location.pathname || "/")
        .catch((error) => console.warn("Portfolio analytics page_view could not be saved:", error.message));
    }

    const onClick = (event) => {
      const target = event.target instanceof Element
        ? event.target.closest("[data-analytics-key]")
        : null;
      if (!target) return;
      trackPortfolioEvent("click", window.location.pathname || "/", target.dataset.analyticsKey)
        .catch((error) => console.warn("Portfolio analytics click could not be saved:", error.message));
    };
    document.addEventListener("click", onClick);
    return () => document.removeEventListener("click", onClick);
  }, []);

  if (settings?.maintenanceEnabled) {
    return (
      <main className="maintenance-page">
        <span className="eyebrow">{t("Maintenance")}</span>
        <h1>{t("Portfolio temporairement indisponible")}</h1>
        <p>{settings.maintenanceMessage}</p>
      </main>
    );
  }

  return (
    <>
      <a href="#accueil" className="skip-link">{t("Aller au contenu")}</a>
      {loading && <p className="portfolio-data-notice" role="status">{t("Chargement des informations du portfolio…")}</p>}
      {error && <p className="portfolio-data-notice" role="alert">{t("Certaines informations ne sont pas à jour. Les données locales sont affichées en secours.")}</p>}
      <Navbar theme={theme} onToggleTheme={onToggleTheme} />
      <main>
        <Hero />
        <About />
        <Skills />
        <Projects />
        <Education />
        <Certifications />
        <Resources />
        <Languages />
        <Contact />
      </main>
      <Footer />
    </>
  );
}

function PortfolioPage({ theme, onToggleTheme }) {
  return (
    <PortfolioDataProvider>
      <PortfolioContent theme={theme} onToggleTheme={onToggleTheme} />
    </PortfolioDataProvider>
  );
}

export default function App() {
  const [theme, setTheme] = useState(() => {
    try {
      return window.localStorage.getItem("theme") === "dark" ? "dark" : "light";
    } catch {
      return "light";
    }
  });

  useEffect(() => {
    document.documentElement.setAttribute("data-theme", theme);
    try {
      window.localStorage.setItem("theme", theme);
    } catch (error) {
      console.warn("Could not persist the selected theme:", error);
    }
  }, [theme]);

  const toggleTheme = () => setTheme((current) => (current === "light" ? "dark" : "light"));

  return (
    <LanguageProvider>
      <BrowserRouter future={{ v7_startTransition: true, v7_relativeSplatPath: true }}>
        <AuthProvider>
          <Routes>
            <Route path="/" element={<PortfolioPage theme={theme} onToggleTheme={toggleTheme} />} />
            <Route path="/usmangeek866" element={<RequireAdmin theme={theme} onToggleTheme={toggleTheme} />}>
              <Route index element={<AdminLayout theme={theme} onToggleTheme={toggleTheme} />} />
            </Route>
            <Route path="/admin" element={<NotFoundPage />} />
            <Route path="/admin/*" element={<NotFoundPage />} />
            <Route path="*" element={<NotFoundPage />} />
          </Routes>
        </AuthProvider>
      </BrowserRouter>
    </LanguageProvider>
  );
}
