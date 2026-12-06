function linesFromText(value) {
  return String(value || "")
    .split(/\r?\n/)
    .map((line) => line.trim())
    .filter(Boolean);
}

function splitPair(line) {
  const separator = line.indexOf("|");
  if (separator < 0) return [line.trim(), ""];
  return [line.slice(0, separator).trim(), line.slice(separator + 1).trim()];
}

function findPriorItem(items, key, value, index) {
  const normalized = value.toLocaleLowerCase();
  return items.find((item) => String(item?.[key] || "").toLocaleLowerCase() === normalized)
    || items[index]
    || {};
}

export function draftFromRecord(config, record) {
  const draft = {};
  config.fields.forEach((field) => {
    const value = record?.[field.key];
    if (field.type === "array" || field.type === "lines") {
      draft[field.key] = Array.isArray(value) ? value.join(field.type === "lines" ? "\n" : ", ") : "";
    } else if (field.type === "paragraphs") {
      draft[field.key] = Array.isArray(value) ? value.join("\n\n") : "";
    } else if (field.type === "facts") {
      draft[field.key] = Array.isArray(value)
        ? value.map((fact) => `${fact.label || ""} | ${fact.value || ""}`).join("\n")
        : "";
    } else if (field.type === "languages") {
      draft[field.key] = Array.isArray(value)
        ? value.map((language) => `${language.name || ""} | ${language.level || ""}`).join("\n")
        : "";
    } else if (field.type === "qualities") {
      draft[field.key] = Array.isArray(value) ? value.map((quality) => quality.label || "").join("\n") : "";
    } else if (field.type === "steps") {
      draft[field.key] = Array.isArray(value)
        ? value.map((step) => {
          const [title, description] = Array.isArray(step) ? step : [step, ""];
          return `${title || ""} | ${description || ""}`;
        }).join("\n")
        : "";
    } else if (field.type === "checkbox") {
      draft[field.key] = Boolean(value ?? field.defaultValue);
    } else {
      draft[field.key] = value ?? field.defaultValue ?? "";
    }
  });
  return draft;
}

export function recordFromDraft(config, draft, files, existingRecord, includeMetadata = true) {
  const record = {};
  config.fields.forEach((field) => {
    const value = draft[field.key];
    if (field.type === "array") {
      record[field.key] = String(value || "").split(",").map((item) => item.trim()).filter(Boolean);
    } else if (field.type === "lines") {
      record[field.key] = linesFromText(value);
    } else if (field.type === "paragraphs") {
      record[field.key] = String(value || "").split(/\r?\n\s*\r?\n/).map((item) => item.trim()).filter(Boolean);
    } else if (field.type === "facts") {
      const current = Array.isArray(existingRecord?.[field.key]) ? existingRecord[field.key] : [];
      record[field.key] = linesFromText(value).map((line, index) => {
        const [label, factValue] = splitPair(line);
        const prior = findPriorItem(current, "label", label, index);
        return { ...prior, label, value: factValue, icon_key: prior.icon_key || "target" };
      });
    } else if (field.type === "languages") {
      const current = Array.isArray(existingRecord?.[field.key]) ? existingRecord[field.key] : [];
      record[field.key] = linesFromText(value).map((line, index) => {
        const [name, level] = splitPair(line);
        const prior = findPriorItem(current, "name", name, index);
        return { ...prior, name, level };
      });
    } else if (field.type === "qualities") {
      const current = Array.isArray(existingRecord?.[field.key]) ? existingRecord[field.key] : [];
      record[field.key] = linesFromText(value).map((label, index) => {
        const prior = findPriorItem(current, "label", label, index);
        return { ...prior, label, icon_key: prior.icon_key || "star" };
      });
    } else if (field.type === "steps") {
      record[field.key] = linesFromText(value).map(splitPair).filter(([title]) => title);
    } else if (field.type === "checkbox") {
      record[field.key] = Boolean(value);
    } else if (field.type === "number") {
      record[field.key] = value === "" && field.nullable ? null : Number(value || 0);
      if (record[field.key] !== null && !Number.isFinite(record[field.key])) {
        throw new Error(`${field.label} doit être un nombre valide.`);
      }
    } else if (field.type === "date") {
      record[field.key] = value || null;
    } else {
      record[field.key] = field.nullable && !String(value || "").trim() ? null : String(value || "").trim();
    }
    if (files[field.key]) record[field.key] = null;
  });

  if (includeMetadata && config.table === "portfolio_profile") {
    record.id = 1;
    record.presentation = [
      draft.hero_intro,
      ...record.about_paragraphs,
    ].filter(Boolean).join("\n\n");
  }
  if (includeMetadata && config.table === "portfolio_settings") record.id = 1;
  if (includeMetadata && config.table === "portfolio_resources") {
    const hasExternal = Boolean(record.external_url);
    const hasFile = Boolean(record.storage_path || files.storage_path);
    if (hasExternal === hasFile) {
      throw new Error("Choisis un seul type de ressource : un lien externe ou un fichier.");
    }
  }
  return record;
}
