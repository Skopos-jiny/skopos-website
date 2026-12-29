-- 2026-12-29 추첨 이벤트 응모 (로그인 없이 이메일만 받는다)
-- 적용 상태: 2026-12-29 운영 DB에 적용(대표 승인, 마이그레이션 이름 event_entries_20261229). 이 파일은 적용한 내용의 기록이다.
-- 쓰임: "SDTI 정밀 검사 이용권 30명 추첨" 응모 접수. 사람과 AI 비서(피클 등)가 같은 주소로 응모한다.
--   응모 화면 /event/ , 접수 주소 /api/event-entry (functions/api/event-entry.js), 피클 미니앱 /pickle/
-- 원칙
--   1) 두 표 모두 밖에서 직접 읽거나 쓸 수 없다(RLS 켬, 정책 없음, 권한 회수). 응모는 event_enter() 로만 들어온다.
--   2) 한 이메일은 한 번만 인정한다. 같은 이메일이 다시 와도 새 응모와 똑같이 답한다
--      (어떤 이메일이 이미 응모했는지 밖에서 알아낼 수 없게 하려는 것).
--   3) 접수 번호는 추첨과 무관한 확인용이다. 이벤트마다 따로 둔 값(salt)과 이메일로 만들어 같은 이메일이면 같은 번호가 나온다.
--   4) 받는 것은 이메일과 선택 문항 하나, 응모 경로 표시뿐이다. 접속 주소(IP)와 기기 정보는 저장하지 않는다.
-- 추첨(발표일에 한 번, 관리자 권한으로):
--   select id, email from public.event_entries where event_id = 'sdti30-2701' order by random() limit 30;
-- 파기: 발표일 30일 뒤 그 이벤트의 응모 행을 모두 지운다.
--   delete from public.event_entries where event_id = 'sdti30-2701';

create table if not exists public.events (
  id           text primary key,
  title        text not null,
  starts_at    timestamptz not null,
  ends_at      timestamptz not null,
  announce_on  date not null,
  winners      integer not null check (winners > 0),
  max_entries  integer not null default 200000 check (max_entries > 0),
  salt         text not null default md5(gen_random_uuid()::text),
  created_at   timestamptz not null default now(),
  constraint events_period_check check (ends_at > starts_at)
);
comment on table public.events is '추첨 이벤트 정의. 기간과 발표일의 기준값';

create table if not exists public.event_entries (
  id             bigint generated always as identity primary key,
  event_id       text not null references public.events(id),
  email          text not null,
  email_norm     text not null,
  situation      text,
  agreed_privacy boolean not null,
  channel        text not null default 'web',
  via_agent      boolean not null default false,
  utm_source     text,
  utm_medium     text,
  utm_campaign   text,
  receipt        text not null,
  created_at     timestamptz not null default now(),
  constraint event_entries_one_per_email unique (event_id, email_norm),
  constraint event_entries_email_len check (char_length(email) between 6 and 254),
  constraint event_entries_agreed check (agreed_privacy),
  constraint event_entries_situation_check check (situation is null or situation in ('move','newlywed','remodel','rest')),
  constraint event_entries_channel_check check (channel in ('web','pickle_app','pickle_agent','other_agent'))
);
comment on table public.event_entries is '추첨 이벤트 응모. 직접 접근 불가, event_enter() 로만 기록';
comment on column public.event_entries.email_norm is '중복 확인용: 소문자, +뒤 꼬리표 제거, gmail 은 점 제거';
comment on column public.event_entries.channel is 'web(응모 화면) / pickle_app(피클 미니앱에서 바로) / pickle_agent(피클이 대신) / other_agent';
comment on column public.event_entries.via_agent is '응모 화면의 "AI 비서가 대신 응모" 칸. 응모한 쪽이 밝힌 값';
create index if not exists event_entries_event_created_idx on public.event_entries (event_id, created_at);

