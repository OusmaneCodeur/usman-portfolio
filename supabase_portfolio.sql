-- Schema initial pour le portfolio USMAN.
-- Le schema Supabase distant n'etant pas accessible depuis cet environnement,
-- ce script n'est pas une migration adaptee a une base deja inspectee.
-- Il refuse de continuer si l'un de ses noms de tables ou fonctions existe deja.
-- Arreter et comparer le schema avant toute execution en cas de collision.
--
-- Role Admin attendu par src/auth/AuthContext.js :
--   app_metadata.role = "admin"
-- ou
--   app_metadata.roles contient "admin"
--
-- Ne jamais placer la cle service_role dans le frontend.

DO $preflight$
DECLARE
  target_name text;
  existing_names text[] := ARRAY[]::text[];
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
  FOREACH target_name IN ARRAY target_tables LOOP
    IF to_regclass(format('public.%I', target_name)) IS NOT NULL THEN
      existing_names := array_append(existing_names, 'public.' || target_name);
    END IF;
  END LOOP;

  IF cardinality(existing_names) > 0 THEN
    RAISE EXCEPTION 'Tables deja presentes : %', array_to_string(existing_names, ', ')
      USING HINT = 'Inspecter le schema et adapter le script; aucune table existante n''a ete modifiee.';
  END IF;

  IF to_regprocedure('public.portfolio_admin_is_admin()') IS NOT NULL
     OR to_regprocedure('public.portfolio_admin_touch_updated_at()') IS NOT NULL THEN
    RAISE EXCEPTION 'Une fonction du portfolio existe deja.'
      USING HINT = 'Inspecter les fonctions existantes avant de continuer.';
  END IF;

  IF to_regclass('storage.buckets') IS NULL OR to_regclass('storage.objects') IS NULL THEN
    RAISE EXCEPTION 'Supabase Storage ne semble pas initialise.'
      USING HINT = 'Activer Storage dans Supabase avant de relancer ce script.';
  END IF;

  IF NOT (
    SELECT relrowsecurity
    FROM pg_class
    WHERE oid = 'storage.objects'::regclass
  ) THEN
    RAISE EXCEPTION 'RLS doit etre active sur storage.objects avant de continuer.'
      USING HINT = 'Verifier la configuration Storage; le script ne desactive jamais RLS.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE (id = 'portfolio-public' OR name = 'portfolio-public')
      AND (id <> 'portfolio-public' OR name <> 'portfolio-public' OR public IS NOT TRUE)
  ) OR EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE (id = 'portfolio-private' OR name = 'portfolio-private')
      AND (id <> 'portfolio-private' OR name <> 'portfolio-private' OR public IS NOT FALSE)
  ) THEN
    RAISE EXCEPTION 'Un bucket portant un nom reserve au portfolio existe avec une configuration incompatible.'
      USING HINT = 'Inspecter les buckets existants; le script ne les reconfigure pas.';
  END IF;

  IF EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage'
      AND tablename = 'objects'
      AND policyname = ANY (ARRAY[
        'portfolio_public_assets_read',
        'portfolio_public_assets_admin_insert',
        'portfolio_public_assets_admin_update',
        'portfolio_public_assets_admin_delete',
        'portfolio_private_assets_admin_read',
        'portfolio_private_assets_admin_insert',
        'portfolio_private_assets_admin_update',
        'portfolio_private_assets_admin_delete'
      ])
  ) THEN
    RAISE EXCEPTION 'Une politique Storage utilise deja un nom reserve au portfolio.'
      USING HINT = 'Inspecter la politique avant de continuer; aucune politique existante n''est remplacee.';
  END IF;
END;
$preflight$;

