const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict');
const E=require('../ceiling-edit-geometry.js'),L=require('../cell-layout.js'),Camera=require('../rhino-camera.js');
const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});
function node(){return{style:{setProperty(){}},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){},querySelector:()=>node(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:900,height:700}),getContext:()=>ctx,innerHTML:'',value:''};}
for(const name of ['ceiling-original.html','ceiling-recesses-down.html']){
 const html=fs.readFileSync(__dirname+'/../'+name,'utf8'),code=html.match(/<script>([\s\S]*?)<\/script>/)[1];
 const ss={console,structuredClone,CellLayout:L,RhinoCamera:Camera,CeilingEdit:E,window:{CeilingEdit:E},document:{documentElement:{dataset:{}},getElementById:()=>node(),querySelector:()=>node(),querySelectorAll:()=>[],createElement:()=>node()},Image:class{},localStorage:{getItem(){return JSON.stringify({regular:true,sides:4,edit:{strict:true}})},setItem(){}},ResizeObserver:class{observe(){}},requestAnimationFrame(){},devicePixelRatio:1,setTimeout,clearTimeout,URL,Blob};
 vm.createContext(ss);vm.runInContext(code,ss);
 const run=code=>vm.runInContext(code,ss);
 assert.equal(run('state.regular'),false,'Migrate the previous enforced mode back to varied cells');assert.equal(run('state.edit.strict'),false);
 assert(run('new Set(polygons.map(c=>c.poly.length)).size')>1,'Different cell shapes must be restored');
 const before=run('JSON.stringify(polygons.map(c=>c.poly))');
 run('state=CeilingEdit.resizeEdge(state,1,0,.2).state;build();');
 assert.equal(run('state.width'),2);assert.notEqual(run('JSON.stringify(polygons.map(c=>c.poly))'),before);
 assert.equal(run('state.regular'),false);assert(run('new Set(polygons.map(c=>c.poly.length)).size')>1);
 assert.equal(run('JSON.parse(JSON.stringify(state)).width'),2);
}
console.log('Both actual page generators: saved strict-mode migration restores varied cells; edge resize updates width, regenerates polygons and survives JSON serialization.');
