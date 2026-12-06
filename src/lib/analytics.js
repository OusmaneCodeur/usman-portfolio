import { supabase } from "./supabase";

function createId() {
  if (typeof crypto !== "undefined" && crypto.randomUUID) return crypto.randomUUID();
  const bytes = new Uint8Array(16);
  crypto.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

function getStoredId(storage, key) {
  try {
    let id = storage.getItem(key);
    if (!id) {
      id = createId();
      storage.setItem(key, id);
    }
    return id;
  } catch {
    return createId();
  }
}

export async function trackPortfolioEvent(eventType, pagePath, targetKey = null) {
  if (!supabase) return;
  const visitorId = getStoredId(window.localStorage, "portfolio_visitor_id");
  const sessionId = getStoredId(window.sessionStorage, "portfolio_session_id");
  const { error } = await supabase.from("portfolio_analytics_events").insert({
    event_type: eventType,
    visitor_id: visitorId,
    session_id: sessionId,
    page_path: pagePath || "/",
    target_key: targetKey,
  });
  if (error) throw error;
}
