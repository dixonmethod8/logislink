CREATE OR REPLACE FUNCTION public.purge_stale_data()
RETURNS jsonb LANGUAGE plpgsql SECURITY DEFINER SET search_path = public AS $$
DECLARE n1 int; n2 int;
BEGIN
  DELETE FROM public.notifications
   WHERE (read_at IS NOT NULL AND created_at < now() - interval '30 days')
      OR created_at < now() - interval '90 days';
  GET DIAGNOSTICS n1 = ROW_COUNT;
  DELETE FROM public.payments
   WHERE status IN ('pending','processing','failed','cancelled')
     AND created_at < now() - interval '30 days';
  GET DIAGNOSTICS n2 = ROW_COUNT;
  RETURN jsonb_build_object('notifications', n1, 'abandoned_payments', n2);
END $$;
REVOKE ALL ON FUNCTION public.purge_stale_data() FROM PUBLIC, anon, authenticated;
GRANT EXECUTE ON FUNCTION public.purge_stale_data() TO service_role;