-- =====================================================================
--  غرفة العيد · الهدايا بين الناس على Supabase
--  الصق البلوك ده كله مرة واحدة في: Supabase → SQL Editor → New query → Run
--  المشروع: imogigcsqdmzmaizbejq (نفس مشروع فولتهب)
--  آمن يتنفّذ أكتر من مرة (if not exists / or replace / drop policy).
-- =====================================================================

-- 1) الجداول -----------------------------------------------------------
create table if not exists public.eid_rooms (
  code       text primary key,                 -- كود الغرفة اللي بيتشارك (6 حروف)
  title      text not null default 'غرفة العيد',
  state      jsonb not null,                   -- التزيين والشخصية والموسيقى
  locked     boolean not null default false,   -- التزيين مقفول
  gifts_open boolean not null default true,    -- استقبال الهدايا مفتوح
  owner_hash text not null,                    -- بصمة مفتاح صاحب الغرفة (مش بتتقري من المتصفح)
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.eid_gifts (
  id         bigserial primary key,
  code       text not null references public.eid_rooms(code) on delete cascade,
  name       text not null,
  msg        text not null,
  kind       text not null default 'present',
  visitor    text not null default '',
  opened     boolean not null default false,
  created_at timestamptz not null default now()
);
create index if not exists eid_gifts_code_created_idx
  on public.eid_gifts (code, created_at desc);

create table if not exists public.eid_visits (
  code       text not null references public.eid_rooms(code) on delete cascade,
  visitor    text not null,
  day        date not null default ((now() at time zone 'Africa/Cairo')::date),
  created_at timestamptz not null default now(),
  primary key (code, visitor, day)
);

-- 2) الصلاحيات: مفيش كتابة مباشرة من المتصفح، كله عبر الدوال ----------
alter table public.eid_rooms  enable row level security;
alter table public.eid_gifts  enable row level security;
alter table public.eid_visits enable row level security;

drop policy if exists eid_rooms_read on public.eid_rooms;
create policy eid_rooms_read on public.eid_rooms
  for select to anon, authenticated using (true);

revoke all on public.eid_rooms  from anon, authenticated;
revoke all on public.eid_gifts  from anon, authenticated;
revoke all on public.eid_visits from anon, authenticated;

-- الزائر يقرا الغرفة (تزيينها) بس مش مفتاح صاحبها
grant select (code, title, state, locked, gifts_open, created_at, updated_at)
  on public.eid_rooms to anon, authenticated;

-- 3) الدوال ------------------------------------------------------------
create or replace function public.eid_create_room(p_code text, p_hash text, p_state jsonb)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare
  c text;
begin
  c := upper(btrim(coalesce(p_code, '')));
  if length(c) < 4 or length(c) > 24 then raise exception 'bad_code'; end if;
  if p_hash is null or length(p_hash) < 32 then raise exception 'bad_hash'; end if;
  if p_state is null then raise exception 'bad_state'; end if;

  insert into eid_rooms (code, title, state, owner_hash)
  values (c, coalesce(nullif(p_state->>'title', ''), 'غرفة العيد'), p_state, p_hash)
  on conflict (code) do nothing;

  return found;   -- false = الكود محجوز، جرّب كود تاني
end $$;

create or replace function public.eid_save_room(
  p_code text, p_hash text, p_state jsonb, p_locked boolean, p_gifts_open boolean)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  update eid_rooms
     set state      = coalesce(p_state, state),
         locked     = coalesce(p_locked, locked),
         gifts_open = coalesce(p_gifts_open, gifts_open),
         title      = coalesce(nullif(p_state->>'title', ''), title),
         updated_at = now()
   where code = upper(btrim(p_code))
     and owner_hash = p_hash;
  return found;   -- false = المفتاح مش بتاع الغرفة
end $$;

