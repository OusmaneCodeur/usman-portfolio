BEGIN;

DO $preflight$
BEGIN
  IF to_regprocedure('public.portfolio_admin_is_admin()') IS NULL THEN
    RAISE EXCEPTION 'The existing portfolio_admin_is_admin() role-check function is required.';
  END IF;
  IF to_regclass('public.admin_access_attempts') IS NOT NULL THEN
    RAISE EXCEPTION 'public.admin_access_attempts already exists; inspect it before applying this migration.';
  END IF;
END;
$preflight$;

CREATE TABLE public.admin_access_attempts (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  created_at timestamptz NOT NULL DEFAULT now(),
  requested_route text NOT NULL CHECK (
    char_length(requested_route) BETWEEN 1 AND 512
    AND left(requested_route, 1) = '/'
  ),
  visitor_hash text CHECK (
    visitor_hash IS NULL OR visitor_hash ~ '^[0-9a-f]{64}$'
  ),
  device_type text NOT NULL CHECK (
    device_type IN ('desktop', 'tablet', 'mobile', 'unknown')
  ),
  browser text NOT NULL CHECK (char_length(browser) BETWEEN 1 AND 40),
  status text NOT NULL CHECK (
    status IN ('route_not_found', 'session_missing', 'admin_role_missing')
  ),
  request_key text NOT NULL UNIQUE CHECK (request_key ~ '^[0-9a-f]{64}$'),
  dedupe_key text NOT NULL UNIQUE CHECK (dedupe_key ~ '^[0-9a-f]{64}$')
);

CREATE INDEX admin_access_attempts_created_at_idx
  ON public.admin_access_attempts (created_at DESC);
CREATE INDEX admin_access_attempts_visitor_hash_idx
  ON public.admin_access_attempts (visitor_hash)
  WHERE visitor_hash IS NOT NULL;

ALTER TABLE public.admin_access_attempts ENABLE ROW LEVEL SECURITY;

REVOKE ALL ON TABLE public.admin_access_attempts FROM PUBLIC, anon, authenticated;
GRANT SELECT ON TABLE public.admin_access_attempts TO authenticated;
GRANT INSERT ON TABLE public.admin_access_attempts TO service_role;
GRANT USAGE, SELECT ON SEQUENCE public.admin_access_attempts_id_seq TO service_role;

CREATE POLICY admin_access_attempts_admin_read
  ON public.admin_access_attempts
  FOR SELECT TO authenticated
  USING (public.portfolio_admin_is_admin());

