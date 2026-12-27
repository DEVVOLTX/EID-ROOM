-- =====================================================================
--  غرفة العيد · حذف الغرفة + كود مخصص + هوية واحدة لعدة غرف
--  الصق البلوك ده كله في: Supabase → SQL Editor → New query → Run
--  آمن يتنفّذ أكتر من مرة.
-- =====================================================================

-- 1) كلمة سر الحذف + حذف الغرفة ---------------------------------------
alter table public.eid_rooms add column if not exists delete_hash text;

-- صاحب الغرفة بيحط كلمة سر الحذف (بصمتها بس بتتخزن)
create or replace function public.eid_set_delete_pass(p_code text, p_hash text, p_pass_hash text)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  if p_pass_hash is null or length(p_pass_hash) < 16 then raise exception 'bad_pass'; end if;
  update eid_rooms
     set delete_hash = p_pass_hash,
         updated_at  = now()
   where code = upper(btrim(coalesce(p_code, '')))
     and owner_hash = p_hash;
  return found;
end $$;

-- الحذف: مفتاح صاحب الغرفة + كلمة السر، والاتنين بيتحققوا في السيرفر
create or replace function public.eid_delete_room(p_code text, p_hash text, p_pass_hash text)
returns boolean
language plpgsql security definer set search_path = public
as $$
begin
  delete from eid_rooms r
   where r.code = upper(btrim(coalesce(p_code, '')))
     and r.owner_hash = p_hash
     and r.delete_hash is not null
     and r.delete_hash = p_pass_hash;
  return found;   -- الهدايا والتهنئات والزيارات بتتمسح معاها بالـ cascade
end $$;

-- 2) كود مخصص: تحقق من الشكل والكلمات المحجوزة -----------------------
create or replace function public.eid_code_ok(p_code text)
returns boolean
language plpgsql immutable
as $$
declare
  c text;
  bad text[] := array['admin','api','support','help','www','app','eid','test','null','undefined','root','login'];
begin
  c := lower(btrim(coalesce(p_code, '')));
  if length(c) < 3 or length(c) > 24 then return false; end if;
  if c !~ '^[a-z0-9_-]+$' then return false; end if;
  if c = any(bad) then return false; end if;
  return true;
end $$;

create or replace function public.eid_create_room(p_code text, p_hash text, p_state jsonb)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare c text;
begin
  c := upper(btrim(coalesce(p_code, '')));
  if not eid_code_ok(c) then raise exception 'bad_code'; end if;
  if p_hash is null or length(p_hash) < 32 then raise exception 'bad_hash'; end if;
  if p_state is null then raise exception 'bad_state'; end if;

  insert into eid_rooms (code, title, state, owner_hash)
  values (c, coalesce(nullif(p_state->>'title', ''), 'غرفة العيد'), p_state, p_hash)
  on conflict (code) do nothing;

  return found;   -- false = الكود محجوز، جرّب غيره
end $$;

-- 3) هوية واحدة لعدة غرف ---------------------------------------------
create table if not exists public.eid_owner_rooms (
  rec_hash text not null,
  code     text not null references public.eid_rooms(code) on delete cascade,
  primary key (rec_hash, code)
);
alter table public.eid_owner_rooms enable row level security;
revoke all on public.eid_owner_rooms from anon, authenticated;

create or replace function public.eid_claim_room(p_code text, p_hash text, p_rec_hash text)
returns boolean
language plpgsql security definer set search_path = public
as $$
declare c text;
begin
  c := upper(btrim(coalesce(p_code, '')));
  if p_rec_hash is null or length(p_rec_hash) < 32 then raise exception 'bad_code'; end if;
  if not exists (select 1 from eid_rooms where code = c and owner_hash = p_hash) then
    raise exception 'forbidden';
  end if;

  insert into eid_owner_rooms (rec_hash, code) values (p_rec_hash, c)
  on conflict do nothing;

  update eid_rooms set recovery_hash = p_rec_hash where code = c and owner_hash = p_hash;
  return true;
end $$;

create or replace function public.eid_recover_owner(p_rec_hash text, p_new_hash text)
returns jsonb
language plpgsql security definer set search_path = public
as $$
declare rooms jsonb;
begin
  if p_new_hash is null or length(p_new_hash) < 32 then raise exception 'bad_hash'; end if;
  if not exists (select 1 from eid_owner_rooms where rec_hash = p_rec_hash) then
    raise exception 'wrong_recovery';
  end if;

  update eid_rooms r
     set owner_hash = p_new_hash, updated_at = now()
   where r.code in (select code from eid_owner_rooms where rec_hash = p_rec_hash);

  select coalesce(jsonb_agg(code order by code), '[]'::jsonb) into rooms
    from eid_owner_rooms where rec_hash = p_rec_hash;

  return jsonb_build_object('rooms', rooms);
end $$;

-- 4) الصلاحيات --------------------------------------------------------
revoke all on function public.eid_set_delete_pass(text, text, text) from public;
revoke all on function public.eid_delete_room(text, text, text)     from public;
revoke all on function public.eid_code_ok(text)                    from public;
revoke all on function public.eid_claim_room(text, text, text)     from public;
revoke all on function public.eid_recover_owner(text, text)        from public;

grant execute on function public.eid_set_delete_pass(text, text, text) to anon, authenticated;
grant execute on function public.eid_delete_room(text, text, text)     to anon, authenticated;
grant execute on function public.eid_code_ok(text)                 to anon, authenticated;
grant execute on function public.eid_claim_room(text, text, text)  to anon, authenticated;
grant execute on function public.eid_recover_owner(text, text)     to anon, authenticated;

notify pgrst, 'reload schema';
