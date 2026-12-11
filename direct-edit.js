function initialiseDirectEdit() {
 'use strict';
 const E=CeilingEdit,api=CeilingStudio;state.edit=E.clean(state.edit);
 const oldSpace=camera.space.bind(camera),oldProject=camera.project.bind(camera),oldFit=camera.fit.bind(camera);
 camera.space=p=>oldSpace(E.warp(p,state));
 camera.project=(p,w,h,plan=false)=>oldProject(plan?E.warp(p,state):p,w,h,plan);
 camera.fit=(pts,w,h,o)=>oldFit(pts.map(p=>E.warp(p,state)),w,h,o);
 const stage=document.querySelector('.workspace .stage'),workspace=stage.parentElement;
 const resetModel=document.createElement('button');resetModel.type='button';resetModel.className='model-reset';resetModel.textContent='Вернуть исходную модель';resetModel.title='Сбросить параметры, размеры и все перемещения. Сброс можно отменить.';resetModel.onclick=()=>api.resetModel();stage.append(resetModel);
 const menu=document.createElement('details');menu.className='model-menu';menu.innerHTML='<summary>Инструменты ▾</summary><div class="model-menu-body"></div>';stage.append(menu);const body=menu.lastElementChild;
 for(const [selector,title,open]of [['.view-tools','Вид',true],['.studio-toolbar','Слои и команды',false]]){const el=workspace.querySelector(selector);if(el){const group=document.createElement('details'),summary=document.createElement('summary');group.className='compact-tool-group';group.open=open;summary.textContent=title;group.append(summary,el);body.append(group);}}
 const bar=document.createElement('div');bar.className='edit-bar';bar.innerHTML='<button type="button">Сбросить перемещения</button>';body.append(bar);
 const help=document.createElement('details'),summary=document.createElement('summary'),note=document.createElement('p');help.className='compact-tool-help';summary.textContent='Как редактировать';note.textContent='ЛКМ по границе — выбрать край; затем тяните его или стрелку X / Y / Z. Остальные линии границы фиксированы. Новые ячейки появляются со стороны расширения. ЛКМ по ячейке — движение X/Y/Z. ПКМ — вращение, Shift+ПКМ — сдвиг, колесо — приближение, Esc — снять выбор. Точные значения задаются в ΔX/ΔY/ΔZ, мм; Enter — применить, Esc в поле — сбросить ввод.';help.append(summary,note);body.append(help);
 const status=document.createElement('div');status.className='edit-status';status.setAttribute('role','status');stage.append(status);
 let mode='off',edge=-1,hoverEdge=-1,gesture=null,handles=[];
 const corners=()=>[[-state.width/2,3.5-state.drop,-state.length/2],[state.width/2,3.5-state.drop,-state.length/2],[state.width/2,3.5-state.drop,state.length/2],[-state.width/2,3.5-state.drop,state.length/2]];
 const anchor=()=>{if(mode==='edge'&&edge>=0){const cs=corners(),a=cs[edge],b=cs[(edge+1)%4];return a.map((v,i)=>(v+b[i])/2);}if(mode==='cell'){const c=polygons[api.getSelectedCell()?.index];if(c)return[c.p[0],surfaceY(...c.p),c.p[1]];}return null;};
 const exact=document.createElement('form'),exactTitle=document.createElement('strong'),fields=document.createElement('div'),apply=document.createElement('button'),exactStatus=document.createElement('p');
 exact.className='exact-move';exact.hidden=true;exact.setAttribute('aria-label','Точное перемещение в миллиметрах');fields.className='exact-fields';exactStatus.className='exact-result';exactStatus.setAttribute('role','status');apply.type='submit';apply.textContent='Переместить ↵';
 const inputs=new Map();for(const [axis,name]of [[0,'X'],[2,'Y'],[1,'Z']]){const label=document.createElement('label'),text=document.createElement('span'),input=document.createElement('input');text.textContent='Δ'+name;input.type='text';input.inputMode='decimal';input.value='0';input.setAttribute('aria-label','Смещение по '+name+', мм');input.autocomplete='off';label.dataset.axis=name;label.append(text,input);fields.append(label);inputs.set(axis,input);}
 exact.append(exactTitle,fields,apply,exactStatus);stage.append(exact);let exactKey='';
 function refreshExact(){const cell=api.getSelectedCell(),key=mode==='edge'?'edge:'+edge:mode==='cell'&&cell?'cell:'+cell.index:'';exact.hidden=!key||view==='photo';if(key!==exactKey){exactKey=key;for(const input of inputs.values())input.value='0';exactStatus.textContent='';}exactTitle.textContent=(mode==='edge'?'Край '+(edge+1):'Ячейка '+((cell?.index??0)+1))+' · смещение, мм';}
 exact.onsubmit=e=>{e.preventDefault();if(gesture){exactStatus.textContent='Сначала завершите перетаскивание мышью.';return;}const p=anchor(),delta=[0,0,0];for(const [axis,input]of inputs){delta[axis]=E.parseMM(input.value)/1000;if(!Number.isFinite(delta[axis])){exactStatus.textContent='Неверное число. Пример: 125 или −25,5 мм.';input.focus();return;}}
  const result=E.translate(state,mode==='edge'?{kind:'edge',edge}:mode==='cell'&&p?{kind:'cell',p}:null,delta);if(!result.ok){exactStatus.textContent=result.error;return;}
  api.setState(result.state);for(const input of inputs.values())input.value='0';exactStatus.textContent='Применено: '+[[0,'X'],[2,'Y'],[1,'Z']].map(([i,n])=>n+' '+(result.actual[i]*1000).toLocaleString('ru-RU',{maximumFractionDigits:6})).join(' · ')+' мм';status.textContent='Точное перемещение выполнено';if(exact.contains?.(document.activeElement))document.activeElement?.blur();draw();
 };
 exact.addEventListener('keydown',e=>{if(e.key==='Escape'){e.preventDefault();e.stopPropagation();for(const input of inputs.values())input.value='0';exactStatus.textContent='Ввод сброшен.';}});
 const rawProject=p=>view==='plan'?oldProject(p,W,H,true):camera.screen(oldSpace(p),W,H);
 const dist=(x,y,a,b)=>{const dx=b[0]-a[0],dy=b[1]-a[1],t=Math.max(0,Math.min(1,((x-a[0])*dx+(y-a[1])*dy)/(dx*dx+dy*dy||1)));return Math.hypot(x-a[0]-t*dx,y-a[1]-t*dy);};
 function edgeHit(x,y){const cs=corners();let best=10,index=-1;cs.forEach((p,i)=>{const a=projection(p),b=projection(cs[(i+1)%4]);if(a[2]<=camera.near||b[2]<=camera.near)return;const distance=dist(x,y,a,b);if(distance<best){best=distance;index=i;}});return index;}
 const prevDraw=draw;draw=function(){prevDraw();refreshExact();handles=[];if(view==='photo')return;
  const cs=corners();for(let i=0;i<4;i++){if((mode==='edge'&&i===edge)||i===hoverEdge){line(cs[i],cs[(i+1)%4],i===edge&&mode==='edge'?'#dca72e':'#467fae',i===edge&&mode==='edge'?2.5:1.5);}}
  const p=anchor();if(!p)return;const world=E.warp(p,state),q=rawProject(world),scale=camera.distance/camera.focal(H)*62;
  ctx.save();ctx.lineCap='round';ctx.lineJoin='round';
  ctx.beginPath();ctx.arc(q[0],q[1],3.5,0,Math.PI*2);ctx.fillStyle='#f9fbff';ctx.fill();ctx.strokeStyle='#526783';ctx.lineWidth=1;ctx.stroke();
  for(const [axis,label,color]of [[0,'X','#d24e49'],[2,'Y','#3b9a64'],[1,'Z','#387fd5']]){const end=world.slice();end[axis]+=scale;const r=rawProject(end),dx=r[0]-q[0],dy=r[1]-q[1],len=Math.hypot(dx,dy);if(len<14)continue;const u=[dx/len,dy/len],start=[q[0]+u[0]*9,q[1]+u[1]*9],tip=[r[0]-u[0]*10,r[1]-u[1]*10];
   ctx.beginPath();ctx.moveTo(...start);ctx.lineTo(...tip);ctx.strokeStyle='#ffffffd9';ctx.lineWidth=4;ctx.stroke();ctx.strokeStyle=color;ctx.lineWidth=2;ctx.stroke();
   ctx.beginPath();ctx.moveTo(r[0],r[1]);ctx.lineTo(tip[0]-u[1]*4,tip[1]+u[0]*4);ctx.lineTo(tip[0]+u[1]*4,tip[1]-u[0]*4);ctx.closePath();ctx.fillStyle=color;ctx.fill();ctx.font='600 11px Segoe UI';ctx.fillText(label,r[0]+10,r[1]);handles.push({axis,a:q,b:r,unit:scale});
  }ctx.restore();
 };
 bar.querySelector('button').onclick=()=>{api.setState({edit:{...E.clean(),support:{...E.support(state)}}});draw();};
 function startGesture(hit,x,y,e){const p=anchor();gesture={...hit,x,y,base:E.clean(state.edit),baseState:structuredClone(state),p,editIndex:-1};if(mode==='cell'){gesture.editIndex=gesture.base.cells.findIndex(c=>Math.hypot(c.p[0]-p[0],c.p[1]-p[2])<1e-6);if(gesture.editIndex<0){gesture.editIndex=gesture.base.cells.length;gesture.base.cells.push({p:[p[0],p[2]],d:[0,0,0]});}}canvas.setPointerCapture(e.pointerId);e.stopImmediatePropagation();e.preventDefault();return;}
 canvas.addEventListener('pointerdown',e=>{
  if(e.button!==0||view==='photo')return;const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,hit=handles.find(h=>Math.hypot(x-h.a[0],y-h.a[1])>14&&dist(x,y,h.a,h.b)<10);
  if(hit){startGesture(hit,x,y,e);return;}
  const index=edgeHit(x,y);if(index>=0){const wasSelected=mode==='edge'&&edge===index;api.selectCell?.(-1);mode='edge';edge=index;menu.open=false;draw();status.textContent='Край выбран · движение по X / Y / Z';const normal=handles.find(h=>h.axis===(edge%2?0:2));if(wasSelected&&normal)startGesture(normal,x,y,e);else{e.stopImmediatePropagation();e.preventDefault();}}

 },true);
 canvas.addEventListener('dblclick',e=>{if(e.button!==0)return;const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top,hit=handles.find(h=>Math.hypot(x-h.a[0],y-h.a[1])>14&&dist(x,y,h.a,h.b)<10);if(hit){const input=inputs.get(hit.axis);input.focus();input.select();e.preventDefault();}});
 canvas.addEventListener('pointermove',e=>{if(!gesture){if(view!=='photo'&&!e.buttons){const rect=canvas.getBoundingClientRect(),hover=edgeHit(e.clientX-rect.left,e.clientY-rect.top);canvas.style.cursor=hover>=0?'pointer':'grab';if(hover!==hoverEdge){hoverEdge=hover;draw();}}return;}const g=gesture,dx=g.b[0]-g.a[0],dy=g.b[1]-g.a[1],delta=((e.clientX-canvas.getBoundingClientRect().left-g.x)*dx+(e.clientY-canvas.getBoundingClientRect().top-g.y)*dy)/(dx*dx+dy*dy)*g.unit,candidate=E.clean(g.base);
  const resize=mode==='edge'?E.resizeEdge(g.baseState,edge,g.axis,delta):null;
  if(resize){if(E.valid(resize.state)){state=resize.state;ui();schedule();status.textContent=(resize.limited?'Достигнут предел размера · ':'')+'Габариты '+state.width.toFixed(2)+' × '+state.length.toFixed(2)+' м';}else status.textContent='Размер ограничен: контур теряет корректность';}
  else {
   if(mode==='edge')for(const i of [edge,(edge+1)%4])candidate.edges[i][g.axis]+=delta;else candidate.cells[g.editIndex].d[g.axis]+=delta;
   const next={...state,edit:E.clean(candidate)};if(E.valid(next)){state.edit=next.edit;draw();status.textContent='Смещение '+(delta*1000).toFixed(0)+' мм · '+(mode==='edge'?'край':'ячейка');}else status.textContent='Предел: контур переворачивается или пересекает верхнюю конструкцию';
  }e.stopImmediatePropagation();e.preventDefault();
 },true);
 const finish=e=>{if(!gesture)return;gesture=null;schedule();};canvas.addEventListener('pointerup',finish,true);canvas.addEventListener('pointercancel',finish,true);canvas.addEventListener('lostpointercapture',finish,true);
 window.addEventListener('ceiling:selection',()=>{if(api.getSelectedCell()){mode='cell';edge=-1;menu.open=false;}else {mode='off';edge=-1;}draw();});
 window.addEventListener('ceiling:reset',()=>{gesture=null;mode='off';edge=-1;hoverEdge=-1;menu.open=false;status.textContent='Исходная модель восстановлена';draw();});
 window.addEventListener('keydown',e=>{if(e.key==='Escape'){gesture=null;mode='off';edge=-1;hoverEdge=-1;api.selectCell?.(-1);status.textContent='';draw();}});
 // OBJ vertices are emitted in world coordinates, including suspension lines.
 const obj=document.getElementById('obj'),oldObj=obj.onclick;
 obj.onclick=()=>{const oldDownload=download;download=(blob,name)=>{if(name.endsWith('.obj'))blob.text().then(text=>{const out=text.replace(/^v ([^\n]+)$/gm,(_,values)=>'v '+E.warp(values.trim().split(/\s+/).map(Number),state).map(v=>v.toFixed(5)).join(' '));oldDownload(new Blob([out],{type:'text/plain'}),name);});else oldDownload(blob,name);};try{oldObj();}finally{download=oldDownload;}};
 api.fit();draw();
}
if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',initialiseDirectEdit,{once:true});else initialiseDirectEdit();
