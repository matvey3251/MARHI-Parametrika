(function(){
 'use strict';
 // Keep history entries on the same release when an older editor is still cached.
 function pinRelease(){
  const url=new URL(location.href);
  if(url.searchParams.get('rev')!=='corridor1'){
   url.searchParams.set('rev','corridor1');history.replaceState(history.state,'',url);
  }
 }
 pinRelease();
 document.addEventListener('click',e=>{
  const a=e.target.closest('a[href]');if(!a||a.hasAttribute('download'))return;
  const url=new URL(a.href,location.href);
  if(url.origin!==location.origin||!url.pathname.endsWith('.html')||url.pathname===location.pathname)return;
  url.searchParams.set('rev','corridor1');a.href=url.href;
 },true);
 const header=document.querySelector('body>header');if(!header)return;
 const btn=document.createElement('button');btn.type='button';btn.className='forma-prev';btn.innerHTML='<svg width="16" height="16" viewBox="0 0 20 20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="M17 10H3m6-6-6 6 6 6"/></svg>Назад';
 const style=document.createElement('style');style.textContent='body header button.forma-prev{display:inline-flex!important;flex:0 0 auto;align-items:center;justify-content:center;gap:6px;border:1px solid #8a9cb566;border-radius:8px;cursor:pointer;font:500 14px Segoe UI,Arial,sans-serif;letter-spacing:0;padding:7px 12px;color:inherit;background:transparent;min-height:34px;text-transform:none}body header button.forma-prev:hover{background:#6688bd20}body header button.forma-prev:disabled{opacity:.48;cursor:default}@media(max-width:740px){body header button.forma-prev{font-size:12px;padding:5px 7px;gap:3px}body header:has(.forma-prev){gap:7px!important}body header:has(.forma-prev) .brand span,body header:has(.forma-prev) .joint-brand span{display:none!important}}@media(max-width:480px){body header:has(.forma-prev) a#back,body header:has(.forma-prev) .back-home{display:none!important}}@media print{body header button.forma-prev{display:none!important}}';
 document.head.append(style);header.prepend(btn);
 const fallback=document.getElementById('back')||document.querySelector('.back-home');
 const isHome=/\/$|\/index\.html$/.test(location.pathname);
 const canReturn=()=>window.navigation?.canGoBack??(history.length>1);
 function refresh(){btn.disabled=isHome&&!canReturn();btn.title=btn.disabled?'Начальная страница':'Предыдущая страница';}
 btn.onclick=()=>{if(canReturn())history.back();else if(!isHome)location.assign(fallback?.href||'index.html');};
 refresh();addEventListener('pageshow',refresh);
})();