const assert=require('node:assert/strict'),E=require('../ceiling-edit-geometry.js'),fs=require('fs'),vm=require('vm');
// Test the real state/history layer used by the numeric form on both pages.
const context2d=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
function node(){return{style:{setProperty(){}},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){},querySelector:()=>node(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:900,height:700}),getContext:()=>context2d,innerHTML:'',value:''};}
for(const name of ['ceiling-original.html','ceiling-recesses-down.html']){
 let saved=null;const queue=[],ss={CustomEvent:class{},dispatchEvent(){},console,structuredClone,RoomModel:require('../room-model.js'),CellLayout:require('../cell-layout.js'),RhinoCamera:require('../rhino-camera.js'),GeometryDiagnostics:require('../geometry-diagnostics.js'),CeilingEdit:E,location:{pathname:'/'+name},addEventListener(){},document:{documentElement:{dataset:{}},getElementById:()=>node(),querySelector:()=>node(),querySelectorAll:()=>[],createElement:()=>node()},Image:class{},localStorage:{getItem(){return null},setItem(k,v){saved=v}},ResizeObserver:class{observe(){}},requestAnimationFrame:f=>queue.push(f),devicePixelRatio:1,setTimeout,clearTimeout,URL,Blob};ss.window=ss;
 vm.createContext(ss);const run=code=>vm.runInContext(code,ss);run(fs.readFileSync(__dirname+'/../'+name,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);run(fs.readFileSync(__dirname+'/../studio-engine.js','utf8'));queue.length=0;

 const original=JSON.stringify(ss.CeilingStudio.getState()),initialFaces=run('JSON.stringify(faces)');
 const changed=E.translate(ss.CeilingStudio.getState(),{kind:'edge',edge:1},[.12,.01,.03]);assert(changed.ok);ss.CeilingStudio.setState({...changed.state,depth:.45,patternSeed:33,frame:true,room:{enabled:false,width:5,length:16,height:4.5,textures:false,cutaway:false}});while(queue.length)queue.shift()();
 ss.CeilingStudio.selectCell(4);ss.CeilingStudio.setVisibility('grid',false);ss.CeilingStudio.setDiagnostics(true);run("view='plan';camera.yaw=2;camera.pitch=.1");
 const altered=JSON.stringify(ss.CeilingStudio.getState());ss.CeilingStudio.resetModel();while(queue.length)queue.shift()();
 assert.equal(JSON.stringify(ss.CeilingStudio.getState()),original,'All model parameters, seeds and offsets return to defaults');assert.equal(run('JSON.stringify(faces)'),initialFaces);assert.equal(run('view'),'model');assert.equal(ss.CeilingStudio.getSelectedCell(),null);assert(ss.CeilingStudio.isGridVisible());assert(!ss.CeilingStudio.getDiagnosticsEnabled());assert.equal(ss.CeilingStudio.getOrientation(),'perspective');
 assert.equal(JSON.stringify(JSON.parse(saved)),original,'Reset must be persisted with stable generated layout');
 ss.CeilingStudio.undo();while(queue.length)queue.shift()();assert.equal(JSON.stringify(ss.CeilingStudio.getState()),altered,'One undo restores the entire pre-reset model');
 ss.CeilingStudio.redo();while(queue.length)queue.shift()();assert.equal(JSON.stringify(ss.CeilingStudio.getState()),original);
}
console.log('Both pages: full default geometry/state, seed cache, persisted reset, cleared selection/diagnostics, perspective fit and single-step undo/redo passed.');
