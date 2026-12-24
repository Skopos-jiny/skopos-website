#!/usr/bin/env node
// 영어판(/en/) 만들기.
// 한국어 원본(index.html 등)을 읽어 글자만 영어로 바꾼 사본을 /en/ 아래에 만든다. 코드와 구조는 원본 그대로다.
//   node tools/build-en.cjs extract   번역할 문장 목록을 뽑는다 (i18n/en/units.json)
//   node tools/build-en.cjs build     /en/ 파일을 만든다 (번역이 빠진 문장이 있으면 실패)
//   node tools/build-en.cjs check     /en/ 파일이 원본·번역과 맞는지, 한글이 남지 않았는지 확인한다 (테스트가 부른다)
// 번역은 i18n/en/dict.json 에 "한국어 문장": "English" 로 들어 있다.
// 문장 안의 ⟦1⟧ 은 코드가 채우는 값, <1>…</1> 은 속성이 붙은 태그 자리다. 번역문에도 그대로 둔다.
'use strict';
const fs = require('fs'), path = require('path');
const ROOT = path.join(__dirname, '..');
const I18N = path.join(ROOT, 'i18n', 'en');

const HANGUL = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AF]/;
const WORD = /[\u1100-\u11FF\u3130-\u318F\uAC00-\uD7AFA-Za-z0-9]/;
const SENT0 = 0xE000, SENT1 = 0xF8FF;
const isSent = ch => { const c = ch.charCodeAt(0); return c >= SENT0 && c <= SENT1; };
const VOID = new Set('area base br col embed hr img input link meta param source track wbr'.split(' '));
// 문장 안에 섞여 나오는 태그. 이 밖의 태그는 문장을 끊는 경계로 본다.
const INLINE = new Set('a abbr b bdi bdo br cite code data dfn em i kbd mark q s samp small span strong sub sup time u var wbr img svg path circle rect line polyline polygon g defs use ellipse font'.split(' '));
const SIMPLE_TAG = /^<\/?(b|strong|em|i|u|small|sup|sub|br)\s*\/?>$/i;
const TR_ATTRS = new Set('alt title placeholder aria-label content data-toc-label label data-label data-title data-tip data-desc data-text data-name-ko'.split(' '));
const URL_ATTRS = new Set('href src action poster'.split(' '));

