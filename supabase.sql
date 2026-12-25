-- Run once in the SQL editor. Also enable Authentication > Sign In / Providers > Anonymous sign-ins.
create table public.rooms(code text primary key, a uuid not null, b uuid, created_at timestamptz not null default now());
alter table public.rooms enable row level security;
grant select on public.rooms to authenticated;
create policy "members see room" on public.rooms for select to authenticated using (auth.uid() in (a,b));

create function public.is_member(c text) returns boolean language sql stable security definer set search_path='' as
$$ select exists(select 1 from public.rooms where code=c and auth.uid() in (a,b)) $$;

create function public.create_room() returns text language plpgsql security definer set search_path='' as $$
declare c text := upper(substr(replace(gen_random_uuid()::text,'-',''),1,10));
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  insert into public.rooms(code,a) values(c,auth.uid()); return c;
end $$;

create function public.join_room(p_code text) returns text language plpgsql security definer set search_path='' as $$
declare c text := upper(trim(p_code));
begin
  if auth.uid() is null then raise exception 'Sign in required'; end if;
  update public.rooms set b=auth.uid() where code=c and b is null and a<>auth.uid();
  if public.is_member(c) then return c; end if;
  raise exception 'Room not found or already full';
end $$;

create function public.delete_room(p_code text) returns void language sql security definer set search_path='' as
$$ delete from public.rooms where code=p_code and auth.uid() in (a,b) $$;

revoke execute on function public.create_room(), public.join_room(text), public.delete_room(text) from public, anon;
grant execute on function public.create_room(), public.join_room(text), public.delete_room(text) to authenticated;

insert into storage.buckets(id,name,public,file_size_limit,allowed_mime_types) values('booth','booth',false,5242880,'{image/jpeg}')
on conflict (id) do update set public=false, file_size_limit=5242880, allowed_mime_types='{image/jpeg}';
-- remove the old open policies
drop policy if exists "booth read" on storage.objects;
drop policy if exists "booth add" on storage.objects;
drop policy if exists "booth replace" on storage.objects;

create policy "room read" on storage.objects for select to authenticated using (bucket_id='booth' and public.is_member((storage.foldername(name))[1]));
create policy "room add" on storage.objects for insert to authenticated with check (bucket_id='booth' and public.is_member((storage.foldername(name))[1]) and (storage.foldername(name))[2]=auth.uid()::text);
create policy "room replace" on storage.objects for update to authenticated using (bucket_id='booth' and public.is_member((storage.foldername(name))[1]) and (storage.foldername(name))[2]=auth.uid()::text);
create policy "room erase" on storage.objects for delete to authenticated using (bucket_id='booth' and public.is_member((storage.foldername(name))[1]));

create policy "room listen" on realtime.messages for select to authenticated using (realtime.topic() like 'room:%' and public.is_member(substr(realtime.topic(),6)));
create policy "room send" on realtime.messages for insert to authenticated with check (realtime.topic() like 'room:%' and public.is_member(substr(realtime.topic(),6)));
