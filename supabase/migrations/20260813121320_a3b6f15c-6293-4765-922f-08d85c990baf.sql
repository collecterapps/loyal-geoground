CREATE OR REPLACE FUNCTION public._tmp_rls_probe()
RETURNS text
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE n int; msg text;
BEGIN
  SET LOCAL ROLE authenticated;
  BEGIN
    SELECT count(*) INTO n FROM public.profiles;
    msg := 'ok:' || n;
  EXCEPTION WHEN OTHERS THEN
    msg := 'err:' || SQLERRM;
  END;
  RESET ROLE;
  RETURN msg;
END;
$$;
REVOKE EXECUTE ON FUNCTION public._tmp_rls_probe() FROM public, anon, authenticated;