// 공간 가이드와 검색 설정 (2026-12-22): 글, 목록, 사이트맵, RSS 가 서로 맞는지와 문구 규칙을 확인한다.
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ROOT = path.join(__dirname,'..');
const read = p => fs.readFileSync(path.join(ROOT,p),'utf8');
const SITE = 'https://skopos.kr';
const slugs = fs.readdirSync(path.join(ROOT,'guide')).filter(f=>f.endsWith('.html')&&f!=='index.html').map(f=>f.replace('.html','')).sort();
const meta = (h,re) => { const m=h.match(re); return m?m[1]:null; };
const decode = s => s.replace(/&amp;/g,'&').replace(/&quot;/g,'"').replace(/&#x27;/g,"'").replace(/&lt;/g,'<').replace(/&gt;/g,'>');
const head = h => ({
  title: decode(meta(h,/<title>([^<]*)<\/title>/)||''),
  desc: decode(meta(h,/<meta name="description" content="([^"]*)"/)||''),
  canonical: meta(h,/<link rel="canonical" href="([^"]*)"/),
  robots: meta(h,/<meta name="robots" content="([^"]*)"/),
  ogTitle: decode(meta(h,/<meta property="og:title" content="([^"]*)"/)||''),
  ogDesc: decode(meta(h,/<meta property="og:description" content="([^"]*)"/)||''),
  ogImage: meta(h,/<meta property="og:image" content="([^"]*)"/),
  ogUrl: meta(h,/<meta property="og:url" content="([^"]*)"/),
});
const ld = h => [...h.matchAll(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/g)].map(m=>JSON.parse(m[1]));
// 사이트 안 주소가 실제 파일로 이어지는지 (Cloudflare Pages: 확장자 없는 주소 → .html, 폴더 → index.html)
function resolves(href){
  const p = href.split('#')[0].split('?')[0];
  if(p==='/') return true;
  const f = path.join(ROOT,p);
  if(p.endsWith('/')) return fs.existsSync(path.join(f,'index.html'));
  return fs.existsSync(f) || fs.existsSync(f+'.html');
}
function jpegSize(buf){
  assert.equal(buf.readUInt16BE(0),0xFFD8,'JPEG 이 아님');
  let i=2;
  while(i<buf.length){
    assert.equal(buf[i],0xFF); const mk=buf[i+1]; const len=buf.readUInt16BE(i+2);
    if(mk>=0xC0&&mk<=0xCF&&mk!==0xC4&&mk!==0xC8&&mk!==0xCC) return [buf.readUInt16BE(i+7),buf.readUInt16BE(i+5)];
    i+=2+len;
  }
  throw new Error('크기를 찾지 못함');
}

test('가이드 글이 5편 이상 있고, 주소 이름은 영문 소문자와 붙임표만 쓴다',()=>{
  assert.ok(slugs.length>=5);
  for(const s of slugs) assert.match(s,/^[a-z0-9]+(?:-[a-z0-9]+)*$/,s);
});

test('글마다 제목 40자·설명 80자 안, 대표 주소와 공유 정보가 그 글의 것',()=>{
  const titles=new Set(), descs=new Set();
  for(const s of slugs){
    const h=read(`guide/${s}.html`), m=head(h), url=`${SITE}/guide/${s}`;
    assert.ok(m.title.length>=10&&m.title.length<=40,`${s} 제목 ${m.title.length}자`);
    assert.ok(m.desc.length>=40&&m.desc.length<=80,`${s} 설명 ${m.desc.length}자`);
    assert.equal(m.canonical,url,s); assert.equal(m.ogUrl,url,s);
    assert.equal(m.ogTitle,m.title,s); assert.equal(m.ogDesc,m.desc,s);
    assert.equal(m.ogImage,`${SITE}/guide/og/${s}.jpg`,s);
    assert.match(m.robots,/index, follow/,s);
    assert.match(h,/<html lang="ko">/,s);
    titles.add(m.title); descs.add(m.desc);
  }
  assert.equal(titles.size,slugs.length,'제목이 겹침'); assert.equal(descs.size,slugs.length,'설명이 겹침');
});

