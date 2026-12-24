(function(){
 'use strict';
 function init(){
  const S=Suspension,api=CeilingStudio,host=document.getElementById('suspension');
  const panel=host.closest('[role=tabpanel]'),tab=document.getElementById(panel.getAttribute('aria-labelledby'));
  const check=document.getElementById('cables');
  const inverted=location.pathname.endsWith('ceiling-recesses-down.html');
  const wrap=document.createElement('section');wrap.className='mount-navigator';
  wrap.innerHTML='<h3>Подвесы к перекрытию</h3><p>Выберите метку на модели или номер ниже. Узел откроется в новой вкладке.</p>'+
    '<div class="mount-matrix" aria-label="Три пары подвесов"></div>'+
    '<p class="mount-caption">Координата Y по длине, мм</p><div class="mount-detail"></div>'+
    '<button type="button" class="mount-focus">Показать все подвесы</button>';
  host.before(wrap);
  const related=document.createElement('a');
  related.className='mount-other';related.textContent='Соединения ячеек ↗';related.href='connectors.html';related.target='_blank';related.rel='noopener';
  host.parentElement.append(related);
  const overlay=document.createElement('div');overlay.className='mount-overlay';stage.append(overlay);
  const grid=wrap.querySelector('.mount-matrix'),info=wrap.querySelector('.mount-detail'),focus=wrap.querySelector('button');
  const groups=[],mm=x=>String(Math.round(x*1000)).replace('-','−');
  let data,points,signature='',saved=null,active=-1;
  function highlight(i){
   active=i;
   for(const g of groups)for(const e of g.all)e.classList.toggle('mount-active',g.id===i);
   if(!points)return;
   const p=points[i];
   const message=p?'T'+(i+1)+' · трос '+mm(p.length)+' мм · '+p.angle.toFixed(1).replace('.',',')+'° от вертикали':
    points.some(n=>n.outside)?'Ось подвеса за пределами перекрытия. Проверьте длину комнаты.':
    !state.cables?'Подвесы скрыты. Схемы доступны по номерам.':'Оранжевым отмечена условная зона крепления к плите.';
   if(info.textContent!==message)info.textContent=message;
  }
  function link(id,cls,area){
   const a=document.createElement('a');
   a.className=cls;a.target='_blank';a.rel='noopener';a.title='T'+(id+1)+' · '+area+' · открыть в 3D ↗';
   a.setAttribute('aria-label',a.title+' в новой вкладке');
   for(const e of ['pointerenter','focus'])a.addEventListener(e,()=>highlight(id));
   for(const e of ['pointerleave','blur'])a.addEventListener(e,()=>highlight(-1));
   a.addEventListener('dragstart',e=>e.preventDefault());
   return a;
  }
  for(let id=0;id<6;id++){
   const num='T'+(id+1),col=id>>1;
   const button=link(id,'mount-link','к перекрытию');
   button.textContent=num+' ↗';button.style.gridArea=(id%2?2:1)+' / '+(col+1);
   grid.append(button);
   const station=document.createElement('small');if(id%2===0){station.style.gridArea='3 / '+(col+1);grid.append(station);}
   const tag=link(id,'mount-tag','к перекрытию');tag.textContent=num;
   const leader=document.createElement('i');leader.className='mount-lead';
   const targets=['примыкание к плите','трос у лотка','детали у рамы'].map(label=>{
    const a=link(id,'mount-point',label);a.tabIndex=-1;return a;
   });
   overlay.append(leader,...targets,tag);
   groups.push({id,button,station,leader,tag,targets,all:[button,leader,tag,...targets]});
  }
  const rig=installRigging(wrap,overlay,groups);
  function update(){
   const d=S.snapshot(state,inverted);
   rig.update(d);
   const sig=S.encode(d)+state.cables+JSON.stringify(d.take);
   check.checked=state.cables;
   if(sig===signature)return;
   signature=sig;data=d;points=S.nodes(d);
   for(const {id,button,tag,station,targets} of groups){
    const p=points[id];station.textContent=mm(p.top[2]);
    button.href=tag.href=S.href(id,d,'hardware');targets[0].href=S.href(id,d,'top');
    targets[1].href=S.href(id,d,'terminal');targets[2].href=S.href(id,d,'hardware');
    button.title='T'+(id+1)+' · длина по оси '+mm(p.length)+' мм · открыть в 3D ↗';
   }
   highlight(active);
  }
  function position(el,x,y){el.style.transform='translate('+x.toFixed(2)+'px,'+y.toFixed(2)+'px)';}
  function arrange(){
   update();
   const focused=!!stage.dataset.mountView;
   const visible=state.cables&&view!=='photo'&&!stage.dataset.lampView&&!stage.classList.contains('editing-plan')&&
    (focused||view==='plan'||!state.room?.enabled||!RoomRenderer.cleanView);
   rig.paint(focused&&visible);
   overlay.hidden=!visible;
   if(!visible)return;
   const taken=[];
   for(const {id,tag,leader,targets} of groups){
    const point=points[id];
    const coords=[point.top,point.upper,point.lower].map(p=>projection(S.fixed(p)));
    const inFrame=([x,y,z])=>z>camera.near&&x>=0&&x<=W&&y>=0&&y<=H;
    targets.forEach((a,i)=>{
     a.hidden=!inFrame(coords[i])||(!i&&!focused&&(!state.room?.enabled||view==='plan'));
     if(!a.hidden)position(a,coords[i][0],coords[i][1]);
    });
    const [x,y]=coords[0];
    tag.hidden=leader.hidden=!focused||!inFrame(coords[0]);
    if(tag.hidden)continue;
    const other=projection(S.fixed(points[id^1].top));
    const sign=Math.abs(coords[0][0]-other[0])<1?(id%2?1:-1):coords[0][0]<other[0]?-1:1;
    let tx=Math.min(W-50,Math.max(50,x+sign*(W>560?52:32))),ty=Math.min(H-28,Math.max(24,y-36));
    for(let n=0;n<12&&taken.some(([a,b])=>Math.abs(a-tx)<(W>560?98:49)&&Math.abs(b-ty)<36);n++){
     ty+=ty<y? -36:36;
     if(ty<20)ty=y+40;
     if(ty>H-rig.inset()-20){ty=24;tx=Math.max(22,Math.min(W-22,tx+sign*48));}
    }
    taken.push([tx,ty]);position(tag,tx,ty);
    leader.style.width=Math.hypot(tx-x,ty-y)+'px';
    leader.style.transform='translate('+x+'px,'+y+'px) rotate('+Math.atan2(ty-y,tx-x)+'rad)';
   }
  }
  // Work in parallel projection for this inspection only. Keep the studio's
  // world transforms, near plane, pan and orbit, and restore normal lens on exit.
  const perspective=camera.screen.bind(camera),worldSpace=camera.space.bind(camera);
  camera.space=p=>{const q=worldSpace(p);if(stage.dataset.mountView)q[2]+=32;return q;};
  camera.screen=(p,w,h)=>{
   if(!stage.dataset.mountView)return perspective(p,w,h);
   const k=camera.focal(h)/camera.distance;
   return [w/2+p[0]*k,h/2-rig.inset()/2-p[1]*k,p[2]];
  };
  const original=draw;
  draw=function(){original();arrange();};
  function fit(){
   if(W<2||H<2)return;
   const d=S.snapshot(state,inverted);
   const pts=d.corners.concat(d.ends,...RoomModel.supportParts(d.r,d.span).flatMap(S.box).map(f=>f.v));
   for(const f of faces)for(const p of f.v)pts.push(CeilingEdit.warp(p,state));
   const b=camera.basis(),dot=(p,v)=>p[0]*v[0]+p[1]*v[1]+p[2]*v[2];
   const axes=[b.right,b.up,b.forward];
   const bounds=axes.map(v=>pts.reduce(([lo,hi],p)=>{
    const x=dot(p,v);return [Math.min(lo,x),Math.max(hi,x)];
   },[Infinity,-Infinity]));
   const spans=bounds.map(([lo,hi])=>hi-lo);
   camera.target=[0,1,2].map(j=>axes.reduce((a,v,i)=>a+v[j]*(bounds[i][0]+bounds[i][1])*.5,0));
   camera.distance=Math.max(.03,camera.focal(H)*Math.max(
    spans[0]/Math.max(W*.55,W-120),spans[1]/Math.max((H-rig.inset())*.50,H-rig.inset()-135)
   ));
  }
  function enter(){
   if(panel.hidden||!state.cables)return;
   if(!saved){
    saved={view,yaw:camera.yaw,pitch:camera.pitch,target:camera.target.slice(),distance:camera.distance,lamp:stage.dataset.lampView,
      label:document.getElementById('viewlabel').textContent};
    api.selectCell(-1);
    document.querySelector('[data-view=model]').click();
   }
   stage.dataset.mountView='on';
   document.getElementById('viewlabel').textContent='АКСОНОМЕТРИЯ / ПОДВЕСЫ';
   camera.yaw=-1.22;camera.pitch=.52;fit();draw();
   focus.textContent='Вписать все подвесы';
  }
  function leave(restore=true){
   if(!saved)return;
   const prev=saved;saved=null;
   delete stage.dataset.mountView;
   focus.textContent='Показать все подвесы';
   if(restore){
    if(prev.view!==view)document.querySelector('[data-view='+prev.view+']')?.click();
    if(prev.lamp&&state.selective)stage.dataset.lampView=prev.lamp;
    Object.assign(camera,{yaw:prev.yaw,pitch:prev.pitch,target:prev.target,distance:prev.distance});
    document.getElementById('viewlabel').textContent=prev.label;
   }
   draw();window.dispatchEvent(new CustomEvent('ceiling:camera'));
  }
  focus.onclick=()=>{if(!state.cables)api.setVisibility('cables',true);enter();};
  check.addEventListener('change',()=>state.cables?enter():leave());
  new MutationObserver(()=>{if(panel.hidden)leave();else if(!saved)enter();}).observe(panel,{attributes:true,attributeFilter:['hidden']});
  new ResizeObserver(()=>{if(saved&&W>1&&H>1){fit();draw();}}).observe(stage);
  for(const b of document.querySelectorAll('[data-view],.room-view-actions button,[data-orientation]'))b.addEventListener('click',()=>{if(stage.dataset.mountView)leave();},true);
  document.getElementById('camera-reset').addEventListener('click',e=>{if(saved){e.stopImmediatePropagation();fit();draw();}},true);
  window.addEventListener('ceiling:camera',()=>{
   if(stage.dataset.mountView)document.getElementById('viewlabel').textContent='АКСОНОМЕТРИЯ / ПОДВЕСЫ';
  });
  window.addEventListener('ceiling:reset',()=>leave(false));
  window.addEventListener('ceiling:updated',()=>{if(!state.cables&&saved)leave();update();});
  const jump=()=>{if(location.hash==='#mounts'){tab.click();if(!saved)enter();}};
  window.addEventListener('hashchange',jump);
  arrange();requestAnimationFrame(()=>requestAnimationFrame(jump));
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
