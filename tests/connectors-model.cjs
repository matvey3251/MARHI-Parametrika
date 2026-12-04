const assert=require('node:assert/strict');
const M=require('../connectors-model.js'),S=require('../joint-solid.js'),STL=require('../stl-export.js');
let bodies=0;
for(const kind of Object.keys(M.labels))for(const material of ['PETG','PLA','paper']){
  const model=M.build(kind,material,M.defaults(kind,material));
  assert(model.valid,kind+': '+JSON.stringify(model.checks));
  for(const p of model.parts.filter(p=>p.fabrication!=='buy')){
    const r=S.validate(p.triangles);assert(r.closed&&r.volume>0,p.id);bodies++;
  }
  const layout=M.printLayout(model.parts),bounds=[];
  assert.equal(layout.length,model.parts.filter(p=>p.fabrication==='print').length);
  for(const p of layout){
    assert.equal(p.fabrication,'print');const r=S.validate(p.triangles);assert(r.closed&&r.volume>0);assert(Math.abs(r.bounds.min[2])<1e-6);
    for(const b of bounds)assert(r.bounds.min[0]>=b.max[0]||r.bounds.max[0]<=b.min[0]||r.bounds.min[1]>=b.max[1]||r.bounds.max[1]<=b.min[1]);
    bounds.push(r.bounds);
  }
  const mesh=new STL.Mesh();mesh.triangles=layout.flatMap(p=>p.triangles);const binary=mesh.binary();assert.equal(binary.byteLength,84+mesh.triangles.length*50);
}
const bad=M.build('key','PETG',{...M.defaults(),head:6,neck:6,clearance:.6});assert(!bad.valid);
const a=M.build('bolt','PETG',M.defaults('bolt')),b=M.build('bolt','PETG',{...M.defaults('bolt'),clearance:.6});
assert.notEqual(a.parts[0].report.volume,b.parts[0].report.volume,'Clearance changes actual holes');
assert(M.build('clip','PETG',M.defaults('clip')).checks.some(c=>c.text.includes('скольжение')));
console.log(`Connectors: 15 assemblies, ${bodies} closed manufactured bodies, positive volume, disjoint print layout, STL size, invalid fit and real hole changes passed.`);
