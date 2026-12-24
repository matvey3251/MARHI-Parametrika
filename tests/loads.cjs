'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), vm = require('node:vm');
const S = require('../suspension.js'), E = require('../ceiling-edit-geometry.js');
const {solve, G} = require('../loads.js');
assert.equal(G, 9.80665);
const near = (a, b, tol=1e-7) => assert(Math.abs(a-b) < tol, a+' differs from '+b);
const src = {width:1.8, length:8, count:220, drop:.55, edit:E.clean()};
const original = S.nodes(S.snapshot(src));
const point = (x=0, z=0, kg=60) => [{p:[x, 2.95, z], kg}];
const W = 60*G;

// Independently sum every force and moment about the world origin, including
// the extra horizontal force only for an explicitly assisted scenario.
function check(nodes, loads, result) {
  const {valid, assisted} = result;
  assert.equal(!!assisted && valid, false);
  if (!valid) {
    assert.deepEqual(result.rows, []);
    assert.equal(result.force, null);
    assert.equal(result.moment, null);
    assert.equal(result.reaction, null);
    assert(result.reason);
    if (!assisted) return;
  }
  const r = valid ? result : assisted;
  assert(r.valid);
  assert.equal(r.rows.length, 6);
  const F = [0,0,0], M = [0,0,0];
  function apply([x,y,z],[u,v,w]) {
    F[0] += u; F[1] += v; F[2] += w;
    M[0] += y*w-z*v; M[1] += z*u-x*w; M[2] += x*v-y*u;
  }
  for (const {p,kg} of loads) apply(p,[0,-G*kg,0]);
  for (const [i,n] of nodes.entries()) {
    const row = r.rows[i];
    for (const k of ['v','h','t','angle','fx','fz','tMin','tMax']) assert(Number.isFinite(row[k]));
    assert(row.tMin >= 0 && row.t >= row.tMin-1e-8 && row.t <= row.tMax+1e-8);
    near(row.t, Math.hypot(row.h, row.v));
    near(row.h, Math.hypot(row.fx, row.fz));
    const f = [row.fx,row.v,row.fz], a = n.upper, b = n.lower;
    for (let j=0; j<3; j++) near(f[j], (a[j]-b[j])*row.v/(a[1]-b[1]));
    apply(b,f);
  }
  F.forEach((v,i)=>near(v,r.force[i],1e-5));
  near(r.reaction[1],0);
  apply(r.origin,r.reaction);
  for (const v of [...F,...M,...r.moment]) near(v,0,1e-5);
}

// Symmetric arrangement. The min-norm distribution is one of infinitely
// many equilibria: individual force ranges are NOT rated capacities.
const reference = solve(original,point());
check(original,point(),reference);
assert(reference.valid && reference.indeterminate);
assert.equal(reference.rank,4);
near(reference.weight,W);
for (const [i,r] of reference.rows.entries()) {
  near(r.v,W/6);
  near(r.h,r.v*.72/.55);
  near(r.fx,(i%2 ? -1 : 1)*r.h);
  near(r.t,161.5485684544);
  near(r.angle,52.6241925045);
  near(r.tMin,0);
  near(r.tMax,(i===2 || i===3 ? 3 : 1.5)*r.t);
}

// Shift the centre of mass along the span. For small shifts the optimal
// vertical reactions vary linearly from station to station.
for (const z of [-3.8,-3.3,-1.2,0,.7,1.9,3.8]) {
  const loads = point(0,z);
  const out = solve(original,loads);
  check(original,loads,out); assert(out.valid);
  if (Math.abs(z) <= 1.9) out.rows.forEach((r,i)=>near(r.v,W*(1/6+((i>>1)-1)*z/(4*3.8))));
  if (Math.abs(z)===3.8) {
    assert.equal(out.rows.filter(r=>r.slack).length,4);
    assert.equal(out.indeterminate,false);
  }
  if (z===-3.3) {
    near(out.rows[4].v,0); near(out.rows[2].v,W*.5/(2*3.8));
  }
}
const outside = solve(original,point(0,4));
assert(!outside.valid && !outside.assisted);

