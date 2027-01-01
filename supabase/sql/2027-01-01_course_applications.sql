-- 2027-01-01 교육 과정 신청과 결제 (SDTI 디브리퍼 과정)
-- 쓰임: 로그인한 회원이 /course/apply 에서 신청서를 쓰고 바로 카드로 결제한다. 먼저 결제한 순서로 정원까지 받는다.
--   화면 course/apply.html, 서버 함수 supabase/functions/course-order, 관리자 화면 admin.html 의 "교육 과정 신청"
-- 원칙
--   1) 세 표 모두 밖에서 직접 읽거나 쓸 수 없다(RLS 켬, 정책 없음, 권한 회수). 아래 함수로만 드나든다.
--   2) 자리는 결제가 확인된 때에 정해진다. 결제창을 연 사람에게는 hold_minutes 동안 자리를 잡아 둔다.
--      정원 계산과 결제 기록은 과정 행을 잠그고(for update) 한 번에 처리해, 동시에 결제해도 정원을 넘지 않는다.
--   3) 결제를 시도할 때마다 주문 번호를 새로 만든다(포트원은 주문 번호가 매번 달라야 한다).
--      한 사람이 두 번 결제하면 두 번째 결제는 서버 함수가 자동으로 취소한다.
--   4) 금액의 기준은 courses.price 다. 화면이 보낸 금액은 쓰지 않는다.
--   5) 교육 과정 결제(payments.product = 'course')는 본인 정밀 검사 이용권을 겸한다. 정밀 검사 화면과 앱이
--      'interior' 가 아닌 결제를 이용권으로 보기 때문에, 이용권을 따로 발급하지 않아도 같은 계정에서 검사가 열린다.
--   6) 신청서는 private.course_cleanup() 이 지운다. 수강하지 않는 분은 신청 마감(취소가 더 늦으면 취소한 날) 뒤 30일 안,
--      수강생은 과정이 끝난 뒤 30일 안이다. 결제 기록(payments)은 전자상거래법에 따라 5년 남긴다.
-- 되돌리기(신청이 한 건도 없을 때만):
--   drop trigger payments_course_cancelled on public.payments;
--   drop table public.course_orders, public.course_applications, public.courses;  (함수는 drop function 으로 지운다)
--   payments_product_check 를 ('premium','couple','interior') 로 다시 만든다.

alter table public.payments drop constraint if exists payments_product_check;
alter table public.payments add constraint payments_product_check
  check (product in ('premium', 'couple', 'interior', 'course'));

create table if not exists public.courses (
  id            text primary key,
  title         text not null,
  order_name    text not null,
  price         integer not null check (price > 0),
  seats         integer not null check (seats > 0),
  min_seats     integer not null,
  closes_at     timestamptz not null,
  ends_at       timestamptz not null,
  terms_version text not null,
  hold_minutes  integer not null default 20 check (hold_minutes between 5 and 60),
  is_open       boolean not null default true,
  mail_buyer    boolean not null default false,
  created_at    timestamptz not null default now(),
  constraint courses_min_seats_range check (min_seats between 1 and seats),
  constraint courses_period_range check (ends_at > closes_at)
);
comment on table public.courses is '교육 과정(기수) 정의. 수강료, 정원, 신청 마감의 기준값';
comment on column public.courses.closes_at is '이 시각부터 신청과 결제를 받지 않는다';
comment on column public.courses.ends_at is '과정이 끝나는 때. 수강생 신청서를 지우는 기준';
comment on column public.courses.is_open is '관리자 화면에서 신청 받기를 멈추거나 다시 여는 값';
comment on column public.courses.mail_buyer is '결제한 분께 확인 메일을 자동으로 보낼지. 대표가 정하기 전까지 false';

create table if not exists public.course_applications (
  id            uuid primary key default gen_random_uuid(),
  course_id     text not null references public.courses(id),
  user_id       uuid not null references auth.users(id) on delete cascade,
  name          text not null,
  phone         text not null,
  email         text not null,
  job           text not null,
  clients       text,
  plan          text,
  terms_version text not null,
  agreed_at     timestamptz not null,
  status        text not null default 'submitted' check (status in ('submitted', 'paid', 'cancelled')),
  payment_id    uuid references public.payments(id) on delete set null,
  hold_until    timestamptz,
  paid_at       timestamptz,
  cancelled_at  timestamptz,
  admin_note    text not null default '',
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  constraint course_applications_one_per_user unique (course_id, user_id)
);
comment on table public.course_applications is '교육 과정 신청서. 한 사람이 한 과정에 한 장. 직접 접근 불가';
comment on column public.course_applications.status is 'submitted(결제 전) / paid(결제 확인, 자리 확정) / cancelled(취소)';
comment on column public.course_applications.terms_version is '동의한 수강 조건과 환불 기준의 판(이용약관 개정일)';
create index if not exists course_applications_user_idx on public.course_applications (user_id);
create index if not exists course_applications_payment_idx on public.course_applications (payment_id);