create or replace function public.eid_visit(p_code text, p_visitor text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare c text;
begin
  c := upper(btrim(coalesce(p_code, '')));
  if not exists (select 1 from eid_rooms where code = c) then
    raise exception 'no_room';
  end if;

  insert into eid_visits (code, visitor)
  values (c, left(coalesce(p_visitor, ''), 40))
  on conflict do nothing;

  -- مفيش عدادات راجعة للزائر: الأرقام دي لصاحب الغرفة بس (eid_room_stats)
  return jsonb_build_object('ok', true);
end $$;

create or replace function public.eid_room_stats(p_code text, p_hash text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare c text;
begin
  c := upper(btrim(coalesce(p_code, '')));
  if not exists (select 1 from eid_rooms where code = c and owner_hash = p_hash) then
    raise exception 'forbidden';
  end if;
  return jsonb_build_object(
    'visits',    (select count(*) from eid_visits where code = c),
    'gifts',     (select count(*) from eid_gifts where code = c),
    'unopened',  (select count(*) from eid_gifts where code = c and opened = false),
    'gifts_open',(select gifts_open from eid_rooms where code = c)
  );
end $$;

create or replace function public.eid_send_gift(
  p_code text, p_name text, p_msg text, p_kind text, p_visitor text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  c text;
  nm text;
  mg text;
  open_now boolean;
  recent int;
  total int;
  rid bigint;
begin
  c  := upper(btrim(coalesce(p_code, '')));
  nm := btrim(coalesce(p_name, ''));
  mg := btrim(coalesce(p_msg, ''));

  if nm = '' then raise exception 'name_required'; end if;
  if mg = '' then raise exception 'msg_required'; end if;
  if length(nm) > 40 or length(mg) > 400 then raise exception 'too_long'; end if;

  select gifts_open into open_now from eid_rooms where code = c;
  if not found then raise exception 'no_room'; end if;
  if open_now is false then raise exception 'gifts_closed'; end if;

  -- حد أقصى 8 هدايا من نفس الجهاز في نص ساعة
  select count(*) into recent
    from eid_gifts
   where code = c
     and visitor = left(coalesce(p_visitor, ''), 40)
     and created_at > now() - interval '30 minutes';
  if recent >= 8 then raise exception 'rate_limited'; end if;

  -- حد أقصى 300 هدية للغرفة
  select count(*) into total from eid_gifts where code = c;
  if total >= 300 then raise exception 'room_full'; end if;

  insert into eid_gifts (code, name, msg, kind, visitor)
  values (c, left(nm, 40), left(mg, 400),
          left(coalesce(nullif(btrim(p_kind), ''), 'present'), 20),
          left(coalesce(p_visitor, ''), 40))
  returning id into rid;

  return jsonb_build_object('id', rid, 'created_at', now());
end $$;

create or replace function public.eid_read_gifts(p_code text, p_hash text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare c text;
begin
  c := upper(btrim(coalesce(p_code, '')));
  if not exists (select 1 from eid_rooms where code = c and owner_hash = p_hash) then
    raise exception 'forbidden';
  end if;
  return coalesce((
    select jsonb_agg(jsonb_build_object(
             'id', g.id, 'name', g.name, 'msg', g.msg,
             'kind', g.kind, 'opened', g.opened, 't', g.created_at)
           order by g.created_at desc)
      from eid_gifts g where g.code = c), '[]'::jsonb);
end $$;

create or replace function public.eid_open_gift(p_code text, p_hash text, p_id bigint)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  update eid_gifts g
     set opened = true
   where g.id = p_id
     and g.code = upper(btrim(p_code))
     and exists (select 1 from eid_rooms r
                  where r.code = g.code and r.owner_hash = p_hash);
  return found;
end $$;

create or replace function public.eid_delete_gift(p_code text, p_hash text, p_id bigint)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  delete from eid_gifts g
   where g.id = p_id
     and g.code = upper(btrim(p_code))
     and exists (select 1 from eid_rooms r
                  where r.code = g.code and r.owner_hash = p_hash);
  return found;
end $$;

-- 4) صلاحيات تنفيذ الدوال للزوار --------------------------------------
revoke all on function public.eid_create_room(text, text, jsonb)      from public;
revoke all on function public.eid_save_room(text, text, jsonb, boolean, boolean) from public;
revoke all on function public.eid_visit(text, text)                   from public;
revoke all on function public.eid_room_stats(text, text)              from public;
revoke all on function public.eid_send_gift(text, text, text, text, text) from public;
revoke all on function public.eid_read_gifts(text, text)              from public;
revoke all on function public.eid_open_gift(text, text, bigint)       from public;
revoke all on function public.eid_delete_gift(text, text, bigint)     from public;

grant execute on function public.eid_create_room(text, text, jsonb)   to anon, authenticated;
grant execute on function public.eid_save_room(text, text, jsonb, boolean, boolean) to anon, authenticated;
grant execute on function public.eid_visit(text, text)                to anon, authenticated;
grant execute on function public.eid_room_stats(text, text)           to anon, authenticated;
grant execute on function public.eid_send_gift(text, text, text, text, text) to anon, authenticated;
grant execute on function public.eid_read_gifts(text, text)           to anon, authenticated;
grant execute on function public.eid_open_gift(text, text, bigint)    to anon, authenticated;
grant execute on function public.eid_delete_gift(text, text, bigint)  to anon, authenticated;

-- =====================================================================
--  خلص. متبقّي حاجة واحدة بعد كده:
--  Supabase → Database → Replication (أو Realtime → Settings) اتأكد إن
--  Realtime شغال على المشروع. الجداول مش محتاجة تتضاف للـ replication،
--  لأن البث هنا Broadcast على قناة، مش تغييرات جداول.
-- =====================================================================

-- 5) موسيقى الغرفة (Storage) -------------------------------------------
-- 1) الباكِت: قراءة عامة، حد 3 ميجا للملف، أنواع صوت بس
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('eid-music', 'eid-music', true, 3145728,
        array['audio/mpeg','audio/mp4','audio/aac','audio/ogg','audio/wav','audio/x-wav','audio/webm','audio/x-m4a','audio/m4a'])
on conflict (id) do update
   set public             = true,
       file_size_limit    = excluded.file_size_limit,
       allowed_mime_types = excluded.allowed_mime_types;

-- 2) الصلاحيات: أي حد يقرا، والرفع بس جوه فولدر غرفة موجودة
drop policy if exists "eid music read"    on storage.objects;
drop policy if exists "eid music write"   on storage.objects;
drop policy if exists "eid music replace" on storage.objects;

create policy "eid music read" on storage.objects
  for select to anon, authenticated
  using (bucket_id = 'eid-music');

create policy "eid music write" on storage.objects
  for insert to anon, authenticated
  with check (
    bucket_id = 'eid-music'
    and exists (
      select 1 from public.eid_rooms r
       where r.code = upper(split_part(storage.objects.name, '/', 1))
    )
  );

create policy "eid music replace" on storage.objects
  for update to anon, authenticated
  using (bucket_id = 'eid-music')
  with check (
    bucket_id = 'eid-music'
    and exists (
      select 1 from public.eid_rooms r
       where r.code = upper(split_part(storage.objects.name, '/', 1))
    )
  );

notify pgrst, 'reload schema';
