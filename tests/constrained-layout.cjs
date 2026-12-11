const assert=require('node:assert/strict'),C=require('../constrained-layout.js'),L=require('../cell-layout.js'),E=require('../ceiling-edit-geometry.js');
let checks=0;
for(const sides of [3,4])for(const count of [60,220]){
 const s={width:1.8,length:8,count,gap:.6,drop:.8,depth:.32,edit:E.clean()};
 const cells=L.prepare([],{...s,gap:s.gap/1000,regular:true,sides,field:(x,z)=>Math.exp(-x*x*10),density:8}),base=C.prepare(cells);
 const sizes=new Set(cells.map(c=>Math.hypot(c.poly[0][0]-c.poly[1][0],c.poly[0][1]-c.poly[1][1]).toFixed(4)));assert(sizes.size>1,'Attractor keeps different cell sizes');
 for(const axis of [0,1,2])for(const mode of ['edge','cell']){
  s.edit=E.clean();if(mode==='edge'){s.edit.edges[0][axis]=.06;s.edit.edges[1][axis]=.06;}else {const d=[0,0,0];d[axis]=.06;s.edit.cells=[{p:cells[Math.floor(cells.length/2)].p,d}];}
  const result=C.solve(base,s,E.freeWarp);assert(result.report.valid,JSON.stringify({sides,count,axis,mode,report:result.report}));
  const report=C.inspect(base,result.moves,s.gap/1000);assert(report.penetration<1e-7);assert(report.edgeError<1e-7);assert(report.maxGap<=report.limit+1e-7);
  assert(result.report.residual>0,'Incompatible requests must be constrained');
  // Every cell is transformed as a whole; the inset ring remains equilateral.
  cells.forEach((c,i)=>{const p=C.transform(c.poly,c,result.moves[i]),e=p.map((v,j)=>Math.hypot(v[0]-p[(j+1)%p.length][0],v[1]-p[(j+1)%p.length][1]));assert(Math.max(...e)-Math.min(...e)<1e-7);});checks++;
 }
}
assert.equal(E.clean({cells:[{p:[],d:[1,2,3]}]}).cells.length,0);
console.log(`Constraints: ${checks} edge/cell requests over XYZ, triangles/squares and 60/220 cells passed; equal sides, complete seams incl. T-junction endpoints, no tile overlap, density variation and limited incompatible motion.`);
