function initialiseDirectEdit() {
 'use strict';
 const E=CeilingEdit,api=CeilingStudio;state.edit=E.clean(state.edit);
 const C=ConstrainedLayout,invertedModel=location.pathname.endsWith('ceiling-recesses-down.html');let reference=null,base=null,cache=new WeakMap(),owners=new Map();
 function constrained(s){
  if(reference!==polygons){reference=polygons;base=C.prepare(polygons);cache=new WeakMap();owners=new Map();}
  let result=cache.get(s.edit);if(result)return result;
  result=C.solve(base,{...s,topExtra:invertedModel?s.depth:0},E.freeWarp);const y=3.5-s.drop;
  if(!result.report.valid)result.moves=base.cells.map(c=>({x:c.p[0],z:c.p[1],y:0,k:1}));
  result.warp=p=>{
   if(p[1]>=3.5-1e-9)return p.slice();
   const key=p[0].toFixed(7)+','+p[2].toFixed(7);let i=Number.isInteger(p.cellIndex)?p.cellIndex:owners.get(key);if(i===undefined){i=C.owner(base,[p[0],p[2]]);owners.set(key,i);}
   const c=base.cells[i],m=result.moves[i];if(!c||!m)return p.slice();
   const target=[m.x+(p[0]-c.p[0])*m.k,p[1]+m.y,m.z+(p[2]-c.p[1])*m.k];
   // Blend only the suspension segment above the cells; crowns stay rigid.
   const fade=Math.max(0,Math.min(1,(3.5-p[1])/Math.max(.05,s.drop-(invertedModel?s.depth:0))));
   return p.map((v,j)=>v+(target[j]-v)*fade);
  };cache.set(s.edit,result);return result;
 }
 E.setResolver(constrained);
 const frameBeforeConstraints=CellLayout.frame;
 CellLayout.frame=(cell,...args)=>frameBeforeConstraints(cell,...args).map(face=>face.map(p=>Object.assign(p,{cellIndex:polygons.indexOf(cell)})));
 const buildBeforeConstraints=build;
 build=function(){if(state.edit?.strict){const changed=!state.regular||![3,4].includes(state.sides)||state.rules.wave||(invertedModel&&state.drop<state.depth+.08);state.regular=true;if(![3,4].includes(state.sides))state.sides=4;state.rules.wave=false;if(invertedModel)state.drop=Math.max(state.drop,state.depth+.08);if(changed)ui();}buildBeforeConstraints();};
 if(state.edit.strict){state=validate(state);ui();build();}
 const oldSpace=camera.space.bind(camera),oldProject=camera.project.bind(camera),oldFit=camera.fit.bind(camera);
 camera.space=p=>oldSpace(E.warp(p,state));
 camera.project=(p,w,h,plan=false)=>oldProject(plan?E.warp(p,state):p,w,h,plan);
 camera.fit=(pts,w,h,o)=>oldFit(pts.map(p=>E.warp(p,state)),w,h,o);
 const stage=document.querySelector('.workspace .stage'),workspace=stage.parentElement;
 const menu=document.createElement('details');menu.className='model-menu';menu.innerHTML='<summary>Инструменты ▾</summary><div class="model-menu-body"></div>';stage.append(menu);const body=menu.lastElementChild;
 for(const selector of ['.view-tools','.studio-toolbar']){const el=workspace.querySelector(selector);if(el)body.append(el);}
 const bar=document.createElement('div');bar.className='edit-bar';bar.innerHTML='<label>Редактирование <select aria-label="Режим перемещения"><option value="off">Просмотр</option><option value="edge">Края потолка</option><option value="cell">Ячейки</option></select></label><button type="button">Сбросить перемещения</button>';
 const strictLabel=document.createElement('label'),strictInput=document.createElement('input');strictInput.type='checkbox';strictInput.checked=state.edit.strict;strictLabel.append(strictInput,document.createTextNode(' Равные стороны и плотный стык'));bar.append(strictLabel);
 strictInput.onchange=()=>{api.setState({edit:{...E.clean(state.edit),strict:strictInput.checked}});if(strictInput.checked){state=validate(state);ui();build();}draw();};
 window.addEventListener('ceiling:updated',()=>{strictInput.checked=state.edit?.strict!==false;});
 const note=document.createElement('p');note.className='edit-note';note.textContent='Выберите край или ячейку ЛКМ и тяните цветную ось: X — ширина, Y — длина, Z — высота. В плотном режиме доступны треугольники и квадраты, волна отключена. Размеры у аттрактора остаются разными. Соседи согласуют положение и размер без растяжения сторон. Невыполнимое перемещение ограничивается; фиксированная раскладка не позволяет произвольно протащить ячейку через соседей. Проверяется стык по внешним контурам, а не прочность креплений.';body.append(bar,note);
 const status=document.createElement('div');status.className='edit-status';status.setAttribute('role','status');stage.append(status);
 let mode='off',edge=-1,gesture=null,handles=[];
 const corners=()=>[[-state.width/2,3.5-state.drop,-state.length/2],[state.width/2,3.5-state.drop,-state.length/2],[state.width/2,3.5-state.drop,state.length/2],[-state.width/2,3.5-state.drop,state.length/2]];
 const anchor=()=>{if(mode==='edge'&&edge>=0){const cs=corners(),a=cs[edge],b=cs[(edge+1)%4];return a.map((v,i)=>(v+b[i])/2);}if(mode==='cell'){const c=polygons[api.getSelectedCell()?.index];if(c)return[c.p[0],surfaceY(...c.p),c.p[1]];}return null;};
 const rawProject=p=>view==='plan'?oldProject(p,W,H,true):camera.screen(oldSpace(p),W,H);
 const dist=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};
 const prevDraw=draw;draw=function(){prevDraw();handles=[];if(state.edit?.strict&&!constrained(state).report.valid)status.textContent='Сохранённое смещение несовместимо с ограничениями — показана исходная плотная раскладка';if(mode==='off'||view==='photo')return;
  if(mode==='edge'){const cs=corners();cs.forEach((p,i)=>{line(p,cs[(i+1)%4],i===edge?'#dd8b25':'#2e77c5',i===edge?5:3);const m=p.map((v,j)=>(v+cs[(i+1)%4][j])/2),q=projection(m);ctx.beginPath();ctx.arc(q[0],q[1],6,0,Math.PI*2);ctx.fillStyle=i===edge?'#dd8b25':'#2e77c5';ctx.fill();});}
  const p=anchor();if(!p)return;const world=E.warp(p,state),q=rawProject(world),scale=camera.distance/camera.focal(H)*64;
  for(const [axis,label,color]of [[0,'X','#c64848'],[2,'Y','#328353'],[1,'Z','#346fe0']]){const end=world.slice();end[axis]+=scale;const r=rawProject(end);if(Math.hypot(r[0]-q[0],r[1]-q[1])<12)continue;ctx.beginPath();ctx.moveTo(q[0],q[1]);ctx.lineTo(r[0],r[1]);ctx.strokeStyle=color;ctx.lineWidth=4;ctx.stroke();ctx.beginPath();ctx.arc(r[0],r[1],7,0,Math.PI*2);ctx.fillStyle=color;ctx.fill();ctx.font='bold 14px Segoe UI';ctx.fillText(label,r[0]+10,r[1]);handles.push({axis,a:q,b:r,unit:scale});}
 };
 bar.querySelector('select').onchange=e=>{mode=e.target.value;status.textContent=mode==='off'?'':mode==='edge'?'Выберите синий край, затем потяните ось':'Выберите ячейку, затем потяните ось';draw();};
 bar.querySelector('button').onclick=()=>{api.setState({edit:E.clean()});draw();};
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||mode==='off'||view==='photo')return;const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,hit=handles.find(h=>dist(x,y,h.a,h.b)<10);
  if(hit){const p=anchor();gesture={...hit,x,y,base:E.clean(state.edit),p,editIndex:-1};if(mode==='cell'){gesture.editIndex=gesture.base.cells.findIndex(c=>Math.hypot(c.p[0]-p[0],c.p[1]-p[2])<1e-6);if(gesture.editIndex<0){gesture.editIndex=gesture.base.cells.length;gesture.base.cells.push({p:[p[0],p[2]],d:[0,0,0]});}}canvas.setPointerCapture(e.pointerId);e.stopImmediatePropagation();e.preventDefault();return;}
  if(mode==='edge'){const cs=corners();let best=18,index=-1;cs.forEach((p,i)=>{const d=dist(x,y,projection(p),projection(cs[(i+1)%4]));if(d<best){best=d;index=i;}});if(index>=0){edge=index;draw();e.stopImmediatePropagation();e.preventDefault();}}
 },true);
 canvas.addEventListener('pointermove',e=>{if(!gesture)return;const g=gesture,dx=g.b[0]-g.a[0],dy=g.b[1]-g.a[1],delta=((e.clientX-canvas.getBoundingClientRect().left-g.x)*dx+(e.clientY-canvas.getBoundingClientRect().top-g.y)*dy)/(dx*dx+dy*dy)*g.unit,candidate=E.clean(g.base);
  if(mode==='edge')for(const i of [edge,(edge+1)%4])candidate.edges[i][g.axis]+=delta;else candidate.cells[g.editIndex].d[g.axis]+=delta;
  const next={...state,edit:E.clean(candidate)};if(E.valid(next)){state.edit=next.edit;draw();const report=next.edit.strict?constrained(next).report:null;status.textContent=report?(report.residual>.001?'Перемещение ограничено · ':'')+'равные стороны · стык до '+(report.maxGap*1000).toFixed(1)+' мм':'Свободное смещение '+(delta*1000).toFixed(0)+' мм';}else status.textContent='Предел: условия плотного стыка или геометрии не выполняются';e.stopImmediatePropagation();e.preventDefault();
 },true);
 const finish=e=>{if(!gesture)return;gesture=null;schedule();};canvas.addEventListener('pointerup',finish,true);canvas.addEventListener('pointercancel',finish,true);
 window.addEventListener('ceiling:selection',()=>draw());
 window.addEventListener('keydown',e=>{if(e.key==='Escape'){gesture=null;mode='off';bar.querySelector('select').value='off';status.textContent='';draw();}});
 // OBJ vertices are emitted in world coordinates, including suspension lines.
 const obj=document.getElementById('obj'),oldObj=obj.onclick;
 obj.onclick=()=>{const oldDownload=download;download=(blob,name)=>{if(name.endsWith('.obj'))blob.text().then(text=>{const out=text.replace(/^v ([^\n]+)$/gm,(_,values)=>'v '+E.warp(values.trim().split(/\s+/).map(Number),state).map(v=>v.toFixed(5)).join(' '));oldDownload(new Blob([out],{type:'text/plain'}),name);});else oldDownload(blob,name);};try{oldObj();}finally{download=oldDownload;}};
 api.fit();draw();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialiseDirectEdit,{once:true});else initialiseDirectEdit();
