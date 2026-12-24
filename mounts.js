(function(){
 'use strict';
 function init(){
  const S=Suspension,api=CeilingStudio,host=document.getElementById('suspension');
  const panel=host.closest('[role=tabpanel]'),tab=document.getElementById(panel.getAttribute('aria-labelledby'));
  const check=document.getElementById('cables'),inverted=location.pathname.endsWith('ceiling-recesses-down.html');
  const wrap=document.createElement('section');wrap.className='mount-navigator';
  wrap.innerHTML='<a class="mount-other" href="connectors.html">Соединения ячеек</a>';
  host.before(wrap);
  const overlay=document.createElement('div');overlay.className='mount-overlay';stage.append(overlay);
  const inspector=document.createElement('div');inspector.className='sl-inspector';
  inspector.innerHTML='<b></b><button type="button">У рамы</button><button type="button">У лотка</button><a>Схема 3D</a><button type="button">Вся модель</button>';
  stage.append(inspector);inspector.hidden=true;
  const [cap,lower,upper,detail,full]=inspector.children;
  let saved=null,nodes=[],data,zoom='',groups=[],drag=null,signature='',prior='';
  const ops={zoom:()=>{if(zoom)enter();else inspect('lower');},fit:()=>enter(),zoomed:()=>!!zoom,after:()=>{if(zoom)inspect(zoom);}};
  const rig=installRigging(wrap,ops),editor=rig.editor;
  function show(){if(!state.cables)api.setVisibility('cables',true);}
  function inspect(where){
   show();if(!saved)enter();
   const n=nodes[editor.index];if(!n||!saved)return;
   zoom=where;editor.refresh();
   const a=n[where],v=n[where==='lower'?'upper':'lower'],len=where==='lower'&&n.type===1?.27:.16;
   camera.target=a.map((x,j)=>x+(v[j]-x)*len*.31/Math.max(.001,n.length));
   const [u,v0]=S.layout(state)[n.id];
   camera.yaw=n.cross?(v0===1?Math.PI-.55:-.55):(u===1?-.7:.7);
   camera.pitch=where==='lower'?.29:-.27;
   camera.distance=camera.focal(H)*(len+.09)/Math.max(90,Math.min(W*.8,H-105));
   draw();
  }
  lower.onclick=()=>inspect('lower');upper.onclick=()=>inspect('upper');full.onclick=()=>enter();
  function screen(p){return projection(S.fixed(p));}
  function position(e,p){e.style.transform='translate('+p[0].toFixed(2)+'px,'+p[1].toFixed(2)+'px)';}
  function group(id){
   const el=(name,cls,title)=>{
    const a=document.createElement(name);a.className=cls;a.title=title;a.setAttribute('aria-label',title);overlay.append(a);return a;
   };
   const tag=el('button','sl-tag','Выбрать подвес T'+(id+1));tag.textContent='T'+(id+1);tag.type='button';
   const pin=el('button','sl-pin','Передвинуть T'+(id+1)+' · нажмите для увеличения');pin.type='button';
   const top=el('a','sl-end sl-slab','T'+(id+1)+' · у перекрытия');
   const terminal=el('a','sl-end','T'+(id+1)+' · у лотка');
   const link=el('a','sl-end','T'+(id+1)+' · крепление рамы');
   const leader=el('i','sl-lead','');
   tag.onclick=()=>{if(id===editor.index)inspect('lower');else editor.select(id);};
   pin.onkeydown=e=>{
    const dir={ArrowLeft:[0,-1],ArrowRight:[0,1],ArrowUp:[-1,0],ArrowDown:[1,0]}[e.key];if(!dir)return;
    e.preventDefault();editor.select(id);const [u,v]=S.layout(state)[id];editor.move(u+dir[0]*.01,v+dir[1]*.01);
   };
   pin.onclick=e=>{if(!e.detail){editor.select(id);inspect('lower');}};
   pin.onpointerdown=e=>{
    if(e.button!==0||drag)return;e.preventDefault();e.stopPropagation();
    editor.select(id);pin.setPointerCapture(e.pointerId);
    drag={id:e.pointerId,x:e.clientX,y:e.clientY,node:id,poly:data.corners.map(screen)};
   };
   pin.onpointermove=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const rect=stage.getBoundingClientRect(),x=e.clientX-rect.left,y=e.clientY-rect.top;
    const pos=editor.inverse(drag.poly,x,y);if(!pos)return;
    drag.next=pos;position(pin,S.at(drag.poly,...pos));pin.classList.add('sl-drag');
   };
   pin.onpointerup=e=>{
    if(!drag||e.pointerId!==drag.id)return;
    const old=drag;drag=null;pin.classList.remove('sl-drag');
    if(Math.hypot(e.clientX-old.x,e.clientY-old.y)<5)inspect('lower');
    else if(old.next)editor.move(...old.next);else draw();
   };
   pin.onpointercancel=()=>{drag=null;pin.classList.remove('sl-drag');draw();};
   return {id,tag,pin,top,terminal,link,leader,all:[tag,pin,top,terminal,link,leader]};
  }
  function update(){
   const d=S.snapshot(state,inverted);
   rig.update(d);check.checked=state.cables;
   const sig=S.encode(d)+JSON.stringify(d.take);
   if(sig!==signature){
    signature=sig;data=d;nodes=S.nodes(d);
    while(groups.length>nodes.length)groups.pop().all.forEach(a=>a.remove());
    while(groups.length<nodes.length)groups.push(group(groups.length));
    for(const g of groups){
     g.link.href=S.href(g.id,d,'hardware');g.terminal.href=S.href(g.id,d,'terminal');g.top.href=S.href(g.id,d,'top');
     g.tag.dataset.kind=nodes[g.id].type;
    }
   }
  }
  function arrange(){
   update();
   const focused=!!stage.dataset.mountView,visible=state.cables&&view!=='photo'&&!stage.dataset.lampView&&!stage.classList.contains('editing-plan')&&
    (focused||view==='plan'||!state.room?.enabled||!RoomRenderer.cleanView);
   inspector.hidden=!focused||!zoom||!visible;
   if(!inspector.hidden){
    const id=editor.index;cap.textContent='T'+(id+1)+' · '+(zoom==='upper'?'Скоба':FormaKit.options[editor.type].short);
    detail.href=S.href(id,data,zoom==='upper'?'terminal':'hardware');
    lower.setAttribute('aria-pressed',String(zoom==='lower'));upper.setAttribute('aria-pressed',String(zoom==='upper'));
   }
   overlay.hidden=!visible||!!zoom;if(overlay.hidden)return;
   const inside=p=>p[2]>camera.near&&p[0]>=0&&p[0]<=W&&p[1]>=0&&p[1]<=H,taken=[];
   for(const g of groups){
    const n=nodes[g.id],a=screen(n.lower),b=screen(n.upper),c=screen(n.top);
    const active=g.id===editor.index;
    for(const [el,p,on] of [[g.top,c,true],[g.terminal,b,true],[g.link,a,!focused],[g.pin,a,focused]]){
     el.hidden=!on||!inside(p);if(!el.hidden&&!(drag?.node===g.id&&el===g.pin))position(el,p);
    }
    g.tag.hidden=g.leader.hidden=!focused||!inside(a);if(g.tag.hidden)continue;
    g.tag.setAttribute('aria-pressed',String(active));g.pin.classList.toggle('sl-selected',active);
    const center=screen(S.at(data.corners,.5,.5));
    const dx=a[0]<center[0]?-1:1,dy=a[1]<center[1]?-1:1;
    let x,y;
    for(let i=0;i<24;i++){
     x=Math.max(24,Math.min(W-24,a[0]+dx*(18+Math.floor(i/4)*47)));
     y=Math.max(22,Math.min(H-22,a[1]+dy*[32,-32,65,-65][i%4]));
     if(!taken.some(p=>Math.abs(p[0]-x)<46&&Math.abs(p[1]-y)<30))break;
    }
    taken.push([x,y]);position(g.tag,[x,y]);
    g.leader.style.width=Math.hypot(x-a[0],y-a[1])+'px';g.leader.style.transform='translate('+a[0]+'px,'+a[1]+'px) rotate('+Math.atan2(y-a[1],x-a[0])+'rad)';
   }
  }
  // Work in parallel projection for this inspection only. Keep the studio's
  // world transforms, near plane, pan and orbit, and restore normal lens on exit.
  const perspective=camera.screen.bind(camera),worldSpace=camera.space.bind(camera);
  camera.space=p=>{const q=worldSpace(p);if(stage.dataset.mountView)q[2]+=32;return q;};
  camera.screen=(p,w,h)=>{
   if(!stage.dataset.mountView)return perspective(p,w,h);
   const k=camera.focal(h)/camera.distance;
   return [w/2+p[0]*k,h/2-p[1]*k,p[2]];
  };
  const original=draw;
  draw=function(){original();arrange();};
  function fit(){
   if(W<2||H<2)return;
   const d=S.snapshot(state,inverted);
   const pts=d.corners.concat(d.ends,...S.parts(d).flatMap(S.box).map(f=>f.v));
   for(const f of faces)for(const p of f.v)pts.push(CeilingEdit.warp(p,state));
   const b=camera.basis(),dot=(p,v)=>p[0]*v[0]+p[1]*v[1]+p[2]*v[2];
   const axes=[b.right,b.up,b.forward];
   const bounds=axes.map(v=>pts.reduce(([lo,hi],p)=>{
    const x=dot(p,v);return [Math.min(lo,x),Math.max(hi,x)];
   },[Infinity,-Infinity]));
   const spans=bounds.map(([lo,hi])=>hi-lo);
   camera.target=[0,1,2].map(j=>axes.reduce((a,v,i)=>a+v[j]*(bounds[i][0]+bounds[i][1])*.5,0));
   camera.distance=Math.max(.03,camera.focal(H)*Math.max(
    spans[0]/Math.max(W*.55,W-120),spans[1]/Math.max(H*.50,H-135)
   ));
  }
  function enter(){
   if(panel.hidden)return;show();zoom='';editor.refresh();
   if(!saved){
    saved={view,yaw:camera.yaw,pitch:camera.pitch,target:camera.target.slice(),distance:camera.distance,lamp:stage.dataset.lampView,
      label:document.getElementById('viewlabel').textContent};
    api.selectCell(-1);
    document.querySelector('[data-view=model]').click();
   }
   stage.dataset.mountView='on';
   document.getElementById('viewlabel').textContent='АКСОНОМЕТРИЯ / ПОДВЕСЫ';
   camera.yaw=-1.22;camera.pitch=.52;fit();draw();
  }
  function leave(restore=true){
   if(!saved)return;
   const prev=saved;saved=null;zoom='';editor.refresh();
   delete stage.dataset.mountView;
   if(restore){
    if(prev.view!==view)document.querySelector('[data-view='+prev.view+']')?.click();
    if(prev.lamp&&state.selective)stage.dataset.lampView=prev.lamp;
    Object.assign(camera,{yaw:prev.yaw,pitch:prev.pitch,target:prev.target,distance:prev.distance});
    document.getElementById('viewlabel').textContent=prev.label;
   }
   draw();window.dispatchEvent(new CustomEvent('ceiling:camera'));
  }
  check.addEventListener('change',()=>state.cables?enter():leave());
  new MutationObserver(()=>{if(panel.hidden)leave();else if(!saved&&state.cables)enter();}).observe(panel,{attributes:true,attributeFilter:['hidden']});
  new ResizeObserver(()=>{if(saved&&W>1&&H>1){if(zoom)inspect(zoom);else{fit();draw();}}}).observe(stage);
  for(const b of document.querySelectorAll('[data-view],.room-view-actions button,[data-orientation]'))b.addEventListener('click',()=>{if(stage.dataset.mountView)leave();},true);
  document.getElementById('camera-reset').addEventListener('click',e=>{if(saved){e.stopImmediatePropagation();enter();}},true);
  window.addEventListener('ceiling:camera',()=>{
   if(stage.dataset.mountView)document.getElementById('viewlabel').textContent='АКСОНОМЕТРИЯ / ПОДВЕСЫ';
  });
  window.addEventListener('ceiling:reset',()=>leave(false));
  window.addEventListener('ceiling:updated',()=>{if(!state.cables&&saved)leave();update();});
  const jump=()=>{if(location.hash==='#mounts'){tab.click();if(!saved&&state.cables)enter();}};
  const remember=()=>{
   const page=document.querySelector('[role=tab][aria-selected=true]');
   const stateView={id:page?.id,index:editor.index,zoom,mode:view,cam:{distance:camera.distance,yaw:camera.yaw,pitch:camera.pitch,target:camera.target.slice()},scroll:document.querySelector('.sidebar').scrollTop};
   try{history.replaceState({...history.state,forma:stateView},'',location.href);}catch{}
  };
  document.addEventListener('click',e=>{if(e.target.closest('a[href]'))remember();},true);
  addEventListener('pagehide',remember);
  function restore(){
   const v=history.state?.forma;
   if(!v||performance.getEntriesByType('navigation')[0]?.type!=='back_forward'){jump();return;}
   document.getElementById(v.id)?.click();
   if(!panel.hidden&&state.cables)enter();
   editor.select(v.index);
   if(v.zoom&&!panel.hidden)inspect(v.zoom);
   if(v.mode!==view&&['model','photo','plan'].includes(v.mode))document.querySelector('[data-view='+v.mode+']')?.click();
   Object.assign(camera,v.cam);draw();document.querySelector('.sidebar').scrollTop=v.scroll;
  }
  window.addEventListener('hashchange',jump);
  arrange();requestAnimationFrame(()=>requestAnimationFrame(restore));
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