CREATE TABLE public.portfolio_profile (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  full_name text NOT NULL DEFAULT '',
  professional_title text NOT NULL DEFAULT '',
  presentation text NOT NULL DEFAULT '',
  email text,
  phone text,
  location text,
  avatar_path text,
  cv_path text,
  github_url text,
  linkedin_url text,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.portfolio_projects (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  slug text NOT NULL UNIQUE,
  title text NOT NULL,
  categories text[] NOT NULL DEFAULT '{}',
  category_label text NOT NULL DEFAULT '',
  description text NOT NULL DEFAULT '',
  details text NOT NULL DEFAULT '',
  image_path text,
  image_position text,
  features jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(features) = 'array'),
  method jsonb NOT NULL DEFAULT '[]'::jsonb CHECK (jsonb_typeof(method) = 'array'),
  contribution text[] NOT NULL DEFAULT '{}',
  technologies text[] NOT NULL DEFAULT '{}',
  github_url text,
  demo_url text,
  figma_url text,
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  published_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.portfolio_skills (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  category text NOT NULL,
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  icon_key text,
  tools text[] NOT NULL DEFAULT '{}',
  level smallint CHECK (level BETWEEN 1 AND 5),
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.portfolio_journey (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_type text NOT NULL CHECK (entry_type IN ('education', 'experience')),
  title text NOT NULL,
  organization text NOT NULL DEFAULT '',
  location text NOT NULL DEFAULT '',
  period_label text NOT NULL DEFAULT '',
  start_date date,
  end_date date,
  is_current boolean NOT NULL DEFAULT false,
  description text NOT NULL DEFAULT '',
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (end_date IS NULL OR start_date IS NULL OR end_date >= start_date),
  CHECK (NOT is_current OR end_date IS NULL)
);

CREATE TABLE public.portfolio_certifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  issuer text NOT NULL DEFAULT '',
  issued_on date,
  credential_id text,
  verification_url text,
  asset_path text,
  description text NOT NULL DEFAULT '',
  display_order integer NOT NULL DEFAULT 0,
  is_published boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE public.portfolio_resources (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  title text NOT NULL,
  description text NOT NULL DEFAULT '',
  category text NOT NULL DEFAULT '',
  module text,
  skill text,
  resource_type text NOT NULL CHECK (resource_type IN ('pdf', 'document', 'link', 'documentation')),
  external_url text,
  storage_path text,
  visibility text NOT NULL DEFAULT 'private' CHECK (visibility IN ('public', 'private')),
  is_published boolean NOT NULL DEFAULT false,
  display_order integer NOT NULL DEFAULT 0,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK ((external_url IS NOT NULL) <> (storage_path IS NOT NULL))
);

-- Le contenu original d'un message est immuable via les roles API.
CREATE TABLE public.portfolio_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  sender_name text NOT NULL CHECK (char_length(btrim(sender_name)) BETWEEN 1 AND 120),
  sender_email text NOT NULL CHECK (
    char_length(btrim(sender_email)) BETWEEN 3 AND 320
    AND position('@' IN sender_email) > 1
  ),
  subject text NOT NULL CHECK (char_length(btrim(subject)) BETWEEN 1 AND 200),
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 10000),
  received_at timestamptz NOT NULL DEFAULT now()
);

-- Les envois reels doivent passer par un serveur/Edge Function et un fournisseur e-mail.
-- Une ligne "sent" ne doit etre inseree qu'apres confirmation du fournisseur.
CREATE TABLE public.portfolio_message_replies (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  message_id uuid NOT NULL REFERENCES public.portfolio_messages(id) ON DELETE RESTRICT,
  sent_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  body text NOT NULL CHECK (char_length(btrim(body)) BETWEEN 1 AND 10000),
  delivery_status text NOT NULL DEFAULT 'queued'
    CHECK (delivery_status IN ('queued', 'sent', 'failed')),
  provider_message_id text,
  created_at timestamptz NOT NULL DEFAULT now(),
  sent_at timestamptz,
  CHECK (delivery_status <> 'sent' OR sent_at IS NOT NULL)
);

-- Identifiants pseudonymes seulement : ne pas stocker IP, e-mail ou user-agent ici.
CREATE TABLE public.portfolio_analytics_events (
  id bigint GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  event_type text NOT NULL CHECK (event_type IN ('page_view', 'click')),
  visitor_id uuid NOT NULL,
  session_id uuid NOT NULL,
  page_path text NOT NULL CHECK (
    char_length(page_path) BETWEEN 1 AND 512 AND left(page_path, 1) = '/'
  ),
  target_key text CHECK (target_key IS NULL OR char_length(target_key) <= 160),
  created_at timestamptz NOT NULL DEFAULT now(),
  CHECK (event_type <> 'click' OR target_key IS NOT NULL)
);

