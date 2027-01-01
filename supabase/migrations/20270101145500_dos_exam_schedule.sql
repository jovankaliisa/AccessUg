CREATE TABLE IF NOT EXISTS public.exam_sessions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  school_id uuid NOT NULL REFERENCES public.schools(id) ON DELETE CASCADE,
  class_id uuid NOT NULL REFERENCES public.classes(id) ON DELETE RESTRICT,
  subject_id uuid NOT NULL REFERENCES public.subjects(id) ON DELETE RESTRICT,
  term_id uuid NOT NULL REFERENCES public.academic_terms(id) ON DELETE RESTRICT,
  supervisor_teacher_id uuid NOT NULL REFERENCES public.teachers(id) ON DELETE RESTRICT,
  title text NOT NULL CHECK (length(btrim(title)) BETWEEN 1 AND 160),
  room text NOT NULL CHECK (length(btrim(room)) BETWEEN 1 AND 120),
  starts_at timestamptz NOT NULL,
  ends_at timestamptz NOT NULL,
  status text NOT NULL DEFAULT 'scheduled' CHECK (status IN ('scheduled', 'completed', 'cancelled')),
  created_by uuid REFERENCES auth.users(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  CHECK (ends_at > starts_at)
);

CREATE INDEX IF NOT EXISTS exam_sessions_school_start_idx
  ON public.exam_sessions (school_id, starts_at);
CREATE INDEX IF NOT EXISTS exam_sessions_supervisor_start_idx
  ON public.exam_sessions (supervisor_teacher_id, starts_at)
  WHERE supervisor_teacher_id IS NOT NULL;
CREATE INDEX IF NOT EXISTS exam_sessions_class_start_idx
  ON public.exam_sessions (class_id, starts_at);

CREATE OR REPLACE FUNCTION public.ag_validate_exam_session_scope()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = pg_catalog, public
AS $$
BEGIN
  NEW.title := btrim(NEW.title);
  NEW.room := btrim(NEW.room);

  IF NOT EXISTS (
    SELECT 1 FROM public.classes c
    WHERE c.id = NEW.class_id AND c.school_id = NEW.school_id
  ) THEN
    RAISE EXCEPTION 'The selected class does not belong to this school.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.academic_terms t
    WHERE t.id = NEW.term_id AND t.school_id = NEW.school_id
  ) THEN
    RAISE EXCEPTION 'The selected academic term does not belong to this school.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.school_subjects ss
    WHERE ss.school_id = NEW.school_id
      AND ss.class_id = NEW.class_id
      AND ss.subject_id = NEW.subject_id
      AND ss.active IS TRUE
  ) THEN
    RAISE EXCEPTION 'The selected subject is not assigned to this class.';
  END IF;

  IF NOT EXISTS (
    SELECT 1 FROM public.teachers t
    WHERE t.id = NEW.supervisor_teacher_id AND t.school_id = NEW.school_id
  ) THEN
    RAISE EXCEPTION 'The selected supervising teacher does not belong to this school.';
  END IF;

  IF NEW.status = 'scheduled' AND EXISTS (
    SELECT 1
    FROM public.exam_sessions e
    WHERE e.id IS DISTINCT FROM NEW.id
      AND e.school_id = NEW.school_id
      AND e.status = 'scheduled'
      AND e.starts_at < NEW.ends_at
      AND e.ends_at > NEW.starts_at
      AND (
        e.class_id = NEW.class_id
        OR e.supervisor_teacher_id = NEW.supervisor_teacher_id
        OR lower(btrim(e.room)) = lower(NEW.room)
      )
  ) THEN
    RAISE EXCEPTION 'The class, room, or supervising teacher is already scheduled during this time.';
  END IF;

  NEW.updated_at := now();
  RETURN NEW;
END;
$$;

DROP TRIGGER IF EXISTS exam_sessions_validate_scope ON public.exam_sessions;
CREATE TRIGGER exam_sessions_validate_scope
  BEFORE INSERT OR UPDATE ON public.exam_sessions
  FOR EACH ROW EXECUTE FUNCTION public.ag_validate_exam_session_scope();

ALTER TABLE public.exam_sessions ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON public.exam_sessions FROM anon;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.exam_sessions TO authenticated;

DROP POLICY IF EXISTS exam_sessions_read_school_scope ON public.exam_sessions;
CREATE POLICY exam_sessions_read_school_scope
  ON public.exam_sessions FOR SELECT TO authenticated
  USING (
    public.access_is_admin()
    OR public.ag_is_school_head(school_id)
    OR public.ag_is_school_staff_admin(school_id)
    OR public.ag_has_role(school_id, ARRAY['Director of Studies']::text[])
    OR public.ag_my_teacher_id(school_id) = supervisor_teacher_id
    OR EXISTS (
      SELECT 1
      FROM public.students s
      WHERE s.school_id = exam_sessions.school_id
        AND s.class_id = exam_sessions.class_id
        AND (s.auth_user_id = (SELECT auth.uid()) OR s.user_id = (SELECT auth.uid()))
    )
    OR EXISTS (
      SELECT 1
      FROM public.students s
      WHERE s.school_id = exam_sessions.school_id
        AND s.class_id = exam_sessions.class_id
        AND public.ag_is_parent_of(s.id)
    )
  );

DROP POLICY IF EXISTS exam_sessions_manage_school_scope ON public.exam_sessions;
CREATE POLICY exam_sessions_manage_school_scope
  ON public.exam_sessions FOR ALL TO authenticated
  USING (
    public.access_is_admin()
    OR public.ag_is_school_head(school_id)
    OR public.ag_is_school_staff_admin(school_id)
    OR public.ag_has_role(school_id, ARRAY['Director of Studies', 'School Admin', 'Co-Administrator', 'Administrator']::text[])
  )
  WITH CHECK (
    public.access_is_admin()
    OR public.ag_is_school_head(school_id)
    OR public.ag_is_school_staff_admin(school_id)
    OR public.ag_has_role(school_id, ARRAY['Director of Studies', 'School Admin', 'Co-Administrator', 'Administrator']::text[])
  );

INSERT INTO public.staff_dashboard_routes (role_key, path, label, description)
VALUES ('dos', 'dos-dashboard.html', 'Director of Studies', 'Academic leadership, examination timetable, and invigilation workspace.')
ON CONFLICT (role_key) DO UPDATE
SET path = EXCLUDED.path,
    label = EXCLUDED.label,
    description = EXCLUDED.description,
    updated_at = now();

INSERT INTO public.role_page_access (school_id, role_key, page_key)
SELECT s.id, 'dos', 'exam-schedule'
FROM public.schools s
WHERE NOT EXISTS (
  SELECT 1 FROM public.role_page_access r
  WHERE r.school_id = s.id
    AND r.role_key = 'dos'
    AND r.page_key = 'exam-schedule'
);
