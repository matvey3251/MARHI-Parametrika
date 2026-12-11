const assert=require('node:assert/strict'),E=require('../ceiling-edit-geometry.js'),fs=require('fs'),vm=require('vm');
for(const [input,n]of [['125',125],['-25,5',-25.5],['−0,1',-.1],['+.5',.5],['',0]])assert.equal(E.parseMM(input),n);
for(const s of ['1abc','1,2.3','Infinity','NaN','1e9'])assert(Number.isNaN(E.parseMM(s)));
const source={width:1.8,length:8,count:220,patternSeed:17431,density:7,drop:.55,edit:E.clean()};E.sites(source,Array.from({length:220},(_,i)=>[((i%11+.5)/11-.5)*1.8,((Math.floor(i/11)+.5)/20-.5)*8]));
for(let edge=0;edge<4;edge++)for(const amount of [-.0125,.0125]){
 const delta=[amount,amount/5,-amount],before=JSON.stringify(source),r=E.translate(source,{kind:'edge',edge},delta);assert(r.ok,r.error);assert.equal(JSON.stringify(source),before);
 r.actual.forEach((v,j)=>assert(Math.abs(v-delta[j])<1e-10));assert.deepEqual(E.cables(r.state).map(c=>c.upper),E.cables(source).map(c=>c.upper));
 assert.deepEqual(E.clean(JSON.parse(JSON.stringify(r.state.edit))),r.state.edit);
}
for(const p of [[0,2.95,0],[.4,2.95,2],[.6,3.05,-2]])for(const amount of [-.0001,.01]){
 const delta=[amount,-amount/2,amount/3],r=E.translate(source,{kind:'cell',p},delta);assert(r.ok,r.error);const a=E.warp(p,source),b=E.warp(p,r.state);b.forEach((v,j)=>assert(Math.abs(v-a[j]-delta[j])<1e-10));
}
assert(!E.translate(source,{kind:'edge',edge:1},[10,0,0]).ok,'Exact values beyond bounds must be rejected, not clamped');
assert(!E.translate(source,{kind:'edge',edge:1},[.01,2,0]).ok,'An invalid combined command must not partially apply');
assert(!E.translate(source,{kind:'cell',p:[.9,2.95,0]},[.1,0,0]).ok);
assert(!E.translate(source,{kind:'edge',edge:0},[0,0,0]).ok);
// Test the real state/history layer used by the numeric form on both pages.
const context2d=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
function node(){return{style:{setProperty(){}},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){},querySelector:()=>node(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:900,height:700}),getContext:()=>context2d,innerHTML:'',value:''};}
for(const name of ['ceiling-original.html','ceiling-recesses-down.html']){
 const queue=[],ss={CustomEvent:class{},dispatchEvent(){},console,structuredClone,CellLayout:require('../cell-layout.js'),RhinoCamera:require('../rhino-camera.js'),GeometryDiagnostics:require('../geometry-diagnostics.js'),CeilingEdit:E,location:{pathname:'/'+name},addEventListener(){},document:{documentElement:{dataset:{}},getElementById:()=>node(),querySelector:()=>node(),querySelectorAll:()=>[],createElement:()=>node()},Image:class{},localStorage:{getItem(){return null},setItem(){}},ResizeObserver:class{observe(){}},requestAnimationFrame:f=>queue.push(f),devicePixelRatio:1,setTimeout,clearTimeout,URL,Blob};ss.window=ss;
 vm.createContext(ss);const run=code=>vm.runInContext(code,ss);run(fs.readFileSync(__dirname+'/../'+name,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);run(fs.readFileSync(__dirname+'/../studio-engine.js','utf8'));queue.length=0;
 const before=JSON.stringify(ss.CeilingStudio.getState()),delta=[.02,.005,-.01],r=E.translate(ss.CeilingStudio.getState(),{kind:'edge',edge:1},delta);assert(r.ok,r.error);ss.CeilingStudio.setState(r.state);while(queue.length)queue.shift()();
 const after=JSON.stringify(ss.CeilingStudio.getState());assert.notEqual(after,before);assert(ss.CeilingStudio.canUndo());ss.CeilingStudio.undo();while(queue.length)queue.shift()();assert.equal(JSON.stringify(ss.CeilingStudio.getState()),before);assert(!ss.CeilingStudio.canUndo(),'XYZ must be a single undo action');
 ss.CeilingStudio.redo();while(queue.length)queue.shift()();assert.equal(JSON.stringify(ss.CeilingStudio.getState()),after);
}
console.log('Exact move: signed/comma mm, actual world deltas for edges/cells incl. smooth weights, atomic rejection, fixed upper anchors, JSON and single-step undo/redo on both real controllers passed.');
