-- Uploaded school report cards. ALREADY APPLIED to the ACCESS UG Supabase project; keep this copy in supabase/migrations/.
create table if not exists public.student_report_files (
  id uuid primary key default gen_random_uuid(),
  school_id uuid not null references public.schools(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  class_id uuid references public.classes(id) on delete set null,
  term_id uuid references public.academic_terms(id) on delete set null,
  title text not null,
  file_path text not null,
  file_name text,
  mime_type text,
  file_size bigint,
  uploaded_by uuid default auth.uid(),
  client_mutation_id text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists student_report_files_student_idx on public.student_report_files(student_id, term_id);
create index if not exists student_report_files_school_idx on public.student_report_files(school_id);
create unique index if not exists student_report_files_cmid_uq on public.student_report_files(client_mutation_id) where client_mutation_id is not null;
drop trigger if exists student_report_files_touch on public.student_report_files;
create trigger student_report_files_touch before update on public.student_report_files for each row execute function public.access_offline_sync_touch_updated_at();

alter table public.student_report_files enable row level security;

create policy student_report_files_read on public.student_report_files for select to authenticated using (
  public.access_is_admin()
  or exists (select 1 from public.schools sc where sc.id = student_report_files.school_id and sc.created_by = (select auth.uid()))
  or exists (select 1 from public.teachers t where t.school_id = student_report_files.school_id and t.auth_user_id = (select auth.uid()))
  or exists (select 1 from public.students s where s.id = student_report_files.student_id and s.auth_user_id = (select auth.uid()))
  or exists (select 1 from public.parent_student_links l where l.student_id = student_report_files.student_id and l.parent_user_id = (select auth.uid()))
);
create policy student_report_files_staff_write on public.student_report_files for all to authenticated using (
  public.access_is_admin()
  or exists (select 1 from public.schools sc where sc.id = student_report_files.school_id and sc.created_by = (select auth.uid()))
  or exists (select 1 from public.teachers t where t.school_id = student_report_files.school_id and t.auth_user_id = (select auth.uid()))
) with check (
  public.access_is_admin()
  or exists (select 1 from public.schools sc where sc.id = student_report_files.school_id and sc.created_by = (select auth.uid()))
  or exists (select 1 from public.teachers t where t.school_id = student_report_files.school_id and t.auth_user_id = (select auth.uid()))
);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('student-report-cards', 'student-report-cards', false, 10485760, array['application/pdf','image/jpeg','image/png','image/webp'])
on conflict (id) do nothing;

create policy student_report_cards_read on storage.objects for select to authenticated using (
  bucket_id = 'student-report-cards' and (
    public.access_is_admin()
    or exists (select 1 from public.schools sc where sc.id::text = (storage.foldername(name))[1] and sc.created_by = (select auth.uid()))
    or exists (select 1 from public.teachers t where t.school_id::text = (storage.foldername(name))[1] and t.auth_user_id = (select auth.uid()))
    or exists (select 1 from public.students s where s.id::text = (storage.foldername(name))[2] and s.auth_user_id = (select auth.uid()))
    or exists (select 1 from public.parent_student_links l where l.student_id::text = (storage.foldername(name))[2] and l.parent_user_id = (select auth.uid()))
  )
);
create policy student_report_cards_staff_insert on storage.objects for insert to authenticated with check (
  bucket_id = 'student-report-cards' and (
    public.access_is_admin()
    or exists (select 1 from public.schools sc where sc.id::text = (storage.foldername(name))[1] and sc.created_by = (select auth.uid()))
    or exists (select 1 from public.teachers t where t.school_id::text = (storage.foldername(name))[1] and t.auth_user_id = (select auth.uid()))
  )
);
create policy student_report_cards_staff_update on storage.objects for update to authenticated using (
  bucket_id = 'student-report-cards' and (
    public.access_is_admin()
    or exists (select 1 from public.schools sc where sc.id::text = (storage.foldername(name))[1] and sc.created_by = (select auth.uid()))
    or exists (select 1 from public.teachers t where t.school_id::text = (storage.foldername(name))[1] and t.auth_user_id = (select auth.uid()))
  )
);
create policy student_report_cards_staff_delete on storage.objects for delete to authenticated using (
  bucket_id = 'student-report-cards' and (
    public.access_is_admin()
    or exists (select 1 from public.schools sc where sc.id::text = (storage.foldername(name))[1] and sc.created_by = (select auth.uid()))
    or exists (select 1 from public.teachers t where t.school_id::text = (storage.foldername(name))[1] and t.auth_user_id = (select auth.uid()))
  )
);
