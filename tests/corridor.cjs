const assert=require('node:assert/strict'),E=require('../ceiling-edit-geometry.js'),fs=require('fs'),vm=require('vm');
// Exercise the actual page geometry, serialized settings and editor history.
const context2d=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
function node(){return{style:{setProperty(){}},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){},querySelector:()=>node(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:900,height:700}),getContext:()=>context2d,innerHTML:'',value:''};}
for(const name of ['ceiling-original.html','ceiling-recesses-down.html']){
 let saved=null;const queue=[],ss={CustomEvent:class{},dispatchEvent(){},console,structuredClone,RoomModel:require('../room-model.js'),CellLayout:require('../cell-layout.js'),RhinoCamera:require('../rhino-camera.js'),GeometryDiagnostics:require('../geometry-diagnostics.js'),CeilingEdit:E,location:{pathname:'/'+name},addEventListener(){},document:{documentElement:{dataset:{}},getElementById:()=>node(),querySelector:()=>node(),querySelectorAll:()=>[],createElement:()=>node()},Image:class{},localStorage:{getItem(){return null},setItem(k,v){saved=v}},ResizeObserver:class{observe(){}},requestAnimationFrame:f=>queue.push(f),devicePixelRatio:1,setTimeout,clearTimeout,URL,Blob};ss.window=ss;
 vm.createContext(ss);const run=code=>vm.runInContext(code,ss);for(const lib of ['corridor.js','suspension.js','loads.js','rigging.js','auto-layout.js','metal.js'])run(fs.readFileSync(__dirname+'/../'+lib,'utf8'));
 const {Suspension:S,FormaKit:K,FormaAuto:A,FormaMetal:M}=ss;
 run(fs.readFileSync(__dirname+'/../'+name,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);run(fs.readFileSync(__dirname+'/../studio-engine.js','utf8'));queue.length=0;


 const state=run('state');

 const C=ss.Corridor;
 for(const [length,width,drop,n,selective] of [[8,1.8,.55,6,false],[10,2.05,.68,6,true],[4,1.8,.68,3,false],[10,2.4,.8,12,false],[6,1.8,.68,7,true],[8,1,.65,6,false]]){
  Object.assign(state,{length,width,drop,selective});
  state.kit=K.clean({auto:true,points:Array.from({length:n},()=>[.5,.5,0])});
  run('build()');
  const d=S.snapshot(state,name.includes('recesses'));
  console.log(name,length,width,n,d.tried,d.failure||'ok');
  assert.equal(d.failure,'');
  assert.equal(A.check(state),'');
  assert.ok(K.run(d).base.valid);
  assert.ok(C.clearance(d)>=d.route.margin);
  assert.equal(S.parts(d).length,0);
  assert.equal(S.standard(d),false);
  assert.equal(S.nodes(d).length,n);
  for(const a of S.nodes(d)){
   assert.equal(a.angle,0);
   assert.equal(a.upper[1],d.r.height-.008);
   assert.equal(a.blocked,'');
   assert.equal(C.blocked(d.r,d.route,a.lower),'');
  }
  const link=S.href(0,d,'terminal'),decoded=K.read(link.split('#')[1]);
  assert.ok(decoded);assert.equal(S.encode(decoded),S.encode(d));
  assert.ok(Math.abs(K.run(d).cable-K.run(decoded).cable)<.00001);
  const rows=K.bill(K.run(d),require('../parts-catalog.js')).rows;
  assert.ok(!rows.some(v=>v.key==='bolt2'));assert.equal(rows.find(v=>v.key==='pad').qty,n);
  const manual=K.clean({...state.kit,points:d.points,vertical:true,auto:false});
  manual.points[0][0]=.5;
  assert.ok(A.check({...state,kit:manual}));
 }
 const d=S.snapshot(state);
 const q=C.clean({offset:.1,tray:.36,gap:.13,margin:.11,branch:1.75}),a=C.layout(d.r,q);
 assert.equal(C.blocked(d.r,q,[a.hi+.23,0,a.z]),'бокового отвода');
 assert.equal(C.blocked(d.r,q,[a.lo-.23,0,a.z]),'');
 assert.equal(C.blocked(d.r,q,[q.offset,0,1]),'лотков и света');
 assert.equal(C.blocked(d.r,{...q,branch:0},[a.hi+.23,0,a.z]),'');
 assert.ok(C.check({...d,route:{...q,down:1.25,margin:.45}}));
 assert.ok(C.boxes(d.r,q).filter(b=>b.key==='tray').length===2);
 assert.ok(C.mesh(d.r,q).every(f=>f.v.every(p=>p.room&&p.every(Number.isFinite))));
 const body=M.make(S.nodes(d)[0],state.kit,true,false);
 assert.ok(body.labels.some(v=>v[0]==='Опорная пластина'));
 assert.ok(!body.labels.some(v=>v[0].includes('М5')));
 assert.ok(body.mesh.every(Number.isFinite));
 assert.ok(K.example().route);
}
