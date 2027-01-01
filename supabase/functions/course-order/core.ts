// @ts-nocheck
// course-order 의 본체: 교육 과정(SDTI 디브리퍼 과정) 신청과 결제
//   GET             : 로그인 없이 보는 신청 상태와 지금 받는 금액
//   action 'status' : 내 신청서와 신청 상태. 결제는 됐는데 기록이 없으면 포트원에 물어 이어서 처리한다
//   action 'apply'  : 신청서를 저장하고 주문 번호를 만든다 (결제창을 열기 직전)
//   action 'verify' : 결제창이 돌려준 결제를 포트원에서 확인하고 자리를 정한다
// 자리와 금액(얼리버드 차수 포함)은 DB 함수가 판단한다(supabase/sql/2027-01-01_course_applications.sql, 2027-01-01_course_early_bird.sql). 여기서는 포트원 조회와 취소, 답하는 말을 맡는다.
// DB, 통신, 메일을 밖에서 받아 쓰므로 tests/course-order.test.cjs 가 이 파일을 그대로 돌려 본다.
// 답의 settled: true 면 살아 있는 결제가 없다는 뜻이라 다시 결제해도 된다. false 면 화면이 새 결제를 막고 다시 확인하게 한다.

const COURSE = 'debriefer-1';
const PREFIX = 'SKOPOS-CRS-';   // 다른 상품의 결제를 여기서 처리하거나 취소하지 않도록 주문 번호로 구분한다
const API = 'https://api.iamport.kr';
const SITE = 'https://skopos.kr';

const STATE = {
  closed: [403, '1기 신청이 끝났습니다.'],
  paused: [403, '지금은 신청을 받지 않습니다.'],
  full: [409, '여덟 자리가 모두 찼습니다.'],
  held: [409, '남은 자리를 다른 분이 결제하고 있습니다. 20분쯤 뒤에 다시 확인해 주세요.'],
  no_course: [404, '과정 정보를 찾지 못했습니다.'],
};
const FIELD = {
  name: '이름을 두 글자 이상 적어 주세요.',
  phone: '휴대폰 번호를 확인해 주세요. 예: 010-1234-5678',
  email: '이메일 주소를 확인해 주세요.',
  job: '하는 일을 적어 주세요.',
  attend: '이틀 모두 참석할 수 있는지 확인하고 표시해 주세요.',
  notice: '수료증 과정이라는 안내를 읽고 표시해 주세요.',
  terms: '수강 조건과 환불 기준을 읽고 표시해 주세요.',
  privacy: '개인정보 수집과 이용에 동의해 주세요.',
};
// 자동으로 취소한 까닭: 결제사에 남기는 말, 화면에 보이는 말
const AUTO = {
  full: ['정원 마감', '결제하시는 사이에 여덟 자리가 모두 찼습니다. 결제는 자동으로 취소했습니다.'],
  amount: ['결제 금액 검증 실패', '결제 금액이 수강료와 달라 자동으로 취소했습니다.'],
  duplicate: ['이미 결제한 신청', '이미 결제를 마친 신청입니다. 두 번째 결제는 자동으로 취소했습니다.'],
  tier: ['얼리버드 마감', '얼리버드 자리나 기간이 끝난 뒤에 결제되어 자동으로 취소했습니다. 지금 수강료를 확인하고 다시 신청해 주세요.'],
};

const won = (n) => Number(n).toLocaleString('ko-KR') + '원';
// 수강료를 부르는 말: 얼리버드면 차수 이름을 앞에 붙인다
const priceText = (o) => (o.name ? o.name + ' ' : '') + won(o.price);

