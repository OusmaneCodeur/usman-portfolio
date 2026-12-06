-- Migration additive pour les champs publics non representes par le schema
-- initial, l'archivage Admin des messages et Supabase Realtime.
--
-- A executer manuellement apres supabase_portfolio.sql. Ne supprime aucune
-- table, donnee ou politique et ne desactive jamais RLS.

DO $preflight$
DECLARE
  target_name text;
  required_tables text[] := ARRAY[
    'portfolio_profile',
    'portfolio_projects',
    'portfolio_skills',
    'portfolio_journey',
    'portfolio_certifications',
    'portfolio_resources',
    'portfolio_messages',
    'portfolio_message_replies',
    'portfolio_analytics_events',
    'portfolio_settings'
  ];
BEGIN
  FOREACH target_name IN ARRAY required_tables LOOP
    IF to_regclass(format('public.%I', target_name)) IS NULL THEN
      RAISE EXCEPTION 'Table requise absente : public.%', target_name
        USING HINT = 'Appliquer et verifier le schema portfolio avant cette migration.';
    END IF;
  END LOOP;

  IF to_regprocedure('public.portfolio_admin_is_admin()') IS NULL THEN
    RAISE EXCEPTION 'La fonction public.portfolio_admin_is_admin() est absente.'
      USING HINT = 'Verifier le schema initial avant cette migration.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM unnest(required_tables) AS tables(name)
    JOIN pg_class ON pg_class.oid = to_regclass(format('public.%I', tables.name))
    WHERE pg_class.relrowsecurity IS NOT TRUE
  ) THEN
    RAISE EXCEPTION 'RLS doit deja etre active sur toutes les tables du portfolio.'
      USING HINT = 'La migration ne desactive ni ne contourne RLS.';
  END IF;
END;
$preflight$;

ALTER TABLE public.portfolio_profile
  ADD COLUMN IF NOT EXISTS hero_intro text NOT NULL DEFAULT '',
  ADD COLUMN IF NOT EXISTS about_paragraphs jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS about_facts jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS languages jsonb NOT NULL DEFAULT '[]'::jsonb,
  ADD COLUMN IF NOT EXISTS qualities jsonb NOT NULL DEFAULT '[]'::jsonb;

ALTER TABLE public.portfolio_messages
  ADD COLUMN IF NOT EXISTS is_archived boolean NOT NULL DEFAULT false;

ALTER TABLE public.portfolio_settings
  ADD COLUMN IF NOT EXISTS content_sources jsonb NOT NULL DEFAULT '{}'::jsonb;

DO $json_constraints$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.portfolio_profile'::regclass
      AND conname = 'portfolio_profile_about_paragraphs_array'
  ) THEN
    ALTER TABLE public.portfolio_profile
      ADD CONSTRAINT portfolio_profile_about_paragraphs_array
      CHECK (jsonb_typeof(about_paragraphs) = 'array');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.portfolio_profile'::regclass
      AND conname = 'portfolio_profile_about_facts_array'
  ) THEN
    ALTER TABLE public.portfolio_profile
      ADD CONSTRAINT portfolio_profile_about_facts_array
      CHECK (jsonb_typeof(about_facts) = 'array');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.portfolio_profile'::regclass
      AND conname = 'portfolio_profile_languages_array'
  ) THEN
    ALTER TABLE public.portfolio_profile
      ADD CONSTRAINT portfolio_profile_languages_array
      CHECK (jsonb_typeof(languages) = 'array');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.portfolio_profile'::regclass
      AND conname = 'portfolio_profile_qualities_array'
  ) THEN
    ALTER TABLE public.portfolio_profile
      ADD CONSTRAINT portfolio_profile_qualities_array
      CHECK (jsonb_typeof(qualities) = 'array');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_constraint
    WHERE conrelid = 'public.portfolio_settings'::regclass
      AND conname = 'portfolio_settings_content_sources_object'
  ) THEN
    ALTER TABLE public.portfolio_settings
      ADD CONSTRAINT portfolio_settings_content_sources_object
      CHECK (jsonb_typeof(content_sources) = 'object');
  END IF;
END;
$json_constraints$;

GRANT UPDATE (is_archived) ON TABLE public.portfolio_messages TO authenticated;
GRANT DELETE ON TABLE public.portfolio_messages TO authenticated;
GRANT DELETE ON TABLE public.portfolio_message_replies TO authenticated;

