// 추첨 이벤트 응모 접수 (2026-12-29)
// 응모 화면(/event/), 피클 미니앱(/pickle/), AI 비서가 같은 주소로 응모한다. 로그인이 없고 이메일만 받는다.
// 저장은 Supabase 의 event_enter() 가 한다(supabase/sql/2026-12-29_event_entries.sql). 표는 밖에서 직접 읽거나 쓸 수 없다.
// 응모 시작일은 처음 정한 2027-01-02 에서 2026-12-29 로 앞당겼다(대표 요청, supabase/sql/2026-12-29_event_start_1229.sql).
// 접속 주소(IP)와 기기 정보는 읽지도 넘기지도 않는다.
const AUTH_URL = "https://rgbukqphcqptnfeqipfn.supabase.co";
// Supabase 공개 키(anon)는 이 파일에 적지 않는다. 사이트의 모든 화면이 쓰는 값(skopos-track.js 의 sbAnon)을
// 사이트 파일에서 그대로 읽어 쓰고, 한 번 읽으면 기억해 둔다. 환경 변수 SUPABASE_ANON_KEY 가 있으면 그것을 먼저 쓴다.
let cachedKey = '';
async function publicKey(env, request) {
  if (env && typeof env.SUPABASE_ANON_KEY === 'string' && env.SUPABASE_ANON_KEY.length >= 40) return env.SUPABASE_ANON_KEY;
  if (cachedKey) return cachedKey;
  try {
    if (!env || !env.ASSETS || typeof env.ASSETS.fetch !== 'function') return '';
    const res = await env.ASSETS.fetch(new Request(new URL('/skopos-track.js', request.url)));
    if (!res.ok) return '';
    const m = /sbAnon\s*:\s*['"]([A-Za-z0-9._-]{40,})['"]/.exec(await res.text());
    if (m) cachedKey = m[1];
  } catch { return ''; }
  return cachedKey;
}
export const EVENT = {
  id: 'sdti30-2701',
  title: 'SDTI 정밀 검사 이용권 30명 추첨',
  winners: 30,
  startsAt: Date.parse('2026-12-29T00:00:00+09:00'), // 12월 29일(화)부터 받는다
  endsAt: Date.parse('2027-01-16T00:00:00+09:00'),   // 1월 15일(금) 23시 59분까지 받는다
  announceOn: '2027-01-18',
};
const SITUATIONS = ['move', 'newlywed', 'remodel', 'rest'];
const CHANNELS = ['web', 'pickle_app', 'pickle_agent', 'other_agent'];
const EMAIL = /^[a-z0-9._%+-]+@[a-z0-9-]+(\.[a-z0-9-]+)+$/;
const MAX_BODY = 4096;
const MESSAGES = {
  entered: '응모가 접수되었습니다.',
  not_started: '아직 응모 기간이 아닙니다. 12월 29일(화)부터 응모하실 수 있습니다.',
  closed: '응모가 마감되었습니다. 당첨자는 1월 18일(월)에 이메일로 안내해 드립니다.',
  consent_required: '개인정보 수집·이용에 동의하셔야 응모하실 수 있습니다.',
  invalid_email: '이메일 주소를 다시 확인해 주세요.',
  full: '응모가 많아 접수를 마감했습니다.',
  not_ready: '응모 접수를 준비하고 있습니다. 잠시 뒤에 다시 시도해 주세요.',
  unavailable: '지금은 접수가 되지 않습니다. 잠시 뒤에 다시 시도해 주세요.',
  too_large: '보내신 내용이 너무 깁니다.',
  bad_request: '보내신 내용을 읽지 못했습니다.',
  method_not_allowed: '이 주소는 응모 접수용입니다.',
};
const HEADERS = { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', 'X-Robots-Tag': 'noindex' };
export function stateAt(now) { return now < EVENT.startsAt ? 'before' : now >= EVENT.endsAt ? 'closed' : 'open'; }
function json(status, body) {
  return new Response(JSON.stringify(body), { status, headers: { ...HEADERS, 'Content-Type': 'application/json; charset=utf-8' } });
}
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// 스크립트 없이 폼을 그대로 보낸 경우(일부 AI 비서, 오래된 브라우저)에는 읽을 수 있는 화면으로 답한다
function page(status, body) {
  const good = body.ok === true;
  const lines = good
    ? ['<p class="k">접수 번호 <strong>' + esc(body.receipt) + '</strong></p>',
       '<p>당첨자 30분은 2027년 1월 18일(월)에 이메일로 안내해 드립니다. 같은 이메일로 다시 응모해도 한 번만 인정됩니다.</p>',
       '<p><a href="/skopos_sample_result">결과지 샘플 먼저 보기</a></p>']
    : ['<p><a href="/event/">응모 화면으로 돌아가기</a></p>'];
  const html = '<!DOCTYPE html><html lang="ko"><head><meta charset="UTF-8"><meta name="viewport" content="width=device-width, initial-scale=1.0">'
    + '<meta name="robots" content="noindex"><title>' + (good ? '응모 접수 완료' : '응모 안내') + ' | 스코포스 SKOPOS</title>'
    + '<style>body{margin:0;font-family:-apple-system,BlinkMacSystemFont,"Apple SD Gothic Neo","Malgun Gothic",system-ui,sans-serif;background:#F7F8FC;color:#0F0F1A;line-height:1.7;word-break:keep-all}'
    + 'main{max-width:560px;margin:0 auto;padding:56px 20px}h1{font-size:1.5rem;margin:0 0 12px}.k{font-size:1.05rem}a{color:#DC1478;font-weight:700}</style></head>'
    + '<body><main><h1 id="result" data-ok="' + (good ? 'true' : 'false') + '" data-reason="' + esc(body.reason || body.status || '') + '">' + esc(body.message) + '</h1>'
    + lines.join('') + '</main></body></html>';
  return new Response(html, { status, headers: { ...HEADERS, 'Content-Type': 'text/html; charset=utf-8' } });
}
const truthy = v => v === true || v === 1 || (typeof v === 'string' && ['true', 'on', '1', 'yes', 'y'].includes(v.trim().toLowerCase()));
const text = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
async function readBody(request) {
  const type = (request.headers.get('Content-Type') || '').toLowerCase();
  const declared = Number(request.headers.get('Content-Length') || 0);
  if (declared > MAX_BODY) return { error: 'too_large' };
  const raw = await request.text();
  if (raw.length > MAX_BODY) return { error: 'too_large' };
  if (type.includes('application/json')) {
    try { const b = JSON.parse(raw); return b && typeof b === 'object' && !Array.isArray(b) ? { data: b, form: false } : { error: 'bad_request' }; }
    catch { return { error: 'bad_request' }; }
  }
  if (type.includes('application/x-www-form-urlencoded') || type === '' || type.includes('text/plain')) {
    return { data: Object.fromEntries(new URLSearchParams(raw)), form: true };
  }
  return { error: 'bad_request' };
}
export async function onRequest({ request, env }) {
  const now = Date.now();
  if (request.method === 'GET' || request.method === 'HEAD') {
    // configured: 접수에 쓸 공개 키를 읽을 수 있다(DB 에 표가 있는지는 여기서 보지 않는다)
    const configured = !!(await publicKey(env, request));
    return json(200, { ok: true, event: { id: EVENT.id, title: EVENT.title, winners: EVENT.winners, startsAt: EVENT.startsAt, endsAt: EVENT.endsAt, announceOn: EVENT.announceOn }, state: stateAt(now), configured, serverNow: now });
  }
  if (request.method !== 'POST') return json(405, { ok: false, reason: 'method_not_allowed', message: MESSAGES.method_not_allowed });
  const body = await readBody(request);
  const wantsPage = !!body.form && /text\/html/.test(request.headers.get('Accept') || '');
  const answer = (status, reason, extra) => {
    const out = { ok: status === 200, ...(status === 200 ? { status: 'entered' } : { reason }), message: MESSAGES[status === 200 ? 'entered' : reason] || MESSAGES.unavailable, ...extra };
    return wantsPage ? page(status, out) : json(status, out);
  };
  if (body.error) return answer(body.error === 'too_large' ? 413 : 400, body.error);
  const d = body.data;
  const email = text(d.email, 254);
  if (!truthy(d.agree)) return answer(400, 'consent_required');
  if (email.length < 6 || !EMAIL.test(email.toLowerCase())) return answer(400, 'invalid_email');
  const state = stateAt(now);
  if (state === 'before') return answer(409, 'not_started');
  if (state === 'closed') return answer(410, 'closed');
  const situation = SITUATIONS.includes(d.situation) ? d.situation : null;
  const channel = CHANNELS.includes(d.channel) ? d.channel : 'web';
  const args = {
    p_event: EVENT.id, p_email: email, p_situation: situation, p_agree: true, p_channel: channel, p_via_agent: truthy(d.via_agent),
    p_utm_source: text(d.utm_source, 60) || null, p_utm_medium: text(d.utm_medium, 60) || null, p_utm_campaign: text(d.utm_campaign, 60) || null,
  };
  const key = await publicKey(env, request);
  if (!key) return answer(503, 'not_ready');
  let res;
  try {
    res = await fetch(AUTH_URL + '/rest/v1/rpc/event_enter', {
      method: 'POST',
      headers: { apikey: key, Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' },
      body: JSON.stringify(args), signal: AbortSignal.timeout(8000),
    });
  } catch { return answer(503, 'unavailable'); }
  // DB 에 응모 표와 함수가 아직 없으면(SQL 적용 전) 404 가 온다
  if (res.status === 404) return answer(503, 'not_ready');
  if (!res.ok) return answer(503, 'unavailable');
  let r; try { r = await res.json(); } catch { return answer(503, 'unavailable'); }
  if (!r || r.ok !== true) {
    const reason = r && typeof r.reason === 'string' ? r.reason : 'unavailable';
    const status = { not_started: 409, closed: 410, consent_required: 400, invalid_email: 400, full: 409, no_event: 503 }[reason] || 503;
    return answer(status, reason === 'no_event' ? 'not_ready' : reason);
  }
  return answer(200, null, { receipt: String(r.receipt || ''), announceOn: String(r.announce_on || EVENT.announceOn) });
}
