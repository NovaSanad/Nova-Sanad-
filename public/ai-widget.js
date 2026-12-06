(function(){
var WA='201060574015',msgs=[],busy=false,done=false;
var css='#nsai-b{position:fixed;bottom:18px;left:18px;z-index:9998;width:58px;height:58px;border-radius:50%;border:0;cursor:pointer;background:var(--g,linear-gradient(135deg,#28e6b6,#a1ef4b));color:var(--onG,#06100c);box-shadow:0 8px 28px rgba(40,230,182,.35);display:grid;place-items:center}'+
'#nsai-b svg{width:26px;height:26px}'+
'#nsai-p{position:fixed;bottom:88px;left:18px;z-index:9999;width:min(360px,calc(100vw - 36px));height:min(500px,calc(100vh - 120px));background:var(--card,#161a22);color:var(--tx,#f3f5f8);border:1px solid var(--line,#262b37);border-radius:20px;box-shadow:0 20px 60px rgba(0,0,0,.45);display:none;flex-direction:column;overflow:hidden;font-family:inherit;direction:rtl}'+
'#nsai-p.o{display:flex}#nsai-h{padding:14px 16px;display:flex;align-items:center;gap:10px;border-bottom:1px solid var(--line,#262b37);background:var(--bg2,#12151c)}'+
'#nsai-h b{font-size:15px}#nsai-h small{display:block;color:var(--mut,#9ba3b2);font-size:12px}#nsai-x{margin-inline-start:auto;background:none;border:0;color:var(--mut,#9ba3b2);font-size:22px;cursor:pointer}'+
'#nsai-d{width:9px;height:9px;border-radius:50%;background:#28e6b6;box-shadow:0 0 8px #28e6b6}'+
'#nsai-m{flex:1;scrollbar-width:thin;overflow:auto;padding:14px;display:flex;flex-direction:column;gap:9px}'+
'.nm{max-width:82%;padding:9px 13px;border-radius:16px;font-size:14px;line-height:1.6;white-space:pre-wrap}'+
'.nm.a{background:var(--bg2,#12151c);border:1px solid var(--line,#262b37);align-self:flex-start;border-top-right-radius:4px}'+
'.nm.u{background:var(--g,linear-gradient(135deg,#28e6b6,#a1ef4b));color:var(--onG,#06100c);align-self:flex-end;border-top-left-radius:4px;font-weight:600}'+
'#nsai-f{display:flex;gap:8px;padding:10px;border-top:1px solid var(--line,#262b37)}'+
'#nsai-i{flex:1;min-width:0;background:var(--bg,#0b0d12);color:inherit;border:1px solid var(--line,#262b37);border-radius:12px;padding:10px 12px;font:inherit;font-size:14px;outline:0}'+
'#nsai-s{border:0;border-radius:12px;padding:0 16px;font:inherit;font-weight:700;cursor:pointer;background:var(--g,linear-gradient(135deg,#28e6b6,#a1ef4b));color:var(--onG,#06100c)}'+
'.nch{align-self:stretch;display:flex;flex-wrap:wrap;gap:7px}.nch button{font:inherit;font-size:13px;font-weight:600;padding:7px 13px;border-radius:999px;border:1px solid var(--line,#262b37);background:var(--bg,#0b0d12);color:inherit;cursor:pointer}.nch button:hover{border-color:#28e6b6;color:#28e6b6}'+
'.nwa{align-self:stretch;text-align:center;text-decoration:none;padding:11px;border-radius:12px;font-weight:800;font-size:14px;background:var(--g,linear-gradient(135deg,#28e6b6,#a1ef4b));color:var(--onG,#06100c)}';
var st=document.createElement('style');st.textContent=css;document.head.appendChild(st);
var b=document.createElement('button');b.id='nsai-b';b.setAttribute('aria-label','Chat');b.innerHTML='<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12a8 8 0 0 1-11.6 7.1L4 20.5l1.4-4.6A8 8 0 1 1 21 12z"/></svg>';
var p=document.createElement('div');p.id='nsai-p';p.innerHTML='<div id="nsai-h"><span id="nsai-d"></span><div><b>مساعد نوفا سند</b><small>بيرد عليك دلوقتي</small></div><button id="nsai-x" aria-label="close">×</button></div><div id="nsai-m"></div><form id="nsai-f"><input id="nsai-i" placeholder="اكتب رسالتك..." maxlength="500" autocomplete="off"><button id="nsai-s">ابعت</button></form>';
document.body.appendChild(b);document.body.appendChild(p);
var M=p.querySelector('#nsai-m'),I=p.querySelector('#nsai-i');
function add(t,c){var d=document.createElement('div');d.className='nm '+c;d.textContent=t;M.appendChild(d);M.scrollTop=M.scrollHeight;return d}
function ask(){busy=true;var w=add('...','a');
 fetch('/api/chat',{method:'POST',headers:{'content-type':'application/json'},body:JSON.stringify({messages:msgs,saved:done})}).then(function(r){if(!r.ok)throw 0;return r.json()}).then(function(j){
  w.textContent=j.reply;msgs.push({role:'assistant',content:j.reply});
  if(j.options&&!j.lead){var c=document.createElement('div');c.className='nch';j.options.forEach(function(o){var x=document.createElement('button');x.type='button';x.textContent=o;x.onclick=function(){if(busy)return;c.remove();send(o)};c.appendChild(x)});M.appendChild(c);M.scrollTop=M.scrollHeight}
  if(j.restart){msgs=[];done=false;I.placeholder='اكتب رسالتك...';w.remove();ask();return}
  if(j.lead){done=true;var l=j.lead,t='أهلاً نوفا سند'+(l.name?'، أنا '+l.name:'')+'\nالخدمة: '+(l.service||'')+'\nالميزانية: '+(l.budget||'')+'\nفكرتي: '+l.idea+'\nعايز منكم: '+l.request+'\nرقمي: '+l.phone;
   var a=document.createElement('a');a.className='nwa';a.target='_blank';a.rel='noopener';a.href='https://wa.me/'+WA+'?text='+encodeURIComponent(t);a.textContent='كمّل معانا على واتساب';M.appendChild(a);M.scrollTop=M.scrollHeight;I.placeholder='تم، لو عايز تضيف حاجة اكتبها'}
 }).catch(function(){w.textContent='حصلت مشكلة. ممكن تكلمنا على واتساب مباشرة.';var a=document.createElement('a');a.className='nwa';a.href='https://wa.me/'+WA;a.target='_blank';a.textContent='واتساب';M.appendChild(a)}).then(function(){busy=false})}
var started=false;
b.onclick=function(){p.classList.toggle('o');if(p.classList.contains('o')&&!started){started=true;ask()}if(p.classList.contains('o'))setTimeout(function(){I.focus()},50)};
p.querySelector('#nsai-x').onclick=function(){p.classList.remove('o')};
function send(v){msgs.push({role:'user',content:v});add(v,'u');ask()}
p.querySelector('#nsai-f').onsubmit=function(e){e.preventDefault();var v=I.value.trim();if(!v||busy)return;I.value='';M.querySelectorAll('.nch').forEach(function(n){n.remove()});send(v)};
})();
