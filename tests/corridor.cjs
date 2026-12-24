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
  state.kit=K.clean({route:{traverse:false},auto:true,points:Array.from({length:n},()=>[.5,.5,0])});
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
 for(const [length,width,drop,n,selective] of [[8,1.8,.55,6,false],[10,2.4,.68,6,true],[4,1.8,.68,3,false],[10,2.4,.8,12,false],[6,1.8,.68,7,true],[8,1,.65,6,false]]){
  Object.assign(state,{length,width,drop,selective});
  state.kit=K.clean({auto:true,points:Array.from({length:n},()=>[.5,.5,0])});
  run('build()');
  const g=S.snapshot(state,name.includes('recesses'));
  console.log('steel',name,length,width,n,g.tried,g.failure||'ok',S.nodes(g).map(v=>v.station).join(','));
  assert.equal(g.failure,'');
  const steelwork=C.boxes(g.r,g.route).filter(v=>v.key==='strut');
  for(const node of S.nodes(g)){
   assert.equal(node.angle,0);
   assert.ok(node.steel&&node.station&&!node.blocked);
   const [x,y,z]=node.upper;
   assert.ok(steelwork.some(b=>x>b.lo[0]&&x<b.hi[0]&&Math.abs(z-(b.lo[2]+b.hi[2])/2)<1e-6&&Math.abs(b.hi[1]-y-.033)<1e-6));
   assert.ok(Math.abs(x-g.route.offset)>=.056+g.route.margin-1e-6);
  }
  const hw=M.make(S.nodes(g)[0],state.kit,true,false);
  assert.ok(hw.labels.some(v=>v[0]==='Закладная гайка'));
  assert.ok(!hw.labels.some(v=>v[0]==='Опорная пластина'));
  assert.ok(hw.mesh.every(Number.isFinite));
  assert.equal(A.check(state),'');
  const result=K.run(g),rows=K.traverseLoads(result);
  assert.ok(result.base.valid);
  assert.ok(Math.abs(rows.reduce((sum,row)=>sum+row.force,0)-result.base.weight-result.totals.wire*9.80665)<.00001);
  const decoded=K.read(S.href(0,g,'terminal').split('#')[1]);
  assert.ok(decoded?.route.traverse);
  assert.equal(S.encode(decoded),S.encode(g));
  assert.equal(S.check(decoded),'');
  assert.equal(rows.flatMap(r=>r.pins).length,n);
  const displaced=structuredClone(decoded);displaced.ends[0][2]+=.01;
  assert.ok(S.check(displaced).includes('траверсы'));
  const bill=K.bill(result,require('../parts-catalog.js'));
  assert.ok(!bill.rows.some(v=>v.key==='bolt2'));
  assert.equal(bill.rows.find(v=>v.key==='pad').qty,n);
 }
 // Old corridor links must still refer to independent support plates.
 const legacy=S.encode(d).split(',');legacy[0]=4;legacy.splice(26,3);
 const old=S.decode(legacy.join(','));
 assert.equal(old.route.traverse,false);assert.ok(!S.nodes(old)[0].steel);
 assert.equal(S.check(K.example()),'');
 Object.assign(state,{length:10,width:2.4,drop:.68,selective:true});
 state.kit=K.clean({auto:true,route:{pitch:1.28,phase:.31,offset:.08}});
 run('build()');
 // In the recess version with this phase only rows at negative Y are clear.
 // The vertical ropes cannot balance the panel there, even at full count.
 if(name.includes('recesses')){
  const unbalanced=S.snapshot(state);assert.ok(unbalanced.failure);
  assert.ok(!K.run(unbalanced).base.valid);
 }
 state.kit=K.clean({auto:true,route:{pitch:1.28,phase:.21,offset:.08}});
 const frame=S.snapshot(state);
 assert.equal(A.check(state),'');
 assert.equal(S.decode(S.encode(frame)).route.phase,.21);
 const moved=K.clean({...state.kit,points:frame.points,auto:false});
 moved.points[0]=[.08,.38,0];
 const pin=S.nodes(S.snapshot({...state,kit:moved}))[0];
 assert.ok(pin.station);assert.ok(Math.abs(pin.upper[2]+1.07)<1e-6);
 state.kit=K.clean({auto:true,route:{margin:.32}});
 assert.ok(S.snapshot(state).failure);
 assert.equal(K.traverseLoads(K.run(S.snapshot(state))).length,0);
}
