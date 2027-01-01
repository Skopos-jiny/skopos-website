-- 2027-01-01 교육 과정 얼리버드 (2027-01-01_course_applications.sql 다음에 적용한다)
-- 대표 요청: 1월 안에 결제하면 1차 두 자리는 30%, 2차 두 자리는 20% 낮춰 받는다. 네 자리가 차거나 2월이 되면 정가다.
-- 원칙
--   1) 차수마다 할인율, 자리 수, 끝나는 때를 course_tiers 에 둔다. 금액은 courses.price 에서 계산한다(따로 적지 않는다).
--   2) 앞 차수부터 차례로 연다. 결제창을 연 사람의 자리는 그 차수에서도 hold_minutes 동안 잡아 둔다.
--   3) 화면이 보여 준 금액(expect)과 지금 금액이 다르면 주문을 만들지 않고 새 금액을 알려 준다.
--      본 금액과 다른 금액으로 결제창이 열리지 않게 하려는 것이다.
--   4) 자리를 잡아 둔 시간 안에 결제했으면 그 금액을 지킨다. 그 뒤에 결제했으면 그 차수가 아직 열려 있을 때만 받고,
--      아니면 cancel = true 로 답해 서버 함수가 자동으로 취소한다.
--   5) 결제한 사람이 취소하면 그 차수의 자리가 다시 열린다(끝나는 때 전까지). 이미 결제한 사람의 금액은 다시 계산하지 않는다.
-- 날짜나 자리를 바꾸기: update public.course_tiers set ends_at = … where course_id = 'debriefer-1' and no = 2;  (화면의 글도 함께 바꾼다)
-- 그만두기: delete from public.course_tiers where course_id = 'debriefer-1';  (정가로 돌아간다. 이미 결제한 분께는 영향이 없다)

create table if not exists public.course_tiers (
  course_id  text not null references public.courses(id) on delete cascade,
  no         integer not null check (no between 1 and 9),
  name       text not null,
  rate       integer not null check (rate between 1 and 90),
  seats      integer not null check (seats > 0),
  ends_at    timestamptz not null,
  created_at timestamptz not null default now(),
  primary key (course_id, no)
);
comment on table public.course_tiers is '교육 과정 얼리버드 차수. 앞 번호부터 차례로 연다. 직접 접근 불가';
comment on column public.course_tiers.rate is '정가에서 낮추는 비율(%)';
comment on column public.course_tiers.ends_at is '이 시각부터 이 차수의 금액으로 받지 않는다';
alter table public.course_tiers enable row level security;
revoke all on public.course_tiers from anon, authenticated;

alter table public.course_applications add column if not exists tier integer;
alter table public.course_orders add column if not exists tier integer;
comment on column public.course_applications.tier is '자리를 잡아 두었거나 결제한 얼리버드 차수. 비어 있으면 정가';
comment on column public.course_orders.tier is '이 주문의 금액을 정한 얼리버드 차수. 비어 있으면 정가';

-- 차수마다 채워진 자리. p_except 는 본인을 빼고 셀 때 쓴다
create or replace function private.course_tier_rows(p_course text, p_except uuid)
returns table (no integer, name text, rate integer, seats integer, ends_at timestamptz, paid integer, held integer)
language sql stable security definer set search_path = '' as $$
  select t.no, t.name, t.rate, t.seats, t.ends_at,
         (count(a.id) filter (where a.status = 'paid'))::integer,
         (count(a.id) filter (where a.status = 'submitted' and a.hold_until > now()))::integer
    from public.course_tiers t
    left join public.course_applications a
      on a.course_id = t.course_id and a.tier = t.no and (p_except is null or a.user_id <> p_except)
   where t.course_id = p_course
   group by t.no, t.name, t.rate, t.seats, t.ends_at
   order by t.no;
$$;

