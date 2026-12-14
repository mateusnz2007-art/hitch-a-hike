/*
# Storage policies for the verification bucket

## Overview
The "verification" bucket holds private ID/licence/vehicle/selfie photos.
Files are stored under a prefix equal to the user's auth id (e.g. `<uid>/id-...`).
Only the owning user and admins can read or write their own files.

## Policies
- SELECT: owner or admin.
- INSERT: owner only (file path must start with `<uid>/`).
- UPDATE: owner only.
- DELETE: owner or admin.
*/

DROP POLICY IF EXISTS "verification_select_own_or_admin" ON storage.objects;
CREATE POLICY "verification_select_own_or_admin" ON storage.objects
  FOR SELECT TO authenticated
  USING (
    bucket_id = 'verification'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.is_admin = true)
    )
  );

DROP POLICY IF EXISTS "verification_insert_own" ON storage.objects;
CREATE POLICY "verification_insert_own" ON storage.objects
  FOR INSERT TO authenticated
  WITH CHECK (
    bucket_id = 'verification'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "verification_update_own" ON storage.objects;
CREATE POLICY "verification_update_own" ON storage.objects
  FOR UPDATE TO authenticated
  USING (
    bucket_id = 'verification'
    AND (storage.foldername(name))[1] = auth.uid()::text
  )
  WITH CHECK (
    bucket_id = 'verification'
    AND (storage.foldername(name))[1] = auth.uid()::text
  );

DROP POLICY IF EXISTS "verification_delete_own_or_admin" ON storage.objects;
CREATE POLICY "verification_delete_own_or_admin" ON storage.objects
  FOR DELETE TO authenticated
  USING (
    bucket_id = 'verification'
    AND (
      (storage.foldername(name))[1] = auth.uid()::text
      OR EXISTS (SELECT 1 FROM profiles WHERE profiles.id = auth.uid() AND profiles.is_admin = true)
    )
  );