// A transverse eccentricity upsets horizontal force balance despite the
// centre of mass being inside the footprint. A separate restraint is needed.
for (const x of [-.3,.1]) {
  const loads = point(x);
  const out = solve(original,loads);
  assert(!out.valid && out.assisted?.valid);
  check(original,loads,out);
  near(out.assisted.reaction[0],W*x/.9*.72/.55);
  near(out.assisted.reaction[2],0);
  out.assisted.rows.forEach((r,i)=>near(r.v,W/6*(1+(i%2?1:-1)*x/.9)));
}
const two = [{p:[.3,1,1],kg:20},{p:[-.15,2,-.5],kg:40}];
const balanced = solve(original,two);
check(original,two,balanced);
near(balanced.center[1],5/3);
near(balanced.rows[0].t,reference.rows[0].t);

// An actual one-sided resize changes inclinations and introduces a net
// lateral force even for a load centred on the resized footprint.
const wider = S.nodes(S.snapshot(E.resizeEdge(src,3,0,-.2).state));
const changed = solve(wider,point(-.1));
assert(!changed.valid && changed.assisted);
check(wider,point(-.1),changed);
near(changed.assisted.reaction[0],-W*.1/.55);
assert(changed.assisted.rows[0].t > changed.assisted.rows[1].t);
const longer = S.nodes(S.snapshot(E.resizeEdge(src,2,2,.25).state));
const skew = solve(longer,point(0,.125));
assert(!skew.valid && skew.assisted.reaction[2] > 0);
check(longer,point(0,.125),skew);

// Independent six-equation fixture. The three pairs have opposed horizontal
// forces along their chords, with distinct known vertical forces and heights.
const ps = [[-1,2.7,-3],[1.2,2.7,-3.3],[-1.3,2.6,.2],[1,2.6,-.1],[-1.2,2.8,3.8],[.8,2.8,4]];
const w = [5,9,12,11,7,10], full = ps.map(([x,y,z],i)=>{
  const a=ps[i^1], k=[.8,1,.46][i>>1];
  return {lower:[x,y,z],upper:[x+k*(a[0]-x)/w[i],y+1,z+k*(a[2]-z)/w[i]]};
});
const data = ps.map((p,i)=>({p,kg:w[i]}));
const exact = solve(full,data);
assert(exact.valid && !exact.indeterminate && exact.rank===6);
check(full,data,exact);
exact.rows.forEach((r,i)=>near(r.v,G*w[i]));

const vertical = original.map(n=>({...n, upper:[n.lower[0],3.5,n.lower[2]]}));
const simple = solve(vertical,point(.3,1));
assert(simple.valid && simple.rank===3);
simple.rows.forEach(r=>near(r.t,r.v));
check(vertical,point(.3,1),simple);

// Non-planar edits, rounded shared-link snapshots, oblique cables and a
// distinctly asymmetric mass. Never present an unbalanced set as valid.
let counts = [0,0,0];
for (let k=0; k<50; k++) {
  const state = structuredClone(src);
  state.edit.edges.forEach((p,i)=>p.forEach((_,j)=>p[j]=.12*Math.sin(k*7+i*2+j*5)));
  const d = S.decode(S.encode(S.snapshot(state,!!(k%2))));
  assert(d);
  const nodes = S.nodes(d), loads = point(.1,.32);
  const out = solve(nodes,loads);
  check(nodes,loads,out);
  counts[out.valid?0:out.assisted?1:2]++;
}
assert(counts[1] > 0);

for (const bad of [null,[],point(0,0,0),point(0,0,-1),point(NaN),point(0,Infinity),point(0,0,Infinity),[{p:[0,1],kg:1}]]) {
  const out = solve(original,bad);
  assert(!out.valid && !out.assisted && out.reason);
}
for (const bad of [null,[],Array(6),Array(13).fill(original[0]),...[
  {outside:true},{upper:[0,1,0]},{lower:[0,NaN,0]},{lower:[0,3.5,0]}
].map(patch=>[{...original[0],...patch},...original.slice(1)])]) {
  const out = solve(bad,point());
  assert(!out.valid && !out.assisted && out.reason);
}
const sandbox = {window:{}};
vm.runInNewContext(fs.readFileSync(__dirname+'/../loads.js','utf8'),sandbox);
near(sandbox.window.FormaLoads.solve(original,point()).rows[0].t,reference.rows[0].t);
console.log('Loads: six-axis balance, minimum norm, tension bounds, slack cables, assisted reactions, malformed data, 50 edited frames and browser binding passed.');
