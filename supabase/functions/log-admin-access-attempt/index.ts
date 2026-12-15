import { createClient } from "npm:@supabase/supabase-js@2";

const encoder = new TextEncoder();
const allowedMethods = "POST, OPTIONS";
const allowedHeaders = "authorization, x-client-info, apikey, content-type";

function responseHeaders(origin: string) {
  return {
    "Access-Control-Allow-Origin": origin,
    "Access-Control-Allow-Headers": allowedHeaders,
    "Access-Control-Allow-Methods": allowedMethods,
    "Content-Type": "application/json",
    "Vary": "Origin",
  };
}

function respond(status: number, body: Record<string, unknown>, origin: string) {
  return new Response(JSON.stringify(body), {
    status,
    headers: responseHeaders(origin),
  });
}

async function hmacHex(secret: string, value: string) {
  const key = await crypto.subtle.importKey(
    "raw",
    encoder.encode(secret),
    { name: "HMAC", hash: "SHA-256" },
    false,
    ["sign"],
  );
  const signature = await crypto.subtle.sign("HMAC", key, encoder.encode(value));
  return Array.from(new Uint8Array(signature), (byte) => byte.toString(16).padStart(2, "0")).join("");
}

function getClientAddress(request: Request) {
  const cloudflareAddress = request.headers.get("cf-connecting-ip")?.trim();
  if (cloudflareAddress && cloudflareAddress.length <= 128) return cloudflareAddress;

  const realAddress = request.headers.get("x-real-ip")?.trim();
  if (realAddress && realAddress.length <= 128) return realAddress;

  const forwardedAddresses = request.headers.get("x-forwarded-for");
  const forwardedAddress = forwardedAddresses?.split(",").pop()?.trim();
  return forwardedAddress && forwardedAddress.length <= 128 ? forwardedAddress : null;
}

function getDeviceType(userAgent: string) {
  if (/ipad|tablet|kindle|silk/i.test(userAgent) || (/android/i.test(userAgent) && !/mobile/i.test(userAgent))) {
    return "tablet";
  }
  if (/mobile|iphone|ipod|android/i.test(userAgent)) return "mobile";
  if (!userAgent) return "unknown";
  return "desktop";
}