alter table public.events enable row level security;
alter table public.event_entries enable row level security;
revoke all on public.events from anon, authenticated;
revoke all on public.event_entries from anon, authenticated;

create or replace function public.event_email_norm(p_email text) returns text
language sql immutable set search_path = public, pg_temp as $$
  select case
    when split_part(e, '@', 2) in ('gmail.com','googlemail.com')
      then replace(split_part(split_part(e, '@', 1), '+', 1), '.', '') || '@gmail.com'
    else split_part(split_part(e, '@', 1), '+', 1) || '@' || split_part(e, '@', 2)
  end
  from (select lower(btrim(coalesce(p_email, ''))) as e) s
$$;

create or replace function public.event_enter(
  p_event        text,
  p_email        text,
  p_situation    text    default null,
  p_agree        boolean default false,
  p_channel      text    default 'web',
  p_via_agent    boolean default false,
  p_utm_source   text    default null,
  p_utm_medium   text    default null,
  p_utm_campaign text    default null
) returns jsonb
language plpgsql security definer set search_path = public, pg_temp as $$
declare
  ev        public.events%rowtype;
  v_email   text := btrim(coalesce(p_email, ''));
  v_lower   text := lower(btrim(coalesce(p_email, '')));
  v_norm    text;
  v_receipt text;
  v_count   integer;
begin
  select * into ev from public.events where id = p_event;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'no_event');
  end if;
  if now() < ev.starts_at then
    return jsonb_build_object('ok', false, 'reason', 'not_started');
  end if;
  if now() >= ev.ends_at then
    return jsonb_build_object('ok', false, 'reason', 'closed');
  end if;
  if p_agree is distinct from true then
    return jsonb_build_object('ok', false, 'reason', 'consent_required');
  end if;
  if char_length(v_email) < 6 or char_length(v_email) > 254
     or v_lower !~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$' then
    return jsonb_build_object('ok', false, 'reason', 'invalid_email');
  end if;
  v_norm := public.event_email_norm(v_email);
  v_receipt := 'S' || upper(substr(md5(ev.salt || ':' || v_norm), 1, 8));
  if not exists (select 1 from public.event_entries where event_id = ev.id and email_norm = v_norm) then
    select count(*) into v_count from public.event_entries where event_id = ev.id;
    if v_count >= ev.max_entries then
      return jsonb_build_object('ok', false, 'reason', 'full');
    end if;
    insert into public.event_entries
      (event_id, email, email_norm, situation, agreed_privacy, channel, via_agent, utm_source, utm_medium, utm_campaign, receipt)
    values
      (ev.id, v_email, v_norm,
       case when p_situation in ('move','newlywed','remodel','rest') then p_situation else null end,
       true,
       case when p_channel in ('web','pickle_app','pickle_agent','other_agent') then p_channel else 'web' end,
       coalesce(p_via_agent, false),
       nullif(left(btrim(coalesce(p_utm_source, '')), 60), ''),
       nullif(left(btrim(coalesce(p_utm_medium, '')), 60), ''),
       nullif(left(btrim(coalesce(p_utm_campaign, '')), 60), ''),
       v_receipt)
    on conflict (event_id, email_norm) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'status', 'entered', 'receipt', v_receipt, 'announce_on', ev.announce_on);
end
$$;

revoke all on function public.event_email_norm(text) from public, anon, authenticated;
revoke all on function public.event_enter(text, text, text, boolean, text, boolean, text, text, text) from public;
grant execute on function public.event_enter(text, text, text, boolean, text, boolean, text, text, text) to anon, authenticated;

-- 이벤트 정의: 2027-01-02(토) 0시부터 2027-01-15(금) 23시 59분까지, 발표 2027-01-18(월), 30명
insert into public.events (id, title, starts_at, ends_at, announce_on, winners)
values ('sdti30-2701', 'SDTI 정밀 검사 이용권 30명 추첨', '2027-01-02T00:00:00+09:00', '2027-01-16T00:00:00+09:00', '2027-01-18', 30)
on conflict (id) do nothing;
