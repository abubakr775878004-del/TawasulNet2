-- دليل موزعي شبكة تواصل والصور
-- ينفذ مرة واحدة من Supabase SQL Editor بعد مراجعة النسخة الاحتياطية.

create table if not exists public.distributor_directory (
  id uuid primary key default gen_random_uuid(),
  distributor_id uuid not null unique references public.profiles(id) on delete cascade,
  distributor_name text,
  shop_name text not null,
  area text not null,
  phone text not null,
  image_path text,
  public_consent boolean not null default false,
  status text not null default 'pending'
    check (status in ('pending', 'approved', 'rejected', 'suspended')),
  admin_note text,
  reviewed_by uuid references public.profiles(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint distributor_directory_shop_name_check check (length(trim(shop_name)) between 2 and 120),
  constraint distributor_directory_area_check check (length(trim(area)) between 2 and 120),
  constraint distributor_directory_phone_check check (length(trim(phone)) between 5 and 30)
);

create index if not exists distributor_directory_public_idx
  on public.distributor_directory (status, public_consent, area);

alter table public.distributor_directory enable row level security;

drop policy if exists distributor_directory_owner_select on public.distributor_directory;
create policy distributor_directory_owner_select
  on public.distributor_directory for select to authenticated
  using (distributor_id = auth.uid());

drop policy if exists distributor_directory_owner_insert on public.distributor_directory;
create policy distributor_directory_owner_insert
  on public.distributor_directory for insert to authenticated
  with check (
    distributor_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'distributor'
    )
  );

drop policy if exists distributor_directory_owner_update on public.distributor_directory;
create policy distributor_directory_owner_update
  on public.distributor_directory for update to authenticated
  using (distributor_id = auth.uid())
  with check (
    distributor_id = auth.uid()
    and status = 'pending'
    and reviewed_by is null
    and reviewed_at is null
  );

drop policy if exists distributor_directory_admin_all on public.distributor_directory;
create policy distributor_directory_admin_all
  on public.distributor_directory for all to authenticated
  using (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin' and p.status = 'active'
    )
  )
  with check (
    exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin' and p.status = 'active'
    )
  );

-- مساحة خاصة: لا يمكن عرض الصور مباشرة دون رابط موقّع من الخادم.
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'distributor-directory',
  'distributor-directory',
  false,
  5242880,
  array['image/jpeg', 'image/png', 'image/webp']
)
on conflict (id) do update
set public = false,
    file_size_limit = 5242880,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists directory_images_owner_insert on storage.objects;
create policy directory_images_owner_insert
  on storage.objects for insert to authenticated
  with check (
    bucket_id = 'distributor-directory'
    and (storage.foldername(name))[1] = auth.uid()::text
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'distributor'
    )
  );

drop policy if exists directory_images_owner_update on storage.objects;
create policy directory_images_owner_update
  on storage.objects for update to authenticated
  using (
    bucket_id = 'distributor-directory'
    and (storage.foldername(name))[1] = auth.uid()::text
  )
  with check (
    bucket_id = 'distributor-directory'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists directory_images_owner_delete on storage.objects;
create policy directory_images_owner_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'distributor-directory'
    and (storage.foldername(name))[1] = auth.uid()::text
  );

drop policy if exists directory_images_admin_read on storage.objects;
create policy directory_images_admin_read
  on storage.objects for select to authenticated
  using (
    bucket_id = 'distributor-directory'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin' and p.status = 'active'
    )
  );

drop policy if exists directory_images_admin_delete on storage.objects;
create policy directory_images_admin_delete
  on storage.objects for delete to authenticated
  using (
    bucket_id = 'distributor-directory'
    and exists (
      select 1 from public.profiles p
      where p.id = auth.uid() and p.role = 'admin' and p.status = 'active'
    )
  );

-- صلاحيات الجدول: لا وصول مباشر للزوار؛ القراءة العامة تمر عبر API محدود.
revoke all on table public.distributor_directory from anon;
grant select, insert, update on table public.distributor_directory to authenticated;
grant all on table public.distributor_directory to service_role;
