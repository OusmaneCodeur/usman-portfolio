import { supabase, supabaseConfigurationError } from "../lib/supabase";

function getClient() {
  if (!supabase) throw new Error(supabaseConfigurationError || "Supabase n'est pas configuré.");
  return supabase;
}

export async function listAdminRecords(table, orderColumn = "display_order") {
  const client = getClient();
  let query = client.from(table).select("*");
  if (orderColumn) query = query.order(orderColumn, { ascending: true });
  const { data, error } = await query;
  if (error) throw error;
  return data || [];
}

export async function saveAdminRecord({ table, record, id, singleton = false }) {
  const client = getClient();
  if (singleton) {
    const { data, error } = await client
      .from(table)
      .upsert(record, { onConflict: "id" })
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  if (id) {
    const { data, error } = await client
      .from(table)
      .update(record)
      .eq("id", id)
      .select()
      .single();
    if (error) throw error;
    return data;
  }

  const { data, error } = await client.from(table).insert(record).select().single();
  if (error) throw error;
  return data;
}

export async function enablePublicContentSource(section) {
  const sourceBySection = {
    profile: "profile",
    projects: "projects",
    skills: "skills",
    journey: "journey",
    certifications: "certifications",
    resources: "resources",
  };
  const source = sourceBySection[section];
  if (!source) return;

  const client = getClient();
  const { data, error } = await client
    .from("portfolio_settings")
    .select("content_sources")
    .eq("id", 1)
    .maybeSingle();
  if (error) throw error;

  const contentSources = { ...(data?.content_sources || {}), [source]: true };
  const result = data
    ? await client.from("portfolio_settings").update({ content_sources: contentSources }).eq("id", 1)
    : await client.from("portfolio_settings").insert({ id: 1, content_sources: contentSources });
  if (result.error) throw result.error;
}

export async function deleteAdminRecord(table, id) {
  const { error } = await getClient().from(table).delete().eq("id", id);
  if (error) throw error;
}

export async function uploadPortfolioAsset(file, bucket, folder) {
  const client = getClient();
  const safeName = file.name.replace(/[^a-zA-Z0-9._-]/g, "-");
  const path = `${folder}/${Date.now()}-${safeName}`;
  const { data, error } = await client.storage.from(bucket).upload(path, file, {
    cacheControl: "3600",
    upsert: false,
  });
  if (error) throw error;
  return data.path;
}

export async function getAdminDashboardStats() {
  const { data, error } = await getClient().rpc("portfolio_admin_dashboard_stats");
  if (error) throw error;
  return data;
}

export async function listAdminMessages() {
  const client = getClient();
  const [messageResult, replyResult] = await Promise.all([
    client.from("portfolio_messages").select("*").order("received_at", { ascending: false }),
    client.from("portfolio_message_replies").select("*").order("created_at", { ascending: true }),
  ]);
  if (messageResult.error) throw messageResult.error;
  if (replyResult.error) throw replyResult.error;

  const repliesByMessage = new Map();
  (replyResult.data || []).forEach((reply) => {
    const replies = repliesByMessage.get(reply.message_id) || [];
    replies.push(reply);
    repliesByMessage.set(reply.message_id, replies);
  });

  return (messageResult.data || []).map((message) => ({
    ...message,
    replies: repliesByMessage.get(message.id) || [],
  }));
}

export async function setMessageArchived(id, isArchived) {
  const { error } = await getClient()
    .from("portfolio_messages")
    .update({ is_archived: isArchived })
    .eq("id", id);
  if (error) throw error;
}

export async function deleteAdminMessage(id) {
  const { error } = await getClient().rpc("portfolio_admin_delete_message", {
    message_uuid: id,
  });
  if (error) throw error;
}

export async function sendAdminMessageReply(messageId, body) {
  const { data, error } = await getClient().functions.invoke("send-portfolio-reply", {
    body: { messageId, body },
  });
  if (error) {
    let message = error.message || "L’Edge Function n’a pas pu envoyer la réponse.";
    const response = error.context;
    if (response && typeof response.clone === "function") {
      const payload = await response.clone().json().catch(() => null);
      if (payload?.error) message = payload.error;
    }
    throw new Error(message);
  }
  if (data?.error) throw new Error(data.error);
  if (data?.sent !== true) throw new Error("L’Edge Function n’a pas confirmé l’envoi de l’e-mail.");
  return data;
}

export async function listAnalyticsEvents() {
  const { data, error } = await getClient()
    .from("portfolio_analytics_events")
    .select("id, event_type, visitor_id, session_id, page_path, target_key, created_at")
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data || [];
}

function createAttemptRequestId() {
  const cryptoApi = typeof window !== "undefined" ? window.crypto : null;
  if (cryptoApi?.randomUUID) return cryptoApi.randomUUID();
  if (!cryptoApi?.getRandomValues) {
    throw new Error("Une source aléatoire sécurisée est requise pour identifier la tentative.");
  }
  const bytes = new Uint8Array(16);
  cryptoApi.getRandomValues(bytes);
  bytes[6] = (bytes[6] & 0x0f) | 0x40;
  bytes[8] = (bytes[8] & 0x3f) | 0x80;
  const hex = Array.from(bytes, (byte) => byte.toString(16).padStart(2, "0")).join("");
  return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
}

const ACCESS_ATTEMPT_ID_PATTERN = /^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;

function getAttemptRequestId(route) {
  const storageKey = `admin-access-attempt:${route}`;
  const now = Date.now();
  try {
    const stored = JSON.parse(window.sessionStorage.getItem(storageKey) || "null");
    if (
      typeof stored?.id === "string" &&
      ACCESS_ATTEMPT_ID_PATTERN.test(stored.id) &&
      typeof stored?.createdAt === "number" &&
      now >= stored.createdAt &&
      now - stored.createdAt < 60_000
    ) {
      return stored.id;
    }

    const id = createAttemptRequestId();
    window.sessionStorage.setItem(storageKey, JSON.stringify({ id, createdAt: now }));
    return id;
  } catch {
    return createAttemptRequestId();
  }
}

export async function reportAdminAccessAttempt(route) {
  if (typeof route !== "string") {
    throw new Error("La route de tentative Admin est invalide.");
  }
  const isNotFoundAdminRoute = route === "/admin" || route.startsWith("/admin/");
  const isProtectedAdminRoute = route === "/usmangeek866" || route.startsWith("/usmangeek866/");
  if (!isNotFoundAdminRoute && !isProtectedAdminRoute) {
    throw new Error("La route de tentative Admin est invalide.");
  }

  const { data, error } = await getClient().functions.invoke("log-admin-access-attempt", {
    body: { route, requestId: getAttemptRequestId(route) },
  });
  if (error) throw error;
  if (data?.ok !== true) {
    throw new Error("L’Edge Function n’a pas confirmé le traitement de la tentative.");
  }
  return data;
}

export async function getAdminAccessAttemptSummary({
  startAt,
  endAt,
}) {
  const { data, error } = await getClient().rpc("portfolio_admin_access_attempt_summary", {
    p_start_at: startAt,
    p_end_at: endAt,
  });
  if (error) throw error;
  if (!data) throw new Error("Aucun résumé des tentatives d’accès Admin n’a été retourné.");
  return data;
}

export async function listAdminAccessAttemptPage({
  startAt,
  endAt,
  search,
  pageSize,
  pageOffset,
  sortAscending,
}) {
  const { data, error } = await getClient().rpc("portfolio_admin_access_attempt_page", {
    p_start_at: startAt,
    p_end_at: endAt,
    p_search: search,
    p_page_size: pageSize,
    p_page_offset: pageOffset,
    p_sort_ascending: sortAscending,
  });
  if (error) throw error;
  if (!data) throw new Error("Aucune page de tentatives d’accès Admin n’a été retournée.");
  return data;
}

export async function getAnalyticsSummary(startAt, endAt) {
  const { data, error } = await getClient().rpc("portfolio_admin_analytics_summary", {
    start_at: startAt,
    end_at: endAt,
  });
  if (error) throw error;
  return data;
}

async function listMessagesReceivedBetween(client, startAt, endAt) {
  const rows = [];
  const pageSize = 1000;
  let from = 0;

  while (true) {
    const { data, error } = await client
      .from("portfolio_messages")
      .select("received_at")
      .gte("received_at", startAt)
      .lt("received_at", endAt)
      .order("received_at", { ascending: true })
      .range(from, from + pageSize - 1);
    if (error) throw error;

    rows.push(...(data || []));
    if (!data || data.length < pageSize) return rows;
    from += pageSize;
  }
}

export async function getAnalyticsChartData(startAt, endAt) {
  const client = getClient();
  const [projects, skills, education, certifications, messages] = await Promise.all([
    client.from("portfolio_projects").select("categories, category_label")
      .gte("created_at", startAt).lt("created_at", endAt),
    client.from("portfolio_skills").select("title, level")
      .gte("created_at", startAt).lt("created_at", endAt),
    client.from("portfolio_journey").select("organization")
      .eq("entry_type", "education").gte("created_at", startAt).lt("created_at", endAt),
    client.from("portfolio_certifications").select("issuer")
      .gte("created_at", startAt).lt("created_at", endAt),
    listMessagesReceivedBetween(client, startAt, endAt),
  ]);

  [projects, skills, education, certifications].forEach((result) => {
    if (result.error) throw result.error;
  });

  return {
    projects: projects.data || [],
    skills: skills.data || [],
    education: education.data || [],
    certifications: certifications.data || [],
    messages,
  };
}