test('글마다 큰 제목 1개, 구조화 데이터(Article, BreadcrumbList), 유입 기록 스크립트가 있다',()=>{
  for(const s of slugs){
    const h=read(`guide/${s}.html`);
    const h1=[...h.matchAll(/<h1[^>]*>([\s\S]*?)<\/h1>/g)].map(m=>decode(m[1].replace(/<[^>]+>/g,'').trim()));
    assert.equal(h1.length,1,s);
    const data=ld(h); const art=data.find(x=>x['@type']==='Article'); const bc=data.find(x=>x['@type']==='BreadcrumbList');
    assert.ok(art&&bc,s);
    assert.equal(art.headline,h1[0],s);
    assert.equal(art.mainEntityOfPage['@id'],`${SITE}/guide/${s}`,s);
    assert.match(art.datePublished,/^\d{4}-\d{2}-\d{2}T/,s);
    assert.equal(bc.itemListElement.length,3,s); assert.equal(bc.itemListElement[1].item,`${SITE}/guide/`,s);
    assert.match(h,/<script src="\/skopos-track\.js" defer><\/script>/,s);
    assert.match(h,/<link rel="stylesheet" href="\/guide\/guide\.css\?v=\d+">/,s);
    assert.match(h,/<link rel="alternate" type="application\/rss\+xml"[^>]*href="https:\/\/skopos\.kr\/rss\.xml">/,s);
    assert.ok((h.match(/data-cta="/g)||[]).length>=3,`${s} 안내 버튼 표시`);
  }
});

test('공유 이미지는 글마다 1200x630 JPEG 로 있다',()=>{
  for(const s of slugs.concat(['index'])){
    const f=path.join(ROOT,'guide','og',s+'.jpg');
    assert.ok(fs.existsSync(f),s);
    assert.deepEqual(jpegSize(fs.readFileSync(f)),[1200,630],s);
    assert.ok(fs.statSync(f).size<200*1024,`${s} 이미지가 너무 큼`);
  }
});

// 견적·시공은 마케팅 기준 문서(claude/marketing-strategy.md)의 언급 금지 규칙을 따른 것
test('문구 규칙: 줄표 없음, 근거 없는 표현 없음, 유형 개수와 종료된 무료 검사를 적지 않음',()=>{
  const files=slugs.map(s=>`guide/${s}.html`).concat(['guide/index.html','rss.xml']);
  for(const f of files){
    const h=read(f);
    assert.ok(!/[\u2014\u2013]/.test(h),`${f} 줄표`);
    for(const w of ['국내 최초','세계 최초','유일한','특허','100%','무료 검사','무료 진단','12가지','10가지','과학적으로 입증','완벽','견적','시공','셀인하자','굿파트너']) assert.ok(!h.includes(w),`${f} 에 "${w}"`);
  }
  for(const s of slugs){
    const h=read(`guide/${s}.html`);
    assert.ok(h.includes('위 연구는 이 글에 참고한 자료이며, SDTI 검사 자체를 검증한 연구가 아닙니다.'),s);
    assert.ok(h.includes('의학적, 심리학적 진단이 아닙니다'),s);
  }
});

test('본문에 인용한 연구는 모두 참고한 연구 목록에 있고, 목록에만 있고 본문에 없는 것도 없다',()=>{
  const key={Ulrich:'Ulrich, R. S. (1984)',Saxbe:'Saxbe, D. E.',Gosling:'A room with a cue',Graham:'Graham, L. T.',Aron:'Aron, E. N.',Kaplan:'Kaplan, S. (1995)',Appleton:'Appleton, J. (1975)'};
  for(const s of slugs){
    const h=read(`guide/${s}.html`);
    const body=h.slice(h.indexOf('<div class="g-body">'),h.indexOf('<aside class="g-cta"'));
    const refs=h.slice(h.indexOf('<section class="g-refs"'),h.indexOf('</article>'));
    const cited=[...new Set([...body.matchAll(/\(([A-Z][a-z]+)[^()]*?\d{4}\)/g)].map(m=>m[1]))];
    assert.ok(cited.length>=1,`${s} 인용 없음`);
    for(const c of cited){ assert.ok(key[c],`${s} 확인하지 않은 인용 ${c}`); assert.ok(refs.includes(key[c]),`${s} 목록에 ${c} 없음`); }
    for(const [name,k] of Object.entries(key)) if(refs.includes(k)) assert.ok(cited.includes(name),`${s} 목록에만 있는 ${name}`);
  }
});

test('사이트 안 링크가 모두 실제 화면으로 이어지고, 결제 화면 말고는 주소에 물음표를 붙이지 않는다',()=>{
  for(const f of slugs.map(s=>`guide/${s}.html`).concat(['guide/index.html'])){
    const h=read(f);
    const hrefs=[...h.matchAll(/<a [^>]*href="([^"]+)"/g)].map(m=>m[1]);
    assert.ok(hrefs.includes('/guide/'),f); assert.ok(hrefs.includes('/skopos_sample_result'),f);
    for(const x of hrefs){
      if(x.startsWith('/')){ assert.ok(resolves(x),`${f} → ${x}`); assert.ok(!/\.html(\?|#|$)/.test(x),`${f} 확장자 붙은 주소 ${x}`); if(x.includes('?')) assert.equal(x,'/payment?plan=couple',f); }
      else assert.match(x,/^(https:\/\/pf\.kakao\.com\/_dtGjX|mailto:skopos@skopos\.kr)$/,`${f} 바깥 링크 ${x}`);
    }
  }
});

test('목록, 사이트맵, RSS 가 같은 글들을 가리킨다',()=>{
  const idx=read('guide/index.html'), map=read('sitemap.xml'), rss=read('rss.xml');
  const m=head(idx);
  assert.equal(m.canonical,`${SITE}/guide/`); assert.ok(m.title.length<=40&&m.desc.length<=80);
  const list=ld(idx).find(x=>x['@type']==='CollectionPage').mainEntity.itemListElement.map(x=>x.url).sort();
  const cards=[...idx.matchAll(/<a class="g-card" href="\/guide\/([a-z0-9-]+)"/g)].map(x=>x[1]).sort();
  const locs=[...map.matchAll(/<loc>([^<]+)<\/loc>/g)].map(x=>x[1]);
  const items=[...rss.matchAll(/<item>[\s\S]*?<link>([^<]+)<\/link>[\s\S]*?<guid isPermaLink="true">([^<]+)<\/guid>[\s\S]*?<\/item>/g)];
  assert.deepEqual(cards,slugs);
  assert.deepEqual(list,slugs.map(s=>`${SITE}/guide/${s}`));
  assert.deepEqual(items.map(x=>x[1]).sort(),slugs.map(s=>`${SITE}/guide/${s}`));
  for(const x of items) assert.equal(x[1],x[2]);
  assert.ok(locs.includes(`${SITE}/guide/`));
  for(const s of slugs) assert.ok(locs.includes(`${SITE}/guide/${s}`),s);
  assert.equal(new Set(locs).size,locs.length,'사이트맵 주소 중복');
  for(const u of locs){ assert.ok(u.startsWith(SITE+'/')); assert.ok(resolves(u.slice(SITE.length)),`사이트맵 ${u}`); }
  // 사이트맵에는 검색에 보이면 안 되는 화면을 넣지 않는다
  for(const u of locs){ const p=u.slice(SITE.length); if(p==='/'||p.startsWith('/guide/')) continue; const f=p.endsWith('/')?p+'index.html':(fs.existsSync(path.join(ROOT,p+'.html'))?p+'.html':p); assert.ok(!/<meta name="robots" content="noindex/.test(read(f.replace(/^\//,''))),`${u} 는 noindex`); }
  assert.match(rss,/^<\?xml version="1\.0" encoding="UTF-8"\?>\n<rss version="2\.0"/);
  assert.match(read('robots.txt'),/Sitemap: https:\/\/skopos\.kr\/sitemap\.xml/);
});

test('홈에서 가이드로 가는 링크가 있고, 홈과 인테리어 안내의 구조화 데이터가 읽힌다',()=>{
  const home=read('index.html');
  assert.match(home,/<a href="\/guide\/">공간 가이드<\/a>/);
  const data=ld(home); const org=data.find(x=>x['@type']==='Organization');
  assert.ok(org.sameAs.includes('https://www.instagram.com/skopos153'));
  assert.ok(!JSON.stringify(org).includes('instagram.com/skopos.kr'));
  assert.equal(org.address.addressLocality,'고양시');
  const it=read('interior-beta.html'); const p=ld(it).find(x=>x['@type']==='Product');
  assert.equal(p.offers.price,'59900'); assert.equal(p.offers.priceCurrency,'KRW');
  assert.ok(it.includes('1회 이용권 59,900원'),'화면의 가격과 구조화 데이터의 가격이 같아야 함');
  assert.match(it,/<meta name="robots" content="index, follow/);
});

test('새 글 알림(IndexNow) 확인용 키 파일이 하나 있고, 파일 이름과 내용이 같다',()=>{
  const keys=fs.readdirSync(ROOT).filter(f=>/^[a-f0-9]{32}\.txt$/.test(f));
  assert.equal(keys.length,1);
  assert.equal(read(keys[0]),keys[0].replace('.txt',''));
});