create table if not exists public.course_orders (
  merchant_uid   text primary key,
  application_id uuid not null references public.course_applications(id) on delete cascade,
  amount         integer not null,
  created_at     timestamptz not null default now()
);
comment on table public.course_orders is '결제를 시도할 때마다 만든 주문 번호. 결제 확인 때 어느 신청서의 결제인지 찾는다';
create index if not exists course_orders_application_idx on public.course_orders (application_id, created_at desc);

alter table public.courses enable row level security;
alter table public.course_applications enable row level security;
alter table public.course_orders enable row level security;
revoke all on public.courses, public.course_applications, public.course_orders from anon, authenticated;

-- 한 줄 글로 정리: 줄바꿈과 제어 문자는 빈칸으로, 꺾쇠는 빼고, 정한 길이까지만
create or replace function private.clean_line(t text, n integer) returns text
language sql immutable set search_path = '' as $$
  select btrim(left(btrim(regexp_replace(translate(coalesce(t, ''), '<>', '  '), '[[:cntrl:][:space:]]+', ' ', 'g')), n));
$$;

-- 채워진 자리: 결제한 사람과, 결제창을 열어 자리를 잡아 둔 사람. p_except 는 본인을 빼고 셀 때 쓴다
create or replace function private.course_seats(p_course text, p_except uuid, out paid integer, out held integer)
language sql stable security definer set search_path = '' as $$
  select count(*) filter (where a.status = 'paid')::integer,
         count(*) filter (where a.status = 'submitted' and a.hold_until > now())::integer
    from public.course_applications a
   where a.course_id = p_course and (p_except is null or a.user_id <> p_except);
$$;

-- 신청 상태: open 받는 중 / held 남은 자리를 다른 분이 결제하는 중 / full 정원이 참 / paused 멈춤 / closed 마감
create or replace function private.course_state_of(c public.courses, p_except uuid) returns text
language plpgsql stable security definer set search_path = '' as $$
declare s record;
begin
  if now() >= c.closes_at then return 'closed'; end if;
  if not c.is_open then return 'paused'; end if;
  select * into s from private.course_seats(c.id, p_except);
  if s.paid >= c.seats then return 'full'; end if;
  if s.paid + s.held >= c.seats then return 'held'; end if;
  return 'open';
end; $$;

-- 보관 기간이 지난 신청서를 지운다. 안내한 30일을 넘기지 않도록 20일이 지나면 지운다.
-- 신청, 상태 조회, 관리자 목록이 불릴 때마다 함께 돈다
create or replace function private.course_cleanup() returns integer
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  delete from public.course_applications a using public.courses c
   where c.id = a.course_id
     and ((a.status <> 'paid' and now() > greatest(c.closes_at, a.cancelled_at) + interval '20 days')
          or now() > c.ends_at + interval '20 days');
  get diagnostics n = row_count;
  return n;
end; $$;

-- 로그인하기 전에도 볼 수 있는 상태(사람 수는 알려 주지 않는다)
create or replace function public.course_state(p_course text) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare c public.courses%rowtype;
begin
  select * into c from public.courses where id = p_course;
  if not found then return jsonb_build_object('ok', false, 'reason', 'no_course'); end if;
  return jsonb_build_object('ok', true, 'state', private.course_state_of(c, null), 'price', c.price, 'closes_at', c.closes_at);
end; $$;

-- 내 신청서와 과정 상태 (서버 함수 전용)
--   open_orders: 결제는 됐는데 기록이 없는지 포트원에 물어볼 주문 번호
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
    'course', jsonb_build_object('id', c.id, 'title', c.title, 'price', c.price, 'order_name', c.order_name, 'closes_at', c.closes_at),
    'application', case when a.id is null then null else jsonb_build_object(
        'status', a.status, 'name', a.name, 'phone', a.phone, 'email', a.email, 'job', a.job, 'clients', a.clients, 'plan', a.plan,
        'paid_at', a.paid_at, 'cancelled_at', a.cancelled_at, 'amount', p.amount, 'merchant_uid', p.merchant_uid) end,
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

  insert into public.course_applications
    (course_id, user_id, name, phone, email, job, clients, plan, terms_version, agreed_at, status, hold_until)
  values
    (c.id, p_uid, f_name, f_phone, f_email, f_job, f_clients, f_plan, c.terms_version, now(), 'submitted', now() + make_interval(mins => c.hold_minutes))
  on conflict (course_id, user_id) do update set
    name = excluded.name, phone = excluded.phone, email = excluded.email, job = excluded.job,
    clients = excluded.clients, plan = excluded.plan, terms_version = excluded.terms_version, agreed_at = excluded.agreed_at,
    status = 'submitted', hold_until = excluded.hold_until, payment_id = null, paid_at = null, cancelled_at = null, updated_at = now()
  returning * into a;

  muid := 'SKOPOS-CRS-' || to_char(now() at time zone 'Asia/Seoul', 'YYMMDDHH24MISS') || '-' || upper(substr(md5(gen_random_uuid()::text), 1, 6));
  insert into public.course_orders (merchant_uid, application_id, amount) values (muid, a.id, c.price);
  return jsonb_build_object('ok', true, 'merchant_uid', muid, 'amount', c.price, 'order_name', c.order_name,
    'buyer', jsonb_build_object('name', a.name, 'email', a.email, 'phone', a.phone));
