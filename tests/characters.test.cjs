// 유형 캐릭터 점검 (2026-12-22 고도화): 캐릭터 10종의 설정, 화면마다 같은 이름, 두 유형 조합 안내 45쌍
const {test} = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

const root = path.join(__dirname,'..');
const read = p => fs.readFileSync(path.join(root,p),'utf8').replace(/\r\n/g,'\n');
const premium = read('skopos_premium_quiz.html');
const chars = require(path.join(root,'skopos-characters.js'));
const between=(s,a,b)=>{const i=s.indexOf(a),j=s.indexOf(b,i+a.length);assert.ok(i>=0&&j>i,a);return s.slice(i,j);};
const constant=(s,n)=>{const a=s.indexOf('const '+n+'=[');assert.ok(a>=0,n);return s.slice(a,s.indexOf('\n];',a)+3);};

const IDS=['sanctuary_deep','nature_forest','nature_earth','luxe_royal','luxe_gallery','artistic_wild','artistic_indie','minimal_pure','cozy_hearth','cozy_family'];
const CHAR_NAMES=['고요','초롱','도톨','금결','지음','알록','필로','단정','따숨','도란·오손'];
const LEGACY={sanctuary_zen:'sanctuary_deep', minimal_grid:'minimal_pure'};

function premiumApi(){
  const ctx=vm.createContext({SkoposCharacters:chars});
  vm.runInContext(constant(premium,'TYPES')+between(premium,'const TYPE_MAP = {};','// ═══')+
    'globalThis.api={TYPES,TYPE_MAP,PAIR_TIPS,pairTip,pairHeading,charOf};',ctx);
  return ctx.api;
}
// 글자색과 바탕색의 대비 (WCAG 2.x)
function contrast(a,b){
  const lum=h=>{const v=[1,3,5].map(i=>parseInt(h.slice(i,i+2),16)/255).map(c=>c<=0.03928?c/12.92:Math.pow((c+0.055)/1.055,2.4));return 0.2126*v[0]+0.7152*v[1]+0.0722*v[2];};
  const [x,y]=[lum(a),lum(b)].sort((p,q)=>q-p);return (x+0.05)/(y+0.05);
}