-- 지금 신청하면 낼 금액. waiting 은 앞 차수의 자리가 결제 중인 사람 때문에 잠깐 찬 경우 그 차수의 이름이다
create or replace function private.course_offer(c public.courses, p_except uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare t record; waiting text;
begin
  for t in select * from private.course_tier_rows(c.id, p_except) loop
    continue when now() >= t.ends_at;
    if t.paid + t.held < t.seats then
      return jsonb_build_object('tier', t.no, 'name', t.name, 'rate', t.rate, 'price', c.price * (100 - t.rate) / 100, 'ends_at', t.ends_at, 'waiting', waiting);
    end if;
    if t.paid < t.seats then waiting := coalesce(waiting, t.name); end if;
  end loop;
  return jsonb_build_object('tier', null, 'name', null, 'rate', 0, 'price', c.price, 'ends_at', null, 'waiting', waiting);
end; $$;

-- 화면에 보일 차수 목록. state: open 지금 받는 중 / held 결제하는 중 / full 마감 / ended 기간이 끝남 / next 앞 차수가 차면 열림
create or replace function private.course_tier_list(c public.courses) returns jsonb
language sql stable security definer set search_path = '' as $$
  select coalesce(jsonb_agg(jsonb_build_object('no', t.no, 'name', t.name, 'rate', t.rate, 'price', c.price * (100 - t.rate) / 100, 'seats', t.seats, 'ends_at', t.ends_at,
           'state', case when now() >= t.ends_at then 'ended' when t.paid >= t.seats then 'full'
                         when t.no = (o.offer->>'tier')::integer then 'open' when t.paid + t.held >= t.seats then 'held' else 'next' end) order by t.no), '[]'::jsonb)
    from private.course_tier_rows(c.id, null) t cross join (select private.course_offer(c, null) as offer) o;
$$;

-- 로그인하기 전에도 볼 수 있는 상태(남은 자리 수는 알려 주지 않고, 어느 금액을 받는 중인지만 알려 준다)
create or replace function public.course_state(p_course text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.courses%rowtype;
begin
  select * into c from public.courses where id = p_course;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_course'); end if;
  return jsonb_build_object('ok', true, 'state', private.course_state_of(c, null), 'price', c.price, 'closes_at', c.closes_at,
    'offer', private.course_offer(c, null), 'tiers', private.course_tier_list(c));
end; $$;

-- 내 신청서와 과정 상태 (서버 함수 전용)
create or replace function public.course_me(p_uid uuid, p_course text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare c public.courses%rowtype; a public.course_applications%rowtype; p public.payments%rowtype;
begin
  perform private.course_cleanup();
  select * into c from public.courses where id = p_course;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_course'); end if;
  select * into a from public.course_applications where course_id = c.id and user_id = p_uid;
  if a.payment_id is not null then select * into p from public.payments where id = a.payment_id; end if;
  return jsonb_build_object('ok', true,
    'state', private.course_state_of(c, p_uid),
    'offer', private.course_offer(c, p_uid),
    'course', jsonb_build_object('id', c.id, 'title', c.title, 'price', c.price, 'order_name', c.order_name, 'closes_at', c.closes_at),
    'application', case when a.id is null then null else jsonb_build_object(
        'status', a.status, 'name', a.name, 'phone', a.phone, 'email', a.email, 'job', a.job, 'clients', a.clients, 'plan', a.plan,
        'paid_at', a.paid_at, 'cancelled_at', a.cancelled_at, 'amount', p.amount, 'merchant_uid', p.merchant_uid,
        'tier_name', (select t.name from public.course_tiers t where t.course_id = c.id and t.no = a.tier)) end,
    'open_orders', coalesce((select jsonb_agg(o.merchant_uid order by o.created_at desc)
        from (select co.merchant_uid, co.created_at from public.course_orders co
               where co.application_id = a.id
                 and co.merchant_uid is distinct from p.merchant_uid
                 and co.created_at > now() - case when a.status = 'submitted' then interval '7 days' else interval '1 day' end
               order by co.created_at desc limit 5) o), '[]'::jsonb));
end; $$;

-- 신청서 저장과 주문 번호 발급 (서버 함수 전용). 결제창을 열기 직전에 부른다
create or replace function public.course_apply(p_uid uuid, p_course text, p_form jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  c         public.courses%rowtype;
  a         public.course_applications%rowtype;
  st        text;
  muid      text;
  f_name    text := private.clean_line(p_form->>'name', 30);
  f_phone   text := regexp_replace(coalesce(p_form->>'phone', ''), '[^0-9]', '', 'g');
  f_email   text := lower(btrim(coalesce(p_form->>'email', '')));
  f_job     text := private.clean_line(p_form->>'job', 60);
  f_clients text := nullif(private.clean_line(p_form->>'clients', 200), '');
  f_plan    text := nullif(private.clean_line(p_form->>'plan', 300), '');
  f_expect  integer := case when p_form->>'expect' ~ '^[0-9]{1,8}$' then (p_form->>'expect')::integer end;
  offer     jsonb;
  amount    integer;
  bad       text;
begin
  if p_uid is null then return jsonb_build_object('ok', false, 'reason', 'login_required'); end if;
  perform private.course_cleanup();
  select * into c from public.courses where id = p_course for update;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_course'); end if;
  select * into a from public.course_applications where course_id = c.id and user_id = p_uid;
  if a.status = 'paid' then return jsonb_build_object('ok', false, 'reason', 'already_paid'); end if;
  st := private.course_state_of(c, p_uid);
  if st <> 'open' then return jsonb_build_object('ok', false, 'reason', st); end if;

  bad := case
    when char_length(f_name) < 2 then 'name'
    when f_phone !~ '^01[016789][0-9]{7,8}$' then 'phone'
    when char_length(f_email) > 254 or f_email !~ '^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$' then 'email'
    when char_length(f_job) < 2 then 'job'
    when p_form->>'attend' is distinct from 'true' then 'attend'
    when p_form->>'notice' is distinct from 'true' then 'notice'
    when p_form->>'terms' is distinct from 'true' then 'terms'
    when p_form->>'privacy' is distinct from 'true' then 'privacy'
  end;
  if bad is not null then return jsonb_build_object('ok', false, 'reason', 'invalid', 'field', bad); end if;

  offer := private.course_offer(c, p_uid);
  amount := (offer->>'price')::integer;
  if f_expect is distinct from amount then return jsonb_build_object('ok', false, 'reason', 'price', 'offer', offer); end if;

  insert into public.course_applications
    (course_id, user_id, name, phone, email, job, clients, plan, terms_version, agreed_at, status, hold_until, tier)
  values
    (c.id, p_uid, f_name, f_phone, f_email, f_job, f_clients, f_plan, c.terms_version, now(), 'submitted', now() + make_interval(mins => c.hold_minutes), (offer->>'tier')::integer)
  on conflict (course_id, user_id) do update set
    name = excluded.name, phone = excluded.phone, email = excluded.email, job = excluded.job,
    clients = excluded.clients, plan = excluded.plan, terms_version = excluded.terms_version, agreed_at = excluded.agreed_at,
    status = 'submitted', hold_until = excluded.hold_until, tier = excluded.tier, payment_id = null, paid_at = null, cancelled_at = null, updated_at = now()
  returning * into a;

  muid := 'SKOPOS-CRS-' || to_char(now() at time zone 'Asia/Seoul', 'YYMMDDHH24MISS') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  insert into public.course_orders (merchant_uid, application_id, amount, tier) values (muid, a.id, amount, a.tier);
  return jsonb_build_object('ok', true, 'merchant_uid', muid, 'amount', amount, 'order_name', c.order_name,
    'buyer', jsonb_build_object('name', a.name, 'email', a.email, 'phone', a.phone));
end; $$;

-- 포트원에서 확인한 결제를 신청서에 잇는다 (서버 함수 전용)
create or replace function public.course_confirm(p_uid uuid, p_pay jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o  public.course_orders%rowtype;
  a  public.course_applications%rowtype;
  c  public.courses%rowtype;
  ex public.payments%rowtype;
  s  record;
  t  record;
  pid uuid;
  v_paid timestamptz := to_timestamp((p_pay->>'paid_at')::double precision);
  v_full integer;
  v_tier text;
begin
  select * into o from public.course_orders where merchant_uid = p_pay->>'merchant_uid';
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_order'); end if;
  select * into a from public.course_applications where id = o.application_id;
  if a.user_id is distinct from p_uid then return jsonb_build_object('ok', false, 'reason', 'other_account'); end if;
  select * into c from public.courses where id = a.course_id for update;
  select * into a from public.course_applications where id = o.application_id;   -- 잠근 뒤의 값으로 다시 읽는다

  select * into ex from public.payments where imp_uid = p_pay->>'imp_uid';
  if found then
    -- 이미 기록한 결제: 살아 있는 신청서와 이어져 있을 때만 성공. 취소하거나 일부 환불한 결제로 자리를 다시 얻지 못하게 한다
    if ex.user_id is distinct from p_uid then return jsonb_build_object('ok', false, 'reason', 'other_account'); end if;
    if a.status = 'paid' and a.payment_id = ex.id then return jsonb_build_object('ok', true, 'already', true); end if;
    return jsonb_build_object('ok', false, 'reason', 'cancelled');
  end if;

  if a.status = 'paid' then return jsonb_build_object('ok', false, 'reason', 'duplicate', 'cancel', true); end if;
  if (p_pay->>'amount')::numeric is distinct from o.amount then return jsonb_build_object('ok', false, 'reason', 'amount', 'cancel', true); end if;
  select * into s from private.course_seats(c.id, p_uid);
  if s.paid >= c.seats then return jsonb_build_object('ok', false, 'reason', 'full', 'cancel', true); end if;

  if o.tier is not null then
    select * into t from private.course_tier_rows(c.id, p_uid) r where r.no = o.tier;
    -- 잡아 둔 시간을 넘겨 얼리버드 금액으로 결제한 경우: 그 차수가 아직 열려 있을 때만 받는다
    if coalesce(v_paid, now()) > o.created_at + make_interval(mins => c.hold_minutes + 1)
       and (t.no is null or coalesce(v_paid, now()) >= t.ends_at or t.paid + t.held >= t.seats) then
      return jsonb_build_object('ok', false, 'reason', 'tier', 'cancel', true);
    end if;
    v_tier := t.name;
  end if;

  v_full := case when o.tier is null then o.amount else greatest(c.price, o.amount) end;
  insert into public.payments
    (user_id, imp_uid, merchant_uid, pg, product, amount, original_amount, discount_amount, final_amount, coupon_code,
     buyer_name, buyer_email, buyer_phone, status, paid_at, order_name)
  values
    (p_uid, p_pay->>'imp_uid', o.merchant_uid, 'NHN KCP', 'course', o.amount, v_full, v_full - o.amount, o.amount, null,
     a.name, a.email, a.phone, 'paid', v_paid, c.order_name)
  returning id into pid;
  update public.course_applications
     set status = 'paid', payment_id = pid, paid_at = v_paid, hold_until = null, tier = o.tier, cancelled_at = null, updated_at = now()
   where id = a.id;
  return jsonb_build_object('ok', true, 'already', false, 'paid', s.paid + 1, 'seats', c.seats, 'min_seats', c.min_seats,
    'mail_buyer', c.mail_buyer, 'title', c.title, 'name', a.name, 'email', a.email, 'amount', o.amount, 'merchant_uid', o.merchant_uid,
    'tier_name', v_tier);
end; $$;

-- 관리자: 신청 목록과 차수마다 채워진 자리
create or replace function public.admin_course_applications(p_course text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); c public.courses%rowtype;
begin
  if uid is null then return jsonb_build_object('ok', false, 'reason', 'login_required'); end if;
  if not private.is_admin(uid) then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
  perform private.course_cleanup();
  select * into c from public.courses where id = p_course;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_course'); end if;
  return jsonb_build_object('ok', true,
    'course', jsonb_build_object('id', c.id, 'title', c.title, 'price', c.price, 'seats', c.seats, 'min_seats', c.min_seats,
        'closes_at', c.closes_at, 'is_open', c.is_open, 'state', private.course_state_of(c, null), 'offer', private.course_offer(c, null)),
    'tiers', coalesce((select jsonb_agg(jsonb_build_object('no', r.no, 'name', r.name, 'rate', r.rate, 'price', c.price * (100 - r.rate) / 100,
        'seats', r.seats, 'paid', r.paid, 'held', r.held, 'ends_at', r.ends_at, 'ended', now() >= r.ends_at) order by r.no) from private.course_tier_rows(c.id, null) r), '[]'::jsonb),
    'applications', coalesce((select jsonb_agg(to_jsonb(x) - 'rank' order by x.rank, x.created_at) from (
      select a.id, a.status, a.name, a.phone, a.email, a.job, a.clients, a.plan, a.admin_note, a.created_at, a.updated_at, a.paid_at, a.cancelled_at,
             case a.status when 'paid' then 0 when 'submitted' then 1 else 2 end as rank,
             p.amount, p.merchant_uid, p.status as payment_status, u.email as account_email,
             (select t.name from public.course_tiers t where t.course_id = a.course_id and t.no = a.tier) as tier_name,
             exists (select 1 from public.premium_results r where r.user_id = a.user_id and r.created_at >= a.paid_at) as own_test
        from public.course_applications a
        left join public.payments p on p.id = a.payment_id
        left join auth.users u on u.id = a.user_id
       where a.course_id = c.id) x), '[]'::jsonb));
end; $$;

do $$
declare f text;
begin
  foreach f in array array['private.course_tier_rows(text,uuid)', 'private.course_offer(public.courses,uuid)', 'private.course_tier_list(public.courses)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
end $$;

-- 1기 얼리버드: 2027-01-31(일)까지. 1차 두 자리 30%(203,000원), 2차 두 자리 20%(232,000원)
insert into public.course_tiers (course_id, no, name, rate, seats, ends_at) values
  ('debriefer-1', 1, '1차 얼리버드', 30, 2, '2027-02-01T00:00:00+09:00'),
  ('debriefer-1', 2, '2차 얼리버드', 20, 2, '2027-02-01T00:00:00+09:00')
on conflict (course_id, no) do nothing;
