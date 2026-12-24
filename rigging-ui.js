function installSlingLayout(host,ops){
 'use strict';
 const S=Suspension,K=FormaKit,f=K.fmt,api=CeilingStudio;
 host.innerHTML='<div class="sl-step"><strong>Количество</strong><div><button type="button" aria-label="Удалить выбранный подвес" title="Удалить выбранный">−</button><input type="number" aria-label="Количество подвесов" min="3" max="'+S.MAX+'"><button type="button" aria-label="Добавить подвес" title="Добавить точку">+</button></div></div>'+
 '<div class="sl-presets"><button type="button">По краям</button><button type="button">Сетка</button><button type="button" title="Вернуть исходные 6 подвесов">Сброс</button></div>'+
 '<svg class="sl-map" viewBox="0 0 300 117" role="group" aria-label="План рамы, позиции подвесов"></svg>'+
 '<div class="sl-mini">Перетащите точку или нажмите на плане, чтобы переставить выбранную.</div>'+
 '<div class="sl-edit"><select aria-label="Выбранный подвес"></select><label>Ширина, %<input type="number" min="0" max="100" step="0.1"></label><label>Длина, %<input type="number" min="0" max="100" step="0.1"></label></div>'+
 '<div class="sl-coords"></div><label class="sl-vertical"><input type="checkbox">Вертикальные тросы</label>'+
 '<div class="sl-clear" hidden><span></span><button type="button" class="sl-copy" hidden></button></div><div class="sl-focus"><button type="button">Приблизить узел</button><button type="button">Вся модель</button></div>';
 const query=s=>host.querySelector(s),map=query('svg'),choice=query('select'),[count,U,V,vertical]=host.querySelectorAll('input');
 const [minus,plus,edge,grid,reset,correct,closeup,all]=host.querySelectorAll('button');
 query('.sl-step').insertAdjacentHTML('beforebegin','<div class="sl-auto"><button type="button" aria-pressed="false">Авторасстановка</button><span></span></div><div class="sl-summary" role="status"></div>');
 query('.sl-coords').insertAdjacentHTML('afterend','<label class="sl-height">Подъём узла Z, мм<input min="0" max="900" type="number" step="1" aria-label="Подъём узла Z, мм"></label>');
 const auto=query('.sl-auto button'),Z=query('.sl-height input');
 const route=document.createElement('section');route.className='cr-route';
 route.innerHTML='<div class="cr-title"><b>Верхняя опора</b><span>Эскиз</span></div>'+
 '<div class="cr-mode" role="group" aria-label="Верхняя опора"><button type="button" data-steel="1">Траверсы</button><button type="button" data-steel="0">Перекрытие</button></div>'+
 '<p class="cr-hint"></p>'+
 '<div class="cr-section"></div><div class="cr-clear"></div><button class="cr-toggle" type="button" aria-pressed="true" title="Влияет только на видимость">Скрыть трассу в 3D</button>'+
 '<details><summary>Обмеры трассы, мм</summary><p>Размеры условные. Шаг вдоль коридора, сдвиг ряда от центра комнаты. Низ света отсчитывается от перекрытия. Отвод направлен вправо, 0 отключает его.</p>'+
 Corridor.fields.map(([key,label,lo,hi])=>'<label>'+label+'<input type="number" step="1" min="'+lo+'" max="'+hi+'" data-route="'+key+'"></label>').join('')+
 '<small>Запас для доступа задан для эскиза. Нужна проверка на месте. Для ламп ячеек в зоне трассы крепления и проводка не показаны.</small></details>'+
 '<a class="cr-top"></a><details class="cr-report"><summary>Нагрузка на траверсы</summary><div></div></details><small class="cr-limit"></small>';
 host.prepend(route);
 const modes=route.querySelectorAll('[data-steel]');
 for(const b of modes)b.onclick=()=>{
  const traverse=b.dataset.steel==='1';if(traverse===state.kit.route.traverse)return;
  commit(current(),{route:{...state.kit.route,traverse},auto:true,rises:[],vertical:true});
 };
 const toggle=query('.cr-toggle');
 toggle.onclick=()=>{
  const hide=toggle.getAttribute('aria-pressed')==='true';
  toggle.setAttribute('aria-pressed',String(!hide));
  toggle.textContent=hide?'Показать трассу в 3D':'Скрыть трассу в 3D';
  RoomRenderer.hideRoute=hide;draw();
 };
 route.onchange=e=>{
  const field=e.target.dataset.route;if(!field)return;
  if(e.target.validity.valid&&Number.isFinite(e.target.valueAsNumber))api.setKit({...state.kit,route:{...state.kit.route,[field]:e.target.valueAsNumber/1000}});
  else e.target.value=Math.round(state.kit.route[field]*1000);
 };
 vertical.closest('label').hidden=true;
 function section(){
  const q=d.route,a=Corridor.layout(d.r,q),c=d.corners,ns=S.nodes(d);
  const steel=q.traverse,selected=ns[index],tag=selected?.station?'ТР‑'+selected.station:'нет опоры';
  for(const b of modes)b.setAttribute('aria-pressed',String((b.dataset.steel==='1')===steel));
  query('.cr-hint').textContent=steel?'Тросы привязаны к поперечинам под лотками. При перемещении вдоль коридора точка переходит на ближайшую траверсу.':'Подвесы идут к перекрытию по сторонам трассы. Лотки и траверсы не нагружаются.';
  query('.cr-limit').textContent=steel?'По фото принят открытый С‑профиль. Нужна проверка профиля, тяг, анкеров и запаса нагрузки с учётом кабелей. Монтаж по эскизу недопустим.':'Тип основания и анкеров требует обследования.';
  query('.cr-report').hidden=!steel;
  edge.textContent=steel?'К концам':'По краям';
  edge.title=steel?'Ближе к концам траверс':'По краям рамы';
  const x0=Math.min(a.lo,...c.map(p=>p[0]))-.17,x1=Math.max(a.hi,...c.map(p=>p[0]))+.17;
  const X=x=>9+282*(x-x0)/(x1-x0),y=18+Math.min(49,58*q.down/(d.r.height-Math.max(...c.map(p=>p[1]))||1));
  const rect=(l,r,b,h,col)=>'<rect x="'+X(l)+'" y="'+b+'" width="'+Math.max(.5,X(r)-X(l))+'" height="'+h+'" rx="1" fill="'+col+'"/>';
  let fig='<svg viewBox="0 0 300 101" role="img" aria-label="Поперечный разрез. Точки подвеса относительно лотков и светильника">'+
   rect(a.lo,a.hi,11,y+2,'#d58a2625')+rect(x0,x1,4,8,'#8a9bad');
  for(const s of [-1,1]){
   const b=a.x+s*q.gap/2,t=a.x+s*a.half;
   fig+=rect(Math.min(b,t),Math.max(b,t),y-13,11,'#677f98');
   const rod=t+s*.017;fig+=rect(rod-.008,rod+.008,12,y-11,'#536479');
  }
  fig+=rect(a.x-a.half-.035,a.x+a.half+.035,y-2,3,'#334d6b')+rect(a.x-.031,a.x+.031,y+1,7,'#ffb648');
  const left=Math.min(...c.map(p=>p[0])),right=Math.max(...c.map(p=>p[0]));
  fig+=rect(left,right,84,5,'#527087');
  for(const n of ns.slice().sort((u,v)=>(u.id===index)-(v.id===index))){
   const x=n.upper[0],col=n.blocked?'#c23929':n.id===index?'#d97529':'#2b65aa';
   if(steel&&n.station!==selected.station)continue;
   const start=steel?y+1:12;
   fig+=rect(x-.036,x+.036,start,4,col)+rect(x-.006,x+.006,start+3,82-start,col)+'<circle cx="'+X(x)+'" cy="85" r="3.7" fill="'+col+'"/>';
  }
  query('.cr-section').innerHTML=fig+'</svg>';
  const gap=Corridor.clearance(d);
  query('.cr-clear').textContent=(steel?tag+' · шаг '+f(q.pitch*1000,0):'Лотки 2 × '+f(q.tray*1000,0))+' мм · Просвет '+f(gap*1000,0)+' мм';
  for(const input of route.querySelectorAll('input'))input.value=Math.round(q[input.dataset.route]*1000);
  query('.cr-top').textContent=(steel?'T'+(index+1)+' на траверсе':'Верхний узел T'+(index+1))+' · 3D';
 }
 const tint=['#265eaa','#bd621c','#087c78'];
 let index=0,d,points=[],last='',drag=null;
 const scale=(value,min,max)=>Math.min(max,Math.max(min,value));
 const current=()=>S.layout(state);
 function fail(reason){
  last='';draw();toast(reason);ops.message?.(reason);return false;
 }
 function commit(list,change={},guard=true){
  const k=K.clean({...state.kit,points:list,auto:false,vertical:d?.vertical??state.kit.vertical,...change});
  if(!k.auto&&k.route?.traverse&&k.points)k.points=S.layout({...state,kit:k});
  if(guard&&!k.auto){
   const msg=FormaAuto.check({...state,kit:k});if(msg)return fail(msg);
  }
  if(!state.cables)api.setVisibility('cables',true);
  api.setKit(k);ops.after?.();return true;
 }
 function automatic(n=points.length){
  const next=current().slice(0,n);
  while(next.length<n)next.push([.5,.5,state.kit.type]);
  index=Math.min(index,n-1);return commit(next,{auto:true,vertical:true,rises:[]});
 }
 auto.onclick=()=>state.kit.auto?commit(current(),{vertical:true},false):automatic();
 Z.onchange=()=>move(...points[index].slice(0,2),Z.valueAsNumber/1000);
 function select(id){
  index=scale(id,0,Math.max(0,points.length-1));last='';draw();ops.after?.();
 }
 function column(right,v,interior){
  const a=Corridor.layout(d.r,d.route),left=S.at(d.corners,0,v)[0],width=S.at(d.corners,1,v)[0]-left;
  if(d.route.traverse){
   const b=Corridor.seats(d.r,d.route),offset=interior?(b.outer+b.inner)/2:b.outer;
   return scale((b.x+(right?offset:-offset)-left)/(width||1),0,1);
  }
  if(!interior||Math.abs(width)<.001)return +right;
  const u=right?Math.max(.78,(a.hi+.01-left)/width):Math.min(.22,(a.lo-.01-left)/width);
  return Math.min(u,1-u)*Math.abs(width)<.065?+right:u;
 }
 function free(list,rises=[]){
  const test={...state,kit:K.clean({...state.kit,points:list,auto:false,vertical:true,rises})};
  return !FormaAuto.clash(S.snapshot(test),FormaAuto.sample(state).lamps);
 }
 function reorder(n,interior){
  const was=current(),margin=Math.min(.09,.2/state.length);
  let result;
  // Split points between the clear strips. Odd counts get a staggered row
  // on one side, never a support on the central lighting axis.
  for(const phase of [0,.02,-.02,.04,-.04,.065,-.065]){
   const list=[];
   for(const right of [false,true]){
    const count=right?Math.floor(n/2):Math.ceil(n/2);
    for(let i=0;i<count;i++){
     const v=scale((count===1?.5:interior?(i+.5)/count:margin+(1-2*margin)*i/(count-1))+phase,.022,.978);
     list.push([column(right,v,interior),v]);
    }
   }
   list.sort((a,b)=>a[1]-b[1]||a[0]-b[0]);
   list.forEach((p,i)=>p.push(was[i]?.[2]??state.kit.type));
   result??=list;
   if(free(list)){result=list;break;}
  }
  index=Math.min(index,n-1);commit(result,{rises:[]});
 }
 function addPoint(){
  const list=current();if(list.length>=S.MAX)return;
  if(state.kit.auto)return automatic(list.length+1);
  const candidates=[];
  for(const v of [...list.map(p=>p[1]),.5,.25,.75,.1,.9,.375,.625])for(const side of [false,true])for(const inner of [true,false])
   candidates.push([column(side,v,inner),v,state.kit.type]);
  const dist=p=>Math.min(...list.map(q=>Math.hypot((q[0]-p[0])*state.width,(q[1]-p[1])*state.length)));
  const next=candidates.sort((a,b)=>dist(b)-dist(a)).find(p=>free([...list,p],state.kit.rises));
  if(!next)return fail('Нет свободной позиции. Попробуйте авторасстановку.');
  index=list.length;list.push(next);commit(list);
 }
 function removePoint(){const list=current();if(list.length<=3)return;const rises=state.kit.rises.slice();rises.splice(index,1);list.splice(index,1);index=Math.min(index,list.length-1);commit(list,{rises,auto:state.kit.auto});}
 plus.onclick=addPoint;minus.onclick=removePoint;
 count.onchange=()=>{const n=scale(Math.round(count.valueAsNumber)||points.length,3,S.MAX);count.value=n;if(n!==points.length)automatic(n);};
 edge.onclick=()=>reorder(points.length,false);grid.onclick=()=>reorder(points.length,true);
 reset.onclick=()=>{index=0;commit(null,{auto:true,vertical:true,rises:[]});};
 choice.onchange=()=>select(+choice.value);
 vertical.onchange=()=>commit(current(),{vertical:vertical.checked});
 closeup.onclick=()=>ops.zoom(index);all.onclick=()=>ops.fit();
 function candidate(u,v,h){
  const list=current(),rises=list.map((_,i)=>d.rises?.[i]||0);
  list[index]=[scale(u,0,1),scale(v,0,1),list[index][2]];
  if(h!=null)rises[index]=Math.round(h*1000)/1000;
  return {...state,kit:{...state.kit,points:list,rises,auto:false,vertical:!!d.vertical}};
 }
 function move(u,v,h){
  if(!Number.isFinite(u+v+(h??0))||h<0||h>.9)return fail('Проверьте координаты и высоту подставки.');
  const {kit}=candidate(u,v,h);
  return commit(kit.points,{rises:kit.rises});
 }
 U.onchange=()=>move(U.valueAsNumber/100,points[index][1]);V.onchange=()=>move(points[index][0],V.valueAsNumber/100);
 // Same bilinear mapping on the small plan and on the projected surface.
 function inverse(poly,x,y){
  let u=.5,v=.5;
  for(let i=0;i<7;i++){
   const p=S.at(poly,u,v),q=S.at(poly,u+1,v),r=S.at(poly,u,v+1);
   const a=q[0]-p[0],b=q[1]-p[1],c=r[0]-p[0],e=r[1]-p[1],den=a*e-b*c;
   if(Math.abs(den)<.01)return null;
   u+=((x-p[0])*e-(y-p[1])*c)/den;v+=((y-p[1])*a-(x-p[0])*b)/den;
  }
  const snap=(n,zone)=>n<zone?0:n>1-zone?1:Math.round(n*1000)/1000;
  const near=points.find((p,i)=>i!==index&&Math.abs(v-p[1])<.014);
  return [snap(u,.055),near?near[1]:snap(v,.018)];
 }
 function plan(){
  const x=d.corners.map(a=>a[0]),z=d.corners.map(a=>a[2]),sx=252/(Math.max(...z)-Math.min(...z)||1),sy=71/(Math.max(...x)-Math.min(...x)||1);
  return d.corners.map(p=>[24+(p[2]-Math.min(...z))*sx,23+(p[0]-Math.min(...x))*sy]);
 }
 function chart(list){
  const poly=plan(),at=p=>S.at(poly,p[0],p[1]);
  const body=['<polygon fill="var(--surface)" stroke="#819bb6" stroke-width="2.4" points="'+poly.map(a=>a.join(',')).join(' ')+'"/>'];
  if(d.route){
   const q=d.route,a=Corridor.layout(d.r,q),xs=d.corners.map(p=>p[0]),zs=d.corners.map(p=>p[2]);
   const X=z=>24+252*(z-Math.min(...zs))/(Math.max(...zs)-Math.min(...zs)||1);
   const Y=x=>23+71*(x-Math.min(...xs))/(Math.max(...xs)-Math.min(...xs)||1);
   const strip=(x0,x1,z0,z1,color)=>{
    const l=Math.max(24,X(z0)),r=Math.min(276,X(z1)),b=Math.max(23,Y(x0)),t=Math.min(94,Y(x1));
    if(r>l&&t>b)body.push('<rect x="'+l+'" y="'+b+'" width="'+(r-l)+'" height="'+(t-b)+'" fill="'+color+'"/>');
   };
   if(!q.traverse)strip(a.lo,a.hi,-50,50,'#e8ae5350');
   strip(a.x-a.half,a.x-q.gap/2,-50,50,'#8196b075');strip(a.x+q.gap/2,a.x+a.half,-50,50,'#8196b075');
   if(q.branch)strip(a.hi,50,a.z-a.side,a.z+a.side,'#e8ae5350');
   if(q.traverse){
    const seats=Corridor.seats(d.r,q);
    for(const {z} of seats.rows){
     const x=X(z);if(x<24||x>276)continue;
     body.push('<path d="M'+x+' '+Math.max(23,Y(a.x-a.half-.035))+' V'+Math.min(94,Y(a.x+a.half+.035))+'" stroke="#2e5a80" stroke-width="4"/>');
    }
   }
  }
  for(const p of list)if(S.inside(p))body.push('<path d="M'+at([0,p[1]]).join(' ')+' L'+at([1,p[1]]).join(' ')+'" stroke="#8fa9c5" stroke-width="3"/>');
  for(const id of [...list.keys()].sort((a,b)=>(a===index)-(b===index))){
   const p=list[id],xy=at(p),r=id===index?13:10;
   body.push('<g transform="translate('+xy.join(' ')+')" data-pin="'+id+'" style="cursor:grab">'+(id===index?'<circle r="16" stroke="'+tint[p[2]]+'" fill="none" stroke-width="1.5"/>':'')+'<circle r="'+r+'" fill="'+tint[p[2]]+'" stroke="white" stroke-width="1.5"/><text y="3.8" text-anchor="middle" fill="white" font-size="11" font-weight="600">'+(id+1)+'</text></g>');
  }
  map.innerHTML=body.join('');
 }
 const coords=e=>{const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(map.getScreenCTM().inverse());return inverse(plan(),p.x,p.y);};
 map.onpointerdown=e=>{
  if(e.button!==0)return;
  const pin=e.target.closest('[data-pin]');
  if(pin)select(+pin.dataset.pin);
  drag={id:e.pointerId,x:e.clientX,y:e.clientY,pin:!!pin};map.setPointerCapture(e.pointerId);e.preventDefault();
 };
 map.onpointermove=e=>{if(drag?.id!==e.pointerId)return;const q=coords(e);if(!q)return;
  const list=current();list[index]=[...q,list[index][2]];chart(list);U.value=(q[0]*100).toFixed(1);V.value=(q[1]*100).toFixed(1);};
 map.onpointerup=e=>{if(drag?.id!==e.pointerId)return;const changed=!drag.pin||Math.hypot(e.clientX-drag.x,e.clientY-drag.y)>4;drag=null;
  const q=coords(e);if(changed&&q)move(...q);else{last='';draw();}};
 map.onpointercancel=()=>{drag=null;last='';draw();};
 function update(data){
  d=data;points=current();index=scale(index,0,points.length-1);
  const signature=S.encode(d)+index+JSON.stringify([points,state.kit.auto,d.failure,d.tried,state.bulbs,state.selective]);
  if(last===signature)return;last=signature;
  section();
  const list=S.nodes(d),issue=d.failure||FormaAuto.clash(d,FormaAuto.sample(state).lamps),conflict=d.recess&&list.some(n=>!n.inner&&n.angle>.1);
  const raise=Math.max(...list.map(n=>Math.max(0,Math.sqrt(Math.max(0,S.minimum(n.type)**2-n.offset**2))-n.rise)));
  const newDrop=Math.ceil((state.drop+raise+.015)*100)/100;
  const warning=query('.sl-clear');
  warning.hidden=!issue&&!conflict;warning.style.cssText='color:#8e480e;background:#fff0dd;padding:8px 10px;border-radius:6px;margin-bottom:8px;font-size:12px';
  warning.querySelector('span').textContent=issue||(conflict?'Возможны пересечения наклонных тросов с гранями ниш. Проверьте зазор.':'');
  correct.hidden=!(raise>0&&newDrop<=1.1||conflict);
  correct.textContent=raise>0&&newDrop<=1.1?'Увеличить перепад до '+f(newDrop*1000,0)+' мм':'Расположить вертикально';
  correct.onclick=()=>{if(raise>0&&newDrop<=1.1){api.setState({drop:newDrop});ops.after?.();}else commit(current(),{vertical:true});};
  const automaticMode=state.kit.auto;
  auto.setAttribute('aria-pressed',String(automaticMode));
  query('.sl-auto span').textContent=automaticMode?'Включена':'Вручную';
  query('.sl-summary').textContent=automaticMode?(d.failure?'Нет подходящей схемы. Показан эскиз.':'Проверено схем · '+d.tried+'   /   Макс. расстояние до подвеса в плане ≈ '+f(d.radius,2)+' м'):'Точки размещены вручную. Включите авторасстановку для пересчёта.';
  Z.value=Math.round((d.rises?.[index]||0)*1000);
  count.value=points.length;minus.disabled=points.length<=3;plus.disabled=points.length>=S.MAX;
  const [u,v,type]=points[index];
  choice.innerHTML=points.map((p,i)=>'<option value="'+i+'">T'+(i+1)+'</option>').join('');
  choice.value=index;vertical.checked=!!d.vertical;
  U.value=+((u*100).toFixed(1));V.value=+((v*100).toFixed(1));chart(points);
  const p=d.ends[index];
  query('.sl-coords').textContent=(S.inside(points[index])?'Поперечина':'Периметр')+' · X '+f(p[0]*1000,0)+' · Y '+f(p[2]*1000,0)+' · Z '+f(p[1]*1000,0)+' мм';
  for(const id of ['sling-count','sling-legend']){const el=document.getElementById(id);if(el)el.textContent=points.length+' шт.';}
  closeup.textContent=ops.zoomed?.()?'Вернуться к виду':'Приблизить T'+(index+1);
 }
 function setType(type,every){
  if(every&&!state.kit.points){api.setKit({...state.kit,type});return;}
  const list=current();list.forEach((p,i)=>{if(every||i===index)p[2]=type;});commit(list,{auto:state.kit.auto,...(every?{type}:{})});
 }
 return {get index(){return index;},get type(){return points[index]?.[2]??0;},update,select,move,candidate,automatic,inverse,setType,refresh(){last='';}};
}
function installRigging(wrap,ops){
 'use strict';
 const K=FormaKit,S=Suspension,f=K.fmt,api=CeilingStudio;
 function el(tag,cls,html=''){const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e;}
 const pick='<div class="kit-split"><button type="button" data-material="pla">PLA · 3D</button><button type="button" data-material="paper">Бумага</button></div>'+
 '<div class="kit-colors">'+['#f4f3ef','#dac4a6','#a85a40','#779890','#415879','#272c35'].map(c=>'<button type="button" aria-label="Цвет '+c+'" data-color="'+c+'" style="background:'+c+'"></button>').join('')+'<label title="Свой цвет"><input type="color" aria-label="Свой цвет"><span></span></label></div>'+
 '<div class="kit-optics"><b></b><span></span><label>Пропускание образца, %<input type="number" min="0" max="100" step="1" aria-label="Светопропускание образца, %"></label><small></small></div>';
 const form=el('section','kit-box kit-form','<h3>Материал ячеек</h3>'+pick);
 document.getElementById('geometry').before(form);
 const box=el('section','kit-box','<div class="sl-host"></div>'+
 '<h3 class="sl-title">Крепление</h3><div class="kit-split">'+K.options.map((o,i)=>'<button type="button" data-type="'+i+'">'+o.short+'</button>').join('')+'</div>'+
 '<button class="sl-copy" type="button">Применить ко всем</button><div class="kit-why"></div><div class="kit-actions"><a rel="noopener">Узел 3D ↗</a><a rel="noopener">Смета</a></div>'+
 '<details class="sl-colors"><summary>Материал и цвет</summary>'+pick+'</details><div class="kit-weight"></div><div class="kit-status" role="status"></div>'+
 '<details><summary>Нагрузки по точкам</summary><div class="kit-loads"></div></details>'+
 '<details><summary>Масса и параметры</summary><div class="kit-mass"></div><div class="kit-fields"></div></details>'+
 '<details><summary>Как устроен расчёт</summary><div class="kit-method"><p>Авторасстановка сравнивает сетки и ряды для выбранного количества вертикальных тросов. Для лучших вариантов уточняется положение отдельных рядов. Целевая функция учитывает максимальное расстояние в плане (0,54) и среднеквадратичное с учётом массы (0,46) в долях корня из площади на подвес. Добавляются относительное превышение пика натяжения над средним (0,48) и доля рамы в массе (0,14). Веса заданы для подбора эскиза. Проверяются равновесие, габариты наконечников и зазоры модели. Для заданного допуска сравниваются верхние границы натяжений до восьми лучших схем. Поиск дискретный. Жёсткость и прогиб не рассчитаны.</p><p>Перетаскивание включает ручной режим. X и Y задают положение на раме, Z добавляет локальную подставку длиной 160 мм с двумя стойками. Подъём от 50 мм либо 0. Геометрические зазоры приняты для эскиза.</p>Грани ячеек разбиты на треугольники. Вес приложен в центрах их площадей, включая скрытые для просмотра вставки. PLA считается как сплошной слой по нормали, бумага по граммажу. Это оценка без припусков, клея и поддержек. Толщина расчёта не меняет STL. Решётка ячеек, если включена, из PLA 1240 кг/м³.<p>По периметру принята полая труба 40 × 25 мм, алюминий 2700 кг/м³. Масса метра равна площади сечения, умноженной на плотность. Ячейки передают вес на раму. Трос не закреплён в бумаге или пластике. Вставки, обрешётку и стыки предстоит проверить отдельно.</p><p>Учитывается нижний узел и половина веса каждого троса. Массы фурнитуры и троса ориентировочные. По умолчанию светильники подвешены независимо. Укажите массу, если они опираются на кассету. Верхняя опора и вторая половина веса тросов в эту нагрузку не входят.</p><p>Жёсткая кассета, g = 9,80665 м/с². Суммы сил и моментов равны нулю, тросы работают только на растяжение. При нескольких решениях выбран минимум суммы квадратов натяжений. Диапазон каждой точки показан отдельно. Нужны данные о жёсткости и преднатяжении.</p><p>Внутренние точки опираются на поперечины со стойками над поверхностью. Их размеры учитываются в длине трубы. Высота определяется самой высокой гранью с дополнительным зазором. Ширину и длину задают в процентах между кромками. Проектные оси верхнего крепления перемещаются вместе с точками. Существующее перекрытие требует отдельной проверки.</p><p>На схеме по фотографии указано условное основание. Конструкция и несущая способность перекрытия неизвестны. Тросы вертикальные. В режиме «Траверсы» верхние точки привязаны к поперечинам с условным пазом вниз. Учитывается отступ от света и от тяг. На месте нужно проверить сечение, крепление тяг и остаточную несущую способность системы под точечной нагрузкой. В режиме «Перекрытие» точки располагаются за пределами трассы. Верхняя пластина и позиции анкеров условные. Перед монтажом в общественном здании нужны обследование основания, расчёт верхней опоры, анкеров и стыков, проверка прогиба, устойчивости, возможного отказа троса и пожарных характеристик. По этому эскизу монтировать нельзя.</p><a rel="noopener" href="https://prusament.com/wp-content/uploads/2022/10/PLA_Prusament_TDS_2021_10_EN.pdf#page=2">Плотность PLA ↗</a> · <a rel="noopener" href="https://www.talurit.com/p/ferrules-fittings/t-ferrule-aluminium-turnback/">Опрессовка ↗</a> · <a rel="noopener" href="https://www.consultant.ru/document/cons_doc_LAW_78699/5b8bc18662bfe8fdffa8fbd3e5e97e42d81b2c73/">ФЗ-123, ст. 134 ↗</a></div></details>');
 wrap.before(box);const editor=installSlingLayout(box.querySelector('.sl-host'),ops);
 box.querySelector('.sl-title + .kit-split + .sl-copy').onclick=()=>editor.setType(editor.type,true);
 const get=cls=>box.querySelector('.kit-'+cls),actions=get('actions').children;
 const fields=[['wall','Сплошной слой PLA, мм',.1,8],['density','Плотность PLA, кг/м³',500,2500],['gsm','Бумага, г/м²',40,1200],['tube','Стенка трубы, мм',.5,6],['wire','Масса троса, г/м',0,500],['fittings','Нижний узел, г/шт.',0,3000],['lamp','Один светильник, г',0,5000],['extra','Доп. масса, кг',0,500],['limit','Допуск цепи, Н',0,50000]];
 get('fields').innerHTML=fields.map(([name,title,min,max])=>'<label>'+title+'<input type="number" step="any" min="'+min+'" max="'+max+'" data-field="'+name+'"></label>').join('')+
 '<small>Допуск 0 — паспортная рабочая нагрузка неизвестна. Укажите допуск самого слабого элемента для фактического направления тяги. Добавочная масса распределена равномерно.</small><label>Равномерный вес обшивки<input type="checkbox" data-field="uniform"></label>';
 const set=(key,v)=>api.setKit({...state.kit,[key]:v});
 for(const node of [box,form]){
  node.addEventListener('click',e=>{const a=e.target.dataset;if(a.material)set('material',a.material);if(a.type)editor.setType(+a.type,false);if(a.color)set('color',a.color);});
  node.querySelector('.kit-optics input').onchange=e=>{
   const input=e.target,field=state.kit.material==='paper'?'transPaper':'transPLA';
   if(!input.validity.valid||!Number.isFinite(input.valueAsNumber)){input.value=state.kit[field];return;}
   set(field,input.valueAsNumber);
  };
  node.querySelector('[type=color]').oninput=e=>set('color',e.target.value);
 }
 get('fields').onchange=e=>{
  const name=e.target.dataset.field;
  if(name==='uniform')return set(name,e.target.checked);
  const old=state.kit[name],v=e.target.valueAsNumber;
  if(!Number.isFinite(v)||!e.target.validity.valid){e.target.value=Array.isArray(old)?old[editor.type]:old;return;}
  if(name==='fittings'){const a=old.slice();a[editor.type]=v;set(name,a);}else set(name,v);
 };
 let model,source,sig,samples,fsig,selected=-1,issue='';
 function update(d){
  editor.update(d);
  const k=K.clean(state.kit),key=S.encode(d)+JSON.stringify([state.frame,state.frameThickness,state.selective,state.bulbs,state.edit]);
  if(source!==faces||fsig!==key){
   source=faces;fsig=key;sig=null;
   samples=FormaAuto.sample(state);
  }
  const current=JSON.stringify(k);
  if(current===sig&&selected===editor.index){d.take=model.areas;return;}
  d.take=K.take(samples,k,state.frameThickness);
  issue=d.failure||FormaAuto.clash(d,samples.lamps);
  if(issue)d.take.unsolved=true;
  if(sig!==current)model=K.run(d,samples);
  selected=editor.index;
  issue=issue||FormaAuto.inadmissible(model,true);
  sig=current;box.querySelector('.sl-title').textContent='Крепление T'+(selected+1);
  const {sol,base,totals:t,required}=model,o=K.options[editor.type];
  for(const node of [box,form]){
   for(const b of node.querySelectorAll('button[data-type],button[data-material],button[data-color]')){const key=Object.keys(b.dataset)[0];b.setAttribute('aria-pressed',String(b.dataset[key]===String(key==='type'?editor.type:k[key])));}
   const o=node.querySelector('.kit-optics'),paper=k.material==='paper';
   o.querySelector('b').textContent=paper?'Бумага · матовые волокна':'PLA · слои печати';
   o.querySelector('span').textContent='Светопропускание в модели ≈ '+f(K.optics(k).transmission*100,1)+' %';
   o.querySelector('input').value=paper?k.transPaper:k.transPLA;
   o.querySelector('small').textContent='Условный белый образец '+(paper?'200 г/м²':'1,2 мм')+'. Для визуализации учтены цвет и '+(paper?'граммаж':'толщина')+'. Введите измеренное значение для своего образца.';
   node.querySelector('input[type=color]').value=k.color;node.querySelector('.kit-colors span').textContent=k.color.toUpperCase();
  }
  for(const input of get('fields').querySelectorAll('input')){
   const key=input.dataset.field;
   input.parentNode.hidden=(key==='wall'||key==='density')&&k.material==='paper'||key==='gsm'&&k.material==='pla';
   if(key==='uniform')input.checked=k.uniform;else input.value=key==='fittings'?k.fittings[editor.type]:k[key];
  }
  get('why').innerHTML='<div><b>+</b>'+o.plus+'</div><div><b>−</b>'+o.minus+'</div>';
  box.querySelector('.cr-top').href=S.href(selected,d,'terminal');
  if(d.route?.traverse){
   const rows=issue?[]:K.traverseLoads(model);
   box.querySelector('.cr-report div').innerHTML=rows.length?rows.map(row=>
    '<div class="cr-row'+(row.pins.includes(selected)?' cr-active':'')+'"><b>ТР‑'+row.id+'</b><span>'+row.pins.map(i=>'T'+(i+1)).join(' · ')+'</span><strong>≈ '+f(row.force,1)+' Н</strong></div>').join('')+
    '<small>Добавочная вертикальная сила от потолка с полным весом тросов для одного варианта равновесия. Без веса верхних узлов, лотков и кабелей. Несущая способность не определена.</small>':'Проверьте схему подвесов. Распределение нагрузки недоступно.';
  }
  actions[0].textContent='Узел T'+(selected+1)+' · 3D';actions[0].href=S.href(selected,d,'hardware');actions[1].href='estimate.html#'+actions[0].href.split('#')[1];
  get('weight').innerHTML='<div>Расчётная масса<strong>'+f(base.mass,2)+' кг</strong></div><div>Пик N'+(base.valid?'':' · условно')+'<strong>'+f(required,2)+' Н</strong></div>';
  const reaction=sol&&!base.valid?'Условная связь в центре нужна для равновесия. Реакция '+f(Math.hypot(...sol.reaction),3)+' Н. В проекте связи нет. ':base.reason+' ';
  const bound=sol?.rows.reduce((i,j)=>i.tMax>=j.tMax?i:j);
  const range=sol?.indeterminate?' При другом распределении возможны до '+f(bound.tMax,1)+' Н на T'+(sol.rows.indexOf(bound)+1)+'.':'';
  get('status').textContent=reaction.trim()+range+(sol&&k.limit&&bound.tMax>k.limit?' Возможно превышение допуска.':'')+' Прочность не проверена.';
  get('mass').innerHTML=[['Площадь граней',f(d.take.a[0],2)+' м²'],['Обшивка',f(t.skin,2)+' кг'],['Рама · '+f(model.perimeter,2)+' м',f(t.frame,2)+' кг'],['Решётка PLA',f(t.grid,2)+' кг'],['Нижние узлы',f(t.fittings,2)+' кг'],['½ массы тросов',f(t.wire,2)+' кг'],['Светильники · '+samples.lamps.length+' шт.',f(t.lamps,2)+' кг'],['Прочее',f(t.extra,2)+' кг'],['Вес кассеты',f(base.weight,2)+' Н']].map(([l,v])=>'<div>'+l+'<b>'+v+'</b></div>').join('');
  get('loads').innerHTML=sol?'<p>'+sol.reason+'</p><table><thead><tr><th>Точка</th><th>V</th><th>H</th><th>N</th><th>Угол</th></tr></thead><tbody>'+sol.rows.map((v,i)=>'<tr><td>T'+(i+1)+'</td><td>'+f(v.v)+'</td><td>'+f(v.h)+'</td><td><b>'+f(v.t)+'</b></td><td>'+f(v.angle)+'°</td></tr>').join('')+'</tbody></table><p>V — вертикаль, H — горизонталь, N — натяжение в ньютонах. Угол от вертикали.</p>'+
   '<b>Диапазон N по статике, Н</b>'+sol.rows.map((v,i)=>'<div>T'+(i+1)+' · '+f(v.tMin,2)+' … '+f(v.tMax,2)+(k.limit?' · '+f(100*v.tMax/k.limit)+'% допуска':'')+'</div>').join('')+
   '<p>'+(k.limit?(sol.rows.some(v=>v.tMax>k.limit)?'Возможно превышение допуска. ':'Превышения в этой схеме не выявлено. ')+'Сравнение по верхней границе без коэффициентов.':'Рабочий допуск не задан.')+'</p>':base.reason;
 }
  return {update,editor,actions,get issue(){return issue;}};
}