DO $message_admin_policies$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'portfolio_messages'
      AND policyname = 'portfolio_messages_admin_archive'
  ) THEN
    CREATE POLICY portfolio_messages_admin_archive
      ON public.portfolio_messages
      FOR UPDATE TO authenticated
      USING (public.portfolio_admin_is_admin())
      WITH CHECK (public.portfolio_admin_is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'portfolio_messages'
      AND policyname = 'portfolio_messages_admin_delete'
  ) THEN
    CREATE POLICY portfolio_messages_admin_delete
      ON public.portfolio_messages
      FOR DELETE TO authenticated
      USING (public.portfolio_admin_is_admin());
  END IF;
END;
$message_admin_policies$;

DO $reply_admin_policies$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'portfolio_message_replies'
      AND policyname = 'portfolio_replies_admin_delete'
  ) THEN
    CREATE POLICY portfolio_replies_admin_delete
      ON public.portfolio_message_replies
      FOR DELETE TO authenticated
      USING (public.portfolio_admin_is_admin());
  END IF;
END;
$reply_admin_policies$;

CREATE OR REPLACE FUNCTION public.portfolio_admin_delete_message(message_uuid uuid)
RETURNS void
LANGUAGE plpgsql
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  deleted_count bigint;
BEGIN
  IF NOT public.portfolio_admin_is_admin() THEN
    RAISE EXCEPTION 'Admin role required'
      USING ERRCODE = '42501';
  END IF;

  DELETE FROM public.portfolio_message_replies
  WHERE message_id = message_uuid;

  DELETE FROM public.portfolio_messages
  WHERE id = message_uuid;

  GET DIAGNOSTICS deleted_count = ROW_COUNT;
  IF deleted_count = 0 THEN
    RAISE EXCEPTION 'Message not found'
      USING ERRCODE = 'P0002';
  END IF;
END;
$function$;