function getBrowser(userAgent: string) {
  if (/edg(?:e|ios|a)?\//i.test(userAgent)) return "Edge";
  if (/opr\/|opera/i.test(userAgent)) return "Opera";
  if (/samsungbrowser/i.test(userAgent)) return "Samsung Internet";
  if (/firefox|fxios/i.test(userAgent)) return "Firefox";
  if (/crios|chrome|chromium/i.test(userAgent)) return "Chrome";
  if (/safari/i.test(userAgent)) return "Safari";
  return userAgent ? "Other" : "Unknown";
}

function isAdmin(user: { app_metadata?: Record<string, unknown> } | null) {
  const appMetadata = user?.app_metadata ?? {};
  const roles = appMetadata.roles;
  return appMetadata.role === "admin" ||
    (Array.isArray(roles) && roles.includes("admin"));
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

Deno.serve(async (request: Request) => {
  const origin = request.headers.get("Origin") ?? "";
  const allowedOrigins = (
    Deno.env.get("PORTFOLIO_ALLOWED_ORIGINS") ??
    Deno.env.get("PORTFOLIO_ALLOWED_ORIGIN") ??
    ""
  ).split(",").map((value) => value.trim()).filter(Boolean);

  if (!origin || !allowedOrigins.includes(origin)) {
    return new Response(JSON.stringify({ error: "Origine non autorisée." }), {
      status: 403,
      headers: { "Content-Type": "application/json" },
    });
  }
  if (request.method === "OPTIONS") {
    return new Response(null, { status: 204, headers: responseHeaders(origin) });
  }
  if (request.method !== "POST") {
    return respond(405, { error: "Méthode non autorisée." }, origin);
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL");
  const anonKey = Deno.env.get("SUPABASE_ANON_KEY");
  const serviceRoleKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  const hmacSecret = Deno.env.get("ADMIN_ACCESS_LOG_HMAC_SECRET");
  if (!supabaseUrl || !anonKey || !serviceRoleKey || !hmacSecret || hmacSecret.trim().length < 32) {
    return respond(503, { error: "La configuration serveur de journalisation est incomplète." }, origin);
  }

  const contentLength = Number(request.headers.get("Content-Length") ?? 0);
  if (contentLength > 2048) {
    return respond(413, { error: "Corps de requête trop volumineux." }, origin);
  }

  let payload: unknown;
  try {
    const rawBody = await request.text();
    if (rawBody.length > 2048) {
      return respond(413, { error: "Corps de requête trop volumineux." }, origin);
    }
    payload = JSON.parse(rawBody);
  } catch {
    return respond(400, { error: "Corps de requête JSON invalide." }, origin);
  }

  if (!isRecord(payload)) {
    return respond(400, { error: "Corps de requête JSON invalide." }, origin);
  }
  const route = typeof payload.route === "string" ? payload.route : "";
  const requestId = typeof payload.requestId === "string" ? payload.requestId : "";
  const isNotFoundAdminRoute = route === "/admin" || route.startsWith("/admin/");
  const isProtectedAdminRoute = route === "/usmangeek866" || route.startsWith("/usmangeek866/");
  if (
    route.length < 1 ||
    route.length > 512 ||
    /[?#\u0000-\u001f\u007f]/.test(route) ||
    (!isNotFoundAdminRoute && !isProtectedAdminRoute) ||
    !/^[0-9a-f]{8}-[0-9a-f]{4}-[1-8][0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i.test(requestId)
  ) {
    return respond(400, { error: "Route ou identifiant de tentative invalide." }, origin);
  }

  let user: { app_metadata?: Record<string, unknown> } | null = null;
  const authorization = request.headers.get("Authorization");
  const accessToken = authorization?.startsWith("Bearer ")
    ? authorization.slice("Bearer ".length)
    : "";
  if (accessToken && accessToken !== anonKey) {
    const authClient = createClient(supabaseUrl, anonKey, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data, error } = await authClient.auth.getUser(accessToken);
    if (error && ![400, 401, 403].includes(error.status ?? 0)) {
      console.error("Could not verify the access-attempt session:", error.message);
      return respond(502, { error: "La session n’a pas pu être vérifiée." }, origin);
    }
    if (!error) user = data.user;
  }

  let status: "route_not_found" | "session_missing" | "admin_role_missing";
  if (isAdmin(user)) {
    return respond(200, { ok: true, recorded: false }, origin);
  } else if (isNotFoundAdminRoute) {
    status = "route_not_found";
  } else if (!user) {
    status = "session_missing";
  } else {
    status = "admin_role_missing";
  }

  const userAgent = request.headers.get("user-agent")?.slice(0, 512) ?? "";
  const address = getClientAddress(request);
  const visitorHash = address
    ? await hmacHex(hmacSecret, `visitor-v1:${address.toLowerCase()}`)
    : null;
  const timeBucket = Math.floor(Date.now() / 60_000);
  const dedupeSubject = visitorHash ?? `request:${requestId}`;
  const requestKey = await hmacHex(hmacSecret, `request-v1:${route}:${requestId}`);
  const dedupeKey = await hmacHex(
    hmacSecret,
    `attempt-v1:${dedupeSubject}:${route}:${status}:${timeBucket}`,
  );

  const serviceClient = createClient(supabaseUrl, serviceRoleKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { error: insertError } = await serviceClient
    .from("admin_access_attempts")
    .upsert({
      requested_route: route,
      visitor_hash: visitorHash,
      device_type: getDeviceType(userAgent),
      browser: getBrowser(userAgent),
      status,
      request_key: requestKey,
      dedupe_key: dedupeKey,
    }, {
      onConflict: "request_key",
      ignoreDuplicates: true,
    });

  if (insertError) {
    if (insertError.code === "23505") {
      return respond(200, { ok: true, recorded: false }, origin);
    }
    console.error("Could not save an admin access attempt:", insertError.message);
    return respond(500, { error: "La tentative n’a pas pu être enregistrée." }, origin);
  }

  return respond(200, { ok: true, recorded: true }, origin);
});
