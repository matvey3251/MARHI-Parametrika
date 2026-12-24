(function(){
 'use strict';
 const S=Suspension,$=id=>document.getElementById(id);
 const params=new URLSearchParams(location.search);
 const K=FormaKit,def=K.example();
 const data=location.hash?K.read(location.hash):def;
 const node=params.get('node')||'T1';
 if(!data||!/^T[1-9][0-9]?$/.test(node)||Number(node.slice(1))>data.ends.length){$('sheet').hidden=true;$('error').hidden=false;return;}
 const kit=data.take?.k||K.clean(),direct=!!data.route,steel=!!data.route?.traverse;
 if(steel){
  document.querySelector('[data-view=terminal]').textContent='У траверсы · 3D';
  document.querySelector('[data-view=top]').textContent='Профиль';
  document.querySelector('[data-view=rail]').textContent='Трасса';
 }else if(direct){document.querySelector('[data-view=terminal]').textContent='У перекрытия · 3D';document.querySelector('[data-view=top]').textContent='Пластина';document.querySelector('[data-view=rail]').textContent='Трасса';}
 const nodes=S.nodes(data),r=data.r,figure=$('figure'),buttons=[...document.querySelectorAll('#views button')];
 const num=(n,d=1)=>Number(n.toFixed(d)).toLocaleString('ru-RU',{maximumFractionDigits:d,useGrouping:false}).replace('-','−');
 const mm=v=>num(v*1000),dim=v=>mm(v)+' мм';
 let id=+node.slice(1)-1,part=buttons.some(b=>b.dataset.view===params.get('view'))?params.get('view'):'top';
 let exploded=params.get('spread')==='1',yaw,pitch,zoom,drag;
 const base='ceiling-'+(data.recess?'recesses-down':'original')+'.html#mounts';
 $('back').href=base;
 $('model').textContent=(data.recess?'Ниши':'Выступы')+'  /  '+(location.hash?'Из проекта':'Базовая модель');
 const L=(i,v=part)=>S.href(i,data,v).replace('#',exploded?'&spread=1&rev=steel1#':'&rev=steel1#');
 K.options.forEach((o,i)=>{
  const button=document.createElement('button');button.textContent=o.short;button.title=o.name;
  button.onclick=()=>{if(data.points){data.points[id][2]=i;nodes[id].type=i;}else kit.type=i;part='hardware';update();};
  $('variants').append(button);
 });
 const slots=nodes.map((_,i)=>{
  const a=document.createElement('a');a.textContent='T'+(i+1);a.title='Подвес T'+(i+1);$('positions').append(a);
  a.onclick=e=>{if(e.ctrlKey||e.shiftKey||e.metaKey||e.altKey)return;e.preventDefault();id=i;update();};
  return a;
 });
 function details(){
  if(data.points)kit.type=data.points[id][2];
  const p=nodes[id],t='T'+(id+1),height=r.height;
  document.title='FORMA · Подвес '+t+' · '+(data.recess?'Ниши':'Выступы');
  $('code').textContent=t;
  const result=data.take?K.run(data):null,v=result?.sol?.rows[id],o=K.options[kit.type];
  [...$('variants').children].forEach((a,i)=>a.setAttribute('aria-pressed',String(i===kit.type)));
  $('effort').innerHTML=v?'<b>'+num(v.t,2)+' Н · '+t+'</b>V '+num(v.v,2)+' Н &nbsp; H '+num(v.h,2)+' Н · '+num(v.angle)+'°<br>Диапазон по статике '+num(v.tMin,2)+' — '+num(v.tMax,2)+' Н<br>'+(kit.material==='pla'?'PLA':'Бумага')+' · '+num(result.base.mass,2)+' кг · тросов '+nodes.length+'<em>'+(result.base.valid?'':('Условно, нужна боковая связь '+num(Math.hypot(...result.sol.reaction),3)+' Н. '))+'Прочность не подтверждена.</em>':result?result.base.reason:'Для расчёта откройте узел из модели потолка.';
  const row=steel&&result&&K.traverseLoads(result).find(r=>r.id===p.station);
  if(row)$('effort').insertAdjacentHTML('beforeend','<em>Добавка на ТР‑'+row.id+' ≈ '+num(row.force,1)+' Н от '+row.pins.map(i=>'T'+(i+1)).join(', ')+'. С весом тросов, без верхней фурнитуры и существующей трассы. Один вариант равновесия.</em>');
  else if(direct&&v)$('effort').insertAdjacentHTML('beforeend','<em>Натяжение у рамы. Усилия в анкерах не определены.</em>');
  $('purchase').hidden=!data.take;
  $('purchase').href='estimate.html#'+S.href(id,data).split('#')[1];
  $('option').innerHTML='<b>Нижний узел · '+o.name+'</b><p>+ '+o.plus+'</p><p>− '+o.minus+'</p><a rel="noopener" href="'+o.source+'">Аналог конструкции ↗</a><p>Условная геометрия, угол в плоскости тяги. Посадки и отверстия нужно сверить. Смена варианта здесь влияет только на эту страницу и смету из неё.</p>';
  const q=data.route,zone=direct?Corridor.layout(r,q):null;
  const newViews=direct?{
   terminal:['Независимый верхний узел','Обушок на опорной пластине и D-скоба с коушем. Пластина показана на поверхности основания. Крепёж условный, без изображения скрытой заделки. Лотки не принимают вес потолка.',
    [['Пластина · эскиз','120 × 90 × 8 мм'],['Позиции крепежа','4 · условно'],['Тип анкера','Не определён'],['Основание','Требует обследования'],['Отметка пластины',dim(p.upper[1])]]],
   top:['Примыкание к основанию','Видимая граница сверху обозначает плоскость перекрытия. Его материал, толщина, скрытые коммуникации и допустимость сверления по фотографии не установлены.',
    [['Высота помещения',dim(height)],['Пластина · эскиз','120 × 90 × 8 мм'],['Крепление','По проекту'],['Положение',p.blocked?'Конфликт':p.upper[0]<q.offset?'Слева от трассы':'Справа от трассы']]],
   full:['От перекрытия до рамы','Верхняя и нижняя точки расположены на одной вертикали. Указана осевая длина без припусков на заделку и без вычета длины узлов.',
    [['Перепад от основания',dim(height-p.lower[1])],['Длина по оси',dim(p.length)],['Угол от вертикали',num(p.angle)+'°'],['Тип опоры','Независимая']]],
   rail:['Лотки и светильник','Условный поперечный фрагмент существующей трассы по фотографии. Положение траверсы показано схематично. Ни один новый подвес не опирается на неё. Обмеры задаются в разделе «Подвесы».',
    [['Лотки','2 × '+dim(q.tray)],['Промежуток',dim(q.gap)],['Низ светильника',dim(zone.low)],['Просвет до рамы и ячеек',dim(Corridor.clearance(data))],['Запас для доступа',dim(q.margin)],['Отвод от торца',q.branch?dim(q.branch):'Нет']]],
   edge:['Ось на раме','Отметки учитывают высоту поперечин и подставок. Крепление на нижнем профиле показано в разделе «У рамы · 3D».',
    [['Отметка узла',dim(p.lower[1])],['Длина по оси',dim(p.length)],['Подставка',dim(data.rises?.[id]||0)]]]
  }:{};
  if(steel){
   const code=p.station?'ТР‑'+p.station:'Нет привязки';
   const info=[['Траверса',code],['Ось Y',dim(p.upper[2])],['От оси трассы по X',dim(p.upper[0]-q.offset)],['Низ профиля',dim(p.upper[1])]];
   Object.assign(newViews,{
    terminal:['Верхний узел · '+code,'В эскизе обушок соединён с закладной гайкой внутри открытого С‑профиля. Трос через коуш и скобу передаёт усилие на поперечину под лотками. Форма профиля по фотографии не установлена.',
     [...info,['Сечение · гипотеза','42 × 33 мм'],['Паз снизу · гипотеза','18 мм']]],
    top:['Опора на траверсу','Показан условный фрагмент профиля с пазом вниз. Для закрытого профиля или иной ориентации этот узел неприменим.',info],
    full:['От траверсы до рамы','Верхняя точка привязана к нижней грани траверсы. Длина троса дана по оси между опорами до вычета арматуры и припусков на заделку.',
     [['Траверса',code],['Длина по оси',dim(p.length)],['Угол от вертикали',num(p.angle)+'°'],['Отметка рамы',dim(p.lower[1])]]],
    rail:['Поперечина под лотками','Две тяги удерживают траверсу. В центре расположен светильник. Показаны точки выбранной траверсы. Расположение тяг и шаг приняты для эскиза.',
     [['Траверса',code],['Шаг',dim(q.pitch)],['Лотки','2 × '+dim(q.tray)],['Промежуток',dim(q.gap)],['Просвет под светом',dim(Corridor.clearance(data))]]]
   });
  }
  const content=newViews[part]||{
   hardware:[o.name+' у рамы',''+(p.inner?'Подвес на внутренней поперечине. ':'')+'Усилие передаётся от петли троса на металлический обушок и несущую раму. Ячейки из бумаги или PLA не служат точками подвеса.',
    [['Трос с коушем','Ø4 мм'],['Пластина обушка','40 × 35 мм'],['Потайные винты','4 × М5 × 40'],['Шайбы и гайки','по 4 шт.'],['Профиль, мм','40 × 25 × '+num(kit.tube,2)],['Масса узла, оценка',num(kit.fittings[kit.type])+' г']]],
   terminal:['D-скоба под лотком','Общий верхний узел наклонного троса. Опрессованная петля через коуш и скобу соединена с обушком. Для крепления лотка к перекрытию нужен отдельный проект.',
    [['Профиль лотка','50 × 50 мм'],['Винты, эскиз','4 × М5 × 70'],['Шайбы и гайки','по 4 шт.'],['Скоба','6 мм'],['Угол от вертикали',num(p.angle)+'°']]],

   top:['Примыкание к перекрытию','Штриховка показывает зазор между плитой и поперечной балкой. В этой зоне нужно спроектировать крепление.',
    [['Низ плиты',dim(height)],['Зазор', '25 мм'],['Сечение балки','140 × 125 мм'],['Пластина под балкой','110 × 110 × 15 мм']]],
   full:['От плиты до контура','Показан один из двух подвесов на поперечной балке. Длина троса измерена по оси между точками модели, без припусков.',
    [['Перепад от плиты',dim(height-p.lower[1])],['Смещение троса в плане',dim(p.offset)],['Длина троса по оси',dim(p.length)],['Угол от вертикали',num(p.angle)+'°']]],
   rail:['Тяга и лоток','Пластина расположена над пересечением профилей. Начало наклонного троса задано на нижней плоскости лотка. Петлю и скобу можно рассмотреть на вкладке «У лотка · 3D».',
    [['Сечение тяги','22 × 22 мм'],['Тяга между пластинами',dim(height-.165-3.565)],['Нижняя пластина','80 × 90 × 15 мм'],['Профиль лотка','50 × 50 мм']]],
   edge:['Подвес у контура','Окружностью отмечена точка на кромке после всех перемещений. Здесь показана ось рамы. Подробный вид доступен на вкладке «У рамы · 3D».',
    [['Отметка кромки',dim(p.lower[1])],['Перепад от лотка',dim(p.rise)],['Длина троса по оси',dim(p.length)],['Угол от вертикали',num(p.angle)+'°']]]
  }[part];
  $('caption').textContent=content[0];$('description').textContent=content[1];
  $('values').innerHTML=content[2].map(([k,v])=>'<div><dt>'+k+'</dt><dd>'+v+'</dd></div>').join('');
  $('xyz').innerHTML=[[steel?'Верх профиля':direct?'Основание':'Плита',p.top],[steel?'Обушок':direct?'Пластина':'Лоток',p.upper],['Рама',p.lower]].map(([k,v])=>'<tr><th scope="row">'+k+'</th>'+[v[0],v[2],v[1]].map(n=>'<td>'+mm(n)+'</td>').join('')+'</tr>').join('');
  $('warning').textContent=(p.outside?'Ось за границей плиты. Измените длину комнаты. ':'')+'Анкеры, усиление стенок трубы и защита от отвинчивания требуют проекта. Проверьте натяжение, вырыв, смятие, пожарную безопасность и возможный отказ одного подвеса. Монтаж по эскизу недопустим.';
  if(direct&&p.blocked)$('description').textContent='Точка попала в зону коммуникаций. Показан только образец узла. Вернитесь в модель и сместите подвес.';
  if(direct)$('warning').textContent=(S.check(data)?S.check(data)+' ':'')+'Геометрия лотков и верхнего крепления условна. Анкеры, основание, устойчивость и страховку должен проверить конструктор. Монтаж по эскизу недопустим.';
  if(steel){
   $('warning').textContent=(S.check(data)||'')+' Нужны обмеры, подтверждение допустимой точечной нагрузки, проверка траверс, тяг, анкеров и основания с учётом кабелей. Монтаж по эскизу недопустим.';
   if(p.blocked)$('description').textContent='Подвес вне свободной части траверсы. Показан образец без привязки к конструкции.';
  }
  slots.forEach((a,i)=>{a.href=L(i);a.setAttribute('aria-current',String(i===id));});
  buttons.forEach(b=>b.setAttribute('aria-pressed',String(part===b.dataset.view)));
  $('explode').hidden=part==='edge';
  $('explode').textContent=exploded?'Собрать детали':'Разнести детали';
  $('explode').setAttribute('aria-pressed',String(exploded));
  $('copied').textContent='';$('url').hidden=true;
 }
 const add=(a,b)=>a.map((v,i)=>v+b[i]),sub=(a,b)=>a.map((v,i)=>v-b[i]),mul=(a,n)=>a.map(v=>v*n),dot=(a,b)=>a.reduce((s,v,i)=>s+v*b[i],0);
 const mid=(a,b)=>mul(add(a,b),.5);
 const palettes={
  slab:['#acb8c5','#c6d0dc','#a2b1c2','#e1e8ed','#bac7d6','#d7dfe7'],
  beam:['#48617f','#7191b0','#435b79','#9ab0cb','#617d9d','#829ebc'],
  metal:['#6d87a5','#92aac1','#4d698c','#d2e0eb','#93a8c0','#b1c6d9'],
  rod:['#354f75','#6688ae','#35517a','#b0c6d8','#486992','#7e9fc1'],
  joint:Array(6).fill('url(#hatch)')
 };
 function geometry(){
  const n=nodes[id],h=r.height,[x,,z]=n.top,boxes=[],labels=[],lines=[],rings=[],fit=[];
  const sep=exploded&&part!=='edge'?(part==='full'?.085:.055):0;
  const shifts={tray:0,side:0,rim:0,trim:0,strut:0,body:0,led:0,hanger:0,plate:0,fix:-1,eye:-2,slab:3,joint:2,beam:1,head:0,rod:-1,foot:-2,rail:-3,wire:-4};
  const shift=(point,key)=>add(point,[0,sep*shifts[key],0]);
  const label=(title,p,side='l',hot=false)=>labels.push({title,p,side,hot});
  function box(key,lo,hi,palette){
   const b={key,lo:shift(lo,key),hi:shift(hi,key)};b.faces=S.box(b);b.palette=palettes[palette]||palettes.metal;
   boxes.push(b);fit.push(...b.faces.flatMap(f=>f.v));return mid(b.lo,b.hi);
  }
  function line(a,b,style){lines.push({a,b,style});fit.push(a,b);}
  if(steel&&part!=='edge'){
   const q=data.route,a=Corridor.layout(r,q),y=n.upper[1],top=part==='top',full=part==='full';
   const code=n.station?'ТР‑'+n.station:'Траверса';
   palettes.led=Array(6).fill('#fff3bc');
   if(!top)box('slab',[a.x-a.half-.09,h,z-.14],[a.x+a.half+.09,h+.04,z+.14],'slab');
   for(const b of Corridor.boxes(r,q)){
    if(top&&b.key!=='strut'||b.key==='side')continue;
    const lo=b.lo.slice(),hi=b.hi.slice();
    if(top){lo[0]=Math.max(x-.11,lo[0]);hi[0]=Math.min(x+.11,hi[0]);}
    lo[2]=Math.max(z-.123,lo[2]);hi[2]=Math.min(z+.123,hi[2]);
    if(hi[0]>lo[0]&&hi[2]>lo[2])box(b.key,lo,hi,b.key==='led'?'led':b.key==='strut'||b.key==='body'?'rod':'metal');
   }
   if(!fit.length)fit.push(n.upper,n.top);
   if(!top){
    label('Лотки × 2',[a.x-a.half+.04,a.low+.1,z+.11],'l');
    label('Светильник',[a.x,a.low,z+.115],'l',true);
    label('Тяга',[a.x+a.half+.017,(y+h)/2,z],'r');
   }
   label(code,[top?x-.045:a.x+a.half,y+.014,z+.021],top?'l':'r');
   const pins=part==='rail'?nodes.filter(p=>p.station===n.station):[n];
   for(const pin of pins){
    if(pin.blocked)continue;
    const u=pin.upper[0];
    const insert=box('fix',[u-.0105,y+.003,z-.017],[u+.0105,y+.012,z+.017],'beam');
    if(top)label('Закладная гайка',insert,'r',true);
    box('eye',[u-.004,y-.003,z-.004],[u+.004,y+.016,z+.004],'rod');
    box('eye',[u-.018,y-.003,z-.018],[u+.018,y,z+.018],'metal');
    for(const i of [-.01,.01])box('eye',[u+i-.003,y-.023,z-.003],[u+i+.003,y-.003,z+.003],'rod');
    const eye=box('eye',[u-.013,y-.026,z-.003],[u+.013,y-.020,z+.003],'rod');
    if(top)label('Обушок',eye,'l');
    else{
     const end=shift(full?pin.lower:[u,y-.16,z],'wire');
     line(eye,end,'rope');rings.push(end);
     label('Подвес T'+(pin.id+1),mid(eye,end),u<a.x?'l':'r',pin===n);
     if(full){
      line(add(end,[-.09,0,0]),add(end,[.09,0,0]),'edge');
      label('Рама',end,u<a.x?'r':'l');
     }
    }
    if(sep)lines.push({a:pin.top,b:eye,style:'axis'});
   }
   return {boxes,labels,lines,rings,fit};
  }
  if(direct&&part!=='edge'){
   const context=part==='rail',full=part==='full',top=part==='top';
   const q=data.route,a=Corridor.layout(r,q);
   if(context){
    const l=Math.min(a.x-a.half-.12,x-.14),u=Math.max(a.x+a.half+.12,x+.14);
    box('slab',[l,h,z-.14],[u,h+.063,z+.14],'slab');
    const parts=Corridor.boxes(r,q),station=parts.find(b=>b.key==='strut');
    const center=(station.lo[2]+station.hi[2])/2;
    palettes.led=Array(6).fill('#fff3bc');
    for(const b of parts){
     if(b.key==='side')continue;
     const lo=b.lo.slice(),hi=b.hi.slice();
     lo[2]=z+Math.max(-.12,lo[2]-center);hi[2]=z+Math.min(.12,hi[2]-center);
     if(hi[2]>lo[2])box(b.key,lo,hi,b.key==='led'?'led':b.key==='strut'||b.key==='body'?'rod':'metal');
    }
    label('Лотки × 2',[a.x-a.half+.04,a.low+.1,z+.11],'l');
    label('Светильник',[a.x,a.low,z+.115],'l',true);
    label('Траверса',[a.x+a.half,a.low+.075,z],'r');
   }else{
    const extent=full?.18:.112;
    box('slab',[x-extent,h,z-.085],[x+extent,h+(full?.064:.024),z+.085],'slab');
    label('Основание',[x-.07,h,z+.078],'l');
   }
   if(!n.blocked){
    box('plate',[x-.06,h-.008,z-.045],[x+.06,h,z+.045],'beam');
    label('Пластина',[x+.053,h-.006,z+.044],'r',true);
    for(const i of [-.04,.04])for(const j of [-.026,.026])box('fix',[x+i-.008,h-.020,z+j-.008],[x+i+.008,h-.008,z+j+.008],'rod');
    if(top)label('Крепёж · эскиз',shift([x-.04,h-.017,z+.026],'fix'),'l',true);
    const eye=shift([x,h-.032,z],'eye');
    for(const i of [-.01,.01])box('eye',[x+i-.003,h-.029,z-.003],[x+i+.003,h-.008,z+.003],'rod');
    box('eye',[x-.013,h-.033,z-.003],[x+.013,h-.027,z+.003],'rod');
    if(top)label('Обушок',eye,'r');
    if(!top){
     const b=shift(n.lower,'wire');
     line(eye,b,'rope');rings.push(b);label('Подвес T'+(id+1),mid(eye,b),x<a.x?'l':'r',true);
     line(add(b,[-.073,0,0]),add(b,[.073,0,0]),'edge');
     label('Рама',b,x<a.x?'r':'l');
    }
    if(sep)lines.push({a:shift(n.top,'slab'),b:eye,style:'axis'});
   }else label('Зона трассы',n.top,'r',true);
   return {boxes,labels,lines,rings,fit};
  }
  const parts=S.parts(data).filter(b=>b.key!=='rail'&&(b.id===id||(b.key==='beam'&&Math.abs((b.lo[2]+b.hi[2])/2-z)<.00001)));
  const top=part==='top',rail=part==='rail',full=part==='full',edge=part==='edge';
  if(top||full){
   if(!n.outside){
    const c=box('slab',[x-.24,h,Math.max(-r.length/2,z-.16)],[x+.24,h+.16,Math.min(r.length/2,z+.16)],'slab');
    label('Перекрытие',c,'l');
   }
  }
  for(const p of parts){
   const {key,lo,hi}=p;
   if(!full&&((top&&key==='foot')||(rail&&!['foot','rod'].includes(key))||edge))continue;
   if(key==='beam'){lo[0]=x-.32;hi[0]=x+.32;}
   if(key==='rod'){
    lo[1]=Math.max(3.565,top?h-.33:3.565);
    if(rail)hi[1]=Math.min(h-.165,3.755);
   }
   const c=box(key,lo,hi,key);
   if(key==='joint'){
    // Anchor the callout on the facing surface of the hatched zone.
    const u=Math.sin(yaw),v=Math.cos(yaw),k=.055/Math.max(Math.abs(u),Math.abs(v));
    label('Зазор 25 мм',add(c,[u*k,0,v*k]),'r',true);
   }
   if(key==='beam')label('Балка',add(c,[-.17,0,0]),'l');
   if(key==='head'&&top)label('Пластина',c,'r');
   if(key==='rod')label('Тяга',c,'l');
   if(key==='foot'&&rail)label('Пластина',c,'r');
  }
  const along=sub(n.lower,n.upper);
  if((full||rail)&&!S.standard(data)){box('rail',[x-.025,3.5,z-.115],[x+.025,3.55,z+.115],'beam');label('Профиль',shift([x,3.525,z+.09],'rail'),'r');}
  else if(full||rail){
   const z0=Math.max(-data.span/2-.2,z-.21),z1=Math.min(data.span/2+.2,z+.21);
   const lo=x-.22,hi=x+.22;
   // Split the crossing into non-overlapping solids at the same elevation.
   box('rail',[x-.025,3.5,z0],[x+.025,3.55,z1],'beam');
   box('rail',[lo,3.5,z-.025],[x-.025,3.55,z+.025],'beam');
   box('rail',[x+.025,3.5,z-.025],[hi,3.55,z+.025],'beam');
   label('Лоток',shift([x,3.525,z+.13],'rail'),'r');
  }
  if(!top){
   const len=n.length;
   const a=shift(edge?sub(n.lower,mul(along,Math.min(1,.32/len))):n.upper,'wire');
   const b=shift(rail?add(n.upper,mul(along,Math.min(1,.23/len))):n.lower,'wire');
   line(a,b,'rope');
   if(!edge){rings.push(a);if(rail)label('Начало троса',a,'l',true);}
   if(!rail){
    const [c,d]=n.axis;
    const trim=p=>add(b,mul(sub(p,n.lower),Math.min(1,.245/(Math.hypot(...sub(p,n.lower))||1))));
    const start=trim(c),end=trim(d);
    line(start,end,'edge');rings.push(b);
    label(edge?'Узел на раме':'Контур',b,'r',true);
    if(edge)label('Ось рамы',start,'l');
   }
   label('Трос',mid(a,b),'l');
  }
  if(sep){
   const a=top||full?[x,h+3*sep,z]:[x,3.7-sep,z];
   const b=top?[x,h-.33-sep,z]:[x,3.5-4*sep,z];
   lines.push({a,b,style:'axis'});
  }
  return {boxes,labels,lines,rings,fit};
 }
 function paint(){
  const w=figure.clientWidth,h=figure.clientHeight;
  if(w<20||h<20)return;
  const metal=$('metal');
  metal.hidden=part!=='hardware'&&part!=='terminal';
  if(!metal.hidden){
   if(FormaMetal.paint(metal,figure,nodes[id],kit,part==='terminal',exploded,yaw,pitch,zoom)!==false)return;
   metal.hidden=true;
   figure.setAttribute('viewBox','0 0 '+w+' '+h);
   figure.innerHTML='<text x="50%" y="50%" text-anchor="middle" fill="var(--ink)">WebGL недоступен. Выберите «Весь подвес».</text>';return;
  }
  const {boxes,labels,lines,rings,fit}=geometry();
  const sy=Math.sin(yaw),cy=Math.cos(yaw),sp=Math.sin(pitch),cp=Math.cos(pitch);
  const towards=[sy*cp,sp,cy*cp],right=[cy,0,-sy],down=[sy*sp,-cp,cy*sp];
  const raw=p=>[dot(p,right),dot(p,down)];
  const range=a=>[Math.min(...a),Math.max(...a)];
  const xy=fit.map(raw),[xmin,xmax]=range(xy.map(v=>v[0])),[ymin,ymax]=range(xy.map(v=>v[1]));
  const small=w<600,font=w<410?10:small?11:13,margin=Math.min(w*.26,small?91:157);
  const scale=zoom*Math.min((w-2*margin)/Math.max(xmax-xmin,.045),(h-(small?54:92))/Math.max(ymax-ymin,.045));
  const project=p=>[w/2+(dot(p,right)-(xmax+xmin)/2)*scale,h/2+(dot(p,down)-(ymax+ymin)/2)*scale];
  const coord=p=>p.map(x=>+x.toFixed(2)).join(',');
  const svg=['<defs><pattern id="hatch" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(35)"><rect width="7" height="7" fill="#ffdfae"/><path d="M0 0V7" stroke="#ba6219" stroke-width="2.6"/></pattern></defs>'];
  function path(a,b,style){svg.push('<path d="M'+coord(project(a))+' L'+coord(project(b))+'" fill="none" '+style+'/>');}
  const strokes=()=>{
   for(const {a,b,style} of lines){
    if(style==='axis')continue;
    const edge=style==='edge',width=Math.max(2.4,Math.min(10,scale*.004));
    path(a,b,'stroke-linecap="round" stroke="'+(edge?'#5279aa':'#354c6a')+'" stroke-width="'+(edge?4:width)+'"');
    if(!edge)path(a,b,'stroke="#aabed2" stroke-width="'+(width*.36)+'"');
   }
   for(const p of rings){
    const [x,y]=project(p);
    svg.push('<circle cx="'+x+'" cy="'+y+'" r="7" fill="#fff3e1" stroke="#b75b16" stroke-width="2"/><circle cx="'+x+'" cy="'+y+'" r="3" fill="#b75b16"/>');
   }
  };
  if(sp>=0)strokes();
  // Vertically disjoint parts are drawn bottom-to-top when looking down.
  boxes.sort((a,b)=>a.key===b.key?dot(sub(mid(a.lo,a.hi),mid(b.lo,b.hi)),towards):(a.lo[1]+a.hi[1]-b.lo[1]-b.hi[1])*(sp<0?-1:1));
  for(const box of boxes){
   for(const [i,f] of box.faces.entries()){
    if(towards[[2,1,0][i>>1]]*(i%2?1:-1)<1e-8)continue;
    svg.push('<polygon points="'+f.v.map(v=>coord(project(v))).join(' ')+'" fill="'+box.palette[i]+'" stroke="'+(box.key==='joint'?'#bb6a23':'#2f496a')+'" stroke-width=".85" stroke-linejoin="round"/>');
   }
  }
  if(sp<0)strokes();
  for(const l of lines)if(l.style==='axis')path(l.a,l.b,'class="axis"');
  for(const side of ['l','r']){
   const left=side==='l',offset=small?8:26;
   const callouts=labels.filter(l=>l.side===side).map(l=>({...l,pt:project(l.p)})).filter(({pt:[x,y]})=>x>=0&&x<=w&&y>=0&&y<=h).sort((a,b)=>a.pt[1]-b.pt[1]);
   let last=-20;
   for(const [i,l] of callouts.entries()){
    const step=font+14;
    const [x,y]=l.pt;
    let yy=Math.min(h-15-(callouts.length-i-1)*step,Math.max(14,last+step,y));
    last=yy;
    const tx=left?offset:w-offset,anchor=left?'start':'end',stub=left?margin-6:w-margin+6;
    const hot=l.hot?'#c16b25':'var(--wire)';
    svg.push('<path class="leader" d="M'+coord([x,y])+' L'+coord([stub,yy])+' H'+tx+'" style="stroke:'+hot+'"/>'+
     '<circle cx="'+x+'" cy="'+y+'" r="3.3" stroke="white" fill="'+hot+'"/>'+
     '<text class="callout" x="'+tx+'" y="'+(yy-6)+'" text-anchor="'+anchor+'" font-size="'+font+'">'+l.title+'</text>');
   }
  }
  figure.setAttribute('viewBox','0 0 '+w+' '+h);
  figure.innerHTML=svg.join('');
 }
 function reset(){
  const a=nodes[id],dx=a.lower[0]-a.upper[0],dz=a.lower[2]-a.upper[2];
  yaw=part==='full'?(Math.atan2(-dz,dx)+(id%2?-.4:.4)):part==='edge'?(id%2?-.77:.77):-.64;
  pitch=part==='top'?-.19:part==='full'?.16:part==='edge'?.47:.36;
  if(part==='hardware'||part==='terminal'){yaw=(id%2?-1:1)*.52;pitch=part==='hardware'?.28:-.24;}
  if(direct&&['full','rail','top'].includes(part)){yaw=part==='rail'?-.24:-.55;pitch=part==='rail'?-.13:-.39;}
  zoom=1;paint();
 }
 function update(){
  history.replaceState(null,'',L(id));details();reset();
 }
 function changeZoom(factor){zoom=Math.min(6,Math.max(.5,zoom*factor));paint();}
 function orbit(x,y){yaw+=x;pitch=Math.max(-Math.PI/2,Math.min(Math.PI/2,pitch+y));paint();}
 for(const b of buttons)b.onclick=()=>{part=b.dataset.view;update();};
 $('explode').onclick=()=>{exploded=!exploded;history.replaceState(null,'',L(id));details();paint();};
 $('home').onclick=reset;$('out').onclick=()=>changeZoom(.8);$('in').onclick=()=>changeZoom(1.25);
 $('copy').onclick=async()=>{
  try{await navigator.clipboard.writeText(location.href);$('copied').textContent='Ссылка скопирована';}
  catch{const input=$('url');input.hidden=false;input.value=location.href;input.select();$('copied').textContent='Скопируйте выделенную ссылку';}
 };
 figure.addEventListener('pointerdown',e=>{
  if(drag||e.button!==0)return;
  figure.setPointerCapture(e.pointerId);drag={id:e.pointerId,x:e.clientX,y:e.clientY};
 });
 figure.addEventListener('pointermove',e=>{
  if(drag?.id!==e.pointerId)return;
  const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.x=e.clientX;drag.y=e.clientY;orbit(-dx*.009,dy*.009);
 });
 figure.onlostpointercapture=figure.onpointerup=figure.onpointercancel=e=>{if(drag?.id===e.pointerId)drag=null;};
 figure.onwheel=e=>{e.preventDefault();changeZoom(e.deltaY<0?1.12:1/1.12);};
 figure.onkeydown=e=>{
  const action={ArrowLeft:()=>orbit(-.15,0),ArrowRight:()=>orbit(.15,0),ArrowUp:()=>orbit(0,.15),ArrowDown:()=>orbit(0,-.15),Home:reset,'+':()=>changeZoom(1.25),'=':()=>changeZoom(1.25),'-':()=>changeZoom(.8)}[e.key];if(typeof action==='function'){e.preventDefault();action();}
 };
 details();reset();new ResizeObserver(paint).observe(figure);
})();
