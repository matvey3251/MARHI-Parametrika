(function(){
 'use strict';
 function init(){
  const D=CeilingEdit.design,api=CeilingStudio;
  const $=selector=>document.querySelector(selector);
  const el=(tag,cls,parent,label)=>{
   const item=document.createElement(tag);item.className=cls;
   if(label)item.textContent=label;
   if(parent)parent.append(item);
   return item;
  };
  function button(parent,title,fn,cls=''){
   const b=el('button',cls,parent,title);b.type='button';b.onclick=fn;return b;
  }
  function pressed(b,on){b.setAttribute('aria-pressed',String(on));}
  function mount(id){
   const node=el('div','design-section');
   $('#'+id).before(node);
   return node;
  }
  const light=mount('lighting'),curve=mount('attractors');
  let mode='',selected=-1,gesture=null,scale=1,board,cache='',draft=null;
  const pair=el('div','design-pair',light);
  const all=button(pair,'Все ячейки',()=>{close();if(stage.dataset.lampView)inside();api.setLamps({selective:false});});
  function lamps(){
   api.setLamps({selective:true,bulbs:state.bulbs??D.pattern(polygons,state)});
   open('light');
  }
  const some=button(pair,'По ячейкам',lamps);
  const lampOptions=el('div','design-options',light);
  const editLamps=button(lampOptions,'Расставить лампы',()=>open('light'),'design-action');
  const label=el('label','design-tick',lampOptions);
  const show=el('input','',label);show.type='checkbox';label.append('Показывать лампы в 3D');
  show.onchange=()=>api.setLamps({showBulbs:show.checked});
  const cameras=el('div','design-pair',lampOptions);
  button(cameras,'Над потолком',above);
  button(cameras,'Из зала',inside);
  const types=el('div','design-pair design-line',curve);
  const buttons={};
  for(const [key,name] of [['line','Прямая'],['poly','Ломаная'],['smooth','Плавная']]){
   buttons[key]=button(types,name,()=>{
    selected=-1;
    const points=key!=='line'&&!state.curvePoints.length?[[.24,-.38],[.5,.4],[.76,-.38]]:state.curvePoints;
    api.setState({curveType:key,curvePoints:points,markers:true});
    if(key!=='line')open('curve');
   });
  }
  button(curve,'Редактировать линию',()=>open('curve'),'design-action');
  const panel=el('section','plan-editor',stage);
  panel.setAttribute('aria-label','Редактор на плане');panel.hidden=true;
  const bar=el('div','plan-bar',panel),title=el('strong','',bar);
  const add=button(bar,'+ Точка',()=>{
   const p=currentPoints(),ts=[0,...p.map(a=>a[0]),1];
   let left=0,right=0;
   for(let i=1;i<ts.length;i++)if(ts[i]-ts[i-1]>right-left){left=ts[i-1];right=ts[i];}
   const t=(left+right)/2;
   addPoint(t,D.evaluator(state)(t));
  });
  const arrange=button(bar,'По волне',()=>{selected=-1;api.setLamps({bulbs:D.pattern(polygons,state)});});
  const clear=button(bar,'Очистить',()=>{
   selected=-1;
   if(mode==='light')api.setLamps({bulbs:[]});
   else api.setState({curvePoints:[],curveType:'line'});
  });
  const remove=button(bar,'Удалить',erase);
  const undo=button(bar,'↶',()=>{selected=-1;api.undo();});
  const redo=button(bar,'↷',()=>{selected=-1;api.redo();});
  for(const [b,t] of [[undo,'Отменить действие'],[redo,'Повторить действие']]){b.title=t;b.setAttribute('aria-label',t);}
  button(bar,'Готово',close,'design-action');
  const scroll=el('div','plan-scroll',panel);
  const ns='http://www.w3.org/2000/svg',svg=document.createElementNS(ns,'svg');
  svg.setAttribute('tabindex','0');svg.setAttribute('role','group');scroll.append(svg);
  const bg=document.createElementNS(ns,'g'),drawing=document.createElementNS(ns,'g');
  svg.append(bg,drawing);
  const foot=el('div','plan-foot',panel);
  const hint=el('span','',foot);hint.setAttribute('role','status');
  const number=el('input','plan-number',foot);number.type='number';number.min=1;number.step=1;number.placeholder='№';
  number.setAttribute('aria-label','Номер ячейки для лампы');
  function byNumber(){
   const i=number.valueAsNumber-1;
   if(!Number.isInteger(i)||!polygons[i]){hint.textContent='Укажите номер от 1 до '+polygons.length;return;}
   place(i);number.value='';
  }
  const set=button(foot,'Выбрать',byNumber);
  number.onkeydown=e=>{if(e.key==='Enter'){e.preventDefault();byNumber();}};
  for(const [symbol,label,factor] of [['−','Уменьшить план',.75],['+','Увеличить план',4/3]]){
   const b=button(foot,symbol,()=>{
    const x=(scroll.scrollLeft+scroll.clientWidth/2)/scroll.scrollWidth;
    const y=(scroll.scrollTop+scroll.clientHeight/2)/scroll.scrollHeight;
    scale=Math.max(1,Math.min(4,scale*factor));paint();
    scroll.scrollLeft=x*scroll.scrollWidth-scroll.clientWidth/2;
    scroll.scrollTop=y*scroll.scrollHeight-scroll.clientHeight/2;
   });
   b.title=label;b.setAttribute('aria-label',label);
  }
  function inside(){close();$('.room-view-actions button:nth-child(2)').click();}
  function above(){
   close();
   api.selectCell(-1);
   $('[data-view=model]').click();
   stage.dataset.lampView='on';
   camera.yaw=-Math.PI/2;camera.pitch=1.08;
   camera.fit(faces.flatMap(f=>f.v).concat(CeilingEdit.rails(state).flatMap(f=>f.v)),W,H,.87);
   $('#viewlabel').textContent='ЛАМПЫ / ВИД СВЕРХУ';draw();
   window.dispatchEvent(new CustomEvent('ceiling:camera'));
  }
  function leaveTop(){
   if(!stage.dataset.lampView)return;
   delete stage.dataset.lampView;
  }
  document.querySelectorAll('[data-view],.room-view-actions button').forEach(b=>b.addEventListener('click',leaveTop,true));
  window.addEventListener('ceiling:reset',leaveTop);
  function close(){
   mode='';draft=null;gesture=null;selected=-1;panel.hidden=true;
   stage.classList.remove('editing-plan');cache='';
  }
  function open(type){
   mode=type;selected=-1;gesture=null;draft=null;scale=1;panel.hidden=false;
   stage.classList.add('editing-plan');
   svg.setAttribute('aria-label',type==='light'?'Расстановка ламп на потолке':'Контрольные точки линии');
   refresh();
  }
  function currentPoints(){return state.curveType==='line'?[]:state.curvePoints;}
  function addPoint(t,x){
   const points=currentPoints().slice();
   t=Math.max(.012,Math.min(.988,t));
   if(points.length>=20||points.some(p=>Math.abs(p[0]-t)<.01)){
    hint.textContent='Слишком близко к соседней точке или уже добавлено 20 точек.';return;
   }
   const point=D.node(state,t,x);points.push(point);points.sort((a,b)=>a[0]-b[0]);selected=points.indexOf(point);
   api.setState({curveType:state.curveType==='line'?'smooth':state.curveType,curvePoints:points,markers:true});
  }
  function erase(){
   if(selected<0)return;
   const index=selected;selected=-1;
   if(mode==='light')api.setLamps({bulbs:D.move(polygons,state,index,-1)});
   else api.setState({curvePoints:currentPoints().filter((_,i)=>i!==index)});
  }
  function place(index){
   const occupied=D.lamps(polygons,state);
   if(occupied.has(index)){selected=index===selected?-1:index;paint();return;}
   const bulbs=D.move(polygons,state,selected,index);
   selected=-1;api.setLamps({bulbs});
  }
  function refresh(){
   pressed(all,!state.selective);pressed(some,state.selective);lampOptions.hidden=!state.selective;
   show.checked=state.showBulbs;
   editLamps.textContent='Расставить лампы · '+D.lamps(polygons,state).size;
   for(const [k,b] of Object.entries(buttons))pressed(b,k===state.curveType);
   if(!state.selective)leaveTop();
   if(mode==='light'&&!state.selective)close();
   if(!mode)return;
   if(mode==='light'&&!D.lamps(polygons,state).has(selected)||mode==='curve'&&selected>=currentPoints().length)selected=-1;
   undo.disabled=!api.canUndo();redo.disabled=!api.canRedo();
   number.max=polygons.length;paint();
  }
  function shape(tag,attrs,parent=drawing){
   const node=document.createElementNS(ns,tag);
   for(const [key,value] of Object.entries(attrs))node.setAttribute(key,value);
   parent.append(node);return node;
  }
  function paint(){
   if(!mode||!scroll.clientWidth)return;
   const isLight=mode==='light',width=scroll.clientWidth*scale,height=scroll.clientHeight*scale;
   const k=Math.min((width-28)/state.length,(height-28)/state.width);
   const cx=width/2,cy=height/2;
   const xy=([x,z])=>[cx+z*k,cy+x*k];
   const xt=(t,x)=>xy([x*state.width/2,(t-.5)*state.length]);
   board={k,cx,cy,xy,xt};
   svg.setAttribute('width',width);svg.setAttribute('height',height);
   svg.setAttribute('viewBox','0 0 '+width+' '+height);
   const key=[api.getGeometryVersion(),width,height,isLight].join('/');
   if(cache!==key){
    cache=key;bg.replaceChildren();
    polygons.forEach((c,i)=>shape('polygon',{points:c.poly.map(p=>xy(p).join(',')).join(' '),'data-cell':i,class:'map-cell'},bg));
   }
   drawing.replaceChildren();
   add.hidden=isLight;arrange.hidden=number.hidden=set.hidden=!isLight;
   remove.disabled=selected===-1;
   const lamps=D.lamps(polygons,state);
   if(isLight){
    title.textContent='Лампы · '+lamps.size;clear.disabled=!lamps.size;
    hint.textContent=selected<0?'Нажмите на ячейку, чтобы добавить лампу. Потяните за лампу для переноса.':'Ячейка № '+(selected+1)+' · выберите новое место или нажмите «Удалить».';
    for(const [i] of lamps){
     const c=polygons[i],[x,y]=xy(c.p);
     shape('polygon',{points:c.poly.map(p=>xy(p).join(',')).join(' '),class:'map-lit'});
     shape('circle',{cx:x,cy:y,r:6,class:i===selected?'map-selected':'map-lamp'});
     shape('circle',{cx:x,cy:y,r:2.5,class:'map-core'});
    }
    if(gesture?.moved&&gesture.target>=0){
     const [x,y]=xy(polygons[gesture.target].p);
     shape('circle',{cx:x,cy:y,r:9,class:lamps.has(gesture.target)?'map-blocked':'map-selected'});
    }
   }else{
    const s=draft||state,points=s.curveType==='line'?[]:s.curvePoints;
    const fn=D.evaluator(s),knots=D.knots({...s,curvePoints:points});
    title.textContent='Линия · '+points.length+'/20';add.disabled=points.length>=20;clear.disabled=!points.length;
    hint.textContent='Двойной щелчок добавляет точку. Перетащите её, чтобы изменить линию.';
    const ts=[...new Set([...Array.from({length:161},(_,i)=>i/160),...knots.map(p=>p[0])])].sort((a,b)=>a-b);
    shape('polyline',{points:ts.map(t=>xt(t,fn(t)).join(',')).join(' '),class:'map-line'});
    knots.forEach(([t,u],i)=>{
     const [x,y]=xt(t,u);
     shape('circle',{cx:x,cy:y,r:6,class:!i||i===knots.length-1?'map-end':i-1===selected?'map-selected':'map-knot'});
    });
   }
  }
  function position(e){
   const b=svg.getBoundingClientRect();
   const x=e.clientX-b.left,y=e.clientY-b.top;
   return {x,y,t:(x-board.cx)/board.k/state.length+.5,u:(y-board.cy)*2/board.k/state.width};
  }
  function closest(p,entries){
   let best=12,index=-1;
   for(const [i,[x,y]] of entries){
    const d=Math.hypot(p.x-x,p.y-y);
    if(d<best){best=d;index=i;}
   }
   return index;
  }
  function cellAt(e){
   const item=document.elementFromPoint(e.clientX,e.clientY);
   return item&&bg.contains(item)&&item.hasAttribute('data-cell')?Number(item.getAttribute('data-cell')):-1;
  }
  svg.addEventListener('pointerdown',e=>{
   if(e.button!==0||gesture||!board)return;
   const p=position(e),lamp=mode==='light',occupied=D.lamps(polygons,state);
   let i=lamp?closest(p,[...occupied.keys()].map(j=>[j,board.xy(polygons[j].p)])):
    closest(p,D.knots({...state,curvePoints:currentPoints()}).map(([t,u],j)=>[j,board.xt(t,u)]));
   const target=cellAt(e);
   if(lamp&&i===-1&&occupied.has(target))i=target;
   if(!lamp&&i!==-1)selected=i>0&&i<=currentPoints().length?i-1:-1;
   gesture={i,p,moved:false,target,id:e.pointerId};
   svg.setPointerCapture(e.pointerId);svg.focus({preventScroll:true});
   if(!lamp)paint();
  });
  svg.addEventListener('pointermove',e=>{
   if(!gesture||gesture.id!==e.pointerId)return;
   const p=position(e),{i}=gesture;
   if(Math.hypot(p.x-gesture.p.x,p.y-gesture.p.y)>3)gesture.moved=true;
   if(!gesture.moved)return;
   if(i<0){if(scale>1){scroll.scrollLeft-=e.movementX;scroll.scrollTop-=e.movementY;}return;}
   if(mode==='light')gesture.target=cellAt(e);
   else{
    const points=currentPoints().slice();
    draft={...state};
    if(i===0||i===points.length+1){
     const u=Math.max(-.96,Math.min(.96,p.u)),a=i===0?u:D.base(state,0),b=i===0?D.base(state,1):u;
     draft.lineOffset=Math.max(-.8,Math.min(.8,(a+b)/2));
     draft.lineTilt=Math.max(-.8,Math.min(.8,(b-a)/(2*(1-Math.abs(draft.lineOffset)))));
    }else{
     const lo=i===1?.012:points[i-2][0]+.011,hi=i===points.length?.988:points[i][0]-.011;
     points[i-1]=D.node(state,Math.max(lo,Math.min(hi,p.t)),p.u);
     draft.curvePoints=points;
    }
   }
   paint();
  });
  svg.addEventListener('pointerup',e=>{
   if(!gesture||gesture.id!==e.pointerId)return;
   const {i,moved,target}=gesture;gesture=null;
   if(mode==='light'){
    if(!moved){const dest=i>=0?i:target;if(dest>=0)place(dest);else{selected=-1;paint();}}
    else if(i>=0&&target>=0&&!D.lamps(polygons,state).has(target)){selected=-1;api.setLamps({bulbs:D.move(polygons,state,i,target)});}
    else paint();
   }else if(draft){
    const {curvePoints,lineOffset,lineTilt}=draft;draft=null;
    api.setState({curvePoints,lineOffset,lineTilt,markers:true});
   }else paint();
  });
  svg.addEventListener('pointercancel',()=>{gesture=null;draft=null;paint();});
  svg.addEventListener('dblclick',e=>{
   if(mode!=='curve')return;
   const p=position(e);if(p.t>0&&p.t<1&&Math.abs(p.u)<=1)addPoint(p.t,p.u);
  });
  window.addEventListener('keydown',e=>{
   if(!mode||e.target.matches('input, textarea, select'))return;
   if(e.key==='Escape'){e.preventDefault();e.stopImmediatePropagation();close();}
   else if(e.key==='Delete'||e.key==='Backspace'){e.preventDefault();erase();}
  },true);
  window.addEventListener('ceiling:updated',refresh);
  window.addEventListener('ceiling:reset',close);
  new ResizeObserver(paint).observe(scroll);
  const tabFor=element=>document.getElementById(element.closest('[role=tabpanel]').getAttribute('aria-labelledby'));
  const checkTab=()=>{if(mode&&(mode==='light'?light:curve).closest('[role=tabpanel]').hidden)close();};
  for(const section of [curve,light]){
   const tab=section.closest('[role=tabpanel]');
   if(tab)new MutationObserver(checkTab).observe(tab,{attributes:true,attributeFilter:['hidden']});
  }
  refresh();
  if(location.hash==='#lamps'||location.hash==='#curve')requestAnimationFrame(()=>requestAnimationFrame(()=>{
   const withLamps=location.hash==='#lamps';
   tabFor(withLamps?light:curve)?.click();inside();
   if(withLamps)lamps();else open('curve');
  }));
 }
 if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',init,{once:true});else init();
})();
