'use strict';
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm');
const S=require('../suspension.js'),E=require('../ceiling-edit-geometry.js'),R=require('../room-model.js');
const src={width:1.8,length:8,count:220,drop:.55,room:R.defaults(),edit:E.clean()};
const near=(a,b)=>assert(Math.abs(a-b)<1e-7,a+' != '+b);
const path=name=>__dirname+'/../'+name;
const read=name=>fs.readFileSync(path(name),'utf8');
const controls=E.cables(src),changed=E.resizeEdge(src,3,0,-.2).state;
const far=E.resizeEdge(src,2,2,.25).state;
near(S.nodes(S.snapshot(src))[0].length,Math.hypot(.72,.55));
near(S.nodes(S.snapshot(changed))[0].length,Math.hypot(.92,.55));
near(S.nodes(S.snapshot(far))[5].length,Math.hypot(.72,.55,.25));
for(const state of [src,changed,far,E.translate(src,{kind:'edge',edge:1},[.05,-.08,.12]).state]){
 for(const recess of [false,true])for(const height of [3.8,4.2,6]){
  const s={...state,room:{...src.room,height}};
  const d=S.snapshot(s,recess),copy=S.decode(S.encode(d));
  assert(copy);assert.equal(copy.recess,recess);
  const pts=S.nodes(copy);assert.equal(pts.length,6);
  const parts=R.supportParts(copy.r,copy.span);
  assert.equal(parts.filter(p=>p.key==='beam').length,3);
  assert.equal(R.supportParts(copy.r,copy.span,false).length,3);
  for(const [id,p] of pts.entries()){
   const c=E.cables(s)[id];
   const q=parts.find(b=>b.id===id&&b.key==='joint');
   near(p.top[1],height);near(q.hi[1],height);near(q.lo[1],height-.025);
   p.upper.forEach((v,j)=>near(v,controls[id].upper[j]));
   p.lower.forEach((v,j)=>near(v,E.warp(c.lower,s)[j]));
   for(const view of ['top','rail','edge','full']){
    const u=new URL(S.href(id,copy,view),'https://example.test/');
    assert.equal(u.searchParams.get('node'),'T'+(id+1));assert.equal(u.searchParams.get('view'),view);
    assert.deepEqual(S.decode(u.hash.slice(1)),copy);
   }
  }
 }
}
for(const bad of ['',',','<script>','1,0,5,14,4,8','NaN',S.encode(S.snapshot(src)).replace('2.95','4.9')])assert.equal(S.decode(bad),null);
assert(!read('direct-edit.js').includes('obj.onclick='),'No double transform by the editor');
(async()=>{
 for(const page of ['ceiling-original.html','ceiling-recesses-down.html']){
  for(const state of [src,changed,far]){
   const btn={};let result;
   const code=read(page).split('\n').find(l=>l.startsWith("document.getElementById('obj').onclick"));
   vm.runInNewContext(code,{document:{getElementById(){return btn;}},state,CeilingEdit:E,Blob,toast(){},download(b){result=b;}});
   btn.onclick();const vertices=(await result.text()).split('g suspension_lines')[1].split('\n').filter(l=>l.startsWith('v ')).map(l=>l.slice(2).split(' ').map(Number));
   assert.equal(vertices.length,12);
   const coords=S.nodes(S.snapshot(state)).flatMap(p=>[p.upper,p.lower]);
   vertices.forEach((v,i)=>v.forEach((n,j)=>near(n,coords[i][j])));
  }
 }
 console.log('Six axes, room height, fixed rails, four detail links, deformed edges and OBJ coordinates verified.');
})().catch(err=>{console.error(err);process.exitCode=1;});
