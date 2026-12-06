import { createClient } from "npm:@supabase/supabase-js@2";

const corsHeaders = {
  "Access-Control-Allow-Origin": Deno.env.get("PORTFOLIO_ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function respond(status: number, body: Record<string, unknown>) {
  return new Response(JSON.stringify(body), { status, headers: corsHeaders });
}

Deno.serve(async (request: Request) => {
  if (request.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }
  if (request.method !== "POST") {
    return respond(405, { error: "Méthode non autorisée." });
  }

  const authorization = request.headers.get("Authorization");
  if (!authorization?.startsWith("Bearer ")) {
    return respond(401, { error: "Session Supabase requise." });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const resendApiKey = Deno.env.get("RESEND_API_KEY");
  const from = Deno.env.get("PORTFOLIO_REPLY_FROM");

  if (!supabaseUrl || !anonKey || !serviceRoleKey) {
    return respond(500, { error: "La configuration serveur Supabase de la fonction est incomplète." });
  }
  if (!resendApiKey || !from) {
    return respond(503, { error: "L’envoi e-mail Resend n’est pas encore configuré dans Supabase." });
  }

  let payload: { messageId?: unknown; body?: unknown };
  try {
    payload = await request.json();
  } catch {
    return respond(400, { error: "Corps de requête JSON invalide." });
  }

  const messageId = typeof payload.messageId === "string" ? payload.messageId : "";
  const replyBody = typeof payload.body === "string" ? payload.body.trim() : "";
  if (!/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(messageId)) {
    return respond(400, { error: "Identifiant de message invalide." });
  }
  if (replyBody.length < 1 || replyBody.length > 10000) {
    return respond(400, { error: "La réponse doit contenir entre 1 et 10000 caractères." });
  }

  const accessToken = authorization.slice("Bearer ".length);
  const authClient = createClient(supabaseUrl, anonKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: userData, error: userError } = await authClient.auth.getUser(accessToken);
  if (userError || !userData.user) {
    return respond(401, { error: "La session Supabase est invalide ou expirée." });
  }

  const appMetadata = userData.user.app_metadata ?? {};
  const isAdmin = appMetadata.role === "admin" ||
    (Array.isArray(appMetadata.roles) && appMetadata.roles.includes("admin"));
  if (!isAdmin) {
    return respond(403, { error: "Le rôle Admin est requis pour répondre aux messages." });
  }

  const adminClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data: message, error: messageError } = await adminClient
    .from("portfolio_messages")
    .select("id, sender_name, sender_email, subject")
    .eq("id", messageId)
    .maybeSingle();

  if (messageError) {
    return respond(500, { error: "Le message n’a pas pu être chargé." });
  }
  if (!message) {
    return respond(404, { error: "Message introuvable." });
  }

  const { data: reply, error: insertError } = await adminClient
    .from("portfolio_message_replies")
    .insert({
      message_id: message.id,
      sent_by: userData.user.id,
      body: replyBody,
      delivery_status: "queued",
    })
    .select("id")
    .single();

  if (insertError) {
    return respond(500, { error: "La réponse n’a pas pu être enregistrée avant l’envoi." });
  }

  let providerMessageId: string | null = null;
  try {
    const emailResponse = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        "Content-Type": "application/json",
      },
      body: JSON.stringify({
        from,
        to: [message.sender_email],
        subject: `Re: ${message.subject}`,
        text: replyBody,
      }),
    });

    const providerResult = await emailResponse.json().catch(() => ({}));
    if (!emailResponse.ok) {
      const { error: failureStatusError } = await adminClient
        .from("portfolio_message_replies")
        .update({ delivery_status: "failed" })
        .eq("id", reply.id);
      if (failureStatusError) {
        return respond(500, {
          error: "Resend a refusé l’envoi et le statut d’échec n’a pas pu être enregistré.",
        });
      }
      return respond(502, {
        error: "Resend a refusé l’envoi. La réponse est enregistrée comme échec.",
      });
    }

    providerMessageId = typeof providerResult.id === "string" ? providerResult.id : null;
  } catch {
    const { error: failureStatusError } = await adminClient
      .from("portfolio_message_replies")
      .update({ delivery_status: "failed" })
      .eq("id", reply.id);
    if (failureStatusError) {
      return respond(500, {
        error: "Le fournisseur e-mail est injoignable et le statut d’échec n’a pas pu être enregistré.",
      });
    }
    return respond(502, {
      error: "Le fournisseur e-mail est injoignable. La réponse est enregistrée comme échec.",
    });
  }

  const { error: updateError } = await adminClient
    .from("portfolio_message_replies")
    .update({
      delivery_status: "sent",
      provider_message_id: providerMessageId,
      sent_at: new Date().toISOString(),
    })
    .eq("id", reply.id);

  if (updateError) {
    return respond(200, {
      sent: true,
      replyId: reply.id,
      warning: "L’e-mail a été envoyé, mais le statut n’a pas pu être actualisé. Vérifie l’historique avant de réessayer.",
    });
  }

  return respond(200, { sent: true, replyId: reply.id });
});
