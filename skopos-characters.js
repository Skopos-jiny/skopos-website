/* SDTI 유형 캐릭터 10종. 이름, 생김새, 성격 설정은 이 파일 한 곳에서 관리한다.
   2026-12-22 유형 개편(12가지에서 10가지)에 맞춰 정리:
   - 고요한 회복형의 캐릭터 이름을 '포근'에서 '고요'로 바꿨다. 다른 유형인 '포근한 회복형'과 이름이 겹쳐 헷갈렸기 때문이다.
   - 합쳐진 예전 유형(비움 추구형, 구조·정렬 추구형)은 이어받은 유형의 캐릭터로 보여 준다. 다온, 반듯 그림 파일은 그대로 둔다.
   - 캐릭터 설정(한마디, 성격, 기운 나는 순간, 지치는 순간)은 각 유형의 판정 재료에 맞춰 썼다. 유형 정의가 바뀌면 함께 고친다. */
(function(root){
 'use strict';
 const rows=[
  {id:'sanctuary_deep',key:'s_deep',name:'고요',look:'이불 속 치즈 고양이',mean:'고요해질 때 비로소 쉬어지는 마음',tint:'#E7E2F5',ink:'#5546B0',
   line:'불 좀 낮추고, 조금만 조용히 있을게요.',
   traits:['조용한 구석을 먼저 찾아요','혼자 있는 시간에 충전돼요','빛과 소리에 섬세해요'],
   likes:['불을 낮추고 이불 속에 들어가는 저녁','아무 소리도 없는 방','눈에 걸리는 물건이 없는 자리'],
   hard:['형광등과 TV 소리가 함께 켜진 저녁','혼자 쉴 자리가 없는 집']},
  {id:'nature_forest',key:'n_forest',name:'초롱',look:'몬스테라 잎 우산 개구리',mean:'초록 곁에서 맑아지는 마음',tint:'#DEECDB',ink:'#2F6B3A',
   line:'창문부터 열게요. 볕이랑 초록이 들어오게요.',
   traits:['볕 드는 창가를 좋아해요','식물 곁에서 기운이 나요','트인 곳에서 숨이 쉬어져요'],
   likes:['아침 볕이 드는 창가','새잎이 난 걸 발견한 날','창을 활짝 열어 둔 주말 오전'],
   hard:['창이 작고 어두운 방','초록이 하나도 없는 집']},
  {id:'nature_earth',key:'n_earth',name:'도톨',look:'털실 든 다람쥐',mean:'도토리 모으듯, 손맛 나는 것을 하나씩',tint:'#DEECDB',ink:'#2F6B3A',
   line:'손으로 빚은 자국이 보여서 좋아요.',
   traits:['만져 보고 골라요','손으로 만든 것에 정이 가요','오래 쓸 좋은 것을 알아봐요'],
   likes:['손에 쥐면 따뜻한 도자기 컵','결이 살아 있는 나무 상판','공방과 벼룩시장 구경'],
   hard:['매끈하고 똑같은 물건뿐인 방','차갑게 번들거리는 소재']},
  {id:'luxe_royal',key:'l_royal',name:'금결',look:'왕관 쓴 여우',mean:'금빛 결처럼 고운 마감',tint:'#F3E9D4',ink:'#7A5A1C',
   line:'많이는 필요 없어요. 제대로 된 하나면 돼요.',
   traits:['마감의 차이를 알아봐요','적게 사고 오래 써요','은은한 고급스러움을 좋아해요'],
   likes:['묵직한 문손잡이를 잡는 순간','조명 아래 소재의 결이 살아날 때','오래 고민해 들인 가구가 자리 잡은 날'],
   hard:['금방 낡는 얇은 가구','마감이 어설픈 모서리']},
  {id:'luxe_gallery',key:'l_gallery',name:'지음',look:'안경 쓴 부엉이',mean:'안목을 알아봐 주는 벗, 지음(知音)',tint:'#F3E9D4',ink:'#7A5A1C',
   line:'이 액자는 조금만 왼쪽으로 옮길게요.',
   traits:['놓는 자리까지 생각해요','좋아하는 것을 골라서 보여 줘요','조명과 여백을 함께 봐요'],
   likes:['새로 건 그림에 조명이 닿는 순간','선반 위 소품의 자리를 다시 잡는 시간','전시를 보고 돌아온 날의 집'],
   hard:['아무 데나 놓인 물건들','벽이 텅 비어 눈 둘 곳이 없는 방']},
  {id:'artistic_wild',key:'a_wild',name:'알록',look:'붓 든 앵무새',mean:'알록달록, 나다운 색',tint:'#F9DED4',ink:'#A63E22',
   line:'어울리는지는 제가 정할게요.',
   traits:['과감한 색을 겁내지 않아요','공식보다 내 눈을 믿어요','섞어 놓는 재미를 알아요'],
   likes:['벽 한 면을 좋아하는 색으로 칠한 날','서로 다른 것들이 묘하게 어울릴 때','"딱 너 같은 집이네"라는 말'],
   hard:['전부 무난한 색뿐인 집','손대면 안 되는 것이 많은 공간']},
  {id:'artistic_indie',key:'a_indie',name:'필로',look:'필름 카메라 강아지',mean:'필름처럼, 시간을 담아 두는 마음',tint:'#F9DED4',ink:'#A63E22',
   line:'이건 사연이 있는 물건이에요.',
   traits:['오래된 물건의 이야기를 좋아해요','살아온 흔적을 곁에 둬요','새것보다 손때 묻은 것에 끌려요'],
   likes:['벼룩시장에서 딱 맞는 물건을 만난 날','여행에서 가져온 것을 꺼내 보는 시간','오래 쓴 가구에 볕이 드는 오후'],
   hard:['전부 새것이라 이야기가 없는 방','추억이 담긴 물건을 치워야 할 때']},
  {id:'minimal_pure',key:'m_pure',name:'단정',look:'단정한 펭귄',mean:'군더더기 없이, 저마다 제자리에',tint:'#E3E7EB',ink:'#3F4B5C',
   line:'제자리에 두면 마음도 가벼워져요.',
   traits:['물건마다 자리를 정해 둬요','덜어낼수록 편해져요','줄이 맞아야 마음이 놓여요'],
   likes:['정리를 마친 뒤의 빈 상판','문을 닫으면 아무것도 보이지 않는 수납','줄 맞춰 꽂힌 책'],
   hard:['물건이 여기저기 나와 있는 거실','쓰지 않는 물건이 쌓여 갈 때']},
  {id:'cozy_hearth',key:'c_hearth',name:'따숨',look:'목도리 두른 곰',mean:'따뜻한 숨이 도는 자리',tint:'#F8E4D1',ink:'#9A4A16',
   line:'담요 하나 더 가져올게요.',
   traits:['폭신한 것 곁에서 풀려요','노란 불빛을 좋아해요','가까운 사람과의 아늑한 시간을 아껴요'],
   likes:['담요를 덮고 소파에 파묻히는 저녁','노란 조명만 켜 둔 거실','따뜻한 차 한 잔을 쥔 손'],
   hard:['차갑고 딱딱한 의자뿐인 방','하얗고 환한 조명 아래의 밤']},
  {id:'cozy_family',key:'c_family',name:'도란·오손',look:'손잡은 수달 둘',mean:'도란도란, 오손도손',tint:'#F8E4D1',ink:'#9A4A16',
   line:'다 같이 앉을 자리부터 만들어요.',
   traits:['사람이 모이면 기운이 나요','식탁을 집의 중심에 둬요','누가 와도 반갑게 맞아요'],
   likes:['식탁이 꽉 찬 저녁','부엌에서 함께 요리하는 시간','손님이 "또 올게" 하고 돌아가는 날'],
   hard:['다 같이 앉을 자리가 없는 집','각자 방에만 있는 저녁']}
 ];
 // 합쳐진 예전 유형 id와 그림 이름은 이어받은 유형의 캐릭터로 잇는다.
 const alias={sanctuary_zen:'sanctuary_deep',minimal_grid:'minimal_pure',s_zen:'s_deep',m_grid:'m_pure'};
 function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
 // 받침이 있으면 첫째, 없으면 둘째 조사를 붙인다. 예: withJosa('고요','과','와') → '고요와'
 function withJosa(word,a,b){const s=String(word||'');const c=s.charCodeAt(s.length-1);const has=(c>=0xAC00&&c<=0xD7A3)?((c-0xAC00)%28!==0):false;return s+(has?a:b);}
 function get(id){
  id=alias[id]||id;const r=rows.find(x=>x.id===id||x.key===id);if(!r)return null;
  return {id:r.id,key:r.key,src:'/quiz/chars/'+r.key+'.webp',name:r.name,look:r.look,alt:r.name+', '+r.look,mean:r.mean,line:r.line,
   traits:r.traits.slice(),likes:r.likes.slice(),hard:r.hard.slice(),tint:r.tint,ink:r.ink};
 }
 function list(){return rows.map(r=>get(r.id));}
 // decor:true 는 옆에 이름이 글로 함께 적힌 작은 그림에 쓴다(화면 낭독기가 같은 이름을 두 번 읽지 않게 alt를 비운다).
 function html(id,size=80,opt){
  const c=get(id);size=Math.max(16,Math.min(400,Number(size)||80));
  if(!c)return '<span aria-label="유형 캐릭터 확인 필요" style="font-size:14px">SDTI</span>';
  const decor=!!(opt&&opt.decor);
  return '<img class="sdti-character" src="'+c.src+'" alt="'+(decor?'':esc(c.alt))+'"'+(decor?' aria-hidden="true"':'')+' width="'+size+'" height="'+size+'" style="display:inline-block;object-fit:contain;vertical-align:middle;max-width:100%" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden style="font-size:14px">'+(decor?'':esc(c.name))+'</span>';
 }
 // '고요 · 이불 속 치즈 고양이' 처럼 이름과 생김새를 한 줄로.
 function label(id){const c=get(id);return c?c.name+' · '+c.look:'';}
 async function load(id){const c=get(id);if(!c)return null;return new Promise(resolve=>{const img=new Image();const timeout=setTimeout(()=>resolve(null),8000);img.onload=()=>{clearTimeout(timeout);resolve(img)};img.onerror=()=>{clearTimeout(timeout);resolve(null)};img.src=c.src;});}
 async function ready(element){await Promise.all([...element.querySelectorAll('img.sdti-character')].map(img=>img.complete?Promise.resolve():new Promise(resolve=>{const timer=setTimeout(resolve,8000);const done=()=>{clearTimeout(timer);resolve()};img.addEventListener('load',done,{once:true});img.addEventListener('error',done,{once:true});})));}
 const api={get,list,html,label,load,ready,withJosa};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SkoposCharacters=api;
})(typeof globalThis!=='undefined'?globalThis:this);
