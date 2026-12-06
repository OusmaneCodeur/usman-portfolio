import { draftFromRecord, recordFromDraft } from "./adminFormData";

test("formats existing profile lists as ordinary text and preserves their display metadata", () => {
  const config = {
    table: "portfolio_profile",
    fields: [
      { key: "hero_intro" },
      { key: "about_paragraphs", type: "paragraphs" },
      { key: "about_facts", type: "facts" },
      { key: "languages", type: "languages" },
      { key: "qualities", type: "qualities" },
    ],
  };
  const existing = {
    hero_intro: "Introduction",
    about_paragraphs: ["Premier paragraphe.", "Deuxième paragraphe."],
    about_facts: [{ label: "Spécialité", value: "Développement Web", icon_key: "code" }],
    languages: [{ name: "Français", level: "Courant", note: "conservée" }],
    qualities: [{ label: "Créativité", icon_key: "star" }],
  };

  const draft = draftFromRecord(config, existing);
  expect(draft.about_paragraphs).toBe("Premier paragraphe.\n\nDeuxième paragraphe.");
  expect(draft.about_facts).toBe("Spécialité | Développement Web");
  expect(draft.languages).toBe("Français | Courant");
  expect(draft.qualities).toBe("Créativité");
  expect(draft.about_facts).not.toContain("{");

  draft.about_facts = "Spécialité | Développement logiciel";
  draft.languages = "Français | Professionnel";
  draft.qualities = "Créativité\nOrganisation";
  const record = recordFromDraft(config, draft, {}, existing);

  expect(record.about_facts).toEqual([
    { label: "Spécialité", value: "Développement logiciel", icon_key: "code" },
  ]);
  expect(record.languages).toEqual([
    { name: "Français", level: "Professionnel", note: "conservée" },
  ]);
  expect(record.qualities).toEqual([
    { label: "Créativité", icon_key: "star" },
    { label: "Organisation", icon_key: "star" },
  ]);
  expect(record.presentation).toBe("Introduction\n\nPremier paragraphe.\n\nDeuxième paragraphe.");
});

test("converts project text lists and method steps to the existing database shapes", () => {
  const config = {
    table: "portfolio_projects",
    fields: [
      { key: "technologies", type: "array" },
      { key: "features", type: "lines" },
      { key: "contribution", type: "lines" },
      { key: "method", type: "steps" },
    ],
  };
  const existing = {
    technologies: ["React", "JavaScript"],
    features: ["Création de contenu"],
    contribution: ["Conception initiale"],
    method: [["Empathie", "Comprendre les utilisateurs."]],
  };

  const draft = draftFromRecord(config, existing);
  expect(draft.technologies).toBe("React, JavaScript");
  expect(draft.method).toBe("Empathie | Comprendre les utilisateurs.");

  draft.technologies = "React, JavaScript, Tailwind CSS";
  draft.features = "Créer une interface\nTester les parcours";
  draft.contribution = "Conception\nDéveloppement";
  draft.method = "Empathie | Comprendre les utilisateurs.\nTest | Recueillir les retours.";
  expect(recordFromDraft(config, draft, {}, existing)).toEqual({
    technologies: ["React", "JavaScript", "Tailwind CSS"],
    features: ["Créer une interface", "Tester les parcours"],
    contribution: ["Conception", "Développement"],
    method: [["Empathie", "Comprendre les utilisateurs."], ["Test", "Recueillir les retours."]],
  });
});
