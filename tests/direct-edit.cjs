const assert=require('node:assert/strict'),fs=require('fs'),vm=require('vm');
const E=require('../ceiling-edit-geometry.js'),Camera=require('../rhino-camera.js');
const s={width:1.8,length:8,count:220,drop:.5,edit:E.clean()};
assert(E.valid(s));assert.deepEqual(E.warp([.2,3,1],s),[.2,3,1]);
s.edit.edges[0]=[.2,.1,.3];assert.deepEqual(E.warp([-.9,3,-4],s),[-.7,3.1,-3.7]);
assert.deepEqual(E.warp([-.18,3.5,-4],s),[-.18,3.5,-4]);
assert(E.valid(s));assert(E.rails(s).every(f=>f.v.every(p=>p.every(Number.isFinite))));
s.edit=E.clean({cells:[{p:[0,0],d:[.03,.04,.05]}]});
const p=E.warp([0,3,0],s);assert.deepEqual(p,[.03,3.04,.05]);
assert(E.warp([.1,3,0],s)[0]>.1);assert(E.warp([.9,3,4],s)[0]-.9<1e-8);
assert.deepEqual(E.clean(JSON.parse(JSON.stringify(s.edit))),s.edit);
const c=new Camera(),pts=E.rails(s).flatMap(f=>f.v).concat([[-.9,2.4,-4],[.9,3,4]]).map(p=>E.warp(p,s));c.fit(pts,1000,700,.8);for(const p of pts){const q=c.project(p,1000,700);assert(q[0]>=99&&q[0]<=901&&q[1]>=69&&q[1]<=631);}
s.edit=E.clean({edges:[[2,0,0],[-2,0,0],[-2,0,0],[2,0,0]]});assert(!E.valid(s));
for(const file of ['ceiling-original.html','ceiling-recesses-down.html']){
 const html=fs.readFileSync(__dirname+'/../'+file,'utf8');for(const m of html.matchAll(/<script>([\s\S]*?)<\/script>/g))new vm.Script(m[1]);
 assert(html.indexOf('ceiling-edit-geometry.js')<html.indexOf('function validate'));
 assert(html.includes('CeilingEdit.rails(state)'));assert(html.includes('CeilingEdit.warp(p,state)'));
 for(const m of html.matchAll(/(?:src|href)="([^"#]+)"/g)){const path=m[1].split('?')[0];if(!path.includes(':'))assert(fs.existsSync(__dirname+'/../'+path),path);}
}
// Exercise the actual pointer handlers without a browser or network access.
const listeners={},labels={};let scheduled=0;
function node(){return{className:'',append(){},setAttribute(){},querySelector(k){return this.nodes[k]},nodes:{},get lastElementChild(){return this.body||(this.body=node())}};}
const stage=node(),workspace=node(),controls={};stage.parentElement=workspace;workspace.querySelector=()=>node();
const document={createTextNode:t=>t,readyState:'complete',createElement(){const n=node();n.nodes.select={};n.nodes.button={};if(!controls.bar&&Object.keys(controls).length===0){}return n;},querySelector:()=>stage,getElementById:()=>({onclick(){}})};
const created=[];const create=document.createElement;document.createElement=()=>{const n=create();created.push(n);return n;};
const canvas={addEventListener(k,f){listeners[k]=f;},getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}};
const testState={width:1.8,length:8,count:220,drop:.5,edit:{...E.clean(),strict:false}};
const testCamera=new Camera();testCamera.distance=8;testCamera.pitch=.7;
const sandbox={CellLayout:require('../cell-layout.js'),ConstrainedLayout:require('../constrained-layout.js'),location:{pathname:'/ceiling-original.html'},build(){},CeilingEdit:E,CeilingStudio:{getSelectedCell:()=>({index:0}),fit(){},setState(v){Object.assign(testState,v)}},state:testState,camera:testCamera,document,canvas,polygons:[{p:[0,0]}],surfaceY:()=>3,W:1000,H:700,view:'model',draw(){},line(){},projection:p=>testCamera.project(p,1000,700),ctx:new Proxy({fillText(t,x,y){labels[t]=[x-10,y]}},{get:(o,k)=>o[k]||(()=>{})}),schedule(){scheduled++},window:{addEventListener(){}},download(){},Blob};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(__dirname+'/../direct-edit.js','utf8'),sandbox);
const bar=created.find(n=>n.className==='edit-bar');bar.nodes.select.onchange({target:{value:'cell'}});
assert(labels.X,'X handle drawn');const [x,y]=labels.X;
const event=(x,y)=>({button:0,clientX:x,clientY:y,pointerId:1,stopImmediatePropagation(){},preventDefault(){}});
listeners.pointerdown(event(x,y));listeners.pointermove(event(x+25,y));listeners.pointerup(event(x+25,y));
assert(testState.edit.cells.length===1);assert(Math.abs(testState.edit.cells[0].d[0])>0);assert.equal(scheduled,1);
for(const inverted of [false,true]){
 const L=require('../cell-layout.js'),strictState={width:1.8,length:8,count:60,gap:.6,drop:.8,depth:.32,regular:true,sides:4,rules:{wave:false},edit:E.clean({cells:[{p:[0,0],d:[.04,.02,.03]}]})};
 const cells=L.prepare([],{...strictState,gap:.0006,field:()=>1,regular:true,sides:4,density:4});
 const ss={...sandbox,CellLayout:{...L},state:strictState,polygons:cells,camera:new Camera(),validate:v=>v,ui(){},build(){},location:{pathname:inverted?'/ceiling-recesses-down.html':'/ceiling-original.html'}};
 vm.createContext(ss);vm.runInContext(fs.readFileSync(__dirname+'/../direct-edit.js','utf8'),ss);
 for(const cell of cells)for(const y of [2.7,inverted?3.02:2.38]){
  const out=cell.poly.map(p=>E.warp([p[0],y,p[1]],ss.state));const edges=out.map((p,i)=>Math.hypot(...p.map((v,j)=>v-out[(i+1)%out.length][j])));assert(Math.max(...edges)-Math.min(...edges)<1e-7,'Actual rendered/exported 3D ring must remain equilateral');
 }
 assert.deepEqual(E.warp([.18,3.5,0],ss.state),[.18,3.5,0]);
}
console.log('Direct edit: geometry, fixed rails, JSON, fit, fold rejection, both page scripts/dependencies, menu and actual cell pointer-drag handlers passed.');
