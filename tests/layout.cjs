'use strict';
const assert=require('node:assert/strict'),fs=require('fs');
const R=require('../room-model.js'),S=require('../suspension.js'),E=require('../ceiling-edit-geometry.js'),K=require('../rigging.js'),C=require('../parts-catalog.js');
const state={width:1.8,length:8,count:220,drop:.55,room:R.defaults(),edit:E.clean()};
const groups={faces:[{p:[0,2.88,0],q:15}],grid:[],lamps:[]};
for(let count=1;count<=12;count++){
 const points=Array.from({length:count},(_,i)=>[i%3/2,(Math.floor(i/3)+.5)/Math.ceil(count/3),i%3]);
 const kit=K.clean({points,vertical:true}),s={...state,kit};
 const d=S.snapshot(s);d.take=K.take(groups,kit,1.5);
 const nodes=S.nodes(d),clone=K.read(S.href(count-1,d,'hardware').split('#')[1]);
 assert.equal(nodes.length,count);
 assert.equal(S.nodes(clone).length,count);
 assert.equal(S.parts(d).filter(p=>p.key==='joint').length,count);
 const cables=E.cables(s);
 assert.equal(cables.length,count);
 for(const [i,p] of nodes.entries()){
  assert.equal(p.angle,0);
  assert.equal(p.type,points[i][2]);
  assert.equal(p.inner,points[i][0]===.5);
  assert.deepEqual(E.warp(cables[i].lower,s),p.lower);
  assert.deepEqual(E.warp(cables[i].upper,s),p.upper);
  assert.equal(S.nodes(clone)[i].type,p.type);
 }
 const model=K.run(d,groups),copy=K.run(clone),bill=K.bill(model,C),get=key=>bill.rows.find(p=>p.key===key)?.qty||0;
 assert.ok(Math.abs(copy.base.mass-model.base.mass)<1e-6);
 assert.equal(get('pad'),count*2);
 assert.equal(get('eye')+get('link')+get('turn'),count*2);
 assert.equal(get('nut'),count*8);
 if(count%3===0){assert(model.base.valid);assert.equal(model.sol.rows.length,count);assert.ok(Math.abs(model.sol.rows.reduce((a,v)=>a+v.v,0)-model.base.weight)<1e-6);}
 if(count>=2)assert(model.perimeter>19.6);
}
const vertical={...state,kit:K.clean({vertical:true})};
const v=S.snapshot(vertical,true);
assert(S.nodes(v).every(n=>n.angle===0));assert(!S.standard(v));
assert(S.standard(S.snapshot({...state,kit:{points:S.layout(state)}})));
assert(E.cables(vertical).every(c=>c.upper[0]===c.lower[0]&&c.upper[2]===c.lower[2]));
const p=[[0,0,1],[1,.5,2],[.5,.25,0],[.25,.25,1]];
const d=S.snapshot({...state,kit:K.clean({points:p})});
assert.equal(S.braces(d).length,3);assert(S.struts(d).length>0);
assert(!S.validPoints([[1,0,4]]));assert(!S.validPoints([[-1,0,1]]));
assert(!S.validPoints(Array(13).fill([.5,.2,0])));
assert(!S.decode(S.encode(d)+',1'));
assert(S.check(S.snapshot({...state,kit:{points:[[.2,.5,2],[.2,.5,1]]}})));
for(const name of ['ceiling-original.html','ceiling-recesses-down.html','suspension.html','estimate.html','index.html','connectors.html']){
 const text=fs.readFileSync(__dirname+'/../'+name,'utf8');
 assert(text.includes('back.js'));assert(!text.includes('_blank'));
}
for(const name of ['connectors.js','mounts.js','rigging-ui.js','estimate.js','suspension-view.js']){
 const code=fs.readFileSync(__dirname+'/../'+name,'utf8');
 assert(!code.includes('_blank')&&!code.includes('window.open(')&&!code.includes('kit-ribbons'));
}
console.log('Variable 1–12 supports, mixed hardware, braces, loads, exports, links and navigation verified.');