// ───────────────────────── JS 토큰 나누기 ─────────────────────────
const RE_OK_KW = new Set('return typeof instanceof in of new delete void throw case do else yield await'.split(' '));
function regexOk(last) {
  if (!last) return true;
  if (last.t === 'p') return !(last.v === ')' || last.v === ']' || last.v === '}');
  if (last.t === 'id') return RE_OK_KW.has(last.v);
  return false;
}
function lexJs(src, start, stopAtBrace) {
  const toks = []; let i = start || 0; const n = src.length; let last = null, depth = 0;
  const push = (t, s, e, extra) => { const tk = Object.assign({ t, s, e }, extra); toks.push(tk); if (t !== 'ws' && t !== 'com') last = tk; };
  while (i < n) {
    const c = src[i];
    if (/\s/.test(c) || c === '\uFEFF') { let j = i + 1; while (j < n && (/\s/.test(src[j]) || src[j] === '\uFEFF')) j++; push('ws', i, j); i = j; continue; }
    if (c === '/') {
      const d = src[i + 1];
      if (d === '/') { let j = i + 2; while (j < n && src[j] !== '\n' && src[j] !== '\r') j++; push('com', i, j); i = j; continue; }
      if (d === '*') { let j = src.indexOf('*/', i + 2); j = j < 0 ? n : j + 2; push('com', i, j); i = j; continue; }
      if (regexOk(last)) {
        let j = i + 1, cls = false, ok = false;
        while (j < n) { const ch = src[j]; if (ch === '\\') { j += 2; continue; } if (ch === '\n' || ch === '\r') break; if (cls) { if (ch === ']') cls = false; } else if (ch === '[') cls = true; else if (ch === '/') { ok = true; break; } j++; }
        if (ok) { j++; while (j < n && /[A-Za-z]/.test(src[j])) j++; push('re', i, j); i = j; continue; }
      }
      push('p', i, i + 1, { v: '/' }); i++; continue;
    }
    if (c === "'" || c === '"') {
      let j = i + 1; while (j < n && src[j] !== c) { if (src[j] === '\\') j++; j++; }
      if (j >= n) throw new Error('문자열이 닫히지 않음 (위치 ' + i + '): ' + src.slice(i, i + 60));
      push('str', i, j + 1, { q: c }); i = j + 1; continue;
    }
    if (c === '`') { const r = lexTemplate(src, i); push('tpl', i, r.e, { quasis: r.quasis, exprs: r.exprs }); i = r.e; continue; }
    if (/[A-Za-z_$]/.test(c) || c > '\x7f') { let j = i + 1; while (j < n && (/[\w$]/.test(src[j]) || src[j] > '\x7f')) j++; push('id', i, j, { v: src.slice(i, j) }); i = j; continue; }
    if (/[0-9]/.test(c) || (c === '.' && /[0-9]/.test(src[i + 1] || ''))) {
      const m = /^(?:0[xXbBoO][\da-fA-F_]+n?|(?:\d[\d_]*\.?[\d_]*|\.\d[\d_]*)(?:[eE][+-]?\d+)?n?)/.exec(src.slice(i, i + 64));
      const j = i + m[0].length; push('num', i, j); i = j; continue;
    }
    if (c === '{') { depth++; push('p', i, i + 1, { v: c }); i++; continue; }
    if (c === '}') { if (stopAtBrace && depth === 0) return { toks, end: i }; depth--; push('p', i, i + 1, { v: c }); i++; continue; }
    push('p', i, i + 1, { v: c }); i++;
  }
  if (stopAtBrace) throw new Error('템플릿 안의 식이 닫히지 않음');
  return { toks, end: n };
}
function lexTemplate(src, i) {
  const quasis = [], exprs = []; let j = i + 1, qs = j; const n = src.length;
  while (j < n) {
    const c = src[j];
    if (c === '\\') { j += 2; continue; }
    if (c === '`') { quasis.push([qs, j]); return { e: j + 1, quasis, exprs }; }
    if (c === '$' && src[j + 1] === '{') { quasis.push([qs, j]); const r = lexJs(src, j + 2, true); exprs.push({ s: j + 2, e: r.end, toks: r.toks }); j = r.end + 1; qs = j; continue; }
    j++;
  }
  throw new Error('템플릿 문자열이 닫히지 않음 (위치 ' + i + ')');
}
const ESC = { n: '\n', t: '\t', r: '\r', b: '\b', f: '\f', v: '\v', 0: '\0' };
function decodeJs(raw) {
  return raw.replace(/\\(u\{[0-9a-fA-F]+\}|u[0-9a-fA-F]{4}|x[0-9a-fA-F]{2}|\r\n|[\s\S])/g, (m, g) => {
    if (g[0] === 'u' && g.length > 1) return String.fromCodePoint(parseInt(g.replace(/[u{}]/g, ''), 16));
    if (g[0] === 'x' && g.length > 1) return String.fromCharCode(parseInt(g.slice(1), 16));
    if (g === '\n' || g === '\r\n') return '';
    return Object.prototype.hasOwnProperty.call(ESC, g) ? ESC[g] : g;
  });
}
function encCommon(ch) {
  if (ch === '\\') return '\\\\';
  if (ch === '\u2028') return '\\u2028'; if (ch === '\u2029') return '\\u2029';
  const c = ch.charCodeAt(0);
  if (c < 0x20 && ch !== '\n' && ch !== '\r' && ch !== '\t') return '\\x' + c.toString(16).padStart(2, '0');
  return null;
}
const guardScript = s => s.replace(/<\/(script)/gi, '<\\/$1').replace(/<!--/g, '<\\!--');
function encodeStr(cooked, q) {
  let o = '';
  for (const ch of cooked) {
    const e = encCommon(ch);
    if (e !== null) o += e; else if (ch === q) o += '\\' + q; else if (ch === '\n') o += '\\n'; else if (ch === '\r') o += '\\r'; else if (ch === '\t') o += '\\t'; else o += ch;
  }
  return guardScript(o);
}
function encodeTplText(cooked) {
  let o = '';
  for (let i = 0; i < cooked.length; i++) {
    const ch = cooked[i]; const e = encCommon(ch);
    if (e !== null) o += e; else if (ch === '`') o += '\\`'; else if (ch === '$' && cooked[i + 1] === '{') o += '\\$'; else o += ch;
  }
  return guardScript(o);
}

// ───────────────────────── 문맥(추출·번역 공통) ─────────────────────────
// C.tr(unit) 은 번역된 글을 돌려준다. unit = {kind, key, render(en)→출력 문자열, identity→원문 출력, hint}
function makeCtx(mode, dict, file) {
  return {
    mode, dict, file, units: [], missing: [], warns: [], kept: [], ids: [], rewrite: mode !== 'extract', stripComments: true,
    tr(u) {
      u.file = file;
      this.units.push(u);
      if (mode === 'extract') return u.identity;
      const en = Object.prototype.hasOwnProperty.call(dict, u.key) ? dict[u.key] : undefined;
      if (en === undefined) { this.missing.push(u.key); return u.identity; }
      if (en === '=') { this.kept.push(u.key); return u.identity; }
      try { return u.render(en === '∅' ? '' : en); }
      catch (e) { this.warns.push(file + ': ' + e.message + ' ← ' + u.key.slice(0, 80)); return u.identity; }
    },
  };
}

