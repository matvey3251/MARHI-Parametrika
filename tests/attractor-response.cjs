const fs=require('fs'),vm=require('vm'),assert=require('node:assert/strict'),E=require('../ceiling-edit-geometry.js'),L=require('../cell-layout.js'),Camera=require('../rhino-camera.js');
const ctx=new Proxy({createLinearGradient:()=>({addColorStop(){}})},{get:(o,k)=>o[k]||(()=>{})});function node(){return{style:{setProperty(){}},classList:{toggle(){}},dataset:{},append(){},setAttribute(){},addEventListener(){},replaceChildren(){},querySelector:()=>node(),querySelectorAll:()=>[],getBoundingClientRect:()=>({width:900,height:700}),getContext:()=>ctx,innerHTML:'',value:''};}
for(const name of ['ceiling-original.html','ceiling-recesses-down.html']){
 const ss={console,structuredClone,CellLayout:L,RhinoCamera:Camera,CeilingEdit:E,window:{CeilingEdit:E},document:{documentElement:{dataset:{}},getElementById:()=>node(),querySelector:()=>node(),querySelectorAll:()=>[],createElement:()=>node()},Image:class{},localStorage:{getItem(){return null},setItem(){}},ResizeObserver:class{observe(){}},requestAnimationFrame(){},devicePixelRatio:1,setTimeout,clearTimeout,URL,Blob};vm.createContext(ss);const run=code=>vm.runInContext(code,ss);run(fs.readFileSync(__dirname+'/../'+name,'utf8').match(/<script>([\s\S]*?)<\/script>/)[1]);
 const ratio=()=>run('(()=>{const n=polygons.filter(c=>c.f>.7),f=polygons.filter(c=>c.f<.25),mean=a=>a.reduce((s,c)=>s+CellLayout.area(c.poly),0)/a.length;return mean(f)/mean(n)})()');
 assert(ratio()>3,'Default cells must get substantially smaller near attractor');
 if(run('typeof generatePattern')==='function'){const seedBefore=run('JSON.stringify(state.edit.sites)');run('generatePattern();build()');assert(run('Number.isFinite(state.patternSeed)'));assert.notEqual(run('JSON.stringify(state.edit.sites)'),seedBefore);run('state=structuredClone(defaults);build()');}
 const original=run('JSON.stringify(polygons)'),oldSites=run('JSON.stringify(state.edit.sites)');
 run('state.lineOffset=.55;build()');assert.notEqual(run('JSON.stringify(state.edit.sites)'),oldSites);assert(run('polygons.filter(c=>c.f>.7).reduce((s,c)=>s+c.p[0],0)/polygons.filter(c=>c.f>.7).length')>.2);
 run('state.lineOffset=-.55;build()');assert(run('polygons.filter(c=>c.f>.7).reduce((s,c)=>s+c.p[0],0)/polygons.filter(c=>c.f>.7).length')<-.2);
 const strong=ratio();run('state.density=1;build()');assert(strong>ratio()*2,'Strength must affect actual polygon sizes');
 run('state.density=7;state.lineOffset=0;state.lineTilt=.6;build()');assert.notEqual(run('JSON.stringify(polygons)'),original);
 const tilt=run('JSON.stringify(polygons)');run('state.falloff=3;build()');assert.notEqual(run('JSON.stringify(polygons)'),tilt);
 run('state=structuredClone(defaults);build();state=CeilingEdit.resizeEdge(state,1,0,.4).state;build()');assert(ratio()>3,'Side extension must keep density band aligned with physical attractor');
 run("state.edit.sitesKey=state.edit.sitesKey.replace('[2,','[1,');state.edit.sites=Array.from({length:state.count},(_,i)=>[((i%11+.5)/11-.5)*state.width,((Math.floor(i/11)+.5)/Math.ceil(state.count/11)-.5)*state.length]);build()");assert(ratio()>3,'Old/stale caches must rebuild');
 console.log(name+': near/far area ratio after rebuilding '+ratio().toFixed(2)+'; offset, slope, falloff, strength, side extension and stale cache passed');
}
for(let edge=0;edge<4;edge++){
 const s={width:1.8,length:8,count:220,drop:.55,lineOffset:.1,lineTilt:.2,density:7,falloff:1.3,edit:E.clean()},next=E.resizeEdge(s,edge,edge%2?0:2,[ -1,1,1,-1][edge]*.2).state;
 function xAt(s,z){const centerX=s.edit.edges.reduce((a,p)=>a+p[0],0)/4,centerZ=s.edit.edges.reduce((a,p)=>a+p[2],0)/4;return centerX+s.width/2*s.lineOffset+s.width*s.lineTilt*(1-Math.abs(s.lineOffset))*(z-centerZ)/s.length;}
 for(const z of [-2,0,2])assert(Math.abs(xAt(next,z)-xAt(s,z))<1e-10,'Attractor world line must stay stationary when one edge grows');
}
