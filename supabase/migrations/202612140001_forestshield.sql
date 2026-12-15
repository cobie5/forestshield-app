-- Dedicated application schema. Only the server RPC can access these tables.
create schema forestshield;
revoke all on schema forestshield from public, anon, authenticated;
create table forestshield.settings (
 singleton boolean primary key default true check(singleton),
 key_hash text not null,
 area jsonb not null default '{"name":"Butuan City","latitude":8.9475,"longitude":125.5408,"radius":15}'
);
insert into forestshield.settings(key_hash) values ('REPLACE_WITH_SHA256');
create table forestshield.members (
 email text primary key, id uuid unique, full_name text not null,
 role text not null check(role in ('ADMIN','COORDINATOR','REPORTER','FIELD_PERSONNEL'))
);
insert into forestshield.members values(lower('REPLACE_WITH_ADMIN_EMAIL'),null,'ForestShield administrator','ADMIN');
create table forestshield.cases (
 id uuid primary key, version integer not null default 1, body jsonb not null,
 created_at timestamptz default now()
);
create table forestshield.images (
 id uuid primary key, case_id uuid references forestshield.cases on delete cascade, content text not null
);
create index fs_image_case on forestshield.images(case_id);
create table forestshield.usage (member_id uuid,kind text,slot timestamptz,n integer,primary key(member_id,kind,slot));
alter table forestshield.members enable row level security;
alter table forestshield.settings enable row level security;
alter table forestshield.cases enable row level security;
alter table forestshield.images enable row level security;
alter table forestshield.usage enable row level security;

create function public.forestshield_api(server_key text, act text, payload jsonb default '{}')
returns jsonb language plpgsql security definer set search_path = '' as $$
declare
 uid uuid := auth.uid();
 mail text;
 me forestshield.members;
 item jsonb := payload->'item';
 photo jsonb;
 cid uuid := (payload->>'caseId')::uuid;
 hits integer;
begin
 if uid is null or not exists(select from forestshield.settings where key_hash=encode(sha256(convert_to(server_key,'UTF8')),'hex')) then
   raise exception 'Server authorization required';
 end if;
 select lower(email) into mail from auth.users where id=uid and email_confirmed_at is not null and deleted_at is null and (banned_until is null or banned_until<now());
 if mail is null then raise exception 'Confirm your email first'; end if;
 select * into me from forestshield.members where id=uid;
 if me.id is null then
   insert into forestshield.members(email,id,full_name,role) values(mail,uid,split_part(mail,'@',1),'REPORTER')
   on conflict(email) do update set id=uid where forestshield.members.id is null or forestshield.members.id=uid returning * into me;
   if me.id is null then raise exception 'Contact your administrator'; end if;
 end if;
 if act='load' then
   return jsonb_build_object('user',to_jsonb(me),'area',(select area from forestshield.settings),
   'users',(select coalesce(jsonb_agg(to_jsonb(m)),'[]') from forestshield.members m where m.id=uid or me.role='ADMIN' or (me.role='COORDINATOR' and m.role='FIELD_PERSONNEL' and m.id is not null)),
   'incidents',(select coalesce(jsonb_agg(body || jsonb_build_object('version',version) order by created_at desc),'[]') from forestshield.cases
   where me.role in ('ADMIN','COORDINATOR') or body->>'intake_by'=uid::text or (me.role='FIELD_PERSONNEL' and body->>'assignee'=uid::text)));
 elsif act='role' and me.role='ADMIN' and payload->>'role' in ('COORDINATOR','FIELD_PERSONNEL','REPORTER') then
   insert into forestshield.members(email,full_name,role) values(payload->>'email',payload->>'name',payload->>'role')
   on conflict(email) do update set full_name=excluded.full_name,role=excluded.role where forestshield.members.role<>'ADMIN';
   if not found then raise exception 'Cannot change administrator'; end if;
 elsif act='area' and me.role='ADMIN' then
   update forestshield.settings set area=payload;
 elsif act='limit' then
   insert into forestshield.usage as u values(uid,payload->>'kind',date_trunc('hour',now()),1)
   on conflict(member_id,kind,slot) do update set n=u.n+1 returning n into hits;
   if hits>30 then raise exception 'Hourly limit reached'; end if;
 elsif act='image' then
   return (select to_jsonb(content) from forestshield.images where id=(payload->>'imageId')::uuid and case_id=cid);
 elsif act='write' and payload->>'role'=me.role then
   if payload->>'version' is null then
     insert into forestshield.cases(id,body) values(cid,item);
   else
     update forestshield.cases set body=item,version=version+1 where id=cid and version=(payload->>'version')::integer;
     if not found then raise exception 'Report changed. Refresh before trying again.'; end if;
   end if;
   for photo in select jsonb_array_elements(payload->'images') loop
     insert into forestshield.images values((photo->>'id')::uuid,cid,photo->>'url');
   end loop;
 else raise exception 'Operation unavailable';
 end if;
 return 'true';
end $$;
revoke all on function public.forestshield_api(text,text,jsonb) from public,anon;
grant execute on function public.forestshield_api(text,text,jsonb) to authenticated;
