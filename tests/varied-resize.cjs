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
for(let edge=0;edge<4;edge++){
 const s={width:1.8,length:8,count:100,drop:.5,patternSeed:17431,density:7,lineOffset:0,lineTilt:0,falloff:1.3,rules:{density:true},edit:E.clean()};
 const points=Array.from({length:100},(_,i)=>[((i%10+.5)/10-.5)*s.width,((Math.floor(i/10)+.5)/10-.5)*s.length]);E.sites(s,points);
 const axis=edge%2?0:2,component=axis===0?0:1,sign=[-1,1,1,-1][edge],delta=sign*.4,dim=axis===0?'width':'length';
 const r=E.resizeEdge(s,edge,axis,delta).state;assert(E.hasSites(r));assert(r.count>s.count);
 for(let i=0;i<points.length;i++){const old=E.warp([points[i][0],3,points[i][1]],s),p=r.edit.sites[i],next=E.warp([p[0],3,p[1]],r);assert(Math.hypot(...old.map((v,j)=>v-next[j]))<1e-8,'Existing sites must stay fixed in world coordinates');}
 for(const p of r.edit.sites.slice(points.length)){const q=E.warp([p[0],3,p[1]],r);assert(q[axis]*sign>s[dim]/2,'New cells only in the added side strip');}
 const corners=[[-r.width/2,3,-r.length/2],[r.width/2,3,-r.length/2],[r.width/2,3,r.length/2],[-r.width/2,3,r.length/2]].map(p=>E.warp(p,r));
 for(let side=0;side<4;side++)if(side!==edge){const k=side%2?0:2,expected=[-1,1,1,-1][side]*(k===0?s.width:s.length)/2;assert(Math.abs(corners[side][k]-expected)<1e-8);assert(Math.abs(corners[(side+1)%4][k]-expected)<1e-8);}
 const back=E.resizeEdge(r,edge,axis,-delta).state;assert.equal(back.edit.sites.length,100,'Shrinking removes only the added sites');assert(E.hasSites(back));
 assert.deepEqual(E.sites(JSON.parse(JSON.stringify(r)),[]),r.edit.sites,'JSON reload preserves the side-added layout');
}
console.log('Both page generators and 4-sided expansion/shrink: varied cells, fixed existing world sites, added sites only in moved-side strips, other 3 boundary lines fixed, JSON stable.');