REVOKE ALL ON FUNCTION public.portfolio_admin_delete_message(uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portfolio_admin_delete_message(uuid) TO authenticated;

CREATE OR REPLACE FUNCTION public.portfolio_admin_dashboard_stats()
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
BEGIN
  IF NOT public.portfolio_admin_is_admin() THEN
    RAISE EXCEPTION 'Admin role required'
      USING ERRCODE = '42501';
  END IF;

  RETURN jsonb_build_object(
    'projects', (SELECT count(*) FROM public.portfolio_projects),
    'skills', (SELECT count(*) FROM public.portfolio_skills),
    'education', (
      SELECT count(*) FROM public.portfolio_journey
      WHERE entry_type = 'education'
    ),
    'certifications', (SELECT count(*) FROM public.portfolio_certifications),
    'resources', (SELECT count(*) FROM public.portfolio_resources),
    'messages', (SELECT count(*) FROM public.portfolio_messages),
    'unanswered_messages', (
      SELECT count(*)
      FROM public.portfolio_messages AS message
      WHERE NOT EXISTS (
        SELECT 1
        FROM public.portfolio_message_replies AS reply
        WHERE reply.message_id = message.id
          AND reply.delivery_status = 'sent'
      )
    ),
    'unique_visitors', (
      SELECT count(DISTINCT visitor_id)
      FROM public.portfolio_analytics_events
      WHERE event_type = 'page_view'
    ),
    'page_views', (
      SELECT count(*)
      FROM public.portfolio_analytics_events
      WHERE event_type = 'page_view'
    )
  );
END;
$function$;

REVOKE ALL ON FUNCTION public.portfolio_admin_dashboard_stats() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portfolio_admin_dashboard_stats() TO authenticated;

CREATE OR REPLACE FUNCTION public.portfolio_admin_analytics_summary(
  start_at timestamptz,
  end_at timestamptz
)
RETURNS jsonb
LANGUAGE plpgsql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog, public
AS $function$
DECLARE
  page_view_count bigint;
  click_count bigint;
  result jsonb;
BEGIN
  IF NOT public.portfolio_admin_is_admin() THEN
    RAISE EXCEPTION 'Admin role required'
      USING ERRCODE = '42501';
  END IF;
  IF start_at IS NULL OR end_at IS NULL OR start_at >= end_at THEN
    RAISE EXCEPTION 'Invalid analytics date range'
      USING ERRCODE = '22023';
  END IF;

  SELECT count(*) INTO page_view_count
  FROM public.portfolio_analytics_events
  WHERE event_type = 'page_view'
    AND created_at >= start_at
    AND created_at < end_at;

  SELECT count(*) INTO click_count
  FROM public.portfolio_analytics_events
  WHERE event_type = 'click'
    AND created_at >= start_at
    AND created_at < end_at;

  SELECT jsonb_build_object(
    'page_views', page_view_count,
    'clicks', click_count,
    'unique_visitors', (
      SELECT count(DISTINCT visitor_id)
      FROM public.portfolio_analytics_events
      WHERE event_type = 'page_view'
        AND created_at >= start_at
        AND created_at < end_at
    ),
    'sessions', (
      SELECT count(DISTINCT session_id)
      FROM public.portfolio_analytics_events
      WHERE created_at >= start_at
        AND created_at < end_at
    ),
    'click_rate', round(100.0 * click_count / nullif(page_view_count, 0), 2),
    'top_pages', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'url', page_stats.page_path,
        'views', page_stats.views,
        'unique_visitors', page_stats.unique_visitors,
        'share_percent', round(100.0 * page_stats.views / nullif(page_view_count, 0), 2)
      ) ORDER BY page_stats.views DESC), '[]'::jsonb)
      FROM (
        SELECT page_path, count(*) AS views, count(DISTINCT visitor_id) AS unique_visitors
        FROM public.portfolio_analytics_events
        WHERE event_type = 'page_view'
          AND created_at >= start_at
          AND created_at < end_at
        GROUP BY page_path
        ORDER BY count(*) DESC
        LIMIT 10
      ) AS page_stats
    ),
    'top_clicks', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'target', click_stats.target_key,
        'clicks', click_stats.clicks
      ) ORDER BY click_stats.clicks DESC), '[]'::jsonb)
      FROM (
        SELECT target_key, count(*) AS clicks
        FROM public.portfolio_analytics_events
        WHERE event_type = 'click'
          AND created_at >= start_at
          AND created_at < end_at
        GROUP BY target_key
        ORDER BY count(*) DESC
        LIMIT 10
      ) AS click_stats
    ),
    'daily', (
      SELECT coalesce(jsonb_agg(jsonb_build_object(
        'day', daily_stats.day,
        'page_views', daily_stats.page_views,
        'clicks', daily_stats.clicks
      ) ORDER BY daily_stats.day), '[]'::jsonb)
      FROM (
        SELECT
          to_char(created_at AT TIME ZONE 'Africa/Dakar', 'YYYY-MM-DD') AS day,
          count(*) FILTER (WHERE event_type = 'page_view') AS page_views,
          count(*) FILTER (WHERE event_type = 'click') AS clicks
        FROM public.portfolio_analytics_events
        WHERE created_at >= start_at
          AND created_at < end_at
        GROUP BY to_char(created_at AT TIME ZONE 'Africa/Dakar', 'YYYY-MM-DD')
      ) AS daily_stats
    )
  ) INTO result;

  RETURN result;
END;
$function$;

REVOKE ALL ON FUNCTION public.portfolio_admin_analytics_summary(timestamptz, timestamptz) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portfolio_admin_analytics_summary(timestamptz, timestamptz) TO authenticated;

-- Active la diffusion Realtime uniquement si la publication standard existe.
-- Les tables deja publiees ne sont pas ajoutees une seconde fois.
DO $realtime$
DECLARE
  target_name text;
  target_tables text[] := ARRAY[
    'portfolio_profile',
    'portfolio_projects',
    'portfolio_skills',
    'portfolio_journey',
    'portfolio_certifications',
    'portfolio_resources',
    'portfolio_messages',
    'portfolio_message_replies',
    'portfolio_analytics_events',
    'portfolio_settings'
  ];
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication
    WHERE pubname = 'supabase_realtime'
      AND puballtables IS FALSE
  ) THEN
    FOREACH target_name IN ARRAY target_tables LOOP
      IF NOT EXISTS (
        SELECT 1 FROM pg_publication_tables
        WHERE pubname = 'supabase_realtime'
          AND schemaname = 'public'
          AND tablename = target_name
      ) THEN
        EXECUTE format(
          'ALTER PUBLICATION supabase_realtime ADD TABLE public.%I',
          target_name
        );
      END IF;
    END LOOP;
  END IF;
END;
$realtime$;
