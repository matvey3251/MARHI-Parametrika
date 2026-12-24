const assert=require('node:assert/strict'),E=require('../ceiling-edit-geometry.js'),fs=require('fs'),vm=require('vm');
// Exercise the actual page geometry, serialized settings and editor history.
const context2d=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
function node(){return{style:{setProperty(){}},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){},querySelector:()=>node(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:900,height:700}),getContext:()=>context2d,innerHTML:'',value:''};}
for(const name of ['ceiling-original.html','ceiling-recesses-down.html']){
 let saved=null;const queue=[],ss={CustomEvent:class{},dispatchEvent(){},console,structuredClone,RoomModel:require('../room-model.js'),CellLayout:require('../cell-layout.js'),RhinoCamera:require('../rhino-camera.js'),GeometryDiagnostics:require('../geometry-diagnostics.js'),CeilingEdit:E,location:{pathname:'/'+name},addEventListener(){},document:{documentElement:{dataset:{}},getElementById:()=>node(),querySelector:()=>node(),querySelectorAll:()=>[],createElement:()=>node()},Image:class{},localStorage:{getItem(){return null},setItem(k,v){saved=v}},ResizeObserver:class{observe(){}},requestAnimationFrame:f=>queue.push(f),devicePixelRatio:1,setTimeout,clearTimeout,URL,Blob};ss.window=ss;
 vm.createContext(ss);const run=code=>vm.runInContext(code,ss);for(const lib of ['suspension.js','loads.js','rigging.js','auto-layout.js','metal.js'])run(fs.readFileSync(__dirname+'/../'+lib,'utf8'));
 const {Suspension:S,FormaKit:K,FormaAuto:A,FormaMetal:M}=ss;
 run(fs.readFileSync(__dirname+'/../'+name,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);run(fs.readFileSync(__dirname+'/../studio-engine.js','utf8'));queue.length=0;


 const state=run('state');
 for(const [length,drop,n,selective] of [[8,.55,6,false],[10,.68,6,true],[4,.68,3,false],[10,.8,12,false],[6,.68,7,true]]){
  Object.assign(state,{length,drop,selective});
  state.kit=K.clean({auto:true,points:Array.from({length:n},()=>[.5,.5,0])});
  run('build()');
  const d=S.snapshot(state,name.includes('recesses'));
  assert.equal(d.points.length,n);
  assert.equal(d.failure,'');
  assert.equal(A.check(state),'');
  assert.ok(K.run(d).base.valid);
 }

 const closed=mesh=>{
  const count=new Map();
  for(const f of mesh)f.v.forEach((v,i)=>{
   const key=[v.join(','),f.v[(i+1)%f.v.length].join(',')].sort().join('|');count.set(key,(count.get(key)||0)+1);
  });
  assert.ok([...count.values()].every(n=>n===2));
 };
 const skew=[[0,0,0],[1,.1,.2],[1.3,0,9],[0,.1,8]];
 closed(K.perimeterFaces(skew));
 for(const side of [0,2]){
  const grown=E.resizeEdge(state,side,2,side===0?-2:2).state;
  Object.assign(state,grown,{selective:false,drop:1});
  run('build()');
  const q=S.snapshot(state);assert.equal(q.failure,'');
  assert.ok(q.points.some(S.inside));
  for(const n of S.nodes(q)){assert.equal(n.angle,0);assert.equal(n.lower[2],n.upper[2]);}
  closed(K.perimeterFaces(q.corners));closed(S.struts(q));
 }
 const edge=K.clean({auto:false,vertical:true,points:[[0,.18,0],[1,.18,0],[0,.82,0],[1,.82,0]],rises:[.075,0,0,0]});
 assert.equal(A.check({...state,kit:edge}),'');
 const flat=K.clean({...edge,rises:[],points:[[0,.2,0],[0,.5,0],[0,.8,0]]});
 assert.ok(A.check({...state,kit:flat}));
 const d=S.snapshot(state),points=d.points.map(p=>p.slice()),idx=points.findIndex(S.inside);
 const manual=K.clean({...state.kit,auto:false,vertical:true,points,rises:points.map((_,i)=>i===idx?.09:0)});
 const raised=S.snapshot({...state,kit:manual});
 assert.equal(A.check({...state,kit:manual}),'');
 assert.ok(Math.abs(raised.ends[idx][1]-d.ends[idx][1]-.09)<1e-8);
 assert.equal(S.decode(S.encode(raised)).rises[idx],.09);
 raised.take=K.take(A.sample(state),manual,state.frameThickness);
 assert.ok(K.run(raised).totals.frame>K.run(d).totals.frame);
 assert.ok(A.check({...state,kit:{...manual,limit:1}}));
 manual.points[0]=manual.points[1].slice();assert.ok(A.check({...state,kit:manual}));
 assert.ok(K.optics(K.clean({material:'paper'})).transmission>K.optics(K.clean()).transmission);
 assert.ok(K.optics(K.clean({wall:3})).transmission<K.optics(K.clean()).transmission);
 for(const dir of [[.6,0,.8],[0,0,-1],[-.8,0,.6]]){
  const n={angle:62,lower:[0],upper:[1]};
  for(const type of [0,1,2])for(const upper of [true,false]){
   const v=M.make(n,{type,tube:2},upper,false,{lite:true,angle:0}).end;
   const e=M.toWorld(v,dir);
   assert.ok(Math.abs(e[2]-v[0]*dir[2])<1e-9);
   assert.ok(Math.abs(e[0]-v[0]*dir[0])<1e-9);
  }
 }
}
