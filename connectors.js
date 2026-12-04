(() => {
  'use strict';
  const M=ConnectorModel,S=JointSolid,$=id=>document.getElementById(id);
  const type=$('joint-type'),material=$('joint-material'),canvas=$('joint-canvas'),stage=$('joint-stage'),ctx=canvas.getContext('2d');
  const camera=new RhinoCamera();camera.near=.1;camera.yaw=-.65;camera.pitch=.75;
  let state={kind:'key',material:'PETG',params:M.defaults()},model=null,selected='',W=1,H=1,dpr=1,drag=null,trianglesOnScreen=[],busy=false,pending=false;
  try{const saved=JSON.parse(localStorage.getItem('forma-connectors-v1'));if(saved&&M.labels[saved.kind]&&['PETG','PLA','paper'].includes(saved.material))state={kind:saved.kind,material:saved.material,params:M.normalise(saved.kind,saved.material,saved.params)};}catch{}
  const node=(tag,text,className)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(className)e.className=className;return e;};
  const fmt=(n,d=2)=>Number(n).toLocaleString('ru-RU',{maximumFractionDigits:d});
  const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&apos;'}[c]));
  const world=([x,y,z])=>[x,z,-y];
  function persist(){try{localStorage.setItem('forma-connectors-v1',JSON.stringify(state));}catch{}}
  function controls(){
    type.value=state.kind;material.value=state.material;const container=$('joint-controls');container.replaceChildren();
    for(const spec of M.specs(state.kind)){
      const box=node('div',null,'control'),label=node('label',spec.label),number=node('input');
      number.type='number';number.id='joint-'+spec.key;number.min=spec.min;number.max=spec.max;number.step=spec.step;number.value=state.params[spec.key];number.setAttribute('aria-label',spec.label+', '+spec.unit);number.inputMode='decimal';
      label.htmlFor=number.id;const editor=node('span',null,'joint-value');editor.append(number,node('span',spec.unit));label.append(editor);
      const range=node('input');range.type='range';range.min=spec.min;range.max=spec.max;range.step=spec.step;range.value=state.params[spec.key];range.setAttribute('aria-label',spec.label);
      const commit=value=>{const n=Number(value);if(!Number.isFinite(n))return;state.params[spec.key]=Math.max(spec.min,Math.min(spec.max,n));number.value=state.params[spec.key];range.value=state.params[spec.key];queueBuild();};
      number.addEventListener('change',()=>commit(number.value));number.addEventListener('keydown',e=>{if(e.key==='Enter'){commit(number.value);number.blur();}});range.addEventListener('input',()=>commit(range.value));
      box.append(label,range);if(spec.help)box.append(node('p',spec.help,'joint-control-help'));container.append(box);
    }
  }
  function queueBuild(){persist();if(pending)return;pending=true;requestAnimationFrame(()=>{pending=false;rebuild(false);});}
  function renderText(container,items,ordered=false){const list=node(ordered?'ol':'ul');for(const text of items)list.append(node('li',text));container.replaceChildren(list);}
  function rebuild(refit=true){
    try {model=M.build(state.kind,state.material,state.params);state.params=model.params;}
    catch(error){model={title:M.labels[state.kind],kind:state.kind,parts:[],checks:[{severity:'error',text:'Геометрия не построена: '+error.message}],metrics:[],assembly:[],manufacture:[],testing:[],sources:[],valid:false,sectionY:0};}
    for(const part of model.parts)part.displayTriangles=part.triangles.flatMap(tri=>subdivide(tri));
    const errors=$('joint-errors');errors.replaceChildren();
    for(const check of model.checks)errors.append(node('p',check.text,'joint-check-'+check.severity));
    $('joint-status').textContent=model.valid?'Геометрия образца согласована · '+model.parts.filter(p=>p.fabrication!=='buy').length+' замкнутых изготовляемых тел. Допуск к монтажу не определён.':'Исправьте геометрию: экспорт изготовления заблокирован.';
    $('joint-status').classList.toggle('is-error',!model.valid);
    const metrics=$('joint-metrics');metrics.replaceChildren();
    for(const m of model.metrics){const block=node('div',null,'joint-metric');block.append(node('span',m.label),node('strong',fmt(m.value)+' '+m.unit));metrics.append(block);}
    renderText($('joint-assembly'),model.assembly,true);renderText($('joint-manufacture'),model.manufacture);renderText($('joint-testing'),model.testing);
    const note=node('p','Это испытательный фрагмент двух краёв, а не модель всего потолка. Для переноса узла нужен прямой общий участок достаточной длины. Подвесы и общая устойчивость проверяются отдельно.','joint-note');$('joint-assembly').append(note);
    if(model.sources.length){const refs=node('p',null,'joint-sources');refs.append(node('span','Справочные рекомендации: '));for(const s of model.sources){const a=node('a',s.label);a.href=s.url;a.target='_blank';a.rel='noopener';refs.append(a,document.createTextNode(' '));}$('joint-manufacture').append(refs);}
    const group=new Map();for(const part of model.parts){const key=part.name+'|'+part.material+'|'+part.fabrication;const row=group.get(key)||{...part,count:0};row.count++;group.set(key,row);}
    const bom=$('joint-bom');bom.replaceChildren();for(const p of group.values()){const tr=node('tr');for(const text of [p.name,p.count,p.fabrication==='print'&&p.material==='paper'?'PETG, пробный усилитель':p.material,{print:'3D-печать',cut:'Раскрой листа',buy:'Покупной элемент'}[p.fabrication]])tr.append(node('td',String(text)));bom.append(tr);}
    const picker=$('joint-part-select');picker.replaceChildren();for(const part of model.parts){const option=node('option',part.name+' · '+part.id);option.value=part.id;picker.append(option);}
    if(model.parts.some(p=>p.id===selected))picker.value=selected;else selected=picker.value;
    $('joint-export-stl').disabled=!model.valid||!model.parts.some(p=>p.fabrication==='print');
    updatePart();persist();if(refit)fit();else draw();
  }
  function updatePart(){
    selected=$('joint-part-select').value;
    const part=model.parts.find(p=>p.id===selected);
    $('joint-export-part').disabled=!model.valid||!part||part.fabrication!=='print';
    $('joint-export-svg').disabled=!model.valid||!part?.profile;
    $('joint-export-part').title=part?.fabrication==='buy'?'Покупной крепёж исключён из STL':part?.fabrication==='cut'?'Для листовой детали используйте SVG':'Экспорт отдельной замкнутой детали';
    renderDrawing();draw();
  }
  const explode=()=>Number($('joint-explode').value);
  function subdivide(tri,depth=0){
    const lengths=tri.map((a,i)=>Math.hypot(...a.map((v,j)=>v-tri[(i+1)%3][j]))),longest=Math.max(...lengths);
    if(longest<=9||depth>=10)return [tri];
    const i=lengths.indexOf(longest),a=tri[i],b=tri[(i+1)%3],c=tri[(i+2)%3],mid=a.map((v,j)=>(v+b[j])/2);
    return [...subdivide([a,mid,c],depth+1),...subdivide([mid,b,c],depth+1)];
  }
  function transformed(part,display=false){const f=explode();return (display?part.displayTriangles:part.triangles).map(tri=>tri.map(p=>p.map((v,i)=>v+f*part.explode[i])));}
  function fit(){if(!model?.parts.length){draw();return;}const pts=model.parts.flatMap(p=>transformed(p).flat()).map(world);camera.fit(pts,W,H,.78);draw();}
  function clipTriangle(tri,y){const out=[];for(let i=0;i<tri.length;i++){const a=tri[i],b=tri[(i+1)%tri.length],da=a[1]-y,db=b[1]-y;if(da<=1e-8)out.push(a);if((da<0)!==(db<0)){const t=da/(da-db);out.push(a.map((v,j)=>v+t*(b[j]-v)));}}return out;}
  function crossSections(triangles,y){
    const key=p=>p.map(v=>Math.round(v*1e5)).join(','),segments=new Map(),vertices=new Map();
    for(const tri of triangles){if(tri.every(p=>Math.abs(p[1]-y)<1e-7))continue;const hits=[];for(let i=0;i<3;i++){const a=tri[i],b=tri[(i+1)%3],da=a[1]-y,db=b[1]-y;if(Math.abs(da)<1e-7)hits.push([a[0],a[2]]);if(da*db<-1e-14){const t=da/(da-db);hits.push([a[0]+t*(b[0]-a[0]),a[2]+t*(b[2]-a[2])]);}}const unique=[...new Map(hits.map(p=>[key(p),p])).values()];if(unique.length===2){const [a,b]=unique,ka=key(a),kb=key(b);if(ka!==kb){vertices.set(ka,a);vertices.set(kb,b);segments.set([ka,kb].sort().join('|'),[ka,kb]);}}}
    const links=new Map();for(const [id,[a,b]]of segments){for(const [v,o]of[[a,b],[b,a]]){if(!links.has(v))links.set(v,[]);links.get(v).push({id,to:o});}}
    const used=new Set(),loops=[];for(const [id,[start,next]]of segments){if(used.has(id))continue;let current=next;const points=[vertices.get(start)],local=new Set([id]);for(let n=0;n<segments.size+1;n++){points.push(vertices.get(current));if(current===start)break;const edge=(links.get(current)||[]).find(e=>!local.has(e.id));if(!edge)break;local.add(edge.id);current=edge.to;}for(const v of local)used.add(v);if(current===start&&points.length>3)loops.push(points.slice(0,-1));}
    return loops;
  }
  function color(role,dark){return ({a:dark?[158,178,205]:[222,230,242],b:dark?[106,133,173]:[185,204,230],hardware:dark?[94,158,243]:[49,109,194],stop:dark?[232,157,99]:[192,105,47],metal:dark?[198,206,218]:[148,158,174],cord:dark?[109,205,202]:[34,139,145]})[role]||[190,200,215];}
  function draw(){
    if(!model||W<2||H<2)return;
    const dark=document.documentElement.dataset.theme==='dark';ctx.setTransform(dpr,0,0,dpr,0,0);ctx.clearRect(0,0,W,H);const gradient=ctx.createLinearGradient(0,0,W,H);gradient.addColorStop(0,dark?'#223754':'#edf2f9');gradient.addColorStop(1,dark?'#111e33':'#d8e3f2');ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
    trianglesOnScreen=[];const faces=[];
    for(const part of model.parts){for(const original of transformed(part,true)){const tri=$('joint-section').checked?clipTriangle(original,model.sectionY):original;if(tri.length<3)continue;const clipped=camera.clip(tri.map(world));if(clipped.length<3)continue;const points=clipped.map(p=>camera.screen(p,W,H)),z=clipped.reduce((s,p)=>s+p[2],0)/clipped.length;const area=points.reduce((sum,a,i)=>{const b=points[(i+1)%points.length];return sum+a[0]*b[1]-b[0]*a[1];},0);if(area>0)faces.push({part,tri,points,z});}}
    faces.sort((a,b)=>b.z-a.z);
    for(const f of faces){const [a,b,c]=f.tri,u=b.map((v,i)=>v-a[i]),v=c.map((q,i)=>q-a[i]),n=[u[1]*v[2]-u[2]*v[1],u[2]*v[0]-u[0]*v[2],u[0]*v[1]-u[1]*v[0]],length=Math.hypot(...n)||1,lit=.55+.45*Math.max(0,(n[0]*-.3+n[1]*-.35+n[2]*.89)/length),rgb=color(f.part.color,dark).map(c=>Math.round(c*lit));ctx.beginPath();f.points.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.fillStyle='rgb('+rgb.join(',')+')';ctx.fill();ctx.strokeStyle=ctx.fillStyle;ctx.lineWidth=.35;ctx.stroke();trianglesOnScreen.push({id:f.part.id,points:f.points});}
    if($('joint-section').checked){for(const part of model.parts){for(const loop of crossSections(part.triangles,model.sectionY)){const pts=loop.map(([x,z])=>camera.project(world([x,model.sectionY,z]),W,H));ctx.beginPath();pts.forEach((p,i)=>i?ctx.lineTo(p[0],p[1]):ctx.moveTo(p[0],p[1]));ctx.closePath();ctx.strokeStyle=dark?'#f0ba82':'#9a552b';ctx.lineWidth=1.5;ctx.stroke();}}}
    ctx.fillStyle=dark?'#c6d6ee':'#455c7e';ctx.font='12px Segoe UI';ctx.fillText('ПКМ / ЛКМ — вращение · Shift — сдвиг · колесо — приближение',12,H-14);
    if(explode()>0)ctx.fillText('Разнесение деталей — не траектория сборки',12,22);
    if($('joint-section').checked)ctx.fillText('Сечение Y = '+fmt(model.sectionY)+' мм',12,22);
  }
  function svgProfile(part,download=false){
    if(!part?.profile)return '';
    const p=part.profile,rings=[p.outer,...p.holes],xs=rings.flat().map(p=>p[0]),ys=rings.flat().map(p=>p[1]),minX=Math.min(...xs),maxX=Math.max(...xs),minY=Math.min(...ys),maxY=Math.max(...ys),w=maxX-minX,h=maxY-minY,pad=12;
    const path=rings.map(r=>'M'+r.map(([x,y])=>fmtSvg(x)+','+fmtSvg(-y)).join('L')+'Z').join('');
    return `<svg xmlns="http://www.w3.org/2000/svg" width="${w+2*pad}mm" height="${h+2*pad}mm" viewBox="${minX-pad} ${-maxY-pad} ${w+2*pad} ${h+2*pad}" role="img" aria-label="${escape(part.name)}: профиль в миллиметрах"><title>${escape(part.name)} · экструзия ${fmt(p.hi-p.lo)} мм</title><g id="cut-lines"><path d="${path}" fill="${download?'none':'#d9e7fa'}" fill-rule="evenodd" stroke="#245aa6" stroke-width=".2"/></g><g id="dimensions" fill="#61718b" stroke="#61718b" stroke-width=".15"><path fill="none" d="M${minX} ${-minY+2}V${-minY+7}H${maxX}V${-minY+2} M${maxX+2} ${-minY}H${maxX+7}V${-maxY}H${maxX+2}"/><text x="${(minX+maxX)/2}" y="${-minY+10}" stroke="none" text-anchor="middle" font-family="Arial" font-size="2.8">${fmt(w)} мм</text><text x="${maxX+8}" y="${-(minY+maxY)/2}" stroke="none" font-family="Arial" font-size="2.8" transform="rotate(-90 ${maxX+8} ${-(minY+maxY)/2})" text-anchor="middle">${fmt(h)} мм</text></g></svg>`;
  }
  const fmtSvg=n=>Number(n.toFixed(5));
  function assemblySection(){
    const sets=model.parts.map(part=>({part,loops:crossSections(part.triangles,model.sectionY)})).filter(s=>s.loops.length);
    const all=sets.flatMap(s=>s.loops.flat());if(!all.length)return '';
    const xs=all.map(p=>p[0]),zs=all.map(p=>p[1]),x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs),w=x1-x0,h=z1-z0,pad=12;
    return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${x0-pad} ${-z1-pad} ${w+2*pad} ${h+2*pad}" role="img" aria-label="Разрез фактических тел по Y ${model.sectionY} мм"><title>Разрез сборки Y=${model.sectionY} мм</title>${sets.map(s=>`<path d="${s.loops.map(loop=>'M'+loop.map(([x,z])=>fmtSvg(x)+','+fmtSvg(-z)).join('L')+'Z').join('')}" fill="rgb(${color(s.part.color,false).join(',')})" fill-rule="evenodd" stroke="#245aa6" stroke-width=".18"/>`).join('')}<path fill="none" stroke="#61718b" stroke-width=".15" d="M${x0} ${-z0+2}V${-z0+7}H${x1}V${-z0+2}"/><text x="${(x0+x1)/2}" y="${-z0+10}" text-anchor="middle" fill="#61718b" font-family="Arial" font-size="2.8">${fmt(w)} мм · ширина сечения</text></svg>`;
  }
  function renderDrawing(){
    const container=$('joint-drawing');container.replaceChildren();if(!model?.parts.length)return;
    const part=model.parts.find(p=>p.id===selected),section=node('div',null,'joint-section-svg');section.innerHTML=assemblySection();
    container.append(node('h3','Разрез фактической сборки'),section);
    if(part?.profile){const profile=node('div',null,'joint-profile-svg');profile.innerHTML=svgProfile(part);container.append(node('h3','Профиль: '+part.name),node('p','Экструзия '+fmt(part.profile.hi-part.profile.lo)+' мм. SVG содержит отдельные группы cut-lines и dimensions; в раскрой отправляются только cut-lines.','joint-note'),profile);}
  }
  function download(blob,name){const url=URL.createObjectURL(blob),a=node('a');a.href=url;a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(url),2000);}
  function exportStl(parts,name){if(!model.valid)return;const packed=M.printLayout(parts);if(!packed.length)return;for(const p of packed)if(!S.validate(p.triangles).closed)throw Error('Незамкнутая деталь '+p.name);const mesh=new FormaSTL.Mesh();mesh.triangles=packed.flatMap(p=>p.triangles);mesh.save(name);}
  $('joint-export-stl').onclick=()=>exportStl(model.parts,'forma-joint-'+state.kind+'-print-layout-mm');
  $('joint-export-part').onclick=()=>exportStl(model.parts.filter(p=>p.id===selected),'forma-'+state.kind+'-'+selected+'-mm');
  $('joint-export-svg').onclick=()=>{const p=model.parts.find(p=>p.id===selected);if(p?.profile)download(new Blob([svgProfile(p,true)],{type:'image/svg+xml'}),'forma-'+state.kind+'-'+selected+'-profile-mm.svg');};
  $('joint-export-json').onclick=()=>download(new Blob([JSON.stringify({format:'forma-connectors',version:1,...state},null,2)],{type:'application/json'}),'forma-joint-'+state.kind+'.json');
  $('joint-import').onchange=async e=>{const file=e.target.files[0];if(!file)return;try{if(file.size>100000)throw Error('Слишком большой файл');const input=JSON.parse(await file.text());if(input.format!=='forma-connectors'||input.version!==1||!M.labels[input.kind]||!['PETG','PLA','paper'].includes(input.material))throw Error('Неверный формат');state={kind:input.kind,material:input.material,params:M.normalise(input.kind,input.material,input.params)};controls();rebuild();}catch(err){$('joint-status').textContent='Импорт не выполнен: '+err.message;}e.target.value='';};
  type.onchange=()=>{state.kind=type.value;state.params=M.normalise(state.kind,state.material,state.params);$('joint-explode').value=0;controls();rebuild();};
  material.onchange=()=>{state.material=material.value;state.params.t=state.material==='paper'?.6:2;controls();rebuild();};
  $('joint-part-select').onchange=updatePart;$('joint-fit').onclick=fit;
  document.querySelectorAll('[data-joint-view]').forEach(button=>button.onclick=()=>{const name=button.dataset.jointView;camera.yaw=name==='side'?Math.PI/2:name==='top'?0:-.65;camera.pitch=name==='top'?Math.PI/2:name==='side'?0:.75;document.querySelectorAll('[data-joint-view]').forEach(b=>b.setAttribute('aria-pressed',String(b===button)));fit();});
  $('joint-explode').oninput=()=>{draw();};$('joint-section').onchange=()=>{if($('joint-section').checked)$('joint-explode').value=0;$('joint-explode').disabled=$('joint-section').checked;draw();};
  canvas.oncontextmenu=e=>e.preventDefault();canvas.onpointerdown=e=>{drag={x:e.clientX,y:e.clientY,startX:e.clientX,startY:e.clientY,button:e.button,pan:e.shiftKey||e.button===1};canvas.setPointerCapture(e.pointerId);e.preventDefault();};
  canvas.onpointermove=e=>{if(!drag)return;const dx=e.clientX-drag.x,dy=e.clientY-drag.y;drag.pan?camera.pan(dx,dy,H):camera.orbit(dx,dy);drag.x=e.clientX;drag.y=e.clientY;draw();};
  canvas.onpointerup=e=>{if(drag&&drag.button===0&&Math.hypot(e.clientX-drag.startX,e.clientY-drag.startY)<4){const r=canvas.getBoundingClientRect(),x=e.clientX-r.left,y=e.clientY-r.top;let hit=null;for(const t of trianglesOnScreen){let inside=false;for(let i=0,j=t.points.length-1;i<t.points.length;j=i++){const a=t.points[i],b=t.points[j];if((a[1]>y)!==(b[1]>y)&&x<(b[0]-a[0])*(y-a[1])/(b[1]-a[1])+a[0])inside=!inside;}if(inside)hit=t.id;}if(hit){$('joint-part-select').value=hit;updatePart();}}drag=null;};canvas.onpointercancel=()=>drag=null;canvas.onwheel=e=>{e.preventDefault();camera.dolly(e.deltaY*.0015);draw();};
  const tabs=[...document.querySelectorAll('[data-joint-tab]')];
  function tab(index){tabs.forEach((b,i)=>{const active=i===index;b.setAttribute('aria-selected',String(active));b.tabIndex=active?0:-1;document.querySelector('[data-joint-panel="'+b.dataset.jointTab+'"]').hidden=!active;});}
  tabs.forEach((b,i)=>{b.onclick=()=>tab(i);b.onkeydown=e=>{const next=e.key==='ArrowRight'?(i+1)%tabs.length:e.key==='ArrowLeft'?(i+tabs.length-1)%tabs.length:e.key==='Home'?0:e.key==='End'?tabs.length-1:null;if(next!==null){e.preventDefault();tab(next);tabs[next].focus();}};});
  window.addEventListener('forma:theme',draw);
  new ResizeObserver(()=>{const r=stage.getBoundingClientRect();W=r.width;H=r.height;dpr=Math.min(devicePixelRatio||1,2);canvas.width=Math.round(W*dpr);canvas.height=Math.round(H*dpr);draw();}).observe(stage);
  controls();rebuild();requestAnimationFrame(()=>requestAnimationFrame(fit));
})();
