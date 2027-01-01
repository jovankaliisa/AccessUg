DROP POLICY IF EXISTS exam_sessions_read_school_scope ON public.exam_sessions;
CREATE POLICY exam_sessions_read_school_scope
  ON public.exam_sessions FOR SELECT TO authenticated
  USING (
    public.access_is_admin()
    OR public.ag_is_school_head(school_id)
    OR public.ag_is_school_staff_admin(school_id)
    OR public.ag_has_role(school_id, ARRAY['dos']::text[])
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
    OR public.ag_has_role(school_id, ARRAY['dos']::text[])
  )
  WITH CHECK (
    public.access_is_admin()
    OR public.ag_is_school_head(school_id)
    OR public.ag_is_school_staff_admin(school_id)
    OR public.ag_has_role(school_id, ARRAY['dos']::text[])
  );
