const assert=require('node:assert/strict');
const vm=require('node:vm');
const fs=require('node:fs');
const path=require('node:path');
const S=require('../joint-solid.js');
let cases=0;
function close(mesh,expected){const r=S.validate(mesh);assert.equal(r.closed,true,JSON.stringify(r));assert.equal(r.boundaryEdges,0);assert.equal(r.nonManifoldEdges,0);assert.equal(r.degenerate,0);assert.equal(r.inconsistentEdges,0);assert.ok(r.volume>0);if(expected!==undefined)assert.ok(Math.abs(r.volume-expected)<1e-6,`${r.volume} != ${expected}`);cases++;return r;}
const square=[[0,0],[20,0],[20,20],[0,20]];
close(S.box(0,0,0,20,20,3),1200);
close(S.extrude(square,[[[5,5],[15,5],[15,15],[5,15]]],0,3),900);
// Concave U section, including re-entrant corners.
const u=[[0,0],[20,0],[20,20],[15,20],[15,5],[5,5],[5,20],[0,20]];
close(S.extrude(u,[],0,4),1000);
// Circle fused to a rectangular neck is one non-convex keyhole ring.
const arc=[];const a=-Math.acos(1.5/4),b=Math.PI-a;
for(let i=0;i<=40;i++){const t=a+(b-a)*i/40;arc.push([10+4*Math.cos(t),11+4*Math.sin(t)]);}
const keyhole=[...arc,[8.5,3],[11.5,3]];
const holeArea=Math.abs(keyhole.reduce((s,p,i)=>{const q=keyhole[(i+1)%keyhole.length];return s+p[0]*q[1]-p[1]*q[0]},0)/2);
close(S.extrude(square,[keyhole],-2,2),(400-holeArea)*4);
// Real through-hole: a vertical centre ray cannot hit either cap.
const holePlate=S.extrude(square,[[[5,5],[15,5],[15,15],[5,15]]],0,3);
function inTri(p,t){const sign=(a,b,c)=>(a[0]-c[0])*(b[1]-c[1])-(b[0]-c[0])*(a[1]-c[1]);const d=t.map((a,i)=>sign(p,a,t[(i+1)%3]));return !(d.some(x=>x<-1e-8)&&d.some(x=>x>1e-8));}
assert.equal(holePlate.filter(t=>t.every(p=>p[2]===3)).some(t=>inTri([10,10],t)),false);
const n=32,polyArea=n/2*Math.sin(2*Math.PI/n);
close(S.cylinder(0,0,0,6,5,n),polyArea*25*6);
close(S.tube(0,0,0,6,5,3,n),polyArea*(25-9)*6);
close(S.extrude([...square].reverse(),[[[5,5],[15,5],[15,15],[5,15]].reverse()],0,3),900);
close(S.extrude([[0,0],[10,0],[20,0],[20,20],[0,20],[0,0]],[],0,3),1200);
const twoHoles=[[[2,2],[5,2],[5,5],[2,5]],[[12,12],[18,12],[18,18],[12,18]]];
close(S.extrude(square,twoHoles,0,2),710);
for(const axis of ['x','y','z'])close(S.profile(u,[],axis,-3,3),1500);
const translated=S.transform(holePlate,p=>[p[0]+100,p[1]-40,p[2]+10]);const bounds=close(translated,900).bounds;
assert.deepEqual(bounds,{min:[100,-40,10],max:[120,-20,13]});
const broken=holePlate.slice(1);assert.equal(S.validate(broken).closed,false);assert.ok(S.validate(broken).boundaryEdges>0);
const duplicate=S.merge(holePlate,[holePlate[0]]);assert.ok(S.validate(duplicate).nonManifoldEdges>0);
const flipped=holePlate.map((t,i)=>i===0?[t[0],t[2],t[1]]:t);assert.ok(S.validate(flipped).inconsistentEdges>0);
assert.throws(()=>S.extrude(square,[[[19,1],[22,1],[22,3],[19,3]]],0,2));
assert.throws(()=>S.extrude(square,[[[2,2],[10,2],[10,10],[2,10]],[[5,5],[12,5],[12,12],[5,12]]],0,2));
assert.throws(()=>S.extrude([[0,0],[20,20],[0,20],[20,0]],[],0,2));
assert.throws(()=>S.tube(0,0,0,5,3,4));
// Browser UMD works without CommonJS and with local vendored Earcut.
const context={};vm.createContext(context);
for(const file of ['earcut.js','joint-solid.js'])vm.runInContext(fs.readFileSync(path.join(__dirname,'..',file),'utf8'),context);
assert.equal(context.JointSolid.validate(context.JointSolid.box(0,0,0,2,3,4)).closed,true);
assert.ok(Math.abs(context.JointSolid.validate(context.JointSolid.box(0,0,0,2,3,4)).volume-24)<1e-8);
console.log(`JointSolid: ${cases} closed positive-volume solids; true hole, incidence, winding, invalid rings and browser UMD passed.`);
