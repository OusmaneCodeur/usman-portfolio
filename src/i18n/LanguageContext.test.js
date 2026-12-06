import { localizeRecord } from "./LanguageContext";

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