CREATE TABLE public.portfolio_settings (
  id smallint PRIMARY KEY DEFAULT 1 CHECK (id = 1),
  maintenance_enabled boolean NOT NULL DEFAULT false,
  maintenance_message text NOT NULL DEFAULT 'Le portfolio est temporairement en maintenance.',
  professional_status text NOT NULL DEFAULT 'available'
    CHECK (professional_status IN ('employed', 'internship', 'available', 'freelance')),
  professional_status_visible boolean NOT NULL DEFAULT false,
  professional_status_label text,
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE INDEX portfolio_projects_published_order_idx
  ON public.portfolio_projects (is_published, display_order);
CREATE INDEX portfolio_skills_published_order_idx
  ON public.portfolio_skills (is_published, display_order);
CREATE INDEX portfolio_skills_category_idx
  ON public.portfolio_skills (category);
CREATE INDEX portfolio_journey_published_order_idx
  ON public.portfolio_journey (is_published, display_order);
CREATE INDEX portfolio_journey_type_idx
  ON public.portfolio_journey (entry_type);
CREATE INDEX portfolio_certifications_published_order_idx
  ON public.portfolio_certifications (is_published, display_order);
CREATE INDEX portfolio_resources_public_order_idx
  ON public.portfolio_resources (is_published, visibility, display_order);
CREATE INDEX portfolio_resources_category_type_idx
  ON public.portfolio_resources (category, resource_type);
CREATE INDEX portfolio_messages_received_at_idx
  ON public.portfolio_messages (received_at DESC);
CREATE INDEX portfolio_message_replies_message_status_idx
  ON public.portfolio_message_replies (message_id, delivery_status);
CREATE INDEX portfolio_analytics_created_at_idx
  ON public.portfolio_analytics_events (created_at DESC);
CREATE INDEX portfolio_analytics_type_created_at_idx
  ON public.portfolio_analytics_events (event_type, created_at DESC);
CREATE INDEX portfolio_analytics_visitor_created_at_idx
  ON public.portfolio_analytics_events (visitor_id, created_at DESC);
CREATE INDEX portfolio_analytics_session_idx
  ON public.portfolio_analytics_events (session_id);
CREATE INDEX portfolio_analytics_page_path_idx
  ON public.portfolio_analytics_events (page_path);
CREATE INDEX portfolio_analytics_target_key_idx
  ON public.portfolio_analytics_events (target_key)
  WHERE target_key IS NOT NULL;

CREATE FUNCTION public.portfolio_admin_is_admin()
RETURNS boolean
LANGUAGE sql
STABLE
SECURITY INVOKER
SET search_path = pg_catalog
AS $function$
  SELECT
    COALESCE((auth.jwt() -> 'app_metadata' ->> 'role') = 'admin', false)
    OR COALESCE((auth.jwt() -> 'app_metadata' -> 'roles') ? 'admin', false);
$function$;

REVOKE ALL ON FUNCTION public.portfolio_admin_is_admin() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.portfolio_admin_is_admin() TO anon, authenticated;

CREATE FUNCTION public.portfolio_admin_touch_updated_at()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = pg_catalog
AS $function$
BEGIN
  NEW.updated_at := pg_catalog.now();
  RETURN NEW;
END;
$function$;

DO $triggers$
DECLARE
  target_name text;
  trigger_name text;
BEGIN
  FOREACH target_name IN ARRAY ARRAY[
    'portfolio_profile',
    'portfolio_projects',
    'portfolio_skills',
    'portfolio_journey',
    'portfolio_certifications',
    'portfolio_resources',
    'portfolio_settings'
  ] LOOP
    trigger_name := target_name || '_set_updated_at';
    IF NOT EXISTS (
      SELECT 1
      FROM pg_trigger
      WHERE tgname = trigger_name
        AND tgrelid = format('public.%I', target_name)::regclass
        AND NOT tgisinternal
    ) THEN
      EXECUTE format(
        'CREATE TRIGGER %I BEFORE UPDATE ON public.%I FOR EACH ROW EXECUTE FUNCTION public.portfolio_admin_touch_updated_at()',
        trigger_name,
        target_name
      );
    END IF;
  END LOOP;
END;
$triggers$;

-- Privileges: RLS below restricts authenticated write access to Admin JWTs.
GRANT SELECT ON TABLE
  public.portfolio_profile,
  public.portfolio_projects,
  public.portfolio_skills,
  public.portfolio_journey,
  public.portfolio_certifications,
  public.portfolio_resources,
  public.portfolio_settings
TO anon, authenticated;

GRANT SELECT, INSERT, UPDATE, DELETE ON TABLE
  public.portfolio_profile,
  public.portfolio_projects,
  public.portfolio_skills,
  public.portfolio_journey,
  public.portfolio_certifications,
  public.portfolio_resources,
  public.portfolio_settings
TO authenticated;

GRANT SELECT ON TABLE public.portfolio_messages TO authenticated;
GRANT INSERT (sender_name, sender_email, subject, body)
  ON TABLE public.portfolio_messages TO anon, authenticated;

GRANT SELECT ON TABLE public.portfolio_message_replies TO authenticated;

GRANT SELECT ON TABLE public.portfolio_analytics_events TO authenticated;
GRANT INSERT (event_type, visitor_id, session_id, page_path, target_key)
  ON TABLE public.portfolio_analytics_events TO anon, authenticated;

ALTER TABLE public.portfolio_profile ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_projects ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_skills ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_journey ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_certifications ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_resources ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_message_replies ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_analytics_events ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.portfolio_settings ENABLE ROW LEVEL SECURITY;

DO $admin_policies$
DECLARE
  target_name text;
  policy_name text;
BEGIN
  FOREACH target_name IN ARRAY ARRAY[
    'portfolio_profile',
    'portfolio_projects',
    'portfolio_skills',
    'portfolio_journey',
    'portfolio_certifications',
    'portfolio_resources',
    'portfolio_settings'
  ] LOOP
    policy_name := 'portfolio_admin_manage_' || target_name;
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = target_name
        AND policyname = policy_name
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR ALL TO authenticated USING (public.portfolio_admin_is_admin()) WITH CHECK (public.portfolio_admin_is_admin())',
        policy_name,
        target_name
      );
    END IF;
  END LOOP;
