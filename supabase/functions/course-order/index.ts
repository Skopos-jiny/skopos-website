// @ts-nocheck
// course-order: 교육 과정(SDTI 디브리퍼 과정) 신청과 결제. 하는 일은 core.ts 에 있다.
// 쓰는 환경 변수: PORTONE_IMP_KEY, PORTONE_IMP_SECRET (다른 결제 함수와 같은 값)
//   알림 메일: GMAIL_USER + GMAIL_APP_PASSWORD (invite-send 와 같은 값), 없으면 RESEND_API_KEY. 둘 다 없으면 메일 없이 동작한다.
//   COURSE_NOTICE_TO: 대표 알림을 받을 주소 (기본 skopos@skopos.kr)
import { createClient } from 'npm:@supabase/supabase-js@2';
import nodemailer from 'npm:nodemailer@6.9.16';
import { process, serveNetlifyHandler } from './adapter.ts';
import { makeHandler } from './core.ts';

const env = process.env;
const FROM = env.MAIL_FROM || 'SKOPOS <skopos@skopos.kr>';

function makeSend() {
  const user = env.GMAIL_USER, pass = (env.GMAIL_APP_PASSWORD || env['skopos-mail'] || '').replace(/\s+/g, '');
  if (user && pass) {
    // Edge Function 에서는 25·587 포트가 막혀 있어 465(SSL)를 쓴다
    const transport = nodemailer.createTransport({ host: 'smtp.gmail.com', port: 465, secure: true, auth: { user, pass }, connectionTimeout: 10000, socketTimeout: 15000 });
    return async (m) => {
      const info = await transport.sendMail({ from: FROM, to: m.to, subject: m.subject, html: m.html, text: m.text });
      const ok = Array.isArray(info.accepted) && info.accepted.length > 0;
      return { ok, error: ok ? null : 'rejected ' + String(info.response || '') };
    };
  }
  const key = env.RESEND_API_KEY;
  if (key) {
    return async (m) => {
      const r = await fetch('https://api.resend.com/emails', { method: 'POST', headers: { Authorization: 'Bearer ' + key, 'Content-Type': 'application/json' }, body: JSON.stringify({ from: FROM, to: [m.to], subject: m.subject, html: m.html, text: m.text }) });
      return { ok: r.ok, error: r.ok ? null : 'resend ' + r.status };
    };
  }
  return null;
}

const sb = createClient(env.SUPABASE_URL, env.SUPABASE_SERVICE_KEY);
serveNetlifyHandler(makeHandler({
  sb, env, send: makeSend(),
  fetch: (url, init) => fetch(url, init),
  // 답을 보낸 뒤에도 메일 발송이 끝날 때까지 기다리게 한다
  later: (p) => { try { EdgeRuntime.waitUntil(p); } catch (_) { /* 로컬 실행 */ } },
}));