export function esc(s) {
  return String(s == null ? '' : s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
}

// 결제한 분께 보내는 확인 메일. courses.mail_buyer 가 true 일 때만 쓴다
export function buyerMail(r) {
  const rows = [
    ['과정', r.title], ['결제 금액', won(r.amount) + ' (부가세 포함' + (r.tier_name ? ', ' + r.tier_name : '') + ')'], ['주문 번호', r.merchant_uid],
    ['베이직', '2027년 2월 20일(토) 10시부터 17시까지, 온라인'], ['심화', '2027년 3월 6일(토) 10시부터 17시까지, 서울'],
  ];
  const next = [
    '본인 정밀 검사: 결제하신 계정으로 로그인하시면 바로 하실 수 있습니다. 2월 18일(목)까지 마쳐 주세요. ' + SITE + '/skopos_premium_quiz',
    '과정을 여는지와 교재, 수강생 자료, 화상 수업 주소를 2월 17일(수)까지 이 주소로 보내 드립니다. 네 분보다 적게 모이면 열지 않고 낸 금액을 모두 돌려 드립니다.',
  ];
  const refund = '취소하시는 경우 베이직이 시작되기 전에는 내신 금액 전액, 베이직이 시작된 뒤 심화가 시작되기 전에는 내신 금액의 절반을 돌려 드리고, 심화가 시작된 뒤에는 환불이 없습니다. 이미 쓴 검사 이용권(본인 검사 포함)은 1매에 10,000원으로 계산해 뺍니다.';
  const text = ['안녕하세요. 스코포스입니다.', '', r.name + '님, 결제가 확인되어 자리가 정해졌습니다.', '', ...rows.map(([k, v]) => k + ': ' + v), '',
    '다음에 하실 일', ...next.map((x, i) => (i + 1) + '. ' + x), '', '취소와 환불', refund, '',
    '신청 내용 보기: ' + SITE + '/course/apply', '문의: skopos@skopos.kr'].join('\n');
  const html = '<div style="font-family:sans-serif;font-size:15px;line-height:1.75;color:#23233A;max-width:560px">'
    + '<p>안녕하세요. 스코포스입니다.</p><p><b>' + esc(r.name) + '님, 결제가 확인되어 자리가 정해졌습니다.</b></p>'
    + '<table style="border-collapse:collapse;width:100%">' + rows.map(([k, v]) => '<tr><td style="padding:7px 14px 7px 0;color:#6B7286;white-space:nowrap;vertical-align:top;border-bottom:1px solid #E4E7EF">' + esc(k) + '</td><td style="padding:7px 0;border-bottom:1px solid #E4E7EF">' + esc(v) + '</td></tr>').join('') + '</table>'
    + '<p style="margin-top:22px"><b>다음에 하실 일</b></p><ol style="padding-left:20px;margin:0">' + next.map((x) => '<li style="margin-bottom:6px">' + esc(x) + '</li>').join('') + '</ol>'
    + '<p style="margin-top:22px"><b>취소와 환불</b><br>' + esc(refund) + '</p>'
    + '<p style="margin-top:22px"><a href="' + SITE + '/course/apply">신청 내용 보기</a><br>문의: skopos@skopos.kr</p></div>';
  return { subject: '[스코포스] SDTI 디브리퍼 과정 1기 신청이 확인되었습니다', text, html };
}

// 대표에게 보내는 알림. 신청한 분의 이름과 연락처는 넣지 않는다(관리자 화면에서 본다)
export function ownerMail(r) {
  const text = ['디브리퍼 과정 1기에 새로 결제한 분이 있습니다.', '',
    '이번 결제: ' + won(r.amount) + (r.tier_name ? ' (' + r.tier_name + ')' : ''),
    '지금 ' + r.paid + '명 / 정원 ' + r.seats + '명 (여는 데 필요한 인원 ' + r.min_seats + '명)', '',
    '신청 내용은 관리자 화면에서 보실 수 있습니다.', SITE + '/admin#course'].join('\n');
  return { subject: '[스코포스] 디브리퍼 과정 결제 1건 (' + r.paid + '/' + r.seats + '명)', text, html: '<div style="font-family:sans-serif;font-size:15px;line-height:1.75">' + text.split('\n').map((l) => /^https/.test(l) ? '<a href="' + l + '">' + l + '</a>' : esc(l)).join('<br>') + '</div>' };
}

export function makeHandler({ sb, fetch, env, send, later }) {
  const json = (statusCode, body) => ({ statusCode, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' }, body: JSON.stringify(body) });
  const ask = (impUid) => ' 결제 번호(' + impUid + ')를 skopos@skopos.kr 로 보내 주시면 바로 처리해 드리겠습니다.';

  async function rpc(name, args) {
    const { data, error } = await sb.rpc(name, args);
    if (error) throw new Error(name + ': ' + error.message);
    return data;
  }

  // ── 포트원 ──
  async function getToken() {
    const r = await fetch(API + '/users/getToken', { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ imp_key: env.PORTONE_IMP_KEY, imp_secret: env.PORTONE_IMP_SECRET }) });
    const d = await r.json();
    if (d.code !== 0) throw new Error('portone token: ' + d.message);
    return d.response.access_token;
  }
  async function lookup(token, path) {
    const r = await fetch(API + path, { headers: { Authorization: token } });
    const d = await r.json();
    if (d.code === 0 && d.response) return d.response;
    if (r.status === 404 || r.status === 400) return null;   // 그런 결제가 없음
    throw new Error('portone lookup: ' + r.status + ' ' + d.message);
  }
  const byImp = (token, impUid) => lookup(token, '/payments/' + encodeURIComponent(impUid));
  // 그 주문 번호로 승인된 결제가 있는지
  async function paidOrder(token, merchantUid) {
    const p = await lookup(token, '/payments/find/' + encodeURIComponent(merchantUid) + '/paid');
    return p && p.status === 'paid' && p.merchant_uid === merchantUid ? p : null;
  }
  async function cancel(token, impUid, reason) {
    try {
      const r = await fetch(API + '/payments/cancel', { method: 'POST', headers: { Authorization: token, 'Content-Type': 'application/json' }, body: JSON.stringify({ imp_uid: impUid, reason }) });
      const d = await r.json();
      if (d.code === 0) return true;
      console.error('course cancel rejected', impUid, reason, d.message);
      const p = await byImp(token, impUid);   // 다른 요청이 먼저 취소했을 수 있다
      return !!p && p.status === 'cancelled';
    } catch (e) { console.error('course cancel failed', impUid, reason, String(e && e.message || e)); return false; }
  }

  function notify(r) {
    if (!send) return;
    const jobs = [[env.COURSE_NOTICE_TO || 'skopos@skopos.kr', ownerMail(r), 'owner']];
    if (r.mail_buyer) jobs.push([r.email, buyerMail(r), 'buyer']);
    // 메일이 늦거나 실패해도 결제 확인에는 영향이 없다
    later(Promise.all(jobs.map(async ([to, m, who]) => {
      try { const x = await send({ to, ...m }); if (!x.ok) console.error('course mail failed', who, x.error); }
      catch (e) { console.error('course mail failed', who, String(e && e.message || e)); }
    })));
  }

  // 포트원에서 승인을 확인한 결제를 신청서에 잇는다
  async function settle(token, uid, pay) {
    const p = { imp_uid: pay.imp_uid, merchant_uid: pay.merchant_uid, amount: pay.amount, paid_at: pay.paid_at };
    const r = await rpc('course_confirm', { p_uid: uid, p_pay: p });
    if (r.ok) { if (!r.already) notify(r); return { ok: true, already: !!r.already }; }
    if (!r.cancel) return { ok: false, reason: r.reason };
    console.error('course auto cancel', r.reason, pay.imp_uid, pay.merchant_uid);
    if (!(await cancel(token, pay.imp_uid, AUTO[r.reason][0]))) return { ok: false, reason: 'cancel_failed' };
    try { await rpc('course_reject', { p_uid: uid, p_pay: p }); } catch (e) { console.error('course reject record failed', pay.imp_uid, e.message); }
    return { ok: false, reason: r.reason, cancelled: true };
  }

  // 결제창에서 돌아오지 못한 결제 찾기: 기록이 없는 주문 번호를 포트원에 물어 승인된 것이 있으면 잇는다
  async function recover(uid, me) {
    if (!me.open_orders || !me.open_orders.length) return null;
    const token = await getToken();
    let last = null;
    for (const muid of me.open_orders) {
      const pay = await paidOrder(token, muid);
      if (!pay) continue;
      const r = await settle(token, uid, pay);
      if (r.reason !== 'cancelled') last = { imp_uid: pay.imp_uid, ...r };   // 일부 환불하고 취소한 예전 결제는 없는 것으로 본다
    }
    return last;
  }

  // 화면에 돌려주는 값: 주문 번호 목록은 밖으로 내보내지 않는다
  const view = (me) => ({ state: me.state, offer: me.offer, course: me.course, application: me.application });
  // 결제 확인이 끝나지 않았을 때의 답
  function failure(r, impUid) {
    if (r.cancelled) return json(409, { success: false, settled: true, reason: r.reason, message: AUTO[r.reason][1] });
    if (r.reason === 'cancelled') return json(400, { success: false, settled: true, reason: r.reason, message: '취소된 결제입니다.' });
    if (r.reason === 'cancel_failed') return json(500, { success: false, settled: false, reason: r.reason, imp_uid: impUid, message: '결제를 확인하지 못했고 자동 취소도 끝나지 않았습니다.' + ask(impUid) });
    if (r.reason === 'other_account') return json(409, { success: false, settled: false, reason: r.reason, message: '다른 계정으로 쓴 신청서의 결제입니다. 신청할 때 쓴 계정으로 로그인해 주세요.' });
    return json(409, { success: false, settled: false, reason: r.reason, imp_uid: impUid, message: '이 결제의 신청서를 찾지 못했습니다.' + ask(impUid) });
  }

  return async (event) => {
    // 로그인 없이 보는 상태: 과정 소개 화면이 지금 어느 금액을 받는지 보여 줄 때 쓴다(결제한 사람 수는 알려 주지 않는다)
    if (event.httpMethod === 'GET') {
      try { const s = await rpc('course_state', { p_course: COURSE }); return json(200, { success: !!s.ok, state: s.state, price: s.price, closes_at: s.closes_at, offer: s.offer, tiers: s.tiers }); }
      catch (e) { console.error('course state failed', String(e && e.message || e)); return json(500, { success: false }); }
    }
    if (event.httpMethod !== 'POST') return json(405, { success: false, message: 'Method Not Allowed' });
    let body = {};
    try { body = JSON.parse(event.body || '{}') || {}; } catch (_) { return json(400, { success: false, message: '요청을 읽지 못했습니다.' }); }
    const action = String(body.action || 'status');
    try {
      const h = event.headers.authorization || event.headers.Authorization || '';
      const jwt = h.startsWith('Bearer ') ? h.slice(7) : '';
      const { data: ud, error: ue } = jwt ? await sb.auth.getUser(jwt) : { data: null, error: true };
      if (ue || !ud?.user?.id || ud.user.is_anonymous) return json(401, { success: false, reason: 'login_required', message: '로그인이 필요합니다. 다시 로그인해 주세요.' });
      const uid = ud.user.id;

      if (action === 'status') {
        let me = await rpc('course_me', { p_uid: uid, p_course: COURSE });
        if (!me.ok) return json(404, { success: false, reason: me.reason, message: STATE.no_course[1] });
        let found = null;
        try { found = await recover(uid, me); } catch (e) { console.error('course recover failed', String(e && e.message || e)); }
        if (found) me = await rpc('course_me', { p_uid: uid, p_course: COURSE });
        // 찾은 결제를 잇지 못했으면(자동 취소 포함) 그 까닭도 함께 알린다
        const note = found && !found.ok ? JSON.parse(failure(found, found.imp_uid).body) : null;
        return json(200, { success: true, recovered: !!(found && found.ok && !found.already), note, ...view(me) });
      }

      if (action === 'apply') {
        const me = await rpc('course_me', { p_uid: uid, p_course: COURSE });
        if (!me.ok) return json(404, { success: false, reason: me.reason, message: STATE.no_course[1] });
        // 앞서 낸 주문 가운데 이미 승인된 결제가 있으면 새로 결제하지 않고 그 결제를 잇는다(이중 결제 방지)
        const found = await recover(uid, me);
        if (found && found.ok) return json(200, { success: true, paid: true, ...view(await rpc('course_me', { p_uid: uid, p_course: COURSE })) });
        if (found && !found.cancelled) return failure(found, found.imp_uid);
        const f = body.form && typeof body.form === 'object' ? body.form : {};
        const r = await rpc('course_apply', { p_uid: uid, p_course: COURSE, p_form: { name: f.name, phone: f.phone, email: f.email, job: f.job, clients: f.clients, plan: f.plan,
          attend: f.attend === true, notice: f.notice === true, terms: f.terms === true, privacy: f.privacy === true,
          expect: Number.isInteger(body.expect) ? body.expect : null } });   // expect: 화면이 보여 준 수강료. 지금 금액과 다르면 주문을 만들지 않는다
        if (r.ok) return json(200, { success: true, order: { merchant_uid: r.merchant_uid, amount: r.amount, name: r.order_name, buyer: r.buyer } });
        if (r.reason === 'already_paid') return json(200, { success: true, paid: true, ...view(await rpc('course_me', { p_uid: uid, p_course: COURSE })) });
        if (r.reason === 'invalid') return json(400, { success: false, reason: 'invalid', field: r.field, message: FIELD[r.field] || '신청서를 확인해 주세요.' });
        if (r.reason === 'price') return json(409, { success: false, reason: 'price', offer: r.offer, message: '그사이 수강료가 바뀌었습니다. 지금은 ' + priceText(r.offer) + '입니다. 금액을 확인하고 다시 눌러 주세요.' });
        const s = STATE[r.reason] || [400, '신청서를 저장하지 못했습니다.'];
        return json(s[0], { success: false, reason: r.reason, message: s[1] });
      }

      if (action === 'verify') {
        const impUid = body.imp_uid, muid = body.merchant_uid;
        if (typeof impUid !== 'string' || !/^imp_\d{6,20}$/.test(impUid)) return json(400, { success: false, settled: true, reason: 'bad_id', message: '결제 번호 형식이 올바르지 않습니다.' });
        const token = await getToken();
        const pay = await byImp(token, impUid);
        // 아래 셋은 이 신청의 결제가 아니다. 실제로 승인된 결제가 따로 있으면 다음 'apply' 나 'status' 가 주문 번호로 찾아낸다
        if (!pay || pay.imp_uid !== impUid) return json(404, { success: false, settled: true, reason: 'not_found', message: '결제 정보를 찾지 못했습니다. 카드 승인 문자를 받으셨다면' + ask(impUid) });
        if (muid && pay.merchant_uid !== muid) return json(409, { success: false, settled: true, reason: 'mismatch', message: '결제 정보가 맞지 않습니다. 카드 승인 문자를 받으셨다면' + ask(impUid) });
        if (!String(pay.merchant_uid || '').startsWith(PREFIX)) return json(409, { success: false, settled: true, reason: 'not_course', message: '교육 과정 결제가 아닙니다.' });
        if (pay.status !== 'paid') return json(400, { success: false, settled: true, reason: 'not_paid', message: pay.status === 'cancelled' ? '취소된 결제입니다.' : '결제가 끝나지 않았습니다. 다시 결제해 주세요.' });
        const r = await settle(token, uid, pay);
        if (!r.ok) return failure(r, impUid);
        return json(200, { success: true, already: r.already, ...view(await rpc('course_me', { p_uid: uid, p_course: COURSE })) });
      }

      return json(400, { success: false, message: '알 수 없는 요청입니다.' });
    } catch (e) {
      console.error('course-order error', action, String(e && e.message || e));
      return json(500, { success: false, settled: false, reason: 'server', message: '잠시 연결이 고르지 않습니다. 조금 뒤에 다시 시도해 주세요.' });
    }
  };
}
