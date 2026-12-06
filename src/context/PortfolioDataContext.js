import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { FiCode, FiFileText, FiLayers, FiPenTool, FiTrendingUp, FiUsers, FiVideo, FiZap } from "react-icons/fi";
import profileFallback from "../data/profile";
import projectsFallback from "../data/projects";
import skillsFallback from "../data/skills";
import educationFallback from "../data/education";
import { aboutFacts, aboutParagraphs, heroIntro, languages, qualities } from "../data/profileContent";
import { getPortfolioAssetUrl } from "../lib/portfolioAssets";
import { supabase, supabaseConfigurationError } from "../lib/supabase";
import { getPortfolioCVUrl } from "../services/cvService";
import { localizeRecord, useLanguage } from "../i18n/LanguageContext";

const skillIcons = {
  code: FiCode,
  "pen-tool": FiPenTool,
  "trending-up": FiTrendingUp,
  users: FiUsers,
  layers: FiLayers,
  "file-text": FiFileText,
  video: FiVideo,
};

const fallbackData = {
  profile: {
    ...profileFallback,
    heroIntro,
    aboutParagraphs,
    aboutFacts,
    languages,
    qualities,
  },
  projects: projectsFallback,
  skills: skillsFallback,
  journey: educationFallback,
  certifications: [],
  resources: [],
  settings: null,
};

const publicTables = [
  "portfolio_profile",
  "portfolio_projects",
  "portfolio_skills",
  "portfolio_journey",
  "portfolio_certifications",
  "portfolio_resources",
  "portfolio_settings",
];

function mapProfile(row) {
  return {
    ...profileFallback,
    name: row.full_name,
    role: row.professional_title,
    email: row.email || "",
    phone: row.phone || "",
    location: row.location || "",
    github: row.github_url || "",
    linkedin: row.linkedin_url || "",
    photo: row.avatar_path ? getPortfolioAssetUrl(row.avatar_path) : profileFallback.photo,
    heroIntro: row.hero_intro ?? heroIntro,
    aboutParagraphs: Array.isArray(row.about_paragraphs) ? row.about_paragraphs : aboutParagraphs,
    aboutFacts: Array.isArray(row.about_facts) ? row.about_facts : aboutFacts,
    languages: Array.isArray(row.languages) ? row.languages : languages,
    qualities: Array.isArray(row.qualities) ? row.qualities : qualities,
  };
}

function mapProject(row) {
  return {
    id: row.slug,
    title: row.title,
    categories: row.categories || [],
    categoryLabel: row.category_label || "",
    image: getPortfolioAssetUrl(row.image_path),
    imagePosition: row.image_position || "center",
    description: row.description || "",
    details: row.details || "",
    features: Array.isArray(row.features) ? row.features : [],
    method: Array.isArray(row.method) ? row.method : [],
    contribution: row.contribution || [],
    tech: row.technologies || [],
    links: {
      demo: row.demo_url || "",
      figma: row.figma_url || "",
      github: row.github_url || "",
    },
  };
}

function mapSkill(row) {
  return {
    id: row.id,
    category: row.category,
    title: row.title,
    description: row.description || "",
    icon: skillIcons[row.icon_key] || FiZap,
    tools: row.tools || [],
  };
}

function mapJourney(row) {
  return {
    id: row.id,
    title: row.title,
    school: row.organization || "",
    period: row.period_label || "",
    place: row.location || "",
    description: row.description || "",
  };
}

function mapCertification(row) {
  return {
    id: row.id,
    title: row.title,
    issuer: row.issuer || "",
    issuedOn: row.issued_on || "",
    verificationUrl: row.verification_url || "",
    assetUrl: row.asset_path ? getPortfolioAssetUrl(row.asset_path) : "",
    description: row.description || "",
  };
}

function mapResource(row) {
  const url = row.external_url || (row.storage_path
    ? getPortfolioAssetUrl(row.storage_path, row.visibility === "public" ? "portfolio-public" : "portfolio-private")
    : "");
  return {
    id: row.id,
    title: row.title,
    description: row.description || "",
    category: row.category || "",
    module: row.module || "",
    skill: row.skill || "",
    resourceType: row.resource_type,
    url,
  };
}

