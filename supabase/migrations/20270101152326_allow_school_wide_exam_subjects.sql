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
      AND ss.subject_id = NEW.subject_id
      AND ss.active IS TRUE
      AND (ss.class_id = NEW.class_id OR ss.class_id IS NULL)
  ) THEN
    RAISE EXCEPTION 'The selected subject is not assigned to this class or school.';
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

DROP POLICY IF EXISTS schools_read_own_school_subjects ON public.school_subjects;
CREATE POLICY schools_read_own_school_subjects
  ON public.school_subjects FOR SELECT TO authenticated
  USING (
    public.access_is_admin()
    OR school_id = public.access_current_school_id()
    OR public.ag_is_school_head(school_id)
    OR public.ag_is_school_staff_admin(school_id)
    OR public.ag_has_role(school_id, ARRAY['Director of Studies', 'School Admin', 'Co-Administrator', 'Administrator']::text[])
  );
