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
    client.from("portfolio_projects").select("categories, category_label"),
    client.from("portfolio_skills").select("title, level"),
    client.from("portfolio_journey").select("organization").eq("entry_type", "education"),
    client.from("portfolio_certifications").select("issuer"),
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
