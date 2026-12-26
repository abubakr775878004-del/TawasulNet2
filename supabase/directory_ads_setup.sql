-- إعلانات محلية يديرها المدير فقط وتظهر في الدليل العام خلال مدتها.
create table if not exists public.directory_ads (
  id uuid primary key default gen_random_uuid(),
  title text not null check (length(trim(title)) between 2 and 120),
  business_name text not null check (length(trim(business_name)) between 2 and 120),
  description text,
  image_path text,
  phone text,
  whatsapp text,
  target_url text,
  starts_at timestamptz not null,
  ends_at timestamptz not null,
  is_active boolean not null default true,
  sort_order integer not null default 0,
  created_by uuid not null references public.profiles(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint directory_ads_valid_period check (ends_at > starts_at)
);

create index if not exists directory_ads_public_period_idx
  on public.directory_ads (is_active, starts_at, ends_at, sort_order);

alter table public.directory_ads enable row level security;
revoke all on table public.directory_ads from anon, authenticated;
grant all on table public.directory_ads to service_role;

drop policy if exists directory_ads_admin_all on public.directory_ads;
create policy directory_ads_admin_all
  on public.directory_ads for all to authenticated
  using (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.status = 'active'
  ))
  with check (exists (
    select 1 from public.profiles p
    where p.id = auth.uid() and p.role = 'admin' and p.status = 'active'
  ));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('directory-ads', 'directory-ads', false, 15728640,
        array['image/jpeg', 'image/png', 'image/webp'])
on conflict (id) do update
set public = false,
    file_size_limit = 15728640,
    allowed_mime_types = array['image/jpeg', 'image/png', 'image/webp'];

drop policy if exists directory_ads_admin_upload on storage.objects;
create policy directory_ads_admin_upload on storage.objects
for insert to authenticated
with check (
  bucket_id = 'directory-ads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.profiles p
              where p.id = auth.uid() and p.role = 'admin' and p.status = 'active')
);

drop policy if exists directory_ads_admin_update on storage.objects;
create policy directory_ads_admin_update on storage.objects
for update to authenticated
using (
  bucket_id = 'directory-ads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.profiles p
              where p.id = auth.uid() and p.role = 'admin' and p.status = 'active')
)
with check (
  bucket_id = 'directory-ads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.profiles p
              where p.id = auth.uid() and p.role = 'admin' and p.status = 'active')
);

drop policy if exists directory_ads_admin_delete on storage.objects;
create policy directory_ads_admin_delete on storage.objects
for delete to authenticated
using (
  bucket_id = 'directory-ads'
  and (storage.foldername(name))[1] = auth.uid()::text
  and exists (select 1 from public.profiles p
              where p.id = auth.uid() and p.role = 'admin' and p.status = 'active')
);

drop policy if exists directory_ads_admin_read on storage.objects;
create policy directory_ads_admin_read on storage.objects
for select to authenticated
using (
  bucket_id = 'directory-ads'
  and exists (select 1 from public.profiles p
              where p.id = auth.uid() and p.role = 'admin' and p.status = 'active')
);