test('캐릭터 10종: 유형 순서와 같고, 설정 항목이 모두 채워져 있다', ()=>{
  const list=chars.list();
  assert.deepEqual(list.map(c=>c.id),IDS);
  assert.deepEqual(list.map(c=>c.name),CHAR_NAMES);
  assert.equal(new Set(list.map(c=>c.name)).size,10);
  for(const c of list){
    assert.ok(fs.existsSync(path.join(root,c.src)),c.src);
    for(const k of ['look','mean','line']) assert.ok(typeof c[k]==='string'&&c[k].length>=4,`${c.id}.${k}`);
    assert.equal(c.traits.length,3,c.id); assert.equal(c.likes.length,3,c.id); assert.equal(c.hard.length,2,c.id);
    assert.equal(c.alt,c.name+', '+c.look);
    const text=[c.name,c.look,c.mean,c.line,...c.traits,...c.likes,...c.hard].join('\n');
    assert.doesNotMatch(text,/[\u2014\u2013]/,c.id+' 줄표');           // 줄표를 쓰지 않는다
    assert.doesNotMatch(text,/[<>&]/,c.id+' 꺾쇠');                    // 화면에 그대로 넣는 글이라 꺾쇠가 없어야 한다
    assert.match(c.line,/[.요]$|요\.$/,c.id+' 한마디');
    for(const x of [...c.traits,...c.likes,...c.hard]) assert.ok(x.length>=4&&x.length<=24,`${c.id}: ${x}`);
    // 캐릭터 색: 흰 바탕과 캐릭터 바탕색 위에서 모두 읽히는 대비
    assert.match(c.tint,/^#[0-9A-F]{6}$/i); assert.match(c.ink,/^#[0-9A-F]{6}$/i);
    assert.ok(contrast(c.ink,'#FFFFFF')>=4.5,`${c.id} 흰 바탕 대비 ${contrast(c.ink,'#FFFFFF').toFixed(2)}`);
    assert.ok(contrast(c.ink,c.tint)>=4.5,`${c.id} 캐릭터 바탕 대비 ${contrast(c.ink,c.tint).toFixed(2)}`);
  }
});

test('캐릭터 이름이 다른 유형의 이름과 겹치지 않는다', ()=>{
  const a=premiumApi();
  // 예전에는 고요한 회복형의 캐릭터가 "포근"이어서, 다른 유형인 포근한 회복형과 헷갈렸다.
  for(const c of chars.list()){
    for(const t of a.TYPES){ if(t.id===c.id) continue;
      for(const part of c.name.split('·')) assert.ok(!t.plain.startsWith(part),`${c.name}(${c.id})와 ${t.plain}`);
    }
  }
});

test('예전 유형 id와 그림 이름은 이어받은 유형의 캐릭터로 이어진다', ()=>{
  for(const [old,now] of Object.entries(LEGACY)) assert.deepEqual(chars.get(old),chars.get(now),old);
  assert.equal(chars.get('s_zen').id,'sanctuary_deep');
  assert.equal(chars.get('m_grid').id,'minimal_pure');
  assert.equal(chars.get('없는유형'),null);
  assert.match(chars.html('없는유형'),/유형 캐릭터 확인 필요/);
  // 다온, 반듯 그림 파일은 지우지 않았다
  for(const f of ['s_zen','m_grid']) assert.ok(fs.existsSync(path.join(root,'quiz/chars',f+'.webp')),f);
});

test('그림 태그: 이름이 글로 함께 나오는 자리에서는 alt를 비운다', ()=>{
  const full=chars.html('luxe_royal',64);
  assert.match(full,/alt="금결, 왕관 쓴 여우"/); assert.match(full,/width="64" height="64"/);
  const decor=chars.html('luxe_royal',24,{decor:true});
  assert.match(decor,/alt="" aria-hidden="true"/); assert.match(decor,/width="24"/);
  assert.equal(chars.label('cozy_family'),'도란·오손 · 손잡은 수달 둘');
  // 받침에 맞는 조사
  assert.equal(chars.withJosa('고요','과','와'),'고요와');
  assert.equal(chars.withJosa('단정','과','와'),'단정과');
  assert.equal(chars.withJosa('도란·오손','이','가'),'도란·오손이');
  assert.equal(chars.withJosa('필로','이','가'),'필로가');
});

test('두 유형 조합 안내: 10가지 유형의 모든 조합 45쌍이 하나씩 있다', ()=>{
  const a=premiumApi();
  const keys=Object.keys(a.PAIR_TIPS);
  assert.equal(keys.length,45);
  const seen=new Set();
  for(const k of keys){
    const [x,y]=k.split('+');
    assert.ok(IDS.includes(x)&&IDS.includes(y)&&x!==y,k);
    const u=[x,y].sort().join('+'); assert.ok(!seen.has(u),'중복 '+k); seen.add(u);
    const tip=a.PAIR_TIPS[k];
    assert.ok(tip.length>=18&&tip.length<=70,`${k}: ${tip.length}자`);
    assert.match(tip,/요\.$/,k);
    assert.doesNotMatch(tip,/[\u2014\u2013<>]/,k);
  }
  for(let i=0;i<IDS.length;i++) for(let j=i+1;j<IDS.length;j++){
    const t1=a.pairTip(IDS[i],IDS[j]), t2=a.pairTip(IDS[j],IDS[i]);
    assert.ok(t1&&t1===t2,`${IDS[i]}+${IDS[j]}`);              // 순서를 바꿔도 같은 안내
  }
  assert.equal(a.pairTip('sanctuary_deep','sanctuary_deep'),'');
  // 예전 유형 id로 물어도 이어받은 유형의 안내가 나온다
  assert.equal(a.pairTip('sanctuary_zen','minimal_grid'),a.pairTip('sanctuary_deep','minimal_pure'));
  assert.equal(a.pairHeading('sanctuary_deep','minimal_pure'),'고요와 단정이 함께 사는 집');
  assert.equal(a.pairHeading('cozy_family','artistic_indie'),'도란·오손과 필로가 함께 사는 집');
  assert.equal(a.pairHeading('minimal_grid','sanctuary_zen'),'단정과 고요가 함께 사는 집');
});

test('정밀 검사 결과 화면과 PDF: 캐릭터 이름, 캐릭터 카드, 조합 안내가 들어가고 유형 표시는 캐릭터 얼굴을 쓴다', ()=>{
  assert.match(premium,/\$\{buildCharName\(t\)\}/);
  assert.match(premium,/\$\{buildCharacterCard\(t\)\}/);
  assert.match(premium,/\{id:'sec-char',\s+label:'나의 공간 캐릭터'\}/);
  assert.match(premium,/class="typemap-chip\$\{[^`]*\$\{SkoposCharacters\.html\(tp\.id,24,\{decor:true\}\)\}/);
  assert.match(premium,/class="compat-chip">\$\{SkoposCharacters\.html\(ct\.id,24,\{decor:true\}\)\}/);
  // 뚜렷하게 나온 결과에는 조합 안내를 붙이지 않는다
  assert.match(premium,/const tip=\(band==='clear'\)\?'':pairTip\(t\.id,s\.id\);/);
  // PDF: 표지 이름, 6쪽 캐릭터 카드, 유형 지도와 궁합 칩
  assert.match(premium,/const coverChar = charOf\(t\.id\);/);
  assert.match(premium,/\$\{pdfCharCard\(t\)\}/);
  assert.equal((premium.match(/class="pdf-compat-chip">\$\{SkoposCharacters\.html\(ct\.id,20,\{decor:true\}\)\}/g)||[]).length,1);   // 조율 가이드 쪽 한 곳 (예전 21쪽은 없앴다)
  // 유형을 보여 주는 자리에 이모지가 남아 있지 않다
  assert.doesNotMatch(premium,/\$\{tp\.emoji\}|\$\{ct\.emoji\}|\$\{t\.emoji\|\|/);
  // 공유 문구와 공유 카드에 캐릭터 이름
  assert.match(premium,/나의 공간 캐릭터: \$\{ch\.name\} \(\$\{ch\.look\}\)/);
  assert.match(premium,/ctx\.fillText\(charInfo\.name, x0, emojiCy \+ 90\)/);
});

test('다른 화면도 같은 캐릭터 이름을 쓴다 (홈, 샘플 결과지, 예전 기초 검사, 커플, 마이페이지)', ()=>{
  // 홈: 유형 카드 10장의 캐릭터 이름과 생김새
  const home=read('index.html');
  const cards=[...home.matchAll(/<a class="type-card"[\s\S]*?<\/a>/g)].map(m=>m[0]);
  assert.equal(cards.length,10);
  cards.forEach((c,i)=>{
    const ch=chars.get(IDS[i]);
    assert.ok(c.includes(`src="quiz/chars/${ch.key}.webp"`),IDS[i]);
    // 그림 설명은 이름으로 시작하고 생김새로 끝난다 (수달 둘은 "도란과 오손"으로 풀어 읽는다)
    const alt=(c.match(/alt="([^"]*)"/)||[])[1]||'';
    assert.ok(alt.startsWith(ch.name.split('·')[0])&&alt.endsWith(', '+ch.look),IDS[i]+' alt: '+alt);
    assert.ok(c.includes(`<div class="type-charname">${ch.name}<span>${ch.look}</span></div>`),IDS[i]+' 이름');
  });
  // 샘플 결과지: 고요한 회복형 예시
  const sample=read('skopos_sample_result.html');
  const sd=chars.get('sanctuary_deep'), mp=chars.get('minimal_pure');
  assert.ok(sample.includes(`<div class="result-char-name">${sd.name}<small>${sd.look}</small></div>`));
  assert.ok(sample.includes(`“${sd.line}”`));
  for(const x of sd.traits) assert.ok(sample.includes(`<span>${x}</span>`),x);
  assert.ok(sample.includes(`<span class="near-cn">${mp.name}</span>`));
  assert.ok(sample.includes(premiumApi().pairTip('sanctuary_deep','minimal_pure')));
  assert.ok(sample.includes(premiumApi().pairHeading('sanctuary_deep','minimal_pure')));
  // 예전 기초 검사 페이지의 캐릭터 표
  const basic=read('skopos_quiz.html');
  const meta=vm.runInNewContext('('+between(basic,'const CHAR_META=','};').replace('const CHAR_META=','')+'})');
  for(const id of IDS){ const ch=chars.get(id); assert.equal(meta[id].n,ch.name,id); assert.equal(meta[id].a,ch.look,id); }
  // 커플 결과지와 마이페이지: 캐릭터 파일을 읽고, 유형 자리에 캐릭터를 쓴다
  const couple=read('couple.html');
  assert.ok(couple.indexOf('<script src="/skopos-characters.js"></script>')>0);
  assert.ok(couple.indexOf('<script src="/skopos-characters.js"></script>')<couple.indexOf("const FN = 'https://"));
  assert.doesNotMatch(couple,/\$\{t\.e\}|\$\{ta\.e\}|\$\{tb\.e\}/);
  assert.equal((couple.match(/\$\{chr\((t|ta|tb),\d+\)\}/g)||[]).length,6);
  const mypage=read('mypage.html');
  assert.match(mypage,/<span class="result-char">\$\{esc\(ch\.name\)\}<\/span>/);
  // 어느 화면에도 예전 캐릭터 이름 표기가 남아 있지 않다
  for(const f of ['index.html','skopos_sample_result.html','skopos_premium_quiz.html','couple.html','mypage.html']){
    assert.doesNotMatch(read(f),/포근, 이불 속|>포근<|'포근'/,f);
  }
});
