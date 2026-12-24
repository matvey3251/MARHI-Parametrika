const assert=require('node:assert/strict'),E=require('../ceiling-edit-geometry.js'),fs=require('fs'),vm=require('vm');
// Exercise the actual page geometry, serialized settings and editor history.
const context2d=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
function node(){return{style:{setProperty(){}},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){},querySelector:()=>node(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:900,height:700}),getContext:()=>context2d,innerHTML:'',value:''};}
for(const name of ['ceiling-original.html','ceiling-recesses-down.html']){
 let saved=null;const queue=[],ss={CustomEvent:class{},dispatchEvent(){},console,structuredClone,RoomModel:require('../room-model.js'),CellLayout:require('../cell-layout.js'),RhinoCamera:require('../rhino-camera.js'),GeometryDiagnostics:require('../geometry-diagnostics.js'),CeilingEdit:E,location:{pathname:'/'+name},addEventListener(){},document:{documentElement:{dataset:{}},getElementById:()=>node(),querySelector:()=>node(),querySelectorAll:()=>[],createElement:()=>node()},Image:class{},localStorage:{getItem(){return null},setItem(k,v){saved=v}},ResizeObserver:class{observe(){}},requestAnimationFrame:f=>queue.push(f),devicePixelRatio:1,setTimeout,clearTimeout,URL,Blob};const K=require('../rigging.js'),S=require('../suspension.js'),products=require('../parts-catalog.js');ss.FormaKit=K;ss.window=ss;
 vm.createContext(ss);const run=code=>vm.runInContext(code,ss);run(fs.readFileSync(__dirname+'/../'+name,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);run(fs.readFileSync(__dirname+'/../studio-engine.js','utf8'));queue.length=0;


 const api=ss.CeilingStudio;
 const skin=run('faces'),state=run('state');
 const groups={faces:K.surface(skin,p=>E.warp(p,state)),grid:[],lamps:[]};
 const d=S.snapshot(state,name.includes('recesses'));
 const results=[];
 assert.deepEqual(K.perimeterFaces(d.corners).every(face=>face.v.every(p=>p.room&&p.every(Number.isFinite))),true);
 assert.equal(K.take(groups,state.kit,1.5).a[0],K.example().take.a[0]);
 require('../metal.js');
 for(const type of [0,1,2])for(const exploded of [false,true]){
   const n=S.nodes(d)[type];
   const mesh=globalThis.FormaMetal.make(n,{type,tube:2},false,exploded);
   assert.ok(mesh.labels.length>=8&&mesh.mesh.length>10000&&mesh.mesh.every(Number.isFinite));
 }
 for(const material of ['pla','paper'])for(const type of [0,1,2]){
   api.setKit({...state.kit,type,material,color:'#553322'});
   const d=S.snapshot(state,name.includes('recesses'));
   d.take=K.take(groups,state.kit,state.frameThickness);
   const v=K.run(d,groups),diags=K.diagrams(v);
   const bill=K.bill(v,products);
   results.push(v);
   const link=S.href(2,d,'hardware'),shot=K.read(link.split('#')[1]);
   assert.equal(shot.take.k.color,'#553322');
   assert.equal(shot.take.k.type,type);
   assert.equal(shot.take.k.material,material);
   const copy=K.run(shot);
   assert.ok(Math.abs(copy.base.mass-v.base.mass)<1e-5);
   assert.ok(Math.abs(copy.required-v.required)<1e-4);
   assert.ok(v.sol&&diags.length);
   assert.ok(Math.abs(diags.at(-1)[1])<1e-5&&Math.abs(diags.at(-1)[2])<1e-5);
   assert.ok(Math.abs(v.sol.rows.reduce((a,r)=>a+r.v,0)-v.base.weight)<1e-6);
   assert.equal(bill.rows.find(a=>a.key==='eye').qty,type===0?12:6);
   assert.equal(bill.rows.filter(a=>a.key==='pap2').length,material==='paper'?1:0);
   assert.equal(bill.total,bill.rows.reduce((s,r)=>s+Math.ceil(r.qty/r.pack)*r.price,0));
   assert.ok(bill.rows.every(a=>a.url.startsWith('https://')));
 }
 assert.ok(results[0].required>results[3].required&&results[1].required>results[0].required);
 assert.equal(K.read(S.encode(d)+'~bad'),null);
 assert.ok(K.read(S.encode(d)));
 assert.equal(K.clean({color:'bad'}).color,'#f4f3ef');
 assert.equal(K.bill(results[3],products,10,{pap2:0}).rows.find(r=>r.key==='pap2').total,0);
}
