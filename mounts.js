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
  inspector.innerHTML='<b></b><button type="button">У рамы</button><button type="button">Верхний узел</button><a>Схема 3D</a><button type="button">Вся модель</button>';
  stage.append(inspector);inspector.hidden=true;
  const notice=document.createElement('button');notice.type='button';notice.className='sl-notice';
  notice.title='Проверить схему в разделе «Подвесы»';notice.onclick=()=>tab.click();stage.append(notice);
  const [cap,lower,upper,detail,full]=inspector.children;
  let saved=null,nodes=[],data,zoom='',groups=[],drag=null,signature='',prior='';
  const ops={zoom:()=>{if(zoom)enter();else inspect('lower');},fit:()=>enter(),zoomed:()=>!!zoom,after:()=>{if(zoom)inspect(zoom);}};
  const rig=installRigging(wrap,ops),editor=rig.editor;
  function show(){if(!state.cables)api.setVisibility('cables',true);}
  function inspect(where){
   show();if(!saved)enter();
   const n=nodes[editor.index];if(!n||!saved)return;
   if(where==='upper'&&n.blocked){toast(n.steel?'Нет привязки к траверсе. Проверьте обмеры.':'Узел в зоне трассы. Сместите подвес.');return;}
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
  let activePin=false;
  const gizmo=document.createElement('div'),tools=document.createElement('div');
  gizmo.className='sl-gizmo';tools.className='sl-bar';
  overlay.append(gizmo);stage.append(tools);
  tools.innerHTML='<div><b></b><span role="status"></span></div><div><button type="button" title="Пересчитать все точки">Авто</button><button type="button">Приблизить</button><a>Узел 3D</a><button type="button" aria-label="Закрыть перемещение">×</button></div>';
  const [reset,inspectButton,inspectLink,dismiss]=tools.lastElementChild.children;
  const overhead=document.createElement('a');overhead.className='cr-link';overhead.textContent='Верхний узел';inspectLink.textContent='У рамы';dismiss.before(overhead);
  const feedback=tools.querySelector('span');
  const message=(v,error=false)=>{feedback.textContent=v;tools.classList.toggle('sl-error',error);};
  ops.message=reason=>message(reason,true);
  reset.onclick=()=>editor.automatic();
  inspectButton.onclick=()=>{activePin=false;if(panel.hidden)tab.click();if(!saved)enter();inspect('lower');};
  function hide(){activePin=false;drag=null;draw();}
  dismiss.onclick=hide;
  canvas.addEventListener('pointerdown',()=>{if(activePin)hide();},true);
  addEventListener('keydown',e=>{if(e.key==='Escape'&&activePin)hide();});
  const axes=[0,2,1].map((axis,i)=>{
   const el=document.createElement('button'),name='XYZ'[i];
   el.type='button';el.className='sl-axis';el.style.setProperty('--axis',['#c23b3a','#168154','#1764cb'][i]);
   el.innerHTML='<i>'+name+'</i>';el.title='Переместить по '+name;el.setAttribute('aria-label',el.title);
   gizmo.append(el);bind(el,()=>editor.index,axis);return {el,axis};
  });
  function activate(id){
   activePin=true;api.selectCell(-1);editor.select(id);
  }
  function showHandles(n){
   const o=screen(n.lower);
   position(gizmo,o);
   for(const {el,axis} of axes){
    const p=n.lower.slice();p[axis]+=.01;
    const q=screen(p),dx=q[0]-o[0],dy=q[1]-o[1];
    const small=Math.hypot(dx,dy)<.015;
    let angle=small?-Math.PI/2:Math.atan2(dy,dx);
    el.style.transform='rotate('+angle+'rad)';
    el.firstChild.style.transform='rotate('+(-angle)+'rad)';
   }
   tools.querySelector('b').textContent='T'+(n.id+1)+' · '+FormaKit.options[n.type].short;
   reset.setAttribute('aria-pressed',String(state.kit.auto));
   overhead.href=S.href(n.id,data,'terminal');
   inspectLink.href=S.href(n.id,data,'hardware');
   if(!drag&&rig.issue)message(rig.issue,true);
   else if(!drag)message((data.route?.traverse?'X вдоль траверсы, Y между траверсами. ':'Тяните за центр или за стрелку. ')+(state.kit.auto?'После сдвига включится ручной режим.':'Ручное размещение.'));
  }
  // Recover the world displacement by inverting the actual projection at the
  // handle, including the orthographic workspace and the perspective room.
  function target(g,dx,dy){
   const p=g.at.slice(),o=screen(p),dirs=g.axis===null?[0,2]:[g.axis];
   for(let it=0;it<5;it++){
    const q=screen(p),x=o[0]+dx-q[0],y=o[1]+dy-q[1];
    const step=j=>{const a=p.slice();a[j]+=.001;const b=screen(a);return [(b[0]-q[0])*1000,(b[1]-q[1])*1000];};
    const [a,b]=step(dirs[0]);
    if(dirs.length===1){
     const den=a*a+b*b;
     if(den<4){p[g.axis]=g.at[g.axis]-dy*.003;break;}
     p[g.axis]+=(x*a+y*b)/den;
    }else{
     const [c,e]=step(2),det=a*e-b*c;
     if(Math.abs(det)<.015*Math.hypot(a,b)*Math.hypot(c,e)||Math.abs(det)<.01)return null;
     p[0]+=(x*e-y*c)/det;p[2]+=(a*y-b*x)/det;
    }
    if(!p.every(Number.isFinite))return null;
   }
   const [u,v]=g.point;
   if(g.axis===1){
    const h=Math.max(0,Math.min(.9,g.h+p[1]-g.at[1]));
    return [u,v,h<.025?0:Math.max(.05,h)];
   }
   const pos=editor.inverse(data.corners.map(a=>[a[0],a[2]]),p[0],p[2]);
   if(!pos)return null;
   if(g.axis===0&&Math.abs(pos[1]-v)<.001)pos[1]=v;
   if(g.axis===2&&Math.abs(pos[0]-u)<.001)pos[0]=u;
   return [...pos,g.h];
  }
  function preview(e){
   const g=drag;if(!g||e.pointerId!==g.id)return;
   const dx=e.clientX-g.x,dy=e.clientY-g.y;
   if(!g.moved&&Math.hypot(dx,dy)<4)return;
   g.moved=true;
   const next=target(g,dx,dy);
   g.next=null;
   if(!next){message('Поверните модель для перемещения в плане.',true);return;}
   const test=editor.candidate(...next),trial=S.snapshot(test),n=S.nodes(trial)[g.node];
   const issue=FormaAuto.clash(trial,FormaAuto.sample(state).lamps);
   if(issue){message(issue,true);return;}
   g.next=next;
   const savedKit=state.kit;
   try{state.kit=test.kit;original();}finally{state.kit=savedKit;}
   const group=groups[g.node];
   position(group.pin,screen(n.lower));position(group.top,screen(n.top));position(group.terminal,screen(n.upper));
   group.tag.hidden=group.leader.hidden=true;
   showHandles(n);
   message('X '+Math.round(n.lower[0]*1000)+'   Y '+Math.round(n.lower[2]*1000)+'   Z '+Math.round(n.lower[1]*1000)+' мм · отпустите для проверки');
  }
  function bind(el,id,axis=null){
   el.onpointerdown=e=>{
    if(e.button!==0||drag)return;e.preventDefault();e.stopPropagation();
    const node=id();if(!activePin||editor.index!==node)activate(node);
    el.setPointerCapture(e.pointerId);
    drag={node,axis,id:e.pointerId,x:e.clientX,y:e.clientY,point:S.layout(state)[node],h:data.rises?.[node]||0,at:nodes[node].lower};
   };
   el.onpointermove=preview;
   el.onpointerup=e=>{
    if(!drag||drag.id!==e.pointerId)return;
    const g=drag;drag=null;
    if(g.next)editor.move(...g.next);
    else if(g.moved){const reason=feedback.textContent;draw();message(reason,true);}
   };
   el.onpointercancel=()=>{drag=null;draw();};
   el.onkeydown=e=>{
    const sign=({ArrowLeft:-1,ArrowRight:1,ArrowUp:1,ArrowDown:-1})[e.key];if(!sign)return;
    e.preventDefault();const node=id();activate(node);const [u,v]=S.layout(state)[node],h=data.rises?.[node]||0;
    const dir=axis??(e.key==='ArrowLeft'||e.key==='ArrowRight'?2:0);
    const delta=data.route?.traverse?data.route.pitch/Math.max(.01,state.length):.01;
    editor.move(u+(dir===0?sign*.01:0),v+(dir===2?sign*delta:0),dir===1?Math.max(0,h+sign*.05):h);
   };
   el.onclick=e=>{if(!e.detail)activate(id());};
  }
  function group(id){
   const el=(name,cls,title)=>{
    const a=document.createElement(name);a.className=cls;a.title=title;a.setAttribute('aria-label',title);overlay.append(a);return a;
   };
   const tag=el('button','sl-tag','Выбрать подвес T'+(id+1));tag.textContent='T'+(id+1);tag.type='button';
   const pin=el('button','sl-pin','Передвинуть T'+(id+1)+' · выбрать и переместить');pin.type='button';
   const top=el('a','sl-end sl-slab','T'+(id+1)+' · верхняя опора');
   const terminal=el('a','sl-end','T'+(id+1)+' · верхний узел');
   const link=el('a','sl-end','T'+(id+1)+' · крепление рамы');
   const leader=el('i','sl-lead','');
   tag.onclick=()=>activate(id);
   bind(pin,()=>id);
   for(const a of [top,terminal]){
    a.onclick=e=>{e.preventDefault();activate(id);};
   }
   return {id,tag,pin,top,terminal,link,leader,all:[tag,pin,top,terminal,link,leader]};
  }
  function update(){
   const d=S.snapshot(state,inverted);
   rig.update(d);check.checked=state.cables;
   const sig=S.encode(d)+JSON.stringify(d.take);
   if(sig!==signature){
    signature=sig;data=d;nodes=S.nodes(d);
    upper.textContent=d.route?.traverse?'У траверсы':'У перекрытия';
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
   notice.hidden=focused||!visible||!rig.issue;
   if(!notice.hidden)notice.textContent='Подвесы · '+rig.issue;
   inspector.hidden=!focused||!zoom||!visible;
   if(!inspector.hidden){
    const id=editor.index;cap.textContent='T'+(id+1)+' · '+(zoom==='upper'?'Скоба':FormaKit.options[editor.type].short);
    detail.href=S.href(id,data,zoom==='upper'?'terminal':'hardware');
    lower.setAttribute('aria-pressed',String(zoom==='lower'));upper.setAttribute('aria-pressed',String(zoom==='upper'));
   }
   overlay.hidden=!visible||!!zoom;
   tools.hidden=gizmo.hidden=overlay.hidden||!activePin;
   if(overlay.hidden)return;
   const inside=p=>p[2]>camera.near&&p[0]>=0&&p[0]<=W&&p[1]>=0&&p[1]<=H,taken=[];
   if(activePin){
    const n=nodes[editor.index];gizmo.hidden=!inside(screen(n.lower));showHandles(n);
   }
   for(const g of groups){
    const n=nodes[g.id],a=screen(n.lower),b=screen(n.upper),c=screen(n.top);
    const active=g.id===editor.index;g.pin.classList.toggle("sl-selected",active&&activePin);
    for(const [el,p,on] of [[g.top,c,!n.blocked],[g.terminal,b,false],[g.link,a,false],[g.pin,a,true]]){
     el.hidden=!on||!inside(p);if(!el.hidden&&!(drag?.node===g.id&&el===g.pin))position(el,p);
    }
    g.tag.hidden=g.leader.hidden=!focused||!inside(a)||(active&&activePin);if(g.tag.hidden)continue;
    g.tag.setAttribute('aria-pressed',String(active));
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
   const pts=d.corners.concat(d.ends,S.nodes(d).map(n=>n.top),...S.parts(d).flatMap(S.box).map(f=>f.v));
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
   activePin=false;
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
   const prev=saved;activePin=false;saved=null;zoom='';editor.refresh();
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
  window.addEventListener('ceiling:reset',()=>{activePin=false;leave(false);});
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
