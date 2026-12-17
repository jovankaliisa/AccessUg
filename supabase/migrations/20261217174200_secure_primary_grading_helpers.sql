-- Restrict direct execution of the trigger-only SECURITY DEFINER function,
-- and pin search paths on the grading functions.
ALTER FUNCTION public.compute_primary_grade(numeric) SET search_path = pg_catalog, public;
ALTER FUNCTION public.compute_ple_division(integer, integer) SET search_path = pg_catalog, public;
REVOKE EXECUTE ON FUNCTION public.init_primary_school_settings() FROM PUBLIC, anon, authenticated;
