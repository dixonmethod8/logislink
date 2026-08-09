CREATE POLICY "verif_docs_insert_own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'verification-docs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "verif_docs_select_own" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'verification-docs' AND ((storage.foldername(name))[1] = auth.uid()::text OR public.has_role(auth.uid(),'admin')));
CREATE POLICY "verif_docs_update_own" ON storage.objects FOR UPDATE TO authenticated
  USING (bucket_id = 'verification-docs' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "verif_docs_delete_own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'verification-docs' AND (storage.foldername(name))[1] = auth.uid()::text);

CREATE POLICY "cargo_photos_insert_own" ON storage.objects FOR INSERT TO authenticated
  WITH CHECK (bucket_id = 'cargo-photos' AND (storage.foldername(name))[1] = auth.uid()::text);
CREATE POLICY "cargo_photos_select_auth" ON storage.objects FOR SELECT TO authenticated
  USING (bucket_id = 'cargo-photos');
CREATE POLICY "cargo_photos_delete_own" ON storage.objects FOR DELETE TO authenticated
  USING (bucket_id = 'cargo-photos' AND (storage.foldername(name))[1] = auth.uid()::text);