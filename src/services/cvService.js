import { supabase } from "../lib/supabase";

export const CV_STORAGE_BUCKET = "cv-files";
export const CV_MAX_FILE_SIZE = 10 * 1024 * 1024;
const CV_COLUMNS = "id, file_path, file_name, updated_at, updated_by";

function getClient() {
  if (!supabase) {
    throw new Error("Impossible de charger le CV. Vérifie la configuration Supabase et les politiques.");
  }
  return supabase;
}

export async function validatePortfolioCVFile(file) {
  if (!file) throw new Error("Sélectionne un fichier PDF.");
  if (!/\.pdf$/i.test(file.name || "")) throw new Error("Le fichier doit avoir l’extension PDF.");
  if (file.type !== "application/pdf") throw new Error("Le type MIME du fichier doit être application/pdf.");
  if (file.size <= 0 || file.size > CV_MAX_FILE_SIZE) {
    throw new Error("Le fichier PDF ne doit pas dépasser 10 Mo.");
  }
  let header;
  try {
    header = await file.slice(0, 1024).text();
  } catch {
    throw new Error("Le contenu du fichier n’est pas un PDF valide.");
  }
  if (!/%PDF-\d\.\d/.test(header)) throw new Error("Le contenu du fichier n’est pas un PDF valide.");
}

export async function getAdminPortfolioCV() {
  const { data, error } = await getClient()
    .from("portfolio_cv")
    .select(CV_COLUMNS)
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;
  return data;
}

export function getPortfolioCVUrl(record, download = false) {
  if (!record?.file_path || !supabase) return "";
  const { data } = supabase.storage
    .from(CV_STORAGE_BUCKET)
    .getPublicUrl(record.file_path, download ? { download: record.file_name || true } : undefined);
  return data.publicUrl;
}

async function removeCVFile(path) {
  if (!path) return null;
  const { error } = await getClient().storage.from(CV_STORAGE_BUCKET).remove([path]);
  return error;
}

export async function replacePortfolioCV(file, userId) {
  await validatePortfolioCVFile(file);
  const client = getClient();
  let previous;
  try {
    previous = await getAdminPortfolioCV();
  } catch (readError) {
    console.error("Existing CV record could not be loaded before replacement:", readError);
    throw new Error("Impossible de charger le CV. Vérifie la configuration Supabase et les politiques.");
  }
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-") || "cv.pdf";
  const uniqueId = typeof crypto !== "undefined" && crypto.randomUUID
    ? crypto.randomUUID()
    : `${Date.now()}-${Math.random().toString(36).slice(2)}`;
  const path = `cv/${uniqueId}-${safeName}`;
  const { data: uploaded, error: uploadError } = await client.storage
    .from(CV_STORAGE_BUCKET)
    .upload(path, file, {
      cacheControl: "3600",
      contentType: "application/pdf",
      upsert: false,
    });
  if (uploadError || !uploaded?.path) {
    console.error("CV upload failed:", uploadError);
    throw new Error("L’importation du CV a échoué. Le document actuel est conservé.");
  }

  const nextRecord = {
    id: 1,
    file_path: uploaded.path,
    file_name: file.name,
    updated_at: new Date().toISOString(),
    updated_by: userId,
  };
  const { error: saveError } = await client
    .from("portfolio_cv")
    .upsert(nextRecord, { onConflict: "id" });

  if (saveError) {
    console.error("CV database update failed:", saveError);
    let current;
    try {
      current = await getAdminPortfolioCV();
    } catch (readError) {
      console.error("Could not verify the CV record after an update error:", readError);
      throw new Error("L’enregistrement du CV n’a pas pu être confirmé. Le CV précédent est conservé ; vérifie Supabase avant de réessayer.");
    }
    if (current?.file_path !== uploaded.path) {
      const cleanupError = await removeCVFile(uploaded.path);
      if (cleanupError) {
        console.error("Uncommitted CV upload cleanup failed:", cleanupError);
        throw new Error("L’enregistrement du CV a échoué et le fichier temporaire n’a pas pu être supprimé.");
      }
      throw new Error("L’enregistrement du CV a échoué. Le document actuel est conservé.");
    }
  }

  let savedRecord;
  try {
    savedRecord = await getAdminPortfolioCV();
  } catch (readError) {
    console.error("CV saved but could not be reloaded:", readError);
    throw new Error("Le CV a été enregistré, mais son actualisation a échoué. Recharge la page.");
  }
  if (!savedRecord || savedRecord.file_path !== uploaded.path) {
    const cleanupError = await removeCVFile(uploaded.path);
    if (cleanupError) {
      console.error("Superseded CV upload cleanup failed:", cleanupError);
      throw new Error("Le CV a été remplacé par une autre mise à jour et le fichier temporaire n’a pas pu être supprimé.");
    }
    throw new Error("Le CV a été remplacé par une autre mise à jour. Actualise la page.");
  }

  let warning = "";
  if (previous?.file_path && previous.file_path !== savedRecord?.file_path) {
    const cleanupError = await removeCVFile(previous.file_path);
    if (cleanupError) {
      console.error("Previous CV cleanup failed:", cleanupError);
      warning = "Le nouveau CV est publié, mais l’ancien fichier n’a pas pu être supprimé.";
    }
  }
  return { record: savedRecord, warning };
}

export async function deletePortfolioCV() {
  const client = getClient();
  let current;
  try {
    current = await getAdminPortfolioCV();
  } catch (readError) {
    console.error("CV record could not be loaded before deletion:", readError);
    throw new Error("Impossible de charger le CV. Vérifie la configuration Supabase et les politiques.");
  }
  if (!current) return { warning: "" };

  const { data: deleted, error } = await client
    .from("portfolio_cv")
    .delete()
    .eq("id", 1)
    .eq("file_path", current.file_path)
    .select("id")
    .maybeSingle();
  if (error) {
    console.error("CV database deletion failed:", error);
    throw new Error("La suppression du CV a échoué.");
  }
  if (!deleted) throw new Error("Le CV a été remplacé par une autre mise à jour. Actualise la page.");
  const cleanupError = await removeCVFile(current.file_path);
  if (cleanupError) {
    console.error("Deleted CV file cleanup failed:", cleanupError);
    return { warning: "La référence du CV a été supprimée, mais le fichier Storage n’a pas pu être supprimé." };
  }
  return { warning: "" };
}
