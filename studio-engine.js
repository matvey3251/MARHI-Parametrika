/* Shared interaction layer. Geometry remains owned by each ceiling renderer. */
(() => {
  'use strict';
  let selectedCell = -1, grid = true, diagnosticsEnabled = false;
  let report = null, dirtyReport = true, selectionPoint = null;
  let geometryVersion = 0;
  let currentOrientation = 'perspective';
  let applyingHistory = false, gesture = false, historyTimer;
  const history = [structuredClone(state)];
  let historyIndex = 0;
  const inverted = location.pathname.endsWith('ceiling-recesses-down.html');
  const emit = name => window.dispatchEvent(new CustomEvent(name));
  const snapshot = () => structuredClone(state);
  function flushHistory() {
    clearTimeout(historyTimer);
    if(applyingHistory || JSON.stringify(state) === JSON.stringify(history[historyIndex])) return;
    history.splice(historyIndex + 1);
    history.push(snapshot());
    if(history.length > 101) history.shift();
    historyIndex = history.length - 1;
    emit('ceiling:updated');
  }
  const oldSchedule = schedule;
  schedule = function(redrawOnly) {
    oldSchedule(redrawOnly);
    clearTimeout(historyTimer);
    if(!applyingHistory && !gesture) historyTimer = setTimeout(flushHistory, 300);
  };
  window.addEventListener('pointerdown', e => {
    if(e.target.matches('input[type=range],canvas')) {flushHistory(); gesture = true;}
  }, true);
  const finishGesture = () => {gesture = false; flushHistory();};
  window.addEventListener('pointerup', finishGesture);
  window.addEventListener('pointercancel', finishGesture);
  window.addEventListener('change', () => {if(!gesture) flushHistory();});
  function applyState(value) {
    applyingHistory = true;
    state = validate(value);
    ui(); oldSchedule();
    applyingHistory = false;
    emit('ceiling:updated');
  }
  const oldBuild = build;
  build = function() {
    oldBuild(); dirtyReport = true; geometryVersion++;
    // Keep a spatial selection through changes; a new tessellation has new indices.
    if(selectionPoint && polygons.length) {
      let best = Infinity;
      selectedCell = -1;
      polygons.forEach((c,i) => {const d=Math.hypot(c.p[0]-selectionPoint[0],c.p[1]-selectionPoint[1]);if(d<best){best=d;selectedCell=i;}});
      selectionPoint = polygons[selectedCell]?.p.slice() || null;
    } else if(selectedCell >= polygons.length) selectedCell = -1;
    emit('ceiling:updated');
  };
  function cellGeometry(index) {
    const c=polygons[index]; if(!c) return null;
    const d=state.depth*(state.rules.depth?1-state.depthGain+state.depthGain*c.f:1);
    const opening=Math.min(.65,state.opening*(state.rules.opening?1-state.openingGain*c.f:1));
    const y=surfaceY(...c.p),sign=inverted?1:-1;
    return {outer:c.poly.map(p=>[p[0],y,p[1]]),inner:c.poly.map(p=>[c.p[0]+(p[0]-c.p[0])*opening,y+sign*d,c.p[1]+(p[1]-c.p[1])*opening]),depth:d};
  }
  function summary(index) {
    const c=polygons[index]; if(!c) return null;
    const xs=c.poly.map(p=>p[0]),zs=c.poly.map(p=>p[1]);
    const geometry=cellGeometry(index);
    const edges=[geometry.outer,geometry.inner].flatMap(poly=>poly.map((p,i)=>Math.hypot(...p.map((v,j)=>v-poly[(i+1)%poly.length][j]))));
    return {index,id:index+1,sides:c.poly.length,width:Math.max(...xs)-Math.min(...xs),length:Math.max(...zs)-Math.min(...zs),depth:geometry.depth,gap:state.gap/1000,minEdge:Math.min(...edges)};
  }
  function boundsPoints() {
    const points=polygons.flatMap((_,i)=>{const g=cellGeometry(i);return [...g.outer,...g.inner];});
    if(state.cables) {
      for(const {upper,lower}of CeilingEdit.cables(state))points.push(upper,lower);
      points.push(...CeilingEdit.rails(state).flatMap(f=>f.v));
    }
    if(window.RoomModel&&state.room?.enabled&&view==='model')points.push(...RoomModel.bounds(state.room));
    return points;
  }
  function fit() {
    if(view==='photo') document.querySelector('[data-view=model]').click();
    fitPoints(boundsPoints(),.8); draw(); emit('ceiling:updated');
  }
  function fitPoints(points,occupancy) {
    if(view!=='plan'){camera.fit(points,W,H,occupancy);return;}
    const xs=points.map(p=>p[0]),zs=points.map(p=>p[2]);
    const x0=Math.min(...xs),x1=Math.max(...xs),z0=Math.min(...zs),z1=Math.max(...zs);
    camera.target=[(x0+x1)/2,camera.target[1],(z0+z1)/2];
    camera.distance=Math.max(.03,(x1-x0)*camera.focal(H)/(W*occupancy),(z1-z0)*camera.focal(H)/(H*occupancy));
  }
  function orientation(name) {
    document.querySelector('[data-view=model]').click();
    const angles={top:[0,Math.PI/2],bottom:[0,-Math.PI/2],side:[Math.PI/2,0],perspective:[-.65,.8]};
    const a=angles[name] || angles.perspective;
    currentOrientation=name in angles?name:'perspective';
    camera.yaw=a[0];camera.pitch=a[1];fit();
    document.getElementById('viewlabel').textContent={top:'ВИД СВЕРХУ',bottom:'ВИД СНИЗУ',side:'ВИД СБОКУ',perspective:'ПЕРСПЕКТИВА / 3D'}[name] || 'ПЕРСПЕКТИВА / 3D';
  }
  function select(index) {
    selectedCell=Number.isInteger(index)&&polygons[index]?index:-1;
    selectionPoint=polygons[selectedCell]?.p.slice() || null;
    draw();emit('ceiling:selection');
  }
  function focus(index) {
    select(index);const g=cellGeometry(index);if(!g)return;
    if(view==='photo') document.querySelector('[data-view=model]').click();
    fitPoints([...g.outer,...g.inner],.65);draw();
  }
  function diagnose() {
    if(dirtyReport || !report) {
      report=GeometryDiagnostics.inspect(polygons,state,surfaceY,inverted);
      dirtyReport=false;
    }
    return report;
  }
  // Picking follows the same sorted triangles as the visible renderer.
  function contains(point,poly) {
    let inside=false;
    for(let i=0,j=poly.length-1;i<poly.length;j=i++) {
      const a=poly[i],b=poly[j];
      if((a[1]>point[1])!==(b[1]>point[1]) && point[0]<(b[0]-a[0])*(point[1]-a[1])/(b[1]-a[1])+a[0]) inside=!inside;
    }
    return inside;
  }
  function hitCell(x,y) {
    if(!state.inserts && !state.frame)return -1;
    const hits=[];
    const triangles=[];
    polygons.forEach((_,index)=>{
      const g=cellGeometry(index),shell=[];
      if(state.inserts) {
        shell.push(g.inner);
        g.outer.forEach((a,i)=>shell.push([a,g.outer[(i+1)%g.outer.length],g.inner[(i+1)%g.outer.length],g.inner[i]]));
      }
      if(state.frame) shell.push(...CellLayout.frame(polygons[index],surfaceY,state.frameThickness/1000));
      shell.forEach(poly=>{for(let i=1;i<poly.length-1;i++) triangles.push({index,v:[poly[0],poly[i],poly[i+1]]});});
    });
    triangles.sort((a,b)=>b.v.reduce((s,p)=>s+projection(p)[2],0)-a.v.reduce((s,p)=>s+projection(p)[2],0));
    for(const t of triangles) {
      const poly=view==='model'?camera.clip(t.v).map(p=>camera.screen(p,W,H)):t.v.map(projection);
      if(poly.length>=3&&contains([x,y],poly))hits.push(t.index);
    }
    return hits.length?hits[hits.length-1]:-1;
  }
  let pointerStart=null;
  canvas.addEventListener('pointerdown', e=>{pointerStart={x:e.clientX,y:e.clientY,button:e.button,attractor:drag?.mode==='attractor'};});
  canvas.addEventListener('pointerup', e=>{
    if(!pointerStart)return;
    const start=pointerStart;pointerStart=null;
    if(start.button!==0||start.attractor||Math.hypot(e.clientX-start.x,e.clientY-start.y)>5)return;
    const rect=canvas.getBoundingClientRect();select(hitCell(e.clientX-rect.left,e.clientY-rect.top));
  });
  canvas.addEventListener('pointercancel',()=>pointerStart=null);
  canvas.addEventListener('pointermove',()=>{
    if(drag?.mode==='orbit') {
      currentOrientation='custom';
      document.getElementById('viewlabel').textContent='ПЕРСПЕКТИВА / 3D';
      emit('ceiling:camera');
    }
  });
  function outline(index,color,width,fill=false) {
    const g=cellGeometry(index);if(!g)return;
    if(fill){path(g.outer);ctx.fillStyle=color+'28';ctx.fill();}
    for(const poly of [g.outer,g.inner])poly.forEach((p,i)=>line(p,poly[(i+1)%poly.length],color,width));
    g.outer.forEach((p,i)=>line(p,g.inner[i],color,width));
  }
  const oldDraw=draw;
  draw=function() {
    oldDraw();
    if(diagnosticsEnabled) {
      const indices=new Set(diagnose().issues.flatMap(issue=>issue.cells));
      for(const index of indices)outline(index,'#b33c29',1.8,true);
    }
    if(selectedCell>=0)outline(selectedCell,'#287ba2',2.4,true);
  };
  window.CeilingStudio={
    defaults:structuredClone(defaults),getState:snapshot,
    setState(patch){flushHistory();state=validate({...state,...patch,rules:{...state.rules,...patch.rules}});ui();build();persist();flushHistory();draw();},
    resetModel(){
      flushHistory();selectedCell=-1;selectionPoint=null;grid=true;diagnosticsEnabled=false;report=null;dirtyReport=true;
      state=validate({...structuredClone(defaults),edit:CeilingEdit.clean()});view='model';currentOrientation='perspective';camera.yaw=-.65;camera.pitch=.8;
      document.querySelectorAll('[data-view]').forEach(button=>button.classList.toggle('active',button.dataset.view==='model'));
      document.getElementById('viewlabel').textContent='ПЕРСПЕКТИВА / 3D';
      document.getElementById('hint').textContent='ПКМ — вращение · Shift+ПКМ — сдвиг · колесо — приближение';
      ui();build();persist();flushHistory();emit('ceiling:selection');emit('ceiling:reset');emit('ceiling:camera');fit();
    },
    fit,setOrientation:orientation,selectCell:select,focusCell:focus,getSelectedCell:()=>summary(selectedCell),getCells:()=>polygons.map((_,i)=>summary(i)),
    getVisibility:()=>({inserts:state.inserts,frame:state.frame,cables:state.cables,markers:state.markers,grid}),
    setVisibility(key,value){if(key==='grid'){grid=!!value;draw();emit('ceiling:updated');return;}if(['inserts','frame','cables','markers'].includes(key))this.setState({[key]:!!value});},
    undo(){flushHistory();if(historyIndex>0){historyIndex--;applyState(history[historyIndex]);}},
    redo(){flushHistory();if(historyIndex<history.length-1){historyIndex++;applyState(history[historyIndex]);}},
    canUndo:()=>historyIndex>0,canRedo:()=>historyIndex<history.length-1,
    diagnose,setDiagnostics(value){diagnosticsEnabled=!!value;if(value)diagnose();draw();emit('ceiling:updated');},getDiagnosticsEnabled:()=>diagnosticsEnabled,
    isGridVisible:()=>grid,getGeometryVersion:()=>geometryVersion,getOrientation:()=>view==='model'?currentOrientation:null
  };
  document.getElementById('camera-reset').onclick=fit;
  window.addEventListener('forma:theme',()=>draw());
  document.querySelectorAll('[data-view]').forEach(button=>button.addEventListener('click',()=>emit('ceiling:camera')));
  // A fresh page opens framed; later slider changes and resize preserve the camera.
  camera.yaw=-.65;camera.pitch=.8;
  requestAnimationFrame(()=>requestAnimationFrame(fit));
})();
