-- Manual setup for CV management. Review existing Supabase policies before running.
-- Policy inspection query:
-- SELECT schemaname, tablename, policyname, roles, cmd, qual, with_check
-- FROM pg_policies
-- WHERE (schemaname = 'public' AND tablename = 'portfolio_cv')
--    OR (schemaname = 'storage' AND tablename = 'objects');

DO $preflight$
DECLARE
  missing_columns text[];
BEGIN
  IF to_regclass('public.portfolio_cv') IS NOT NULL THEN
    SELECT array_agg(required.column_name)
    INTO missing_columns
    FROM unnest(ARRAY['id', 'file_path', 'file_name', 'updated_at', 'updated_by']) AS required(column_name)
    WHERE NOT EXISTS (
      SELECT 1
      FROM pg_attribute
      WHERE attrelid = 'public.portfolio_cv'::regclass
        AND attname = required.column_name
        AND attnum > 0
        AND NOT attisdropped
    );
    IF missing_columns IS NOT NULL THEN
      RAISE EXCEPTION 'Existing portfolio_cv is missing required columns: %', missing_columns;
    END IF;
  END IF;

  IF to_regprocedure('public.portfolio_admin_is_admin()') IS NULL THEN
    RAISE EXCEPTION 'The existing portfolio_admin_is_admin() role-check function is required.';
  END IF;

  IF EXISTS (
    SELECT 1
    FROM storage.buckets
    WHERE id = 'cv-files'
      AND (
        public IS DISTINCT FROM true
        OR file_size_limit IS DISTINCT FROM 10485760
        OR allowed_mime_types IS DISTINCT FROM ARRAY['application/pdf']::text[]
      )
  ) THEN
    RAISE EXCEPTION 'The existing cv-files bucket has different settings; inspect it before changing anything.';
  END IF;
END;
$preflight$;

CREATE TABLE IF NOT EXISTS public.portfolio_cv (
  id smallint PRIMARY KEY CHECK (id = 1),
  file_path text NOT NULL,
  file_name text NOT NULL,
  updated_at timestamptz NOT NULL DEFAULT now(),
  updated_by uuid REFERENCES auth.users(id) ON DELETE SET NULL
);

ALTER TABLE public.portfolio_cv ENABLE ROW LEVEL SECURITY;

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('cv-files', 'cv-files', true, 10485760, ARRAY['application/pdf']::text[])
ON CONFLICT (id) DO NOTHING;

DO $privileges$
DECLARE
  target_column text;
BEGIN
  REVOKE ALL ON TABLE public.portfolio_cv FROM anon;
  REVOKE ALL ON TABLE public.portfolio_cv FROM authenticated;
  FOR target_column IN
    SELECT attname
    FROM pg_attribute
    WHERE attrelid = 'public.portfolio_cv'::regclass
      AND attnum > 0
      AND NOT attisdropped
  LOOP
    EXECUTE format('REVOKE ALL (%I) ON TABLE public.portfolio_cv FROM anon', target_column);
    EXECUTE format('REVOKE ALL (%I) ON TABLE public.portfolio_cv FROM authenticated', target_column);
  END LOOP;
END;
$privileges$;

GRANT SELECT (id, file_path, file_name, updated_at)
  ON TABLE public.portfolio_cv TO anon;
GRANT SELECT, INSERT, UPDATE, DELETE
  ON TABLE public.portfolio_cv TO authenticated;

DO $table_policies$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'portfolio_cv'
      AND policyname = 'portfolio_cv_public_read'
  ) THEN
    CREATE POLICY portfolio_cv_public_read
      ON public.portfolio_cv FOR SELECT TO anon, authenticated
      USING (id = 1);
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'public' AND tablename = 'portfolio_cv'
      AND policyname = 'portfolio_cv_admin_manage'
  ) THEN
    CREATE POLICY portfolio_cv_admin_manage
      ON public.portfolio_cv FOR ALL TO authenticated
      USING (public.portfolio_admin_is_admin())
      WITH CHECK (public.portfolio_admin_is_admin());
  END IF;
END;
$table_policies$;

DO $storage_policies$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'cv_files_public_read'
  ) THEN
    CREATE POLICY cv_files_public_read
      ON storage.objects FOR SELECT TO anon, authenticated
      USING (bucket_id = 'cv-files');
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'cv_files_admin_insert'
  ) THEN
    CREATE POLICY cv_files_admin_insert
      ON storage.objects FOR INSERT TO authenticated
      WITH CHECK (bucket_id = 'cv-files' AND public.portfolio_admin_is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'cv_files_admin_update'
  ) THEN
    CREATE POLICY cv_files_admin_update
      ON storage.objects FOR UPDATE TO authenticated
      USING (bucket_id = 'cv-files' AND public.portfolio_admin_is_admin())
      WITH CHECK (bucket_id = 'cv-files' AND public.portfolio_admin_is_admin());
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM pg_policies
    WHERE schemaname = 'storage' AND tablename = 'objects'
      AND policyname = 'cv_files_admin_delete'
  ) THEN
    CREATE POLICY cv_files_admin_delete
      ON storage.objects FOR DELETE TO authenticated
      USING (bucket_id = 'cv-files' AND public.portfolio_admin_is_admin());
  END IF;
END;
$storage_policies$;

DO $realtime$
BEGIN
  IF EXISTS (
    SELECT 1 FROM pg_publication
    WHERE pubname = 'supabase_realtime' AND puballtables IS FALSE
  ) AND NOT EXISTS (
    SELECT 1 FROM pg_publication_tables
    WHERE pubname = 'supabase_realtime'
      AND schemaname = 'public'
      AND tablename = 'portfolio_cv'
  ) THEN
    ALTER PUBLICATION supabase_realtime ADD TABLE public.portfolio_cv;
  END IF;
END;
$realtime$;