// ───────────────────────── 주소 바꾸기 ─────────────────────────
// 영어판이 있는 화면: 한국어 주소(맨 앞 / 와 .html 을 뗀 것) → 영어 주소. 영어 화면 안의 링크는 이 표에 있으면 영어 화면으로 간다.
const GUIDE_SLUGS = ['find-interior-taste', 'home-not-restful', 'interior-consultation-prep', 'moving-furniture-order', 'newlywed-home-different-tastes'];
const EN_PAGES = { index: '/en/', skopos_premium_quiz: '/en/skopos_premium_quiz', skopos_sample_result: '/en/skopos_sample_result', payment: '/en/payment',
  login: '/en/login', mypage: '/en/mypage', terms: '/en/terms', privacy: '/en/privacy', couple: '/en/couple',
  'interior-beta': '/en/interior-beta', 'interior-pay': '/en/interior-pay',
  'guide/': '/en/guide/', 'guide/index': '/en/guide/' };
for (const g of GUIDE_SLUGS) EN_PAGES['guide/' + g] = '/en/guide/' + g;
const EN_ASSETS = new Set(['skopos-characters.js', 'skopos-auth.js', 'skopos-track.js', 'interior-beta.js', 'skopos-premium-biz.js']);
function rewriteUrl(u) {
  if (!u || /^(?:[a-z][a-z0-9+.-]*:|\/\/|#|\?)/i.test(u) || isSent(u[0])) return u;
  const m = /^(\.\/|\/)?([^?#]*)([?#][\s\S]*)?$/.exec(u); if (!m) return u;
  const p = m[2]; let tail = m[3] || '';
  if (/[\uE000-\uF8FF]/.test(p) || /\s/.test(p)) return u;
  // 로그인 뒤 돌아올 주소(?redirect=…)도 영어 화면으로 바꾼다
  tail = tail.replace(/([?&]redirect=)([^&#]+)/, (all, k, v) => {
    if (/[\uE000-\uF8FF]/.test(v)) return all;
    let d; try { d = decodeURIComponent(v); } catch (e) { return all; }
    const r = rewriteUrl(d); return r === d ? all : k + encodeURIComponent(r).replace(/%2F/gi, '/');
  });
  if (p === '') return m[1] === '/' ? '/en/' + tail : u;
  if (p.startsWith('en/')) return '/' + p + tail;
  const base = p.replace(/\.html$/, '');
  if (Object.prototype.hasOwnProperty.call(EN_PAGES, base)) return EN_PAGES[base] + tail;
  if (EN_ASSETS.has(p)) return '/en/' + p + tail;
  return '/' + p + tail;
}
const PAGE_STR = /^(?:\.\/|\/)?[A-Za-z0-9_-]+\.html(?:[?#][^\s]*)?$/;
const PAGE_ROOT = new RegExp('^/(?:' + Object.keys(EN_PAGES).filter(k => k !== 'index' && !k.endsWith('/')).map(k => k.replace(/[.*+?^${}()|[\]\\\/]/g, '\\$&')).join('|') + ')(?:[?#][^\\s]*)?$');
const PAGE_HEAD = /^(?:\.\/|\/)?[A-Za-z0-9_-]+\.html[?#]/;

// ───────────────────────── JS 처리 ─────────────────────────
function hintOf(src, toks, k) {
  let s = ''; for (let j = k - 1; j >= 0 && s.length < 26; j--) { const t = toks[j]; if (t.t === 'ws' || t.t === 'com') continue; s = src.slice(t.s, t.e).slice(-26) + s; }
  return s.slice(-26);
}
function renderToks(src, toks, C) {
  let out = '';
  for (let k = 0; k < toks.length; k++) {
    const tk = toks[k]; const raw = src.slice(tk.s, tk.e);
    if (tk.t === 'com') { out += (C.stripComments && HANGUL.test(raw)) ? (raw.startsWith('//') ? '' : (/\n/.test(raw) ? '\n' : ' ')) : raw; continue; }
    if (tk.t === 'str') {
      const body = raw.slice(1, -1);
      if (HANGUL.test(raw)) { const cooked = decodeJs(body); out += tk.q + encodeStr(procText(cooked, C, { hint: hintOf(src, toks, k) }), tk.q) + tk.q; }
      else if (C.rewrite && (PAGE_STR.test(body) || PAGE_ROOT.test(body))) out += tk.q + rewriteUrl(body) + tk.q;
      else out += raw;
      continue;
    }
    if (tk.t === 'tpl') { out += procTpl(src, tk, C, hintOf(src, toks, k)); continue; }
    // 한글로 된 이름(객체의 키 등)은 글자가 아니라 코드라서 번역되지 않는다. 남아 있으면 알린다.
    if (tk.t === 'id' && HANGUL.test(raw)) C.ids.push(raw);
    out += raw;
  }
  return out;
}
function procTpl(src, tk, C, hint) {
  const exprOut = tk.exprs.map(ex => renderToks(src, ex.toks, C));
  const rawQ = tk.quasis.map(([s, e]) => src.slice(s, e));
  if (!rawQ.some(q => HANGUL.test(q))) {
    let o = '`';
    rawQ.forEach((q, i) => { o += (i === 0 && C.rewrite && PAGE_HEAD.test(q)) ? rewriteUrl(q) : q; if (i < exprOut.length) o += '${' + exprOut[i] + '}'; });
    return o + '`';
  }
  if (exprOut.length > SENT1 - SENT0) throw new Error('템플릿 안의 식이 너무 많음');
  let cooked = '';
  rawQ.forEach((q, i) => { cooked += decodeJs(q); if (i < exprOut.length) cooked += String.fromCharCode(SENT0 + i); });
  const res = procText(cooked, C, { hint, expr: i => src.slice(tk.exprs[i].s, tk.exprs[i].e) });
  let o = '`', buf = '';
  for (const ch of res) { if (isSent(ch)) { o += encodeTplText(buf) + '${' + exprOut[ch.charCodeAt(0) - SENT0] + '}'; buf = ''; } else buf += ch; }
  return o + encodeTplText(buf) + '`';
}
function procJs(src, C) { return renderToks(src, lexJs(src).toks, C); }

// ───────────────────────── 글 처리 (HTML 조각이면 태그 사이의 문장, 아니면 통째로) ─────────────────────────
function numberSent(text, map) {   // 자리표시 문자를 ⟦n⟧ 으로
  let s = '';
  for (const ch of text) { if (isSent(ch)) { let n = map.indexOf(ch); if (n < 0) { map.push(ch); n = map.length - 1; } s += '⟦' + (n + 1) + '⟧'; } else s += ch; }
  return s;
}
function legend(map, info) {
  if (!info || !info.expr || !map.length) return '';
  return map.map((ch, i) => '⟦' + (i + 1) + '⟧=' + info.expr(ch.charCodeAt(0) - SENT0).replace(/\s+/g, ' ').slice(0, 44)).join('  ');
}
function fillSent(en, map) {
  return en.replace(/⟦(\d+)⟧/g, (m, d) => { const ch = map[+d - 1]; if (!ch) throw new Error('없는 자리 ' + m); return ch; });
}
function checkSent(key, en) {
  const need = new Set(key.match(/⟦\d+⟧/g) || []), have = new Set(en.match(/⟦\d+⟧/g) || []);
  for (const x of need) if (!have.has(x)) throw new Error('번역에 ' + x + ' 가 빠짐');
}
function procText(text, C, info) {
  if (/<[A-Za-z\/!]/.test(text)) return procHtml(text, C, info);
  return plainUnit(text, C, 's', info);
}
function plainUnit(text, C, kind, info) {
  if (!HANGUL.test(text)) return text;
  const m = /^([ \t\r\n\f]*)([\s\S]*?)([ \t\r\n\f]*)$/.exec(text);
  const map = []; const key = numberSent(m[2], map).replace(/\n/g, '↵');
  const out = C.tr({
    kind, key, hint: (info && info.hint) || '', legend: legend(map, info), identity: m[2],
    render(en) { checkSent(key, en); return fillSent(en, map).replace(/↵/g, '\n').replace(/␣/g, ' '); },
  });
  return m[1] + out + m[3];
}

// ───────────────────────── HTML 토큰 나누기 ─────────────────────────
function tokHtml(text) {
  const toks = []; let i = 0, t0 = 0; const n = text.length;
  const flush = j => { if (j > t0) toks.push({ k: 'text', v: text.slice(t0, j) }); };
  while (i < n) {
    if (text[i] === '<') {
      if (text.startsWith('<!--', i)) { flush(i); let j = text.indexOf('-->', i + 4); j = j < 0 ? n : j + 3; toks.push({ k: 'comment', v: text.slice(i, j) }); i = t0 = j; continue; }
      const head = text.slice(i, i + 48);
      const m = /^<(\/?)([A-Za-z][A-Za-z0-9:-]*)/.exec(head);
      const decl = !m && /^<!doctype/i.test(head);
      if (m || decl) {
        flush(i);
        let j = i + 1, q = null;
        while (j < n) { const ch = text[j]; if (q) { if (ch === q) q = null; } else if (ch === '"' || ch === "'") q = ch; else if (ch === '>') break; j++; }
        if (j >= n) { toks.push({ k: 'broken', v: text.slice(i) }); i = t0 = n; break; }
        const raw = text.slice(i, j + 1);
        if (decl) { toks.push({ k: 'decl', v: raw }); i = t0 = j + 1; continue; }
        const name = m[2].toLowerCase(), close = !!m[1];
        const type = close ? 'close' : (VOID.has(name) || /\/\s*>$/.test(raw) ? 'void' : 'open');
        const tk = { k: 'tag', name, type, raw }; toks.push(tk); i = t0 = j + 1;
        if (type === 'open' && (name === 'script' || name === 'style')) {
          const mm = new RegExp('</' + name + '\\s*>', 'i').exec(text.slice(i)); const end = mm ? i + mm.index : n;
          toks.push({ k: 'rawtext', name, v: text.slice(i, end), open: tk }); i = t0 = end;
        }
        continue;
      }
    }
    i++;
  }
  flush(n); return toks;
}
const ATTR_RE = /([^\s"'<>\/=]+)(?:(\s*=\s*)(?:"([^"]*)"|'([^']*)'|([^\s"'=<>`]+)))?/g;
const decAttr = v => v.replace(/&quot;/g, '"').replace(/&#39;|&apos;/g, "'");
const encAttr = (v, q) => q === '"' ? v.replace(/"/g, '&quot;') : v.replace(/'/g, '&#39;');
function procTag(tk, C, info) {
  const m = /^<([A-Za-z][A-Za-z0-9:-]*)/.exec(tk.raw); const headLen = m[0].length;
  const tail = tk.raw.slice(headLen);
  if (!HANGUL.test(tail) && !C.rewrite) return tk.raw;
  const isMeta = tk.name === 'meta', isLink = tk.name === 'link';
  const out = tail.replace(ATTR_RE, (all, name, eq, dq, sq, bare) => {
    if (eq === undefined) return all;
    const q = dq !== undefined ? '"' : sq !== undefined ? "'" : '';
    let val = dq !== undefined ? dq : sq !== undefined ? sq : bare; const lname = name.toLowerCase(); let nv = val;
    if (/^on[a-z]+$/.test(lname)) { if (HANGUL.test(val) || C.rewrite) nv = encAttr(procJs(decAttr(val), C), q || '"'); }
    else if (URL_ATTRS.has(lname)) { if (C.rewrite && !(isLink && /rel=["']?(?:canonical|alternate)/i.test(tk.raw)) && !/\shreflang=/i.test(tk.raw)) nv = rewriteUrl(val); }
    else if (HANGUL.test(val)) {
      if (TR_ATTRS.has(lname) || (lname === 'value' && /^(?:input|button|option)$/.test(tk.name))) nv = encAttr(plainUnit(decAttr(val), C, 'a:' + lname, info), q || '"');
      else if (lname === 'style' || lname === 'class' || lname === 'id' || lname === 'data-key') { /* 그대로 둔다 */ }
      else C.warns.push(C.file + ': 번역 대상이 아닌 속성에 한글 ' + lname + '="' + val.slice(0, 40) + '"');
    }
    if (nv === val) return all;
    return name + eq + (q || '"') + nv + (q || '"');
  });
  void isMeta;
  return tk.raw.slice(0, headLen) + out;
}
function procCss(css, C) {
  // 주석의 한글은 지우고, content:"…" 안의 한글은 번역 대상으로 뽑는다
  let o = css.replace(/\/\*[\s\S]*?\*\//g, c => (C.stripComments && HANGUL.test(c)) ? '' : c);
  o = o.replace(/(content\s*:\s*)(["'])((?:\\.|(?!\2).)*)\2/g, (all, pre, q, body) => HANGUL.test(body) ? pre + q + encodeStr(plainUnit(decodeJs(body), C, 'css', null), q) + q : all);
  return o;
}

// ───────────────────────── 문장 범위 정하기 ─────────────────────────
function planUnits(toks) {
  const root = { children: [] }; const stack = [root];
  toks.forEach((tk, idx) => {
    const top = stack[stack.length - 1];
    if (tk.k === 'tag' && tk.type === 'open') { const el = { name: tk.name, open: idx, close: -1, children: [] }; top.children.push(el); stack.push(el); }
    else if (tk.k === 'tag' && tk.type === 'close') {
      let d = stack.length - 1; while (d > 0 && stack[d].name !== tk.name) d--;
      if (d > 0) { stack[d].close = idx; stack.length = d; } else top.children.push({ leaf: true, idx, stray: true });
    } else top.children.push({ leaf: true, idx });
  });
  const T = nd => toks[nd.idx];
  const hasWord = nd => nd.leaf ? (T(nd).k === 'text' && WORD.test(T(nd).v)) : nd.children.some(hasWord);
  const hasHangul = nd => nd.leaf ? (T(nd).k === 'text' && HANGUL.test(T(nd).v)) : nd.children.some(hasHangul);
  const boundary = nd => nd.leaf ? (nd.stray || (T(nd).k !== 'text' && !(T(nd).k === 'tag' && INLINE.has(T(nd).name)))) : (nd.close < 0 || !INLINE.has(nd.name));
  const deepBoundary = nd => boundary(nd) || (!nd.leaf && nd.children.some(deepBoundary));
  const first = nd => nd.leaf ? nd.idx : nd.open, last = nd => nd.leaf ? nd.idx : nd.close;
  const units = [];
  function group(g) {
    if (!g.some(hasHangul)) return;
    if (!g.some(nd => nd.leaf && hasWord(nd))) { for (const nd of g) if (!nd.leaf) group(nd.children); return; }
    let a = 0, b = g.length - 1; while (a <= b && !hasWord(g[a])) a++; while (b >= a && !hasWord(g[b])) b--;
    units.push({ from: first(g[a]), to: last(g[b]) });
  }
  function walk(children) {
    let g = [];
    for (const ch of children) { if (deepBoundary(ch)) { if (g.length) group(g); g = []; if (!ch.leaf) walk(ch.children); } else g.push(ch); }
    if (g.length) group(g);
  }
  walk(root.children);
  return units;
}
const WS = /[ \t\r\n\f]+/g;
function procHtml(text, C, info) {
  const toks = tokHtml(text);
  for (const tk of toks) {
    if (tk.k === 'tag') tk.out = tk.type === 'close' ? tk.raw : procTag(tk, C, info);
    else if (tk.k === 'comment') tk.out = (C.stripComments && HANGUL.test(tk.v)) ? '' : tk.v;
    else if (tk.k === 'rawtext') {
      if (tk.name === 'style') tk.out = procCss(tk.v, C);
      else { const type = (/type\s*=\s*["']?([^"'\s>]+)/i.exec(tk.open.raw) || [])[1] || ''; tk.out = (!type || /javascript|json|module/i.test(type)) ? procJs(tk.v, C) : (/html|template/i.test(type) ? procHtml(tk.v, C, info) : tk.v); }
    } else tk.out = tk.v;
  }
  const units = planUnits(toks); const startAt = new Map(units.map(u => [u.from, u]));
  let out = '';
  for (let i = 0; i < toks.length; i++) {
    const u = startAt.get(i);
    if (!u) { out += toks[i].out; continue; }
    // 문장 하나: 앞뒤 공백은 밖에 두고, 속성이 붙은 태그는 번호 자리로 바꾼다
    let key = '', identity = ''; const tags = [], open = [], map = [];
    for (let j = u.from; j <= u.to; j++) {
      const tk = toks[j];
      if (tk.k === 'text') { key += numberSent(tk.v, map); identity += tk.v; continue; }
      identity += tk.out;
      if (SIMPLE_TAG.test(tk.raw)) { key += tk.raw.toLowerCase().replace(/\s+|\/(?=>)/g, ''); if (tk.type === 'open') open.push(0); else if (tk.type === 'close') open.pop(); continue; }
      if (tk.type === 'open') { tags.push({ open: tk.out, close: '</' + tk.name + '>' }); open.push(tags.length); key += '<' + tags.length + '>'; }
      else if (tk.type === 'close') { const nn = open.pop(); key += nn ? '</' + nn + '>' : tk.raw.toLowerCase(); }
      else { tags.push({ open: tk.out }); key += '<' + tags.length + '/>'; }
    }
    const lead = (/^[ \t\r\n\f]*/.exec(identity) || [''])[0], trail = (/[ \t\r\n\f]*$/.exec(identity.slice(lead.length)) || [''])[0];
    identity = identity.slice(lead.length, identity.length - trail.length);
    key = key.replace(WS, ' ').trim();
    const tr = C.tr({
      kind: 'h', key, hint: '', legend: legend(map, info), identity,
      render(en) {
        checkSent(key, en);
        const need = (key.match(/<\/?\d+\/?>/g) || []).slice().sort().join(' '), have = (en.match(/<\/?\d+\/?>/g) || []).slice().sort().join(' ');
        if (need !== have) throw new Error('태그 자리가 원문과 다름 (원문 ' + need + ' / 번역 ' + have + ')');
        return fillSent(en, map).replace(/␣/g, ' ').replace(/<(\/?)(\d+)(\/?)>/g, (m, c, d) => { const t = tags[+d - 1]; if (!t) throw new Error('없는 태그 자리 ' + m); return c ? t.close : t.open; });
      },
    });
    out += lead + tr + trail; i = u.to;
  }
  return out;
}

// ───────────────────────── 파일 목록과 실행 ─────────────────────────
const FILES = [
  { src: 'index.html', out: 'en/index.html' },
  { src: 'skopos_sample_result.html', out: 'en/skopos_sample_result.html' },
  { src: 'payment.html', out: 'en/payment.html' },
  { src: 'skopos_premium_quiz.html', out: 'en/skopos_premium_quiz.html' },
  { src: 'skopos-characters.js', out: 'en/skopos-characters.js', js: true },
  { src: 'skopos-auth.js', out: 'en/skopos-auth.js', js: true },
  { src: 'skopos-premium-biz.js', out: 'en/skopos-premium-biz.js', js: true },   // 업체 초대 정밀검사의 동의 안내와 업체의 고객 리포트 열람 안내
  { src: 'skopos-track.js', out: 'en/skopos-track.js', js: true },   // 카카오톡 문의 버튼과 채널 안내 문구가 들어 있다
  { src: 'login.html', out: 'en/login.html' },
  { src: 'mypage.html', out: 'en/mypage.html' },
  { src: 'terms.html', out: 'en/terms.html' },
  { src: 'privacy.html', out: 'en/privacy.html' },
  { src: 'couple.html', out: 'en/couple.html' },
  { src: 'guide/index.html', out: 'en/guide/index.html' },
  { src: 'guide/find-interior-taste.html', out: 'en/guide/find-interior-taste.html' },
  { src: 'guide/home-not-restful.html', out: 'en/guide/home-not-restful.html' },
  { src: 'guide/interior-consultation-prep.html', out: 'en/guide/interior-consultation-prep.html' },
  { src: 'guide/moving-furniture-order.html', out: 'en/guide/moving-furniture-order.html' },
  { src: 'guide/newlywed-home-different-tastes.html', out: 'en/guide/newlywed-home-different-tastes.html' },
  { src: 'interior-beta.html', out: 'en/interior-beta.html' },
  { src: 'interior-pay.html', out: 'en/interior-pay.html' },
  { src: 'interior-beta.js', out: 'en/interior-beta.js', js: true },
  // 인테리어 검사 엔진(문항·결과지)은 서버 함수 안에 들어 있다. 영어 엔진은 /en/api/interior-beta 로 따로 준다 (_routes.json 에도 있어야 한다)
  { src: 'functions/api/interior-beta.js', out: 'functions/en/api/interior-beta.js', js: true },
  { src: '404.html', out: 'en/404.html' },   // /en/ 아래의 없는 주소에서 보인다 (가까운 폴더의 404.html 이 쓰인다)
];
function loadPatches() { const p = path.join(I18N, 'patches.cjs'); return fs.existsSync(p) ? require(p) : {}; }
function applyPatches(src, list, file) {
  for (const item of (list || [])) {
    if (item && item.all) {   // {all, rep}: 나오는 곳을 모두 바꾼다 (한 번도 안 나오면 실패)
      if (!src.includes(item.all)) throw new Error(file + ': 영어판 손질 대상이 없음: ' + item.all);
      src = src.split(item.all).join(item.rep); continue;
    }
    if (!Array.isArray(item)) {   // {from, to, rep}: from 이 시작하는 곳부터 그 뒤 처음 나오는 to 의 끝까지를 rep 으로 바꾼다
      const n0 = src.split(item.from).length - 1; const i = src.indexOf(item.from); const j = i < 0 ? -1 : src.indexOf(item.to, i + item.from.length);
      if (n0 !== 1 || j < 0) throw new Error(file + ': 영어판 손질 범위를 찾지 못함: ' + String(item.from).slice(0, 80));
      src = src.slice(0, i) + item.rep + src.slice(j + item.to.length); continue;
    }
    const [find, rep, count] = item;
    const n = src.split(find).length - 1;
    if (n !== (count || 1)) throw new Error(file + ': 영어판 손질 대상이 ' + n + '번 나옴 (기대 ' + (count || 1) + '번): ' + String(find).slice(0, 90));
    src = src.split(find).join(rep);
  }
  return src;
}
function processFile(f, mode, dict, patches) {
  let src = fs.readFileSync(path.join(ROOT, f.src), 'utf8');
  if (mode !== 'extract-raw') src = applyPatches(src, patches[f.src], f.src);
  const C = makeCtx(mode === 'extract-raw' ? 'extract' : mode, dict, f.src);
  const out = f.js ? procJs(src, C) : procHtml(src, C, null);
  return { out, C };
}
function loadDict() { const p = path.join(I18N, 'dict.json'); return fs.existsSync(p) ? JSON.parse(fs.readFileSync(p, 'utf8')) : {}; }
// 결과물에 남은 한글 찾기: 같은 도구로 다시 읽어, 주석·정규식 밖에 한글이 든 문장을 모은다
function leftoverHangul(f, out, allowed) {
  const C = makeCtx('extract', {}, f.out); C.stripComments = false;
  if (f.js) procJs(out, C); else procHtml(out, C, null);
  return C.units.map(u => u.key).filter(k => !allowed.has(k)).concat([...new Set(C.ids)].map(x => '코드 안의 한글 이름 ' + x));
}
function buildAll(opts) {
  const dict = loadDict(), patches = loadPatches(); const res = [];
  for (const f of FILES) {
    const { out, C } = processFile(f, 'build', dict, patches);
    res.push({ f, out, C, left: leftoverHangul(f, out, new Set(C.kept.concat(C.missing))) });
  }
  void opts; return res;
}
function main() {
  const cmd = process.argv[2] || 'check';
  if (cmd === 'extract') {
    const dict = loadDict(), patches = loadPatches(); const seen = new Map();
    for (const f of FILES) {
      const { C } = processFile(f, 'extract', dict, patches);
      for (const u of C.units) { if (!seen.has(u.key)) seen.set(u.key, { key: u.key, kind: u.kind, hint: u.hint, legend: u.legend, files: [f.src], n: 1 }); else { const x = seen.get(u.key); x.n++; if (!x.files.includes(f.src)) x.files.push(f.src); } }
      if (C.warns.length) console.log(C.warns.join('\n'));
    }
    const all = [...seen.values()]; fs.mkdirSync(I18N, { recursive: true });
    fs.writeFileSync(path.join(I18N, 'units.json'), JSON.stringify(all, null, 1));
    const todo = all.filter(u => !Object.prototype.hasOwnProperty.call(dict, u.key));
    console.log('문장 ' + all.length + '개, 번역 없는 문장 ' + todo.length + '개, 한글 글자 ' + all.reduce((a, u) => a + (u.key.match(/[\uAC00-\uD7AF]/g) || []).length, 0));
    return;
  }
  const res = buildAll(); let bad = 0;
  for (const r of res) {
    const miss = [...new Set(r.C.missing)];
    if (miss.length) { bad++; console.log(r.f.src + ': 번역 없는 문장 ' + miss.length + '개 (예: ' + miss.slice(0, 3).map(s => s.slice(0, 40)).join(' | ') + ')'); }
    if (r.C.warns.length) { bad++; console.log(r.C.warns.slice(0, 20).join('\n')); }
    if (r.left.length) { bad++; console.log(r.f.out + ': 한글이 남은 곳 ' + r.left.length + '개 (예: ' + r.left.slice(0, 3).map(s => s.slice(0, 40)).join(' | ') + ')'); }
  }
  if (cmd === 'build') {
    if (bad && !process.argv.includes('--allow-missing')) { console.log('영어판을 만들지 않았습니다.'); process.exit(1); }
    for (const r of res) { const p = path.join(ROOT, r.f.out); fs.mkdirSync(path.dirname(p), { recursive: true }); fs.writeFileSync(p, r.out); }
    console.log('영어판 파일 ' + res.length + '개를 만들었습니다.'); return;
  }
  // check
  for (const r of res) { const p = path.join(ROOT, r.f.out); const cur = fs.existsSync(p) ? fs.readFileSync(p, 'utf8') : null; if (cur !== r.out) { bad++; console.log(r.f.out + ': 원본이나 번역이 바뀌었는데 영어판을 다시 만들지 않았습니다 (node tools/build-en.cjs build)'); } }
  if (bad) process.exit(1);
  console.log('영어판 ' + res.length + '개 파일이 원본·번역과 맞습니다.');
}
module.exports = { lexJs, decodeJs, encodeStr, encodeTplText, procJs, procHtml, makeCtx, rewriteUrl, FILES, buildAll, loadDict, loadPatches, processFile, HANGUL };
if (require.main === module) main();