END;
$admin_policies$;

DO $public_read_policies$
DECLARE
  policy_row record;
  policy_name text;
BEGIN
  FOR policy_row IN
    SELECT * FROM (VALUES
      ('portfolio_profile', 'is_published'),
      ('portfolio_projects', 'is_published'),
      ('portfolio_skills', 'is_published'),
      ('portfolio_journey', 'is_published'),
      ('portfolio_certifications', 'is_published'),
      ('portfolio_resources', 'is_published AND visibility = ''public'''),
      ('portfolio_settings', 'true')
    ) AS public_tables(table_name, read_condition)
  LOOP
    policy_name := 'portfolio_public_read_' || policy_row.table_name;
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'public'
        AND tablename = policy_row.table_name
        AND policyname = policy_name
    ) THEN
      EXECUTE format(
        'CREATE POLICY %I ON public.%I FOR SELECT TO anon, authenticated USING ((%s) OR public.portfolio_admin_is_admin())',
        policy_name,
        policy_row.table_name,
        policy_row.read_condition
      );
    END IF;
  END LOOP;
END;
$public_read_policies$;

DO $message_policies$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'portfolio_messages'
      AND policyname = 'portfolio_messages_public_insert'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY portfolio_messages_public_insert
        ON public.portfolio_messages
        FOR INSERT TO anon, authenticated
        WITH CHECK (
          char_length(btrim(sender_name)) BETWEEN 1 AND 120
          AND char_length(btrim(sender_email)) BETWEEN 3 AND 320
          AND position('@' IN sender_email) > 1
          AND char_length(btrim(subject)) BETWEEN 1 AND 200
          AND char_length(btrim(body)) BETWEEN 1 AND 10000
        )
    $policy$;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'portfolio_messages'
      AND policyname = 'portfolio_messages_admin_read'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY portfolio_messages_admin_read
        ON public.portfolio_messages
        FOR SELECT TO authenticated
        USING (public.portfolio_admin_is_admin())
    $policy$;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'portfolio_message_replies'
      AND policyname = 'portfolio_replies_admin_read'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY portfolio_replies_admin_read
        ON public.portfolio_message_replies
        FOR SELECT TO authenticated
        USING (public.portfolio_admin_is_admin())
    $policy$;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'portfolio_analytics_events'
      AND policyname = 'portfolio_analytics_public_insert'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY portfolio_analytics_public_insert
        ON public.portfolio_analytics_events
        FOR INSERT TO anon, authenticated
        WITH CHECK (
          event_type IN ('page_view', 'click')
          AND char_length(page_path) BETWEEN 1 AND 512
          AND left(page_path, 1) = '/'
          AND (event_type <> 'click' OR target_key IS NOT NULL)
        )
    $policy$;
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public'
      AND tablename = 'portfolio_analytics_events'
      AND policyname = 'portfolio_analytics_admin_read'
  ) THEN
    EXECUTE $policy$
      CREATE POLICY portfolio_analytics_admin_read
        ON public.portfolio_analytics_events
        FOR SELECT TO authenticated
        USING (public.portfolio_admin_is_admin())
    $policy$;
  END IF;
END;
$message_policies$;