end; $$;

-- 포트원에서 확인한 결제를 신청서에 잇는다 (서버 함수 전용)
--   p_pay: imp_uid, merchant_uid, amount, paid_at(초). 포트원 조회 결과만 넣는다
--   cancel = true 로 답하면 서버 함수가 그 결제를 취소한다
create or replace function public.course_confirm(p_uid uuid, p_pay jsonb) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare
  o  public.course_orders%rowtype;
  a  public.course_applications%rowtype;
  c  public.courses%rowtype;
  ex public.payments%rowtype;
  s  record;
  pid uuid;
  v_paid timestamptz := to_timestamp((p_pay->>'paid_at')::double precision);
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

  insert into public.payments
    (user_id, imp_uid, merchant_uid, pg, product, amount, original_amount, discount_amount, final_amount, coupon_code,
     buyer_name, buyer_email, buyer_phone, status, paid_at, order_name)
  values
    (p_uid, p_pay->>'imp_uid', o.merchant_uid, 'NHN KCP', 'course', o.amount, o.amount, 0, o.amount, null,
     a.name, a.email, a.phone, 'paid', v_paid, c.order_name)
  returning id into pid;
  update public.course_applications
     set status = 'paid', payment_id = pid, paid_at = v_paid, hold_until = null, cancelled_at = null, updated_at = now()
   where id = a.id;
  return jsonb_build_object('ok', true, 'already', false, 'paid', s.paid + 1, 'seats', c.seats, 'min_seats', c.min_seats,
    'mail_buyer', c.mail_buyer, 'title', c.title, 'name', a.name, 'email', a.email, 'amount', o.amount, 'merchant_uid', o.merchant_uid);
end; $$;

-- 자동 취소한 결제도 기록으로 남겨, 결제한 분이 마이페이지에서 취소를 확인할 수 있게 한다 (서버 함수 전용)
create or replace function public.course_reject(p_uid uuid, p_pay jsonb) returns boolean
language plpgsql security definer set search_path = '' as $$
declare n integer;
begin
  insert into public.payments
    (user_id, imp_uid, merchant_uid, pg, product, amount, original_amount, discount_amount, final_amount, coupon_code,
     buyer_name, buyer_email, buyer_phone, status, paid_at, order_name)
  select p_uid, p_pay->>'imp_uid', o.merchant_uid, 'NHN KCP', 'course', (p_pay->>'amount')::integer, o.amount, 0, (p_pay->>'amount')::integer, null,
         a.name, a.email, a.phone, 'cancelled', to_timestamp((p_pay->>'paid_at')::double precision), c.order_name
    from public.course_orders o join public.course_applications a on a.id = o.application_id join public.courses c on c.id = a.course_id
   where o.merchant_uid = p_pay->>'merchant_uid' and a.user_id = p_uid
  on conflict (imp_uid) do nothing;
  get diagnostics n = row_count;
  return n = 1;
end; $$;

-- 포트원에서 결제를 모두 취소하면 웹훅이 payments 를 'cancelled' 로 바꾼다. 그때 신청서도 취소로 바꾸고 자리를 비운다
create or replace function private.course_payment_cancelled() returns trigger
language plpgsql security definer set search_path = '' as $$
begin
  update public.course_applications
     set status = 'cancelled', cancelled_at = now(), hold_until = null, updated_at = now()
   where payment_id = new.id and status = 'paid';
  return new;
end; $$;
drop trigger if exists payments_course_cancelled on public.payments;
create trigger payments_course_cancelled after update of status on public.payments
  for each row when (new.product = 'course' and new.status = 'cancelled' and old.status is distinct from 'cancelled')
  execute function private.course_payment_cancelled();

