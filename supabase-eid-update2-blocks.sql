-- =====================================================================
--  غرفة العيد · نفس كود supabase-eid-update2.sql لكن مقسّم 5 بلوكات صغيرة
--  نفّذ كل بلوك لوحده في SQL Editor واستنى «Success» قبل اللي بعده.
--  كل بلوك آمن يتنفّذ أكتر من مرة.
-- =====================================================================

-- ====================================================================
--  BLOCK 1/5 — عمود كود الاسترجاع
-- ====================================================================
alter table public.eid_rooms add column if not exists recovery_hash text;

-- ====================================================================
--  BLOCK 2/5 — جدول حائط التهنئة
-- ====================================================================
create table if not exists public.eid_wall (
  id         bigserial primary key,
  code       text not null references public.eid_rooms(code) on delete cascade,
  name       text not null,
  msg        text not null,
  visitor    text not null default '',
  created_at timestamptz not null default now()
);
create index if not exists eid_wall_code_created_idx
  on public.eid_wall (code, created_at desc);

alter table public.eid_wall enable row level security;
revoke all on public.eid_wall from anon, authenticated;

-- ====================================================================
--  BLOCK 3/5 — دوال كود الاسترجاع
-- ====================================================================
create or replace function public.eid_set_recovery(p_code text, p_hash text, p_recovery_hash text)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  update eid_rooms
     set recovery_hash = nullif(p_recovery_hash, ''),
         updated_at    = now()
   where code = upper(btrim(coalesce(p_code, '')))
     and owner_hash = p_hash;
  return found;
end $$;

create or replace function public.eid_recover_room(
  p_code text, p_recovery_hash text, p_new_hash text)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if p_new_hash is null or length(p_new_hash) < 32 then
    raise exception 'bad_hash';
  end if;
  if p_recovery_hash is null or length(p_recovery_hash) < 32 then
    raise exception 'bad_code';
  end if;

  update eid_rooms
     set owner_hash = p_new_hash,
         updated_at = now()
   where code          = upper(btrim(coalesce(p_code, '')))
     and recovery_hash = p_recovery_hash;

  if not found then
    raise exception 'wrong_recovery';
  end if;
  return true;
end $$;

-- ====================================================================
--  BLOCK 4/5 — دوال الحائط
-- ====================================================================
create or replace function public.eid_post_wall(
  p_code text, p_name text, p_msg text, p_visitor text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare
  c text;
  nm text;
  mg text;
  recent int;
  total int;
  rid bigint;
begin
  c  := upper(btrim(coalesce(p_code, '')));
  nm := btrim(coalesce(p_name, ''));
  mg := btrim(coalesce(p_msg, ''));

  if nm = '' then raise exception 'name_required'; end if;
  if mg = '' then raise exception 'msg_required'; end if;
  if length(nm) > 40 or length(mg) > 160 then raise exception 'too_long'; end if;
  if not exists (select 1 from eid_rooms where code = c) then raise exception 'no_room'; end if;

  select count(*) into recent
    from eid_wall
   where code = c
     and visitor = left(coalesce(p_visitor, ''), 40)
     and created_at > now() - interval '30 minutes';
  if recent >= 5 then raise exception 'rate_limited'; end if;

  select count(*) into total from eid_wall where code = c;
  if total >= 300 then raise exception 'wall_full'; end if;

  insert into eid_wall (code, name, msg, visitor)
  values (c, left(nm, 40), left(mg, 160), left(coalesce(p_visitor, ''), 40))
  returning id into rid;

  return jsonb_build_object('id', rid, 'created_at', now());
end $$;

create or replace function public.eid_read_wall(p_code text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare c text;
begin
  c := upper(btrim(coalesce(p_code, '')));
  if not exists (select 1 from eid_rooms where code = c) then raise exception 'no_room'; end if;
  -- الاسم والرسالة بس: مفيش visitor ولا أي حاجة عن الأجهزة
  return coalesce((
    select jsonb_agg(x order by x->>'t' desc)
      from (
        select jsonb_build_object('id', w.id, 'name', w.name, 'msg', w.msg, 't', w.created_at) as x
          from (select * from eid_wall where code = c order by created_at desc limit 100) w
      ) s), '[]'::jsonb);
end $$;

create or replace function public.eid_delete_wall(p_code text, p_hash text, p_id bigint)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  delete from eid_wall w
   where w.id = p_id
     and w.code = upper(btrim(p_code))
     and exists (select 1 from eid_rooms r where r.code = w.code and r.owner_hash = p_hash);
  return found;
end $$;

-- ====================================================================
--  BLOCK 5/5 — الصلاحيات (بعد ما الـ4 بلوكات ينجحوا)
-- ====================================================================
revoke all on function public.eid_set_recovery(text, text, text)      from public;
revoke all on function public.eid_recover_room(text, text, text)      from public;
revoke all on function public.eid_post_wall(text, text, text, text)   from public;
revoke all on function public.eid_read_wall(text)                     from public;
revoke all on function public.eid_delete_wall(text, text, bigint)     from public;

grant execute on function public.eid_set_recovery(text, text, text)    to anon, authenticated;
grant execute on function public.eid_recover_room(text, text, text)    to anon, authenticated;
grant execute on function public.eid_post_wall(text, text, text, text) to anon, authenticated;
grant execute on function public.eid_read_wall(text)                   to anon, authenticated;
grant execute on function public.eid_delete_wall(text, text, bigint)   to anon, authenticated;

notify pgrst, 'reload schema';