-- Creation initiale seulement. Les buckets existants ne sont jamais reconfigures.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
  (
    'portfolio-public',
    'portfolio-public',
    true,
    20971520,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/svg+xml', 'application/pdf']
  ),
  (
    'portfolio-private',
    'portfolio-private',
    false,
    20971520,
    ARRAY[
      'application/pdf',
      'image/jpeg',
      'image/png',
      'image/webp',
      'application/msword',
      'application/vnd.openxmlformats-officedocument.wordprocessingml.document'
    ]
  )
ON CONFLICT DO NOTHING;

DO $bucket_check$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'portfolio-public' AND name = 'portfolio-public' AND public IS TRUE
  ) THEN
    RAISE EXCEPTION 'Le bucket portfolio-public manque ou n''est pas public.'
      USING HINT = 'Verifier le bucket existant; ne pas le modifier automatiquement.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM storage.buckets
    WHERE id = 'portfolio-private' AND name = 'portfolio-private' AND public IS FALSE
  ) THEN
    RAISE EXCEPTION 'Le bucket portfolio-private manque ou est public.'
      USING HINT = 'Verifier le bucket existant; ne pas le modifier automatiquement.';
  END IF;
END;
$bucket_check$;

GRANT SELECT ON TABLE storage.objects TO anon, authenticated;
GRANT INSERT, UPDATE, DELETE ON TABLE storage.objects TO authenticated;

DO $storage_policies$
DECLARE
  policy_row record;
BEGIN
  FOR policy_row IN
    SELECT * FROM (VALUES
      ('portfolio_public_assets_read', 'SELECT', 'anon, authenticated',
        'bucket_id = ''portfolio-public''', NULL),
      ('portfolio_public_assets_admin_insert', 'INSERT', 'authenticated',
        NULL, 'bucket_id = ''portfolio-public'' AND public.portfolio_admin_is_admin()'),
      ('portfolio_public_assets_admin_update', 'UPDATE', 'authenticated',
        'bucket_id = ''portfolio-public'' AND public.portfolio_admin_is_admin()',
        'bucket_id = ''portfolio-public'' AND public.portfolio_admin_is_admin()'),
      ('portfolio_public_assets_admin_delete', 'DELETE', 'authenticated',
        'bucket_id = ''portfolio-public'' AND public.portfolio_admin_is_admin()', NULL),
      ('portfolio_private_assets_admin_read', 'SELECT', 'authenticated',
        'bucket_id = ''portfolio-private'' AND public.portfolio_admin_is_admin()', NULL),
      ('portfolio_private_assets_admin_insert', 'INSERT', 'authenticated',
        NULL, 'bucket_id = ''portfolio-private'' AND public.portfolio_admin_is_admin()'),
      ('portfolio_private_assets_admin_update', 'UPDATE', 'authenticated',
        'bucket_id = ''portfolio-private'' AND public.portfolio_admin_is_admin()',
        'bucket_id = ''portfolio-private'' AND public.portfolio_admin_is_admin()'),
      ('portfolio_private_assets_admin_delete', 'DELETE', 'authenticated',
        'bucket_id = ''portfolio-private'' AND public.portfolio_admin_is_admin()', NULL)
    ) AS storage_rules(policy_name, command_name, roles, using_condition, check_condition)
  LOOP
    IF NOT EXISTS (
      SELECT 1 FROM pg_policies
      WHERE schemaname = 'storage'
        AND tablename = 'objects'
        AND policyname = policy_row.policy_name
    ) THEN
      IF policy_row.command_name = 'INSERT' THEN
        EXECUTE format(
          'CREATE POLICY %I ON storage.objects FOR INSERT TO %s WITH CHECK (%s)',
          policy_row.policy_name,
          policy_row.roles,
          policy_row.check_condition
        );
      ELSIF policy_row.command_name = 'UPDATE' THEN
        EXECUTE format(
          'CREATE POLICY %I ON storage.objects FOR UPDATE TO %s USING (%s) WITH CHECK (%s)',
          policy_row.policy_name,
          policy_row.roles,
          policy_row.using_condition,
          policy_row.check_condition
        );
      ELSE
        EXECUTE format(
          'CREATE POLICY %I ON storage.objects FOR %s TO %s USING (%s)',
          policy_row.policy_name,
          policy_row.command_name,
          policy_row.roles,
          policy_row.using_condition
        );
      END IF;
    END IF;
  END LOOP;
END;
$storage_policies$;

-- Reglage singleton initial, sans ecraser une valeur existante.
INSERT INTO public.portfolio_settings (id)
VALUES (1)
ON CONFLICT (id) DO NOTHING;