function mapSettings(row) {
  return {
    maintenanceEnabled: row.maintenance_enabled,
    maintenanceMessage: row.maintenance_message,
    professionalStatus: row.professional_status,
    professionalStatusVisible: row.professional_status_visible,
    professionalStatusLabel: row.professional_status_label || "",
    contentSources: row.content_sources || {},
  };
}

const PortfolioDataContext = createContext(null);

export function PortfolioDataProvider({ children }) {
  const { language } = useLanguage();
  const [rows, setRows] = useState({
    profile: null,
    cv: null,
    projects: null,
    skills: null,
    journey: null,
    certifications: null,
    resources: null,
    settings: null,
  });
  const [loading, setLoading] = useState(Boolean(supabase));
  const [error, setError] = useState("");
  const [cvError, setCvError] = useState("");
  const [cvLoading, setCvLoading] = useState(Boolean(supabase));
  const [cvRealtimeEnabled, setCvRealtimeEnabled] = useState(false);
  const refreshSequence = useRef(0);

  const refresh = useCallback(async (active, initial = false) => {
    const sequence = ++refreshSequence.current;
    const isCurrent = () => active && sequence === refreshSequence.current;
    if (!supabase) {
      if (isCurrent()) {
        setError(supabaseConfigurationError);
        setCvError("Impossible de charger le CV pour le moment.");
        setCvLoading(false);
        setLoading(false);
      }
      return;
    }

    if (initial && active) setLoading(true);
    const errors = [];
    let sourceFlags = {};
    let settingsReady = false;
    const resolvedLists = {};
    const applyEmptyLists = () => {
      Object.entries(resolvedLists).forEach(([key, rows]) => {
        if (rows.length) return;
        setRows((current) => ({
          ...current,
          [key]: sourceFlags[key] === true ? [] : null,
        }));
      });
    };
    const listRequests = [
      ["projects", supabase.from("portfolio_projects").select("*").eq("is_published", true).order("display_order")],
      ["skills", supabase.from("portfolio_skills").select("*").eq("is_published", true).order("display_order")],
      ["journey", supabase.from("portfolio_journey").select("*").eq("is_published", true).order("display_order")],
      ["certifications", supabase.from("portfolio_certifications").select("*").eq("is_published", true).order("display_order")],
      ["resources", supabase.from("portfolio_resources").select("*").eq("is_published", true).eq("visibility", "public").order("display_order")],
    ];
    const settingsRequest = (async () => {
      try {
        const { data: row, error: requestError } = await supabase
          .from("portfolio_settings")
          .select("*")
          .eq("id", 1)
          .maybeSingle();
        if (!isCurrent()) return;
        if (requestError) {
          errors.push(`settings: ${requestError.message}`);
        } else if (row) {
          sourceFlags = row.content_sources || {};
          setRows((current) => ({ ...current, settings: row }));
        }
      } catch (loadError) {
        if (isCurrent()) errors.push(`settings: ${loadError.message || "chargement impossible"}`);
      }
      if (!isCurrent()) return;
      settingsReady = true;
      applyEmptyLists();
    })();
    const contentRequests = [
      (async () => {
        setCvLoading(true);
        try {
          const { data: row, error: requestError } = await supabase
            .from("portfolio_cv")
            .select("id, file_path, file_name, updated_at")
            .eq("id", 1)
            .maybeSingle();
          if (!isCurrent()) return;
          if (requestError) {
            console.warn("Portfolio CV could not be loaded:", requestError);
            setCvError("Impossible de charger le CV pour le moment.");
            setCvRealtimeEnabled(false);
          } else {
            setRows((current) => ({ ...current, cv: row || null }));
            setCvError("");
            setCvRealtimeEnabled(true);
          }
        } catch (loadError) {
          if (isCurrent()) {
            console.warn("Portfolio CV could not be loaded:", loadError);
            setCvError("Impossible de charger le CV pour le moment.");
            setCvRealtimeEnabled(false);
          }
        } finally {
          if (isCurrent()) setCvLoading(false);
        }
      })(),
      (async () => {
        try {
          const { data: row, error: requestError } = await supabase
            .from("portfolio_profile")
            .select("*")
            .eq("id", 1)
            .eq("is_published", true)
            .maybeSingle();
          if (!isCurrent()) return;
          if (requestError) errors.push(`profile: ${requestError.message}`);
          else if (row) setRows((current) => ({ ...current, profile: row }));
        } catch (loadError) {
          if (isCurrent()) errors.push(`profile: ${loadError.message || "chargement impossible"}`);
        }
      })(),
      ...listRequests.map(async ([key, request]) => {
        try {
          const { data: rows, error: requestError } = await request;
          if (!isCurrent()) return;
          if (requestError) {
            errors.push(`${key}: ${requestError.message}`);
            return;
          }
          const result = rows || [];
          resolvedLists[key] = result;
          setRows((current) => ({ ...current, [key]: result }));
          if (!result.length && settingsReady) {
            applyEmptyLists();
          }
        } catch (loadError) {
          if (isCurrent()) errors.push(`${key}: ${loadError.message || "chargement impossible"}`);
        }
      }),
    ];

    await Promise.all([settingsRequest, ...contentRequests]);
    if (!isCurrent()) return;
    if (errors.length) console.warn("Portfolio content could not be fully loaded:", errors);
    setError(errors.length ? "Certaines données Supabase n'ont pas pu être chargées." : "");
    setLoading(false);
  }, []);

  useEffect(() => {
    let active = true;
    let refreshTimer;
    refresh(active, true);

    if (!supabase) return () => { active = false; };

    const channel = supabase.channel("portfolio-public-content");
    publicTables.forEach((table) => {
      channel.on("postgres_changes", { event: "*", schema: "public", table }, () => {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => refresh(active), 150);
      });
    });
    channel.subscribe((status) => {
      if (!active) return;
      if (status === "CHANNEL_ERROR" || status === "TIMED_OUT") {
        setError((current) => current || "La synchronisation temps réel est indisponible ; recharge les données en actualisant la page.");
      }
    });

    return () => {
      active = false;
      clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [refresh]);

  useEffect(() => {
    if (!supabase || !cvRealtimeEnabled) return undefined;
    let active = true;
    let refreshTimer;
    const channel = supabase
      .channel("portfolio-cv-public-content")
      .on("postgres_changes", { event: "*", schema: "public", table: "portfolio_cv" }, () => {
        clearTimeout(refreshTimer);
        refreshTimer = setTimeout(() => refresh(active), 150);
      })
      .subscribe((status) => {
        if (active && (status === "CHANNEL_ERROR" || status === "TIMED_OUT")) {
          setCvError("La synchronisation du CV en temps réel est indisponible. Recharge la page.");
        }
      });

    return () => {
      active = false;
      clearTimeout(refreshTimer);
      supabase.removeChannel(channel);
    };
  }, [cvRealtimeEnabled, refresh]);

  const localizedFallback = useMemo(
    () => localizeRecord(fallbackData, language, Object.keys(fallbackData)),
    [language]
  );
  const value = useMemo(() => {
    const list = (key, mapper) => rows[key] === null
      ? localizedFallback[key]
      : rows[key].map((row) => mapper(localizeRecord(row, language, Object.keys(row))));
    return {
      profile: rows.profile
        ? mapProfile(localizeRecord(rows.profile, language, Object.keys(rows.profile)))
        : localizedFallback.profile,
      cv: rows.cv
        ? {
          ...rows.cv,
          url: getPortfolioCVUrl(rows.cv),
          downloadUrl: getPortfolioCVUrl(rows.cv, true),
        }
        : null,
      cvLoading,
      cvError,
      projects: list("projects", mapProject),
      skills: list("skills", mapSkill),
      journey: list("journey", mapJourney),
      certifications: list("certifications", mapCertification),
      resources: list("resources", mapResource),
      settings: rows.settings
        ? mapSettings(localizeRecord(rows.settings, language, Object.keys(rows.settings)))
        : null,
      loading,
      error,
    };
  }, [cvError, cvLoading, error, language, loading, localizedFallback, rows]);
  return <PortfolioDataContext.Provider value={value}>{children}</PortfolioDataContext.Provider>;
}

export function usePortfolioData() {
  const context = useContext(PortfolioDataContext);
  if (!context) throw new Error("usePortfolioData doit être utilisé dans PortfolioDataProvider.");
  return context;
}
