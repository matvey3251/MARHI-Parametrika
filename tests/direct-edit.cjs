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
const listeners={},labels={},signals={};let scheduled=0;
function node(){return{className:'',dataset:{},events:{},addEventListener(k,f){this.events[k]=f;},focus(){},select(){},append(){},setAttribute(){},querySelector(k){return this.nodes[k]},nodes:{},get lastElementChild(){return this.body||(this.body=node())}};}
const stage=node(),workspace=node(),controls={};stage.parentElement=workspace;workspace.querySelector=()=>node();
const document={createTextNode:t=>t,readyState:'complete',createElement(){const n=node();n.nodes.select={};n.nodes.button={};if(!controls.bar&&Object.keys(controls).length===0){}return n;},querySelector:()=>stage,getElementById:()=>({onclick(){}})};
const created=[];const create=document.createElement;document.createElement=()=>{const n=create();created.push(n);return n;};
const canvas={addEventListener(k,f){listeners[k]=f;},getBoundingClientRect:()=>({left:0,top:0}),setPointerCapture(){}};
const testState={width:1.8,length:8,count:220,drop:.5,edit:{...E.clean(),strict:false}};
const testCamera=new Camera();testCamera.distance=8;testCamera.pitch=.7;
const sandbox={structuredClone,ui(){},CellLayout:require('../cell-layout.js'),ConstrainedLayout:require('../constrained-layout.js'),location:{pathname:'/ceiling-original.html'},build(){},CeilingEdit:E,CeilingStudio:{getSelectedCell:()=>({index:0}),fit(){},setState(v){Object.assign(testState,v)}},state:testState,camera:testCamera,document,canvas,polygons:[{p:[0,0]}],surfaceY:()=>3,W:1000,H:700,view:'model',draw(){},line(){},projection:p=>testCamera.project(p,1000,700),ctx:new Proxy({fillText(t,x,y){labels[t]=[x-10,y]}},{get:(o,k)=>o[k]||(()=>{})}),schedule(){scheduled++},window:{addEventListener(name,fn){signals[name]=fn;}},download(){},Blob};
vm.createContext(sandbox);vm.runInContext(fs.readFileSync(__dirname+'/../direct-edit.js','utf8'),sandbox);
signals['ceiling:selection']();
assert(labels.X,'X handle drawn');const [x,y]=labels.X;
const event=(x,y)=>({button:0,clientX:x,clientY:y,pointerId:1,stopImmediatePropagation(){},preventDefault(){}});
listeners.pointerdown(event(x,y));listeners.pointermove(event(x+25,y));listeners.pointerup(event(x+25,y));
assert(testState.edit.cells.length===1);assert(Math.abs(testState.edit.cells[0].d[0])>0);assert.equal(scheduled,1);
const exactForm=created.find(n=>n.className==='exact-move'),exactInputs=created.filter(n=>n.type==='text'),exactMessage=created.find(n=>n.className==='exact-result');
assert.equal(exactForm.hidden,false);assert.equal(exactInputs.length,3);
const worldBefore=E.warp([0,3,0],testState);exactInputs[0].value='10';exactInputs[1].value='-5,5';exactInputs[2].value='2';exactForm.onsubmit({preventDefault(){}});
const worldAfter=E.warp([0,3,0],testState);[.01,.002,-.0055].forEach((v,j)=>assert(Math.abs(worldAfter[j]-worldBefore[j]-v)<1e-10,'Form must map displayed X/Y/Z to the correct world axis'));
assert(exactInputs.every(n=>n.value==='0'));assert(exactMessage.textContent.includes('Применено'));
const unchanged=JSON.stringify(testState);exactInputs[0].value='999999';exactForm.onsubmit({preventDefault(){}});assert.equal(JSON.stringify(testState),unchanged);assert.equal(exactInputs[0].value,'999999','Rejected values remain editable');
exactForm.events.keydown({key:'Escape',preventDefault(){},stopPropagation(){}});assert(exactInputs.every(n=>n.value==='0'));assert.equal(exactForm.hidden,false);
// Every border can resize its normal dimension with the opposite border fixed.
for(let edge=0;edge<4;edge++)for(const requested of [-.25,.25]){
 const source={width:1.8,length:8,count:220,drop:.5,edit:E.clean()},axis=edge%2?0:2,sign=[-1,1,1,-1][edge];
 const r=E.resizeEdge(source,edge,axis,requested),dim=axis===0?'width':'length';
 assert(Math.abs(r.state[dim]-source[dim]-sign*requested)<1e-8);
 const other=axis===0?'length':'width';assert.equal(r.state[other],source[other]);
 const old=[0,3,0];old[axis]=-sign*source[dim]/2;const fresh=old.slice();fresh[axis]=-sign*r.state[dim]/2;
 assert(Math.abs(E.warp(old,source)[axis]-E.warp(fresh,r.state)[axis])<1e-8);
 assert(E.valid(r.state));assert.equal(E.resizeEdge(source,edge,1,.1),null);
}
assert(E.resizeEdge({width:1.8,length:8,edit:E.clean()},1,0,10).limited);
// Actual selection and mouse events on all four borders, including direct border drag.
for(const edge of [0,1,2,3])for(const method of ['border','axis']){
 const next={width:1.8,length:8,count:220,drop:.5,edit:E.clean()},cam=new Camera();cam.distance=10;cam.pitch=.7;cam.yaw=-.6;
 const begin=created.length,ss={...sandbox,structuredClone,ui(){},state:next,camera:cam,projection:p=>cam.project(p,1000,700),draw(){}};
 vm.createContext(ss);vm.runInContext(fs.readFileSync(__dirname+'/../direct-edit.js','utf8'),ss);
 // No tool selection: the first click on the boundary selects it.
 const mid=[0,3,0];if(edge===0)mid[2]=-4;if(edge===1)mid[0]=.9;if(edge===2)mid[2]=4;if(edge===3)mid[0]=-.9;
 const q=cam.project(mid,1000,700);listeners.pointerdown(event(...q));listeners.pointerup(event(...q));
 const axis=edge%2?0:2,endpoint=labels[axis===0?'X':'Y'];assert(endpoint);
 const dx=endpoint[0]-q[0],dy=endpoint[1]-q[1];
 const start=method==='axis'?endpoint:q;listeners.pointerdown(event(...start));listeners.pointermove(event(start[0]+dx*.3,start[1]+dy*.3));listeners.pointerup(event(start[0]+dx*.3,start[1]+dy*.3));
 const dim=axis===0?'width':'length';assert.notEqual(ss.state[dim],next[dim],'Dragging selected border must update actual size');
 assert.equal(ss.state.edit.strict,false);assert(E.valid(ss.state));
}
for(let edge=0;edge<4;edge++)for(const axis of [0,1,2]){
 const next={width:1.8,length:8,count:220,drop:.5,edit:E.clean()},cam=new Camera();cam.distance=10;cam.pitch=.7;cam.yaw=-.6;
 const ss={...sandbox,state:next,camera:cam,projection:p=>cam.project(p,1000,700),draw(){}};vm.createContext(ss);vm.runInContext(fs.readFileSync(__dirname+'/../direct-edit.js','utf8'),ss);
 const mid=[0,3,0];if(edge===0)mid[2]=-4;if(edge===1)mid[0]=.9;if(edge===2)mid[2]=4;if(edge===3)mid[0]=-.9;
 for(const key of Object.keys(labels))delete labels[key];const q=cam.project(mid,1000,700);listeners.pointerdown(event(...q));listeners.pointerup(event(...q));
 assert(labels.X&&labels.Y&&labels.Z,'Every selected edge exposes all 3 axis arrows');const end=labels[{0:'X',1:'Z',2:'Y'}[axis]],dx=end[0]-q[0],dy=end[1]-q[1];
 listeners.pointerdown(event(...end));listeners.pointermove(event(end[0]+dx*.04,end[1]+dy*.04));listeners.pointerup(event(end[0]+dx*.04,end[1]+dy*.04));
 if(axis===(edge%2?0:2))assert.notEqual(ss.state[axis===0?'width':'length'],next[axis===0?'width':'length']);
 else {assert(Math.abs(ss.state.edit.edges[edge][axis])>0);assert.equal(ss.state.edit.edges[(edge+2)%4][axis],0);}
 assert(E.valid(ss.state));
}
console.log('Direct edit: cell drag, 4 border drags and 12 real edge-arrow XYZ gestures passed; normal resize and tangential/vertical selected-edge movement.');
