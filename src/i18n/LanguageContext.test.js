import { createElement } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { LanguageProvider, localizeRecord, useLanguage } from "./LanguageContext";

function PersonalizedConfirmation() {
  const { t } = useLanguage();
  return createElement(
    "p",
    null,
    t(
      "Merci {{name}} pour votre message ! Votre demande a bien été reçue. Nous vous répondrons dans les plus brefs délais.",
      { name: "Awa Ndiaye" }
    )
  );
}

test("uses a saved English value when one is available", () => {
  const row = {
    title: "Titre français",
    translations: {
      fr: { title: "Titre français" },
      en: { title: "English title" },
    },
  };

  expect(localizeRecord(row, "en", ["title"]).title).toBe("English title");
});

test("keeps the French database value when its English translation is missing", () => {
  const row = {
    title: "Titre français",
    translations: { fr: { title: "Titre français" }, en: {} },
  };

  expect(localizeRecord(row, "en", ["title"]).title).toBe("Titre français");
});

test("uses centralized translations for known database values without saved translations", () => {
  const row = { id: 1, title: "Compétences" };

  expect(localizeRecord(row, "en", ["title"]).title).toBe("Skills");
});

test("uses centralized translations for local fallback content", () => {
  expect(localizeRecord({ title: "Compétences" }, "en", ["title"]).title).toBe("Skills");
});

test("translates and interpolates the personalized confirmation in English", () => {
  const previousLanguage = window.localStorage.getItem("portfolio-language");
  window.localStorage.setItem("portfolio-language", "en");

  try {
    const markup = renderToStaticMarkup(
      createElement(LanguageProvider, null, createElement(PersonalizedConfirmation))
    );

    expect(markup).toContain(
      "Thank you, Awa Ndiaye, for your message! We have received your request. We will respond as soon as possible."
    );
  } finally {
    if (previousLanguage === null) window.localStorage.removeItem("portfolio-language");
    else window.localStorage.setItem("portfolio-language", previousLanguage);
  }
});