-- 마이페이지에 보일 내 과정 (로그인한 본인 것만)
create or replace function public.my_courses() returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare uid uuid := auth.uid();
begin
  if uid is null then return jsonb_build_object('ok', false, 'reason', 'login_required'); end if;
  return jsonb_build_object('ok', true, 'courses', coalesce((select jsonb_agg(jsonb_build_object(
      'id', c.id, 'title', c.title, 'status', a.status, 'paid_at', a.paid_at, 'state', private.course_state_of(c, uid)) order by a.created_at desc)
    from public.course_applications a join public.courses c on c.id = a.course_id where a.user_id = uid), '[]'::jsonb));
end; $$;

-- 관리자: 신청 목록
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
        'closes_at', c.closes_at, 'is_open', c.is_open, 'state', private.course_state_of(c, null)),
    'applications', coalesce((select jsonb_agg(to_jsonb(x) - 'rank' order by x.rank, x.created_at) from (
      select a.id, a.status, a.name, a.phone, a.email, a.job, a.clients, a.plan, a.admin_note, a.created_at, a.updated_at, a.paid_at, a.cancelled_at,
             case a.status when 'paid' then 0 when 'submitted' then 1 else 2 end as rank,
             p.amount, p.merchant_uid, p.status as payment_status, u.email as account_email,
             exists (select 1 from public.premium_results r where r.user_id = a.user_id and r.created_at >= a.paid_at) as own_test
        from public.course_applications a
        left join public.payments p on p.id = a.payment_id
        left join auth.users u on u.id = a.user_id
       where a.course_id = c.id) x), '[]'::jsonb));
end; $$;

-- 관리자: 일부만 환불해 웹훅이 취소로 바꾸지 않는 경우 등에, 신청을 취소로 바꾸고 자리를 비운다. 결제 기록은 건드리지 않는다
create or replace function public.admin_course_cancel(p_id uuid, p_note text) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); n integer; note text := private.clean_line(p_note, 300);
begin
  if uid is null then return jsonb_build_object('ok', false, 'reason', 'login_required'); end if;
  if not private.is_admin(uid) then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
  if char_length(note) < 2 then return jsonb_build_object('ok', false, 'reason', 'note_required'); end if;
  update public.course_applications
     set status = 'cancelled', cancelled_at = now(), hold_until = null, admin_note = note, updated_at = now()
   where id = p_id and status = 'paid';
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n = 1, 'reason', case when n = 1 then null else 'not_found' end);
end; $$;

-- 관리자: 신청 받기를 멈추거나 다시 연다
create or replace function public.admin_course_open(p_course text, p_open boolean) returns jsonb
language plpgsql security definer set search_path = '' as $$
declare uid uuid := auth.uid(); n integer;
begin
  if uid is null then return jsonb_build_object('ok', false, 'reason', 'login_required'); end if;
  if not private.is_admin(uid) then return jsonb_build_object('ok', false, 'reason', 'forbidden'); end if;
  if p_open is null then return jsonb_build_object('ok', false, 'reason', 'bad_value'); end if;
  update public.courses set is_open = p_open where id = p_course;
  get diagnostics n = row_count;
  return jsonb_build_object('ok', n = 1, 'reason', case when n = 1 then null else 'no_course' end);
end; $$;

do $$
declare f text;
begin
  foreach f in array array['private.clean_line(text,integer)', 'private.course_seats(text,uuid)', 'private.course_state_of(public.courses,uuid)',
      'private.course_cleanup()', 'private.course_payment_cancelled()'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
  end loop;
  -- 서버 함수(service_role)만 부를 수 있는 것
  foreach f in array array['public.course_me(uuid,text)', 'public.course_apply(uuid,text,jsonb)', 'public.course_confirm(uuid,jsonb)', 'public.course_reject(uuid,jsonb)'] loop
    execute format('revoke all on function %s from public, anon, authenticated', f);
    execute format('grant execute on function %s to service_role', f);
  end loop;
  -- 로그인한 회원 (관리자 함수는 안에서 관리자인지 다시 확인한다)
  foreach f in array array['public.my_courses()', 'public.admin_course_applications(text)', 'public.admin_course_cancel(uuid,text)', 'public.admin_course_open(text,boolean)'] loop
    execute format('revoke all on function %s from public, anon', f);
    execute format('grant execute on function %s to authenticated', f);
  end loop;
  revoke all on function public.course_state(text) from public;
  grant execute on function public.course_state(text) to anon, authenticated;
end $$;

-- 1기: 수강료 290,000원, 8명(최소 4명), 신청과 결제는 2027-02-16(화)까지, 과정은 2027-05-31(월)에 끝난다
insert into public.courses (id, title, order_name, price, seats, min_seats, closes_at, ends_at, terms_version)
values ('debriefer-1', 'SDTI 디브리퍼 과정(가칭) 1기', 'SKOPOS SDTI 디브리퍼 과정 1기 수강료', 290000, 8, 4,
        '2027-02-17T00:00:00+09:00', '2027-06-01T00:00:00+09:00', '2027-01-01')
on conflict (id) do nothing;
