const assert=require('node:assert/strict'),E=require('../ceiling-edit-geometry.js'),fs=require('fs'),vm=require('vm');
// Exercise the actual page geometry, serialized settings and editor history.
const context2d=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
function node(){return{style:{setProperty(){}},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){},querySelector:()=>node(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:900,height:700}),getContext:()=>context2d,innerHTML:'',value:''};}
for(const name of ['ceiling-original.html','ceiling-recesses-down.html']){
 let saved=null;const queue=[],ss={CustomEvent:class{},dispatchEvent(){},console,structuredClone,RoomModel:require('../room-model.js'),CellLayout:require('../cell-layout.js'),RhinoCamera:require('../rhino-camera.js'),GeometryDiagnostics:require('../geometry-diagnostics.js'),CeilingEdit:E,location:{pathname:'/'+name},addEventListener(){},document:{documentElement:{dataset:{}},getElementById:()=>node(),querySelector:()=>node(),querySelectorAll:()=>[],createElement:()=>node()},Image:class{},localStorage:{getItem(){return null},setItem(k,v){saved=v}},ResizeObserver:class{observe(){}},requestAnimationFrame:f=>queue.push(f),devicePixelRatio:1,setTimeout,clearTimeout,URL,Blob};ss.window=ss;
 vm.createContext(ss);const run=code=>vm.runInContext(code,ss);run(fs.readFileSync(__dirname+'/../'+name,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);run(fs.readFileSync(__dirname+'/../studio-engine.js','utf8'));queue.length=0;


 const D=E.design,api=ss.CeilingStudio,flush=()=>{while(queue.length)queue.shift()();};
 const inverted=name.includes('recesses');
 const start=api.getState();
 api.setState({...D.preset(start,'islands'),lineTilt:.35,glow:61});
 const cells=run('polygons'),skin=run('faces'),surface=run('surfaceY'),s=api.getState();
 assert.equal(cells.length,220);
 assert(s.rules.wave);assert.equal(s.waveAmplitude,.22);
 assert.equal(skin.filter(f=>f.endCell).length,220);
 const edges=new Map(),deltas=[];
 for(const [i,c] of cells.entries()){
  const g=ss.CellLayout.shape(c,s,surface,inverted);
  const check=ss.GeometryDiagnostics.shell(c,s,surface,inverted);
  assert.deepEqual(check.outer,g.outer);
  assert.equal(g.outer.length,skin.filter(f=>f.cell===i&&!f.kind).length);
  for(const [x,y,z] of g.outer)assert(Math.abs(y-surface(x,z))<1e-10);
  for(const [x,y,z] of g.inner)assert(Math.abs(y-surface(x,z)-(inverted?1:-1)*g.depth)<1e-10);
  for(const q of ss.CellLayout.frameTop(c,surface,s))for(const [x,y,z] of q)assert(Math.abs(y-surface(x,z)+.003)<1e-10);
  c.tile.forEach((a,j)=>{
   const b=c.tile[(j+1)%c.tile.length],length=Math.hypot(a[0]-b[0],a[1]-b[1]);
   if(length<.001)return;
   const key=[a,b].map(p=>p.map(x=>x.toFixed(5)).join(',')).sort().join(';');
   const mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
   let dist=Infinity,y=0;
   g.outer.forEach(([x,h,z],k)=>{
    const [u,v,w]=g.outer[(k+1)%g.outer.length],dx=u-x,dz=w-z;
    const t=Math.max(0,Math.min(1,((mid[0]-x)*dx+(mid[1]-z)*dz)/(dx*dx+dz*dz)));
    const d=Math.hypot(x+t*dx-mid[0],z+t*dz-mid[1]);
    if(d<dist){dist=d;y=h+t*(v-h);}
   });
   if(edges.has(key))deltas.push(Math.abs(edges.get(key)-y)*1000);
   edges.set(key,y);
  });
 }
 assert(deltas.length>550);
 console.log(name,'pairs',deltas.length,'over 50 mm',deltas.filter(d=>d>50).length,'max mm',Math.max(...deltas));
 assert(Math.max(...deltas)<10);
 const bulbs=D.pattern(cells,s);
 api.setLamps({selective:true,bulbs});
 const before=api.getState(),used=D.lamps(cells,before);
 assert.equal(used.size,13);
 const source=used.keys().next().value,dest=cells.findIndex((_,i)=>!used.has(i));
 api.setLamps({bulbs:D.move(cells,before,source,dest)});
 const after=api.getState(),now=D.lamps(cells,after);
 assert(now.has(dest)&&!now.has(source)&&now.size===used.size);
 assert.equal(JSON.stringify(JSON.parse(saved).bulbs),JSON.stringify(after.bulbs));
 const fixtures=D.fixtures(now,cells,after,surface,inverted,E.warp);
 assert.equal(fixtures.centers.length,now.size);
 assert(fixtures.faces.some(f=>f.material==='bulb'));
 assert(fixtures.faces.every(f=>f.v.every(p=>p.every(Number.isFinite))));
 assert(!D.fixtures(now,cells,{...after,showBulbs:false},surface,inverted,E.warp).faces.length);
 assert.equal(D.move(cells,after,dest,-1).length,12);
 assert.equal(D.move(cells,after,-1,source).length,14);
 api.undo();flush();assert.deepEqual(api.getState().bulbs,before.bulbs);
 api.redo();flush();assert.deepEqual(api.getState().bulbs,after.bulbs);
 const key=api.getState().edit.sitesKey;
 api.setState({curveType:'smooth',curvePoints:[[.15,.42],[.5,-.4],[.88,.5]]});
 const bent=api.getState();
 assert.notEqual(key,bent.edit.sitesKey);
 for(const type of ['poly','smooth']){
  const fn=D.evaluator({...bent,curveType:type});
  for(const [t,x] of D.knots(bent))assert(Math.abs(fn(t)-x)<1e-8);
  for(let i=0;i<1000;i++)assert(Math.abs(fn(i/999))<=1);
 }
 const restored=run('validate('+saved+')');
 assert.equal(JSON.stringify(restored.curvePoints),JSON.stringify(bent.curvePoints));
 assert.equal(JSON.stringify(restored.bulbs),JSON.stringify(after.bulbs));
 api.setState({width:2.1,regular:true,sides:4,wavePeriod:.8,waveAmplitude:.35,frame:true});
 assert(run('faces.every(f=>f.v.every(p=>p.every(Number.isFinite)))'));
 const out=api.getState();
 api.setState(D.preset(out,'calm'));assert(!api.getState().rules.wave);
 api.setState(D.preset(api.getState(),'islands'));assert(api.getState().rules.wave);
 for(const k of ['width','count','length','glow','bulbs','curveType','curvePoints','wavePeriod','waveAmplitude'])assert.deepEqual(api.getState()[k],out[k]);
 console.log('Shared wave, frames, fixtures, anchor moves, undo/redo, persistence and curve sampling passed.');
}
