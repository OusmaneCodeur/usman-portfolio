import { createClient } from "@supabase/supabase-js";

const supabaseUrl = (process.env.REACT_APP_SUPABASE_URL || "").trim();
const supabasePublishableKey = (process.env.REACT_APP_SUPABASE_PUBLISHABLE_KEY || "").trim();

let validSupabaseUrl = false;
if (supabaseUrl) {
  try {
    const parsedUrl = new URL(supabaseUrl);
    validSupabaseUrl =
      parsedUrl.protocol === "https:" ||
      (parsedUrl.protocol === "http:" &&
        ["localhost", "127.0.0.1"].includes(parsedUrl.hostname));
  } catch (error) {
    validSupabaseUrl = false;
  }
}

export const supabaseConfigurationError = !supabaseUrl || !supabasePublishableKey
  ? "Supabase n'est pas configuré. Ajoutez REACT_APP_SUPABASE_URL et REACT_APP_SUPABASE_PUBLISHABLE_KEY au fichier .env, puis redémarrez l'application."
  : !validSupabaseUrl
    ? "L'URL Supabase est invalide. Vérifiez REACT_APP_SUPABASE_URL dans le fichier .env."
    : "";

export const supabase = supabaseConfigurationError
  ? null
  : createClient(supabaseUrl, supabasePublishableKey);
