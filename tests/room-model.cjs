const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm'),R=require('../room-model.js'),E=require('../ceiling-edit-geometry.js'),Camera=require('../rhino-camera.js');
const cross=(a,b)=>[a[1]*b[2]-a[2]*b[1],a[2]*b[0]-a[0]*b[2],a[0]*b[1]-a[1]*b[0]];
for(const config of [R.defaults(),{...R.defaults(),width:2.4,length:9,height:3.75},{...R.defaults(),width:8,length:24,height:6}]){
 const input={...config,cutaway:false},mesh=R.mesh(input),bounds=R.bounds(input),min=[0,1,2].map(i=>Math.min(...bounds.map(p=>p[i]))),max=[0,1,2].map(i=>Math.max(...bounds.map(p=>p[i])));
 assert(mesh.length>500);const directions=new Set();
 for(const f of mesh){assert.equal(f.v.length,3);const [a,b,c]=f.v,n=cross(b.map((v,i)=>v-a[i]),c.map((v,i)=>v-a[i]));assert(Math.hypot(...n)>1e-10);directions.add(n.map(v=>Math.abs(v)>1e-8?1:0).join(','));
  for(const p of f.v){assert(p.room);assert(p.every(Number.isFinite));p.forEach((v,i)=>assert(v>=min[i]-1e-8&&v<=max[i]+1e-8));assert.deepEqual(E.warp(p,{width:2,length:8,drop:.5,edit:E.clean({edges:[[.3,.2,.1]]})}),p.slice(),'Room stays fixed when ceiling deforms');}
  assert.equal(f.texture,['wall','door','floor','bench','ceiling','seat','picture','panel'].includes(f.material));assert.equal(f.uv,undefined);
 }
 assert(directions.size>=3,'Real non-coplanar room geometry');
 for(const z of [-3.8,0,3.8])for(const x of [-.18,.18])assert(mesh.some(f=>f.v.some(p=>Math.abs(p[0]-(x-.011))<1e-8&&Math.abs(p[1]-3.55)<1e-8&&Math.abs(p[2]-(z-.011))<1e-8)),'All six fixed rail positions connect to upper mounting rods');
 assert(!R.mesh(config,[10,20,-20]).some(f=>f.side==='roof'||f.side==='right'));
}
assert(R.defaults().width>=5&&R.defaults().length>=14);assert.equal(R.clean({textures:true,width:3,length:12,height:3.8}).textures,true);assert.equal(R.clean({width:3,length:12,height:3.8}).width,R.defaults().width);
assert(R.mesh({...R.defaults(),textures:false}).every(f=>!f.texture));
assert(R.clean({designVersion:2,textures:false}).textures,'Legacy untextured scenes acquire finishes');
const {lamp,triangles}=require('../room-renderer.js');
for(const y of [2.4,3.4]){
 const quad={kind:0,v:[[0,2.95,0],[1,2.95,0],[.7,y,.2],[.2,y,.2]]};
 assert.deepEqual(triangles([quad]).map(f=>f.fold),[[0,0,1],[0,1,1]],'Both variants share a continuous fold gradient');
}
for(const file of ['ceiling-original.html','ceiling-recesses-down.html']){
 const html=fs.readFileSync(__dirname+'/../'+file,'utf8'),queue=[];
 const mock={persist(){},pending:false,builds:0,draws:0,requestAnimationFrame:cb=>queue.push(cb)};
 mock.build=()=>mock.builds++;mock.draw=()=>mock.draws++;
 const schedule=html.match(/let geometryDirty=false;[\s\S]*?\n\}/)[0];
 vm.runInNewContext(schedule,mock);
 mock.schedule(true);mock.schedule(true);queue.shift()();
 assert.deepEqual([mock.builds,mock.draws,queue.length],[0,1,0]);
 mock.schedule(true);mock.schedule();mock.schedule(true);queue.shift()();
 assert.deepEqual([mock.builds,mock.draws,queue.length],[1,2,0]);
}
assert(lamp(2200)[2]<lamp(4000)[2]&&lamp(4000)[2]<lamp(6500)[2]);
const room=R.defaults(),windows=R.windowLayout(room),glass=R.mesh({...room,cutaway:false}).filter(f=>f.material==='glass');assert.equal(glass.length,windows.length*2);assert(glass.every(f=>f.opacity>0&&f.opacity<1));
function containsYZ(f,y,z){const p=f.v.map(v=>[v[1],v[2]]),crosses=p.map((a,i)=>{const b=p[(i+1)%3];return(b[0]-a[0])*(z-a[1])-(b[1]-a[1])*(y-a[0]);});return (crosses.every(v=>v>=-1e-8)||crosses.every(v=>v<=1e-8))&&Math.abs((p[1][0]-p[0][0])*(p[2][1]-p[0][1])-(p[1][1]-p[0][1])*(p[2][0]-p[0][0]))>1e-8;}
for(const win of windows){const y=win.bottom+.65,z=win.z0+(win.z1-win.z0)*.23;const blocker=f=>f.side==='left'&&(f.opacity??1)>=1&&f.v.every(p=>Math.abs(p[0]-f.v[0][0])<1e-8)&&containsYZ(f,y,z);assert(!R.mesh({...room,cutaway:false}).some(blocker),'Window must be a real wall opening');assert(R.mesh({...room,cutaway:false,windows:false}).some(blocker));}
const camera=new Camera();camera.distance=12;const p=[.3,2,1],q=camera.space(p),projected=camera.project(p,1000,700),f=camera.focal(700);assert(Math.abs((q[0]*2*f/1000/q[2]+1)*500-projected[0])<1e-8);assert(Math.abs((1-q[1]*2*f/700/q[2])*350-projected[1])<1e-8);
// Test the WebGL submission path with an instrumented context, without browser/network access.
let lastBuffer=[],redraws=0,depthWrites=true;const calls=[],gl=new Proxy({getShaderParameter:()=>true,getProgramParameter:()=>true,getAttribLocation:()=>0,bufferData(t,data){lastBuffer=Array.from(data);assert(lastBuffer.every(Number.isFinite));},depthMask(value){depthWrites=value;},drawArrays(mode,start,count){calls.push({mode,count,depthWrites,alpha:lastBuffer.filter((_,i)=>i%12===11)});}},{get(o,k){if(k in o)return o[k];if(k===k.toUpperCase())return k;return()=>({});}});
const canvas={style:{},setAttribute(){},getContext:()=>gl,addEventListener(){},remove(){}},sandbox={document:{createElement:()=>canvas,documentElement:{dataset:{}}},Image:class{constructor(){throw Error('Room must not load photo textures');}},window:{dispatchEvent(){}},CustomEvent:class{},RoomModel:R,CeilingEdit:E};vm.createContext(sandbox);vm.runInContext(fs.readFileSync(__dirname+'/../room-renderer.js','utf8'),sandbox);
const renderer=sandbox.RoomRenderer,s={room:R.defaults(),width:1.8,length:8,depth:.32,count:220,drop:.55,edit:E.clean(),cables:true,lightDirection:135,lightElevation:45,shadowStrength:.65,shadowSoftness:.45};assert(renderer.begin({prepend(){}},s,'model',()=>redraws++));assert.equal(renderer.status().textured,false);renderer.render([{v:[[0,2.95,0],[.1,2.95,0],[0,2.95,.1]],kind:0}],s,camera,1000,700,1);assert(renderer.status().textured);assert(calls.some(c=>c.mode==='TRIANGLES'&&c.count>1500));assert(calls.some(c=>c.mode==='LINES'));assert(calls.some(c=>!c.depthWrites&&c.alpha.some(a=>a<1)),'Glass uses a transparent pass without writing opaque depth');assert(!renderer.begin({},s,'photo',()=>{}));assert(!renderer.begin({},{...s,room:{...s.room,enabled:false}},'model',()=>{}));
const overlay={width:1000,height:700},copies=[];assert.equal(renderer.snapshot(overlay),overlay);sandbox.document.createElement=()=>({getContext:()=>({drawImage(...args){copies.push(args);}})});renderer.begin({},s,'model',()=>redraws++);const shot=renderer.snapshot(overlay);assert.equal(shot.width,1000);assert.equal(shot.height,700);assert.equal(copies.length,2);assert.equal(copies[0][0],canvas);assert.equal(copies[1][0],overlay);
copies.length=0;calls.length=0;renderer.cleanView=true;
renderer.render([],{...s,room:{...s.room,textures:false}},camera,1000,700,1);
assert(!renderer.status().textured);assert(!calls.some(c=>c.mode==='LINES'));
renderer.snapshot(overlay);assert.equal(copies.length,1);assert.equal(copies[0][0],canvas);
console.log('Gallery: procedural finishes, colour temperature, clean view, spacious migrated defaults, no photo textures, real window openings, transparent glass pass, 6 static mounts, cutaway, bounds, WebGL submission and PNG composition passed.');
