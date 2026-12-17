-- Access UG primary-school defaults and UNEB grading helpers.
-- The subjects table, school_type values, and primary/secondary subject data
-- already exist in production; this migration intentionally preserves them.

CREATE OR REPLACE FUNCTION public.compute_primary_grade(score numeric)
RETURNS TABLE (grade text, aggregate_points integer, descriptor text)
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT
    CASE
      WHEN score IS NULL THEN '—'
      WHEN score >= 90 THEN 'D1'
      WHEN score >= 80 THEN 'D2'
      WHEN score >= 70 THEN 'C3'
      WHEN score >= 60 THEN 'C4'
      WHEN score >= 55 THEN 'C5'
      WHEN score >= 50 THEN 'C6'
      WHEN score >= 45 THEN 'P7'
      WHEN score >= 40 THEN 'P8'
      ELSE 'F9'
    END,
    CASE
      WHEN score IS NULL THEN NULL
      WHEN score >= 90 THEN 1
      WHEN score >= 80 THEN 2
      WHEN score >= 70 THEN 3
      WHEN score >= 60 THEN 4
      WHEN score >= 55 THEN 5
      WHEN score >= 50 THEN 6
      WHEN score >= 45 THEN 7
      WHEN score >= 40 THEN 8
      ELSE 9
    END,
    CASE
      WHEN score IS NULL THEN 'No Mark'
      WHEN score >= 80 THEN 'Distinction'
      WHEN score >= 50 THEN 'Credit'
      WHEN score >= 40 THEN 'Pass'
      ELSE 'Fail'
    END;
$$;

CREATE OR REPLACE FUNCTION public.compute_ple_division(
  total_aggregate integer,
  core_subjects_counted integer DEFAULT 4
)
RETURNS text
LANGUAGE sql
IMMUTABLE
AS $$
  SELECT CASE
    WHEN core_subjects_counted < 4 OR total_aggregate IS NULL THEN 'X'
    WHEN total_aggregate BETWEEN 4 AND 12 THEN 'Division 1'
    WHEN total_aggregate BETWEEN 13 AND 23 THEN 'Division 2'
    WHEN total_aggregate BETWEEN 24 AND 29 THEN 'Division 3'
    WHEN total_aggregate BETWEEN 30 AND 34 THEN 'Division 4'
    ELSE 'Division U'
  END;
$$;

CREATE OR REPLACE FUNCTION public.init_primary_school_settings()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
  IF NEW.school_type = 'Primary School' THEN
    INSERT INTO public.school_settings (school_id, settings, updated_at)
    VALUES (
      NEW.id,
      jsonb_build_object(
        'grading_system', 'primary',
        'grading_scale', 'D1-F9',
        'required_subject_count', 4,
        'primary_grade_bands', jsonb_build_object(
          'D1', 90, 'D2', 80, 'C3', 70, 'C4', 60, 'C5', 55,
          'C6', 50, 'P7', 45, 'P8', 40, 'F9', 0
        )
      ),
      now()
    )
    ON CONFLICT (school_id) DO UPDATE
    SET settings =
      (coalesce(public.school_settings.settings, '{}'::jsonb)
        - 'grading_system' - 'grading_scale' - 'required_subject_count' - 'primary_grade_bands')
      || jsonb_build_object(
        'grading_system', 'primary',
        'grading_scale', 'D1-F9',
        'required_subject_count', 4,
        'primary_grade_bands',
          jsonb_build_object(
            'D1', 90, 'D2', 80, 'C3', 70, 'C4', 60, 'C5', 55,
            'C6', 50, 'P7', 45, 'P8', 40, 'F9', 0
          )
          || CASE
            WHEN jsonb_typeof(public.school_settings.settings->'primary_grade_bands') = 'object'
              THEN public.school_settings.settings->'primary_grade_bands'
            ELSE '{}'::jsonb
          END
      ),
      updated_at = now();
  ELSIF TG_OP = 'UPDATE' AND OLD.school_type = 'Primary School' THEN
    UPDATE public.school_settings
    SET settings = settings - 'grading_system' - 'grading_scale' - 'required_subject_count' - 'primary_grade_bands',
        updated_at = now()
    WHERE school_id = NEW.id;
  END IF;

  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS trg_init_primary_school_settings ON public.schools;
CREATE TRIGGER trg_init_primary_school_settings
  AFTER INSERT OR UPDATE OF school_type ON public.schools
  FOR EACH ROW
  EXECUTE FUNCTION public.init_primary_school_settings();

-- Convert only the previous default (9) on primary templates; custom counts and
-- all secondary-school templates are left as-is.
UPDATE public.report_templates AS rt
SET required_subject_count = 4
FROM public.schools AS s
WHERE rt.school_id = s.id
  AND s.school_type = 'Primary School'
  AND rt.required_subject_count = 9;
