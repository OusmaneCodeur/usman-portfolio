import { CV_MAX_FILE_SIZE, validatePortfolioCVFile } from "./cvService";

function makePdfFile(overrides = {}) {
  return {
    name: "resume.pdf",
    type: "application/pdf",
    size: 1024,
    slice: () => ({ text: async () => "%PDF-1.7" }),
    ...overrides,
  };
}

describe("validatePortfolioCVFile", () => {
  test("accepts a PDF with the allowed MIME type and extension", async () => {
    await expect(validatePortfolioCVFile(makePdfFile())).resolves.toBeUndefined();
  });

  test("rejects a file that exceeds the size limit", async () => {
    await expect(validatePortfolioCVFile(makePdfFile({ size: CV_MAX_FILE_SIZE + 1 })))
      .rejects.toThrow("Le fichier PDF ne doit pas dépasser 10 Mo.");
  });

  test("rejects files that do not have a PDF extension and MIME type", async () => {
    await expect(validatePortfolioCVFile(makePdfFile({ name: "resume.txt" })))
      .rejects.toThrow("Le fichier doit avoir l’extension PDF.");
    await expect(validatePortfolioCVFile(makePdfFile({ type: "text/plain" })))
      .rejects.toThrow("Le type MIME du fichier doit être application/pdf.");
  });

  test("rejects an invalid PDF signature", async () => {
    await expect(validatePortfolioCVFile(makePdfFile({
      slice: () => ({ text: async () => "not a pdf" }),
    }))).rejects.toThrow("Le contenu du fichier n’est pas un PDF valide.");
  });
});
