function installRigging(wrap,overlay,groups){
 'use strict';
 const K=FormaKit,S=Suspension,f=K.fmt,api=CeilingStudio;
 function el(tag,cls,html=''){const e=document.createElement(tag);e.className=cls;e.innerHTML=html;return e;}
 const pick='<div class="kit-split"><button type="button" data-material="pla">PLA · 3D</button><button type="button" data-material="paper">Бумага</button></div>'+
 '<div class="kit-colors">'+['#f4f3ef','#dac4a6','#a85a40','#779890','#415879','#272c35'].map(c=>'<button type="button" aria-label="Цвет '+c+'" data-color="'+c+'" style="background:'+c+'"></button>').join('')+'<label title="Свой цвет"><input type="color" aria-label="Свой цвет"><span></span></label></div>';
 const form=el('section','kit-box kit-form','<h3>Материал ячеек</h3>'+pick);
 document.getElementById('geometry').before(form);
 const box=el('section','kit-box','<h3>Материал и цвет</h3>'+pick+
 '<h3>Связь троса с рамой</h3><div class="kit-split">'+K.options.map((o,i)=>'<button type="button" data-type="'+i+'">'+o.short+'</button>').join('')+'</div>'+
 '<div class="kit-why"></div><div class="kit-actions"><a target="_blank" rel="noopener">Узел 3D ↗</a><a target="_blank" rel="noopener">Смета ↗</a></div>'+
 '<div class="kit-weight"></div><div class="kit-status" role="status"></div>'+
 '<details><summary>Нагрузки по точкам</summary><div class="kit-loads"></div></details>'+
 '<details><summary>Масса и параметры</summary><div class="kit-mass"></div><div class="kit-fields"></div></details>'+
 '<details><summary>Как устроен расчёт</summary><div class="kit-method">Грани ячеек разбиты на треугольники. Вес приложен в центрах их площадей, включая скрытые для просмотра вставки. PLA считается как сплошной слой по нормали, бумага по граммажу. Это оценка без припусков, клея и поддержек. Толщина расчёта не меняет STL. Решётка ячеек, если включена, из PLA 1240 кг/м³.<p>По периметру принята полая труба 40 × 25 мм, алюминий 2700 кг/м³. Масса метра равна площади сечения, умноженной на плотность. Ячейки передают вес на раму. Трос не закреплён в бумаге или пластике. Вставки, обрешётку и стыки предстоит проверить отдельно.</p><p>Учитывается нижний узел и половина веса каждого троса. Массы фурнитуры и троса ориентировочные. По умолчанию светильники подвешены независимо. Укажите массу, если они опираются на кассету. Верхняя опора и вторая половина веса тросов в эту нагрузку не входят.</p><p>Жёсткая кассета, g = 9,80665 м/с². Суммы сил и моментов равны нулю, тросы работают только на растяжение. При нескольких решениях выбран минимум суммы квадратов натяжений. Диапазон каждой точки показан отдельно. Нужны данные о жёсткости и преднатяжении.</p><p>Q и M показаны по длине всей кассеты от торца по проекции на ось Y. Вес рамы сосредоточен в 40 точках каждой стороны. Это суммарные внутренние усилия на срезе. Для расчёта отдельных профилей требуются жёсткости и схема связей.</p><p>Перед монтажом в общественном здании нужны обследование основания, расчёт верхней опоры, анкеров и стыков, проверка прогиба, устойчивости, возможного отказа троса и пожарных характеристик. По этому эскизу монтировать нельзя.</p><a target="_blank" rel="noopener" href="https://prusament.com/wp-content/uploads/2022/10/PLA_Prusament_TDS_2021_10_EN.pdf#page=2">Плотность PLA ↗</a> · <a target="_blank" rel="noopener" href="https://www.talurit.com/p/ferrules-fittings/t-ferrule-aluminium-turnback/">Опрессовка ↗</a> · <a target="_blank" rel="noopener" href="https://www.consultant.ru/document/cons_doc_LAW_78699/5b8bc18662bfe8fdffa8fbd3e5e97e42d81b2c73/">ФЗ-123, ст. 134 ↗</a></div></details>');
 wrap.before(box);
 const get=cls=>box.querySelector('.kit-'+cls),actions=get('actions').children;
 const fields=[['wall','Сплошной слой PLA, мм',.1,8],['density','Плотность PLA, кг/м³',500,2500],['gsm','Бумага, г/м²',40,1200],['tube','Стенка трубы, мм',.5,6],['wire','Масса троса, г/м',0,500],['fittings','Нижний узел, г/шт.',0,3000],['lamp','Один светильник, г',0,5000],['extra','Доп. масса, кг',0,500],['limit','Допуск цепи, Н',0,50000]];
 get('fields').innerHTML=fields.map(([name,title,min,max])=>'<label>'+title+'<input type="number" step="any" min="'+min+'" max="'+max+'" data-field="'+name+'"></label>').join('')+
 '<small>Допуск 0 — паспортная рабочая нагрузка неизвестна. Укажите допуск самого слабого элемента для фактического направления тяги. Добавочная масса распределена равномерно.</small><label>Равномерный вес обшивки<input type="checkbox" data-field="uniform"></label>';
 const set=(key,v)=>api.setKit({...state.kit,[key]:v});
 for(const node of [box,form]){
  node.addEventListener('click',e=>{const a=e.target.dataset;if(a.material)set('material',a.material);if(a.type)set('type',+a.type);if(a.color)set('color',a.color);});
  node.querySelector('[type=color]').oninput=e=>set('color',e.target.value);
 }
 get('fields').onchange=e=>{
  const name=e.target.dataset.field;
  if(name==='uniform')return set(name,e.target.checked);
  const old=state.kit[name],v=e.target.valueAsNumber;
  if(!Number.isFinite(v)||!e.target.validity.valid){e.target.value=Array.isArray(old)?old[state.kit.type]:old;return;}
  if(name==='fittings'){const a=old.slice();a[state.kit.type]=v;set(name,a);}else set(name,v);
 };
 const ribbons=document.createElementNS('http://www.w3.org/2000/svg','svg');
 ribbons.setAttribute('class','kit-ribbons');ribbons.setAttribute('aria-hidden','true');overlay.before(ribbons);
 const dock=el('div','kit-dock','<div class="kit-heading"><div>'+['N','Q','M'].map((l,i)=>'<button type="button" data-plot="'+i+'">'+l+'</button>').join('')+'</div><strong></strong><span></span><button type="button" title="Свернуть или развернуть график" aria-label="Свернуть или развернуть график">−</button></div><div class="kit-graph"></div><div class="kit-note"></div>');
 stage.append(dock);
 let plot,cursor,plan,model,diagram,source,sig,samples,fsig,mode=0,compact=false,previous='';
 for(const ev of ['pointerdown','wheel','dblclick','click'])dock.addEventListener(ev,e=>e.stopPropagation());
 dock.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{if(i===3)compact=!compact;else{mode=i;compact=false;}previous='';draw();});
 function inset(){return compact?66:H<360?103:144;}
 function update(d){
  const k=K.clean(state.kit),key=S.encode(d)+JSON.stringify([state.frame,state.frameThickness,state.selective,state.bulbs,state.edit]);
  if(source!==faces||fsig!==key){
   source=faces;fsig=key;sig=null;
   const warp=p=>CeilingEdit.warp(p,state);
   const lamps=state.selective?Array.from(CeilingEdit.design.lamps(polygons,state).keys(),i=>{const [x,z]=polygons[i].p;return {p:warp([x,surfaceY(x,z),z]),q:1};}):[];
   samples={faces:K.surface(faces,warp),grid:state.frame?K.surface(polygons.flatMap(c=>CellLayout.frameTop(c,surfaceY,state)),warp):[],lamps};
  }
  const current=JSON.stringify(k);
  if(current===sig){d.take=model.areas;return;}
  d.take=K.take(samples,k,state.frameThickness);model=K.run(d,samples);plan=d.corners;cursor=null;plot=null;
  sig=current;diagram=K.diagrams(model);previous='';
  const {sol,base,totals:t,required}=model,o=K.options[k.type];
  for(const node of [box,form]){
   for(const b of node.querySelectorAll('button')){const key=Object.keys(b.dataset)[0];b.setAttribute('aria-pressed',String(b.dataset[key]===String(k[key])));}
   node.querySelector('input[type=color]').value=k.color;node.querySelector('.kit-colors span').textContent=k.color.toUpperCase();
  }
  for(const input of get('fields').querySelectorAll('input')){
   const key=input.dataset.field;
   input.parentNode.hidden=(key==='wall'||key==='density')&&k.material==='paper'||key==='gsm'&&k.material==='pla';
   if(key==='uniform')input.checked=k.uniform;else input.value=key==='fittings'?k.fittings[k.type]:k[key];
  }
  get('why').innerHTML='<div><b>+</b>'+o.plus+'</div><div><b>−</b>'+o.minus+'</div>';
  actions[0].href=S.href(0,d,'hardware');actions[1].href='estimate.html#'+actions[0].href.split('#')[1];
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
 // Draw the projection of the transverse cut and the signed action on the
 // closer perimeter edge. Bound the SVG size independently of cell count.
 function sectionPlot(){
  const corners=plan,project=p=>projection(S.fixed(p)),a=project(corners[0]),b=project(corners[1]);
  const start=a[2]<b[2]?0:1,end=3-start;
  const at=(i,j,z)=>{
   const p=corners[i],q=corners[j],u=(z-p[2])/(q[2]-p[2]||1);
   return p.map((v,k)=>v+u*(q[k]-v));
  };
  if(!plot||!diagram.length)return '';
  const {scale,peak,line,lo,hi}=plot;
  const shade=mode===1?'#096e94':'#80479a';
  const basePt=z=>at(start,end,z);
  const xz=pt=>{const p=basePt(pt[0]);p[1]+=.55*pt[mode]/scale;return project(p);};
  const u=project(basePt(lo)),v=project(basePt(hi));
  const xy=p=>p[0].toFixed(2)+' '+p[1].toFixed(2);
  if(u[2]<=camera.near||v[2]<=camera.near)return '';
  let svg='<path d="M'+xy(u)+' L'+xy(v)+'" stroke="#304462" stroke-dasharray="4 4" stroke-width="1.5"/>'+
    '<path d="M'+xy(u)+line.map(pt=>' L'+xy(xz(pt))).join('')+' L'+xy(v)+' Z" stroke="'+shade+'" stroke-width="2.1" fill="'+shade+'" fill-opacity=".29"/>';
  const p=cursor||peak,z=p[0],x=xz(p),q=project(basePt(z));
  const far=project(at(1-start,2+start,z));
  if(cursor)svg+='<path d="M'+xy(far)+' L'+xy(q)+' L'+xy(x)+'" stroke="#d77926" stroke-width="2" stroke-dasharray="6 3"/>';
  if(W>430){
   const tx=Math.max(68,Math.min(W-68,x[0])),ty=Math.max(50,Math.min(H-inset()-12,x[1]+(p[mode]>0?-22:24)));
   svg+='<path d="M'+xy(x)+' L'+tx+' '+ty+'" stroke="'+shade+'"/>'+
    '<rect x="'+(tx-62)+'" y="'+(ty-12)+'" rx="6" width="124" height="24" fill="'+shade+'"/>'+
    '<text x="'+tx+'" y="'+(ty+4)+'" fill="white" text-anchor="middle" font-size="12" font-weight="600">'+(mode===1?'Q  ':'M  ')+f(p[mode],2)+(mode===1?' Н':' Н·м')+'</text>';
  }
  return svg+'<circle cx="'+x[0]+'" cy="'+x[1]+'" r="4" fill="#db792b" stroke="white"/>';
 }
 function paint(show){
  dock.hidden=!show;ribbons.style.display=show?'block':'none';
  if(!show)return;
  const {sol,base,nodes,required}=model;
  const color=i=>!sol?'#65768f':sol.rows[i].t>=required-.001?'#bd571f':'#14789b';
  const w=Math.max(200,W-42),h=inset()-67;
  const signature=[W,H,mode,compact].join(':');
  if(signature!==previous){
   previous=signature;
   dock.style.height=(inset()-8)+'px';
   dock.classList.toggle('kit-small',W<600);
   dock.querySelectorAll('button').forEach((b,i)=>{if(i===3)b.textContent=compact?'+':'−';else b.setAttribute('aria-pressed',String(i===mode));});
   dock.querySelector('strong').textContent=['Натяжение · Н','Поперечная сила · Н','Момент · Н·м'][mode];
   dock.querySelector('.kit-note').textContent=!sol?'В этом положении равновесия нет':!base.valid?'Условная схема · нужна боковая связь '+f(Math.hypot(...sol.reaction),3)+' Н'+(W>540?' · в модели отсутствует':''):'Собственный вес · '+(sol.indeterminate?'одно из возможных распределений':'статическое равновесие')+' · эскиз';
   for(const g of groups){
    g.tag.textContent='T'+(g.id+1)+(sol&&W>560?' · '+f(sol.rows[g.id].t)+' Н':'');
    g.tag.style.setProperty('--tone',color(g.id));g.tag.classList.toggle('kit-wide',!!sol&&W>560);
   }
   const graph=dock.querySelector('.kit-graph');graph.hidden=compact||!sol;cursor=null;plot=null;graph.onpointermove=graph.onpointerleave=null;
   if(!sol)dock.querySelector('.kit-heading span').textContent='—';
   if(sol&&!mode){
    dock.querySelector('.kit-heading span').textContent='max '+f(required,2);
    const scale=Math.max(200,Math.ceil(required/50)*50);
    graph.innerHTML='<div class="kit-bars">'+sol.rows.map((v,i)=>'<div><i style="height:'+Math.max(1,100*v.t/scale)+'%;background:'+color(i)+'"></i><span>T'+(i+1)+' <b>'+f(v.t)+'</b></span></div>').join('')+'</div>';
   }else if(sol){
    const lo=diagram[0][0],hi=diagram[diagram.length-1][0],peak=diagram.reduce((a,b)=>Math.abs(a[mode])>=Math.abs(b[mode])?a:b);
    const scale=Math.max(mode===1?240:220,Math.ceil(Math.abs(peak[mode])/20)*20);
    const line=[];let lastX=-1;
    for(const pt of diagram){const col=Math.floor((pt[0]-lo)/(hi-lo||1)*420);
     if(col!==lastX){line.push(pt);lastX=col;}
     else if(Math.abs(pt[mode]-line[line.length-1][mode])>1e-2)line.push(pt);
    }
    plot={lo,hi,scale,peak,line};
    const X=z=>8+(z-lo)/(hi-lo||1)*(w-16),Y=v=>h/2-v*(h/2-2)/scale;
    dock.querySelector('.kit-heading span').textContent='|max| '+f(Math.abs(peak[mode]),2);
    const path=diagram.map(([z,...rest],i)=>(i?'L':'M')+X(z).toFixed(2)+' '+Y(rest[mode-1]).toFixed(2)).join('');
    graph.innerHTML='<svg viewBox="0 0 '+w+' '+h+'" width="100%" height="100%" preserveAspectRatio="none"><path d="M8 '+h/2+'H'+(w-8)+'" stroke="#7991ad"/>'+
     nodes.map(n=>'<path stroke="#8397b3" stroke-dasharray="3 4" d="M'+X(n.lower[2])+' 0v'+h+'"/>').join('')+
     '<path d="'+path+'" stroke="'+(mode===1?'#177598':'#80479a')+'" stroke-width="1.7" fill="'+(mode===1?'#40adc844':'#915dbf44')+'"/><circle cx="'+X(peak[0])+'" cy="'+Y(peak[mode])+'" r="3" fill="#bc561b"/></svg>';
    graph.onpointermove=e=>{
     if(!mode)return;
     const a=graph.getBoundingClientRect(),t=(e.clientX-a.left)/a.width*w;
     const pt=diagram.reduce((i,j)=>Math.abs(X(i[0])-t)<Math.abs(X(j[0])-t)?i:j);
     cursor=pt;ribbons.innerHTML=sectionPlot();
     dock.querySelector('.kit-heading span').textContent=f(pt[0]-lo,2)+' м · '+f(pt[mode],2);
    };
    graph.onpointerleave=()=>{if(mode){previous='';paint(true);}};
   }
  }
  ribbons.innerHTML=!sol?'':mode?sectionPlot():nodes.map((n,i)=>{
   const a=projection(S.fixed(n.upper)),b=projection(S.fixed(n.lower));
   if(a[2]<camera.near||b[2]<camera.near)return '';
   return '<line x1="'+a[0]+'" x2="'+b[0]+'" y1="'+a[1]+'" y2="'+b[1]+'" stroke="'+color(i)+'" opacity=".69" stroke-linecap="round" stroke-width="'+(1+Math.min(18,sol.rows[i].t/11))+'"/>';
  }).join('');
 }
 return {update,paint,inset};
}
