/* SKOPOS 공통 정렬 규칙 (2026-11)
   가운데: 머리말·짧은 안내처럼 원래 가운데 정렬된 글은 그대로 둔다
   양쪽 맞춤: 원래 왼쪽 정렬이면서 폭 480px 이상이면서 한 줄에 38자 이상 들어가는, 60자 이상인 문단 (모바일 좁은 칸은 단어 사이가 벌어져 왼쪽 정렬)
   가운데 정렬 문단이 두 줄 이상이면 줄 길이를 고르게(sk-balance) 해 마지막 줄에 한두 단어만 남지 않게 한다
   왼쪽: 좁은 칸, 직접 줄바꿈한 문단, 큰 글씨, 표·버튼·입력·메뉴·출처 */
(function(){
  var SEL='p,li,[class*="desc"],[class*="-body"],[class*="-text"],[class*="-sub"]';
  var SKIP='nav,header,footer,button,a,table,form,label,select,textarea,input,code,pre,#pdfContainer,.mk-sec,.upgrade-cta,.no-typo,.sk-gate';
  var MIN_W=480, MIN_LEN=60;
  function hasBlockChild(el){
    for(var i=0;i<el.children.length;i++){
      var d=getComputedStyle(el.children[i]).display;
      if(d==='block'||d==='flex'||d==='grid'||d==='list-item'||d==='table') return true;
    }
    return false;
  }
  function apply(root){
    try{
      var list=(root||document).querySelectorAll(SEL);
      for(var i=0;i<list.length;i++){
        var el=list[i];
        if(el.closest(SKIP)) { el.classList.remove('sk-justify'); continue; }
        var txt=(el.textContent||'').replace(/\s+/g,' ').trim();
        balance(el, txt);
        if(txt.length<MIN_LEN || hasBlockChild(el)) { el.classList.remove('sk-justify'); continue; }
        var cs=getComputedStyle(el);
        var align=el.classList.contains('sk-justify') ? 'start' : cs.textAlign;   // 원래 정렬 기준
        var w=el.clientWidth, fs=parseFloat(cs.fontSize)||15;
        // 줄바꿈(<br>)을 직접 넣은 문단·큰 글씨(히어로)·한 줄에 38자 안팎이 안 들어가는 칸은 제외(단어 사이가 벌어져 보임, 2026-12-22 조정)
        var lh=parseFloat(cs.lineHeight)||fs*1.7;
        // 두 줄 이하 문단은 맞출 줄이 한 줄뿐이라 단어 사이만 벌어져 보이므로 왼쪽 정렬로 둔다
        var lines=Math.round(el.getBoundingClientRect().height/lh);
        var ok=(align==='left'||align==='start') && w>=MIN_W && fs<16.5 && (w/fs)>=38 && lines>=3 && !el.querySelector('br');
        if(ok) el.classList.add('sk-justify');
        else el.classList.remove('sk-justify');
      }
    }catch(e){}
  }
  function balance(el, txt){
    try{
      var cs=getComputedStyle(el);
      if(cs.textAlign!=='center' || txt.length<12 || txt.length>240 || hasBlockChild(el)) { el.classList.remove('sk-balance'); return; }
      var lh=parseFloat(cs.lineHeight)||parseFloat(cs.fontSize)*1.6;
      if(el.getBoundingClientRect().height>lh*1.5) el.classList.add('sk-balance'); else el.classList.remove('sk-balance');
    }catch(e){}
  }
  var t=null;
  function schedule(){ clearTimeout(t); t=setTimeout(function(){ apply(document); }, 180); }
  if(document.readyState==='loading') document.addEventListener('DOMContentLoaded', schedule); else schedule();
  window.addEventListener('load', schedule);
  window.addEventListener('resize', schedule);
  try{ new MutationObserver(function(ms){ for(var i=0;i<ms.length;i++){ if(ms[i].addedNodes&&ms[i].addedNodes.length){ schedule(); return; } } }).observe(document.documentElement,{childList:true,subtree:true}); }catch(e){}
})();
