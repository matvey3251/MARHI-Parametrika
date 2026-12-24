/* Static equilibrium of the lower frame in its specified pose. Metres, Y up, N.
 * Massless straight cables, hinged ends, rigid frame, gravity only. No ratings,
 * preload, displacement compatibility, stability or anchor checks are inferred.
 * Equilibrium matrix: https://doi.org/10.3390/machines3030223 §4.1.
 */
(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  else root.FormaLoads = api;
})(typeof window !== 'undefined' ? window : globalThis, function () {
  'use strict';
  const G = 9.80665;
  const axes = [0, 1, 2];
  const point = p => Array.isArray(p) && p.length === 3 && axes.every(i => Number.isFinite(p[i]));
  const sub = (p, q) => p.map((x, i) => x - q[i]);
  const cross = ([x, y, z], [a, b, c]) => [y*c - z*b, z*a - x*c, x*b - y*a];
  const dot = (p, q) => p.reduce((n, x, i) => n + x*q[i], 0);
  const norm = p => Math.hypot(...p);
  const EPS = 1e-9; // dimensionless residual after scaling by weight and lever arm

  // Solve the equality constraints for a given set of participating cables.
  // Pivoted Gram-Schmidt on the rows, with a second orthogonalization pass.
  // Projecting onto the row space picks minimum sum(T_i²) on this face.
  function face(A, b, mask) {
    const rows = A.map((row, i) => ({
      q: row.map((v, j) => mask & (1 << j) ? v : 0), rhs: b[i]
    }));
    const t = Array(A[0].length).fill(0);
    let rank = 0;
    while (rows.length) {
      let pivot = 0;
      for (let i = 1; i < rows.length; i++) {
        if (dot(rows[i].q, rows[i].q) > dot(rows[pivot].q, rows[pivot].q)) pivot = i;
      }
      const {q, rhs} = rows.splice(pivot, 1)[0], size = norm(q);
      if (size < 1e-11) break;
      rank++;
      const k = rhs / size;
      for (let j = 0; j < t.length; j++) {
        q[j] /= size;
        t[j] += q[j] * k;
      }
      for (const r of rows) {
        for (let pass = 0; pass < 2; pass++) {
          const d = dot(r.q, q);
          for (let j = 0; j < t.length; j++) r.q[j] -= d*q[j];
          r.rhs -= d*k;
        }
      }
    }
    if (t.some(x => !Number.isFinite(x) || x < -EPS)) return {rank};
    for (let i = 0; i < t.length; i++) if (t[i] < 0) t[i] = 0;
    if (A.some((r, i) => Math.abs(dot(r, t) - b[i]) > EPS)) return {rank};
    return {t, rank};
  }

  // With positive vertical components, feasible tensions form a bounded set.
  // Its vertices are solutions on independent column subsets. All nonempty
  // supports cover those vertices as well as the minimum-norm solution.
  function distribute(A, b) {
    let best, cost = Infinity, rank;
    const lo = Array(A[0].length).fill(Infinity), hi = Array(A[0].length).fill(0);
    for (let mask = (1<<A[0].length)-1; mask; mask--) {
      const result = face(A, b, mask), t = result.t;
      if (mask === (1<<A[0].length)-1) rank = result.rank;
      if (!t) continue;
      const c = dot(t, t);
      if (c < cost) { cost = c; best = t; }
      for (let i = 0; i < lo.length; i++) {
        lo[i] = Math.min(lo[i], t[i]);
        hi[i] = Math.max(hi[i], t[i]);
      }
    }
    return {best, lo, hi, rank};
  }

  function solve(nodes, loads, preview = false) {
    const base = {
      valid: false, mass: 0, weight: 0, center: null, origin: null, rows: [],
      rank: null, indeterminate: false, force: null, moment: null, reaction: null,
      assisted: null, reason: ''
    };
    const fail = reason => ({...base, reason});
    if (!Array.isArray(loads)) return fail('Задайте массы и их координаты.');
    const first = [0, 0, 0];
    let mass = 0;
    for (const load of loads) {
      if (!point(load?.p) || !Number.isFinite(load.kg) || load.kg < 0)
        return fail('Проверьте координаты и массы. Отрицательная масса недопустима.');
      mass += load.kg;
      for (const i of axes) first[i] += load.kg * load.p[i];
    }
    if (!mass) return fail('Задайте ненулевую массу подвешенной конструкции.');
    const weight = mass * G, center = first.map(x => x / mass);
    if (!point(center) || !Number.isFinite(weight)) return fail('Массы или координаты вне диапазона.');
    Object.assign(base, {mass, weight, center});
    if (!Array.isArray(nodes) || !nodes.length || nodes.length > 12 || [...nodes].some(n => !point(n?.upper) || !point(n?.lower)))
      return fail('Нужны координаты обоих концов всех тросов.');
    if (nodes.some(n => n.outside)) return fail('Ось подвеса выходит за границу перекрытия. Проверьте геометрию.');
    const d = nodes.map(n => sub(n.upper, n.lower));
    if (d.some(p => !(p[1] > 0) || !Number.isFinite(norm(p))))
      return fail('Верхний конец каждого троса должен находиться выше нижнего.');
    const unit = d.map(p => { const len = norm(p); return p.map(x => x / len); });
    const origin = axes.map(i => nodes.reduce((s, n) => s + n.lower[i], 0) / nodes.length);
    base.origin = origin;
    const arms = nodes.map(n => sub(n.lower, origin));
    const scale = Math.max(1e-6, ...arms.map(norm));
    // Unknowns are tensions divided by weight. Each column represents the
    // force and the moment of a unit tension applied at its lower attachment.
    const column = (f, r) => [...f, ...cross(r, f).map(x => x / scale)];
    const columns = unit.map((u, i) => column(u, arms[i]));
    const target = column([0, 1, 0], sub(center, origin));
    if (!Number.isFinite(scale) || [target, ...columns].some(p => p.some(x => !Number.isFinite(x))))
      return fail('Проверьте размеры и координаты опор.');
    const matrix = target.map((_, i) => columns.map(c => c[i]));
    function scenario(help) {
      // Optional support force acts at origin. It cannot supply any couple.
      // Keep Fy and all three moments even when Fx/Fz can be compensated.
      const constraints = help ? [1, 3, 4, 5] : [0, 1, 2, 3, 4, 5];
      const A=constraints.map(i=>matrix[i]),b=constraints.map(i=>target[i]);
      // Screening only. If the unconstrained minimum is positive, it is also
      // the constrained minimum. Always enumerate bounds on the final layout.
      const candidate=preview?face(A,b,(1<<nodes.length)-1):null;
      const {best, lo, hi, rank}=preview?{best:candidate.t,lo:candidate.t,hi:candidate.t,rank:candidate.rank}:distribute(A,b);
      if (!best) return {...base, rank};
      const residual = matrix.map((r, i) => (dot(r, best) - target[i]) * weight);
      const force = residual.slice(0, 3), moment = residual.slice(3).map(v => v * scale);
      const reaction = help ? [-force[0], 0, -force[2]] : [0, 0, 0];
      const rows = unit.map(([x, y, z], i) => {
        const t = weight * best[i], horizontal = Math.hypot(x, z);
        return {v: y*t, h: horizontal*t, t, fx: x*t, fz: z*t,
          angle: Math.atan2(horizontal, y) * 180/Math.PI, slack: best[i] <= EPS,
          tMin: lo[i]*weight, tMax: hi[i]*weight};
      });
      const indeterminate = hi.some((v, i) => v - lo[i] > 10*EPS);
      let reason = help
        ? 'Условное равновесие требует дополнительной горизонтальной связи в центре всех нижних точек. В модели этой связи нет.'
        : 'Силы и моменты уравновешены в заданном положении.';
      if (indeterminate) reason += ' Показан один вариант с минимумом суммы квадратов натяжений.';
      if (rows.some(r => r.slack)) reason += ' Есть ненатянутые тросы.';
      return {...base, valid: true, reason, rows, rank, indeterminate, force, moment, reaction};
    }
    const result = scenario(false);
    if (result.valid || preview) return result;
    const assisted = scenario(true);
    result.reason = 'Тросы не уравновешивают конструкцию в этом положении.';
    if (assisted.valid) result.assisted = assisted;
    else result.reason += ' Одной горизонтальной реакции в центре нижних точек тоже недостаточно.';
    return result;
  }
  return {solve, G};
});
