import { supabase } from "./supabase";

const publicBase = process.env.PUBLIC_URL || "";

export function getPortfolioAssetUrl(path, bucket = "portfolio-public") {
  if (!path) return "";
  if (/^(https?:|data:|blob:)/i.test(path)) return path;
  if (path.startsWith("/")) return `${publicBase}${path}`;
  if (!supabase) return `${publicBase}/${path}`;
  return supabase.storage.from(bucket).getPublicUrl(path).data.publicUrl;
}