CREATE FUNCTION public.portfolio_admin_access_attempt_summary(
  p_start_at timestamptz,
  p_end_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  current_time_at timestamptz := now();
  dakar_today_start timestamptz;
BEGIN
  IF NOT public.portfolio_admin_is_admin() THEN
    RAISE EXCEPTION 'Admin role required'
      USING ERRCODE = '42501';
  END IF;
  IF p_start_at IS NULL OR p_end_at IS NULL OR p_start_at >= p_end_at THEN
    RAISE EXCEPTION 'Invalid admin access attempt date range'
      USING ERRCODE = '22023';
  END IF;

  dakar_today_start :=
    date_trunc('day', current_time_at AT TIME ZONE 'Africa/Dakar')
    AT TIME ZONE 'Africa/Dakar';

  RETURN jsonb_build_object(
    'total_attempts', (
      SELECT count(*)
      FROM public.admin_access_attempts
      WHERE created_at >= p_start_at AND created_at < p_end_at
    ),
    'unique_visitors', (
      SELECT count(DISTINCT visitor_hash)
      FROM public.admin_access_attempts
      WHERE created_at >= p_start_at AND created_at < p_end_at
    ),
    'today', (
      SELECT count(*)
      FROM public.admin_access_attempts
      WHERE created_at >= dakar_today_start AND created_at < current_time_at
    ),
    'last_7_days', (
      SELECT count(*)
      FROM public.admin_access_attempts
      WHERE created_at >= dakar_today_start - interval '6 days'
        AND created_at < current_time_at
    ),
    'last_30_days', (
      SELECT count(*)
      FROM public.admin_access_attempts
      WHERE created_at >= dakar_today_start - interval '29 days'
        AND created_at < current_time_at
    ),
    'daily', (
      SELECT coalesce(
        jsonb_agg(
          jsonb_build_object('day', day_counts.day, 'attempts', day_counts.attempts)
          ORDER BY day_counts.day
        ),
        '[]'::jsonb
      )
      FROM (
        SELECT
          (created_at AT TIME ZONE 'Africa/Dakar')::date AS day,
          count(*) AS attempts
        FROM public.admin_access_attempts
        WHERE created_at >= p_start_at AND created_at < p_end_at
        GROUP BY 1
      ) AS day_counts
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.portfolio_admin_access_attempt_summary(
  timestamptz, timestamptz
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portfolio_admin_access_attempt_summary(
  timestamptz, timestamptz
) TO authenticated;

CREATE FUNCTION public.portfolio_admin_access_attempt_page(
  p_start_at timestamptz,
  p_end_at timestamptz,
  p_search text,
  p_page_size integer,
  p_page_offset integer,
  p_sort_ascending boolean
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  normalized_search text := lower(btrim(coalesce(p_search, '')));
  matching_total bigint;
  matching_rows jsonb;
BEGIN
  IF NOT public.portfolio_admin_is_admin() THEN
    RAISE EXCEPTION 'Admin role required'
      USING ERRCODE = '42501';
  END IF;
  IF p_start_at IS NULL OR p_end_at IS NULL OR p_start_at >= p_end_at
     OR p_page_size IS NULL OR p_page_size < 1 OR p_page_size > 100
     OR p_page_offset IS NULL OR p_page_offset < 0
     OR p_sort_ascending IS NULL
     OR char_length(normalized_search) > 120 THEN
    RAISE EXCEPTION 'Invalid admin access attempt query'
      USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO matching_total
  FROM public.admin_access_attempts AS attempt
  WHERE attempt.created_at >= p_start_at
    AND attempt.created_at < p_end_at
    AND (
      normalized_search = ''
      OR position(normalized_search IN lower(attempt.requested_route)) > 0
      OR position(normalized_search IN lower(coalesce(attempt.visitor_hash, ''))) > 0
      OR position(normalized_search IN lower(CASE attempt.device_type
        WHEN 'desktop' THEN 'desktop ordinateur'
        WHEN 'tablet' THEN 'tablet tablette'
        WHEN 'mobile' THEN 'mobile smartphone'
        ELSE 'unknown inconnu'
      END)) > 0
      OR position(normalized_search IN lower(attempt.browser)) > 0
      OR position(normalized_search IN lower(CASE attempt.status
        WHEN 'route_not_found' THEN 'route_not_found route introuvable route not found'
        WHEN 'session_missing' THEN 'session_missing session absente no session'
        ELSE 'admin_role_missing rôle admin manquant admin role missing'
      END)) > 0
    );

  SELECT coalesce(
    jsonb_agg(
      to_jsonb(page_rows)
      ORDER BY
        CASE WHEN p_sort_ascending THEN page_rows.created_at END ASC,
        CASE WHEN NOT p_sort_ascending THEN page_rows.created_at END DESC,
        CASE WHEN p_sort_ascending THEN page_rows.id END ASC,
        CASE WHEN NOT p_sort_ascending THEN page_rows.id END DESC
    ),
    '[]'::jsonb
  ) INTO matching_rows
  FROM (
    SELECT
      attempt.id,
      attempt.created_at,
      attempt.visitor_hash,
      attempt.requested_route,
      attempt.device_type,
      attempt.browser,
      attempt.status
    FROM public.admin_access_attempts AS attempt
    WHERE attempt.created_at >= p_start_at
      AND attempt.created_at < p_end_at
      AND (
        normalized_search = ''
        OR position(normalized_search IN lower(attempt.requested_route)) > 0
        OR position(normalized_search IN lower(coalesce(attempt.visitor_hash, ''))) > 0
        OR position(normalized_search IN lower(CASE attempt.device_type
          WHEN 'desktop' THEN 'desktop ordinateur'
          WHEN 'tablet' THEN 'tablet tablette'
          WHEN 'mobile' THEN 'mobile smartphone'
          ELSE 'unknown inconnu'
        END)) > 0
        OR position(normalized_search IN lower(attempt.browser)) > 0
        OR position(normalized_search IN lower(CASE attempt.status
          WHEN 'route_not_found' THEN 'route_not_found route introuvable route not found'
          WHEN 'session_missing' THEN 'session_missing session absente no session'
          ELSE 'admin_role_missing rôle admin manquant admin role missing'
        END)) > 0
      )
    ORDER BY
      CASE WHEN p_sort_ascending THEN attempt.created_at END ASC,
      CASE WHEN NOT p_sort_ascending THEN attempt.created_at END DESC,
      CASE WHEN p_sort_ascending THEN attempt.id END ASC,
      CASE WHEN NOT p_sort_ascending THEN attempt.id END DESC
    OFFSET p_page_offset
    LIMIT p_page_size
  ) AS page_rows;

  RETURN jsonb_build_object('total', matching_total, 'items', matching_rows);
END;
$function$;

REVOKE ALL ON FUNCTION public.portfolio_admin_access_attempt_page(
  timestamptz, timestamptz, text, integer, integer, boolean
) FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.portfolio_admin_access_attempt_page(
  timestamptz, timestamptz, text, integer, integer, boolean
) TO authenticated;

DO $realtime$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication WHERE pubname = 'supabase_realtime'
  ) AND NOT EXISTS (
    SELECT 1
    FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'admin_access_attempts'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.admin_access_attempts;
  END IF;
END;
$realtime$;

COMMIT;
