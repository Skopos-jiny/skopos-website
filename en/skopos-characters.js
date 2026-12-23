

(function(root){
 'use strict';
 const rows=[
  {id:'sanctuary_deep',key:'s_deep',name:'Goyo',look:'An orange tabby cat tucked under a blanket',mean:'A heart that can finally rest when things go quiet',tint:'#E7E2F5',ink:'#5546B0',
   line:'I\'ll turn the lights down and stay quiet for a while.',
   traits:['Looks for a quiet corner first','Recharges with time alone','Sensitive to light and sound'],
   likes:['An evening with the lights low, tucked under a blanket','A room with no sound at all','A spot with nothing to catch the eye'],
   hard:['An evening with the fluorescent light and the TV both on','A home with no place to rest alone']},
  {id:'nature_forest',key:'n_forest',name:'Chorong',look:'A frog with a monstera leaf for an umbrella',mean:'A heart that clears up next to green things',tint:'#DEECDB',ink:'#2F6B3A',
   line:'I\'ll open the window first, to let the sun and the green in.',
   traits:['Loves a sunny window seat','Perks up around plants','Breathes easier in open spaces'],
   likes:['A window seat with morning sun','The day a new leaf shows up','A weekend morning with the windows wide open'],
   hard:['A dark room with a small window','A home with no green at all']},
  {id:'nature_earth',key:'n_earth',name:'Dotol',look:'A squirrel holding a ball of yarn',mean:'Like gathering acorns, one handmade thing at a time',tint:'#DEECDB',ink:'#2F6B3A',
   line:'I like that you can see the marks of the hands that shaped it.',
   traits:['Picks things by touch','Grows fond of handmade things','Knows a good thing that will last'],
   likes:['A ceramic cup that feels warm in the hand','A wooden tabletop with a living grain','Browsing workshops and flea markets'],
   hard:['A room full of smooth, identical things','Cold, glossy materials']},
  {id:'luxe_royal',key:'l_royal',name:'Geumgyeol',look:'A fox wearing a crown',mean:'A finish as fine as golden grain',tint:'#F3E9D4',ink:'#7A5A1C',
   line:'I don\'t need much. One thing done properly is enough.',
   traits:['Notices the difference in a finish','Buys less and keeps it longer','Likes quiet luxury'],
   likes:['The moment of gripping a solid door handle','When the grain of a material comes alive under the light','The day a long-considered piece of furniture settles into place'],
   hard:['Thin furniture that wears out fast','Corners with a sloppy finish']},
  {id:'luxe_gallery',key:'l_gallery',name:'Jieum',look:'An owl wearing glasses',mean:'Jieum (知音), a friend who recognizes your eye for things',tint:'#F3E9D4',ink:'#7A5A1C',
   line:'I\'ll move this frame just a little to the left.',
   traits:['Thinks about where each thing goes','Picks favorite things and puts them on show','Looks at lighting and empty space together'],
   likes:['The moment light lands on a newly hung picture','Time spent rearranging objects on a shelf','Home on the day you come back from an exhibition'],
   hard:['Things left wherever they landed','A room with bare walls and nowhere for the eye to rest']},
  {id:'artistic_wild',key:'a_wild',name:'Allok',look:'A parrot holding a paintbrush',mean:'Many colors, all of them mine',tint:'#F9DED4',ink:'#A63E22',
   line:'I\'ll be the one to decide whether it matches.',
   traits:['Not afraid of bold color','Trusts their own eye over the rules','Knows the fun of mixing things'],
   likes:['The day one wall gets painted a favorite color','When unlike things somehow go together','Hearing "This home is so you"'],
   hard:['A home with nothing but safe colors','A space with too many things you must not touch']},
  {id:'artistic_indie',key:'a_indie',name:'Pilo',look:'A puppy with a film camera',mean:'Like film, a heart that keeps hold of time',tint:'#F9DED4',ink:'#A63E22',
   line:'This one has a story behind it.',
   traits:['Loves the stories of old things','Keeps traces of a life close by','Drawn to well-worn things over new ones'],
   likes:['The day the right thing turns up at a flea market','Time spent taking out things brought back from trips','An afternoon with sun on well-used furniture'],
   hard:['A room where everything is new and nothing has a story','Having to put away things that hold memories']},
  {id:'minimal_pure',key:'m_pure',name:'Danjeong',look:'A tidy penguin',mean:'Nothing extra, everything in its place',tint:'#E3E7EB',ink:'#3F4B5C',
   line:'When things are back in place, the mind feels lighter too.',
   traits:['Gives every item its own place','Feels better the more is cleared away','Relaxes once the lines are straight'],
   likes:['An empty countertop right after tidying','Storage that shows nothing once the door is shut','Books lined up in a row'],
   hard:['A living room with things left out everywhere','When unused things start to pile up']},
  {id:'cozy_hearth',key:'c_hearth',name:'Ttasum',look:'A bear wrapped in a scarf',mean:'A place where warm breath lingers',tint:'#F8E4D1',ink:'#9A4A16',
   line:'I\'ll bring one more blanket.',
   traits:['Unwinds next to soft things','Likes warm yellow light','Treasures cozy time with close people'],
   likes:['An evening sunk into the sofa under a blanket','A living room lit only by warm lamps','Hands around a warm cup of tea'],
   hard:['A room with only cold, hard chairs','A night under bright white light']},
  {id:'cozy_family',key:'c_family',name:'Doran & Oson',look:'Two otters holding hands',mean:'Chatting softly, sitting close',tint:'#F8E4D1',ink:'#9A4A16',
   line:'Let\'s make a place for everyone to sit first.',
   traits:['Lights up when people gather','Puts the dining table at the center of the home','Welcomes whoever comes by'],
   likes:['An evening with the table full','Time spent cooking together in the kitchen','The day a guest leaves saying "I\'ll come again"'],
   hard:['A home with no place for everyone to sit together','An evening with everyone in their own room']}
 ];
 
 const alias={sanctuary_zen:'sanctuary_deep',minimal_grid:'minimal_pure',s_zen:'s_deep',m_grid:'m_pure'};
 function esc(s){return String(s).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');}
 
 function withJosa(word,a,b){const s=String(word||'');const c=s.charCodeAt(s.length-1);const has=(c>=0xAC00&&c<=0xD7A3)?((c-0xAC00)%28!==0):false;return s+(has?a:b);}
 function get(id){
  id=alias[id]||id;const r=rows.find(x=>x.id===id||x.key===id);if(!r)return null;
  return {id:r.id,key:r.key,src:'/quiz/chars/'+r.key+'.webp',name:r.name,look:r.look,alt:r.name+', '+r.look,mean:r.mean,line:r.line,
   traits:r.traits.slice(),likes:r.likes.slice(),hard:r.hard.slice(),tint:r.tint,ink:r.ink};
 }
 function list(){return rows.map(r=>get(r.id));}
 
 function html(id,size=80,opt){
  const c=get(id);size=Math.max(16,Math.min(400,Number(size)||80));
  if(!c)return '<span aria-label="Type character to be confirmed" style="font-size:14px">SDTI</span>';
  const decor=!!(opt&&opt.decor);
  return '<img class="sdti-character" src="'+c.src+'" alt="'+(decor?'':esc(c.alt))+'"'+(decor?' aria-hidden="true"':'')+' width="'+size+'" height="'+size+'" style="display:inline-block;object-fit:contain;vertical-align:middle;max-width:100%" onerror="this.hidden=true;this.nextElementSibling.hidden=false"><span hidden style="font-size:14px">'+(decor?'':esc(c.name))+'</span>';
 }
 
 function label(id){const c=get(id);return c?c.name+' · '+c.look:'';}
 async function load(id){const c=get(id);if(!c)return null;return new Promise(resolve=>{const img=new Image();const timeout=setTimeout(()=>resolve(null),8000);img.onload=()=>{clearTimeout(timeout);resolve(img)};img.onerror=()=>{clearTimeout(timeout);resolve(null)};img.src=c.src;});}
 async function ready(element){await Promise.all([...element.querySelectorAll('img.sdti-character')].map(img=>img.complete?Promise.resolve():new Promise(resolve=>{const timer=setTimeout(resolve,8000);const done=()=>{clearTimeout(timer);resolve()};img.addEventListener('load',done,{once:true});img.addEventListener('error',done,{once:true});})));}
 const api={get,list,html,label,load,ready,withJosa};if(typeof module!=='undefined'&&module.exports)module.exports=api;else root.SkoposCharacters=api;
})(typeof globalThis!=='undefined'?globalThis:this);
