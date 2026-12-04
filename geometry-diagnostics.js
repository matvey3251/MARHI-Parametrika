(function (root, factory) {
  const api = factory();
  if (typeof module === 'object' && module.exports) module.exports = api;
  root.GeometryDiagnostics = api;
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';
  const EPSILON = 1e-9;
  const MIN_FEATURE = 0.003;
  const subtract = (a, b) => a.map((value, i) => value - b[i]);
  const dot = (a, b) => a.reduce((sum, value, i) => sum + value * b[i], 0);
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const distance = (a, b) => Math.hypot(...subtract(a, b));

  function bounds(points) {
    return points[0].map((_, axis) => [Math.min(...points.map(p => p[axis])), Math.max(...points.map(p => p[axis]))]);
  }

  function boxesOverlap(a, b, margin = 0) {
    return a.every((range, axis) => range[0] <= b[axis][1] + margin + EPSILON && b[axis][0] <= range[1] + margin + EPSILON);
  }

  // Triangle SAT: plane normals, nine edge cross products, and in-plane axes
  // handle arbitrary spatial orientations as well as coplanar triangles.
  function trianglesIntersect(first, second) {
    if (!boxesOverlap(bounds(first), bounds(second))) return false;
    const edges = triangle => triangle.map((p, i) => subtract(triangle[(i + 1) % 3], p));
    const a = edges(first), b = edges(second);
    const normalA = cross(a[0], a[1]), normalB = cross(b[0], b[1]);
    if (Math.hypot(...normalA) < 1e-15 || Math.hypot(...normalB) < 1e-15) return false;
    const axes = [normalA, normalB];
    for (const edgeA of a) for (const edgeB of b) axes.push(cross(edgeA, edgeB));
    for (const edge of a) axes.push(cross(normalA, edge));
    for (const edge of b) axes.push(cross(normalB, edge));
    for (const axis of axes) {
      const length = Math.hypot(...axis);
      if (length < 1e-15) continue;
      const unit = axis.map(value => value / length);
      const rangeA = first.map(p => dot(p, unit)), rangeB = second.map(p => dot(p, unit));
      if (Math.max(...rangeA) < Math.min(...rangeB) - EPSILON || Math.max(...rangeB) < Math.min(...rangeA) - EPSILON) return false;
    }
    return true;
  }

  function pointSegmentDistance(point, a, b) {
    const edge = subtract(b, a), denominator = dot(edge, edge);
    const t = denominator ? Math.max(0, Math.min(1, dot(subtract(point, a), edge) / denominator)) : 0;
    return distance(point, a.map((value, i) => value + t * edge[i]));
  }

  function orientation(a, b, c) {
    return (b[0] - a[0]) * (c[1] - a[1]) - (b[1] - a[1]) * (c[0] - a[0]);
  }

  function segmentsIntersect(a, b, c, d) {
    const abC = orientation(a, b, c), abD = orientation(a, b, d);
    const cdA = orientation(c, d, a), cdB = orientation(c, d, b);
    if (((abC > 0 && abD < 0) || (abC < 0 && abD > 0)) && ((cdA > 0 && cdB < 0) || (cdA < 0 && cdB > 0))) return true;
    return pointSegmentDistance(a, c, d) <= EPSILON || pointSegmentDistance(b, c, d) <= EPSILON || pointSegmentDistance(c, a, b) <= EPSILON || pointSegmentDistance(d, a, b) <= EPSILON;
  }

  function containsPoint(polygon, point) {
    let inside = false;
    for (let i = 0, j = polygon.length - 1; i < polygon.length; j = i++) {
      const a = polygon[i], b = polygon[j];
      if (pointSegmentDistance(point, a, b) <= EPSILON) return true;
      if ((a[1] > point[1]) !== (b[1] > point[1]) && point[0] < (b[0] - a[0]) * (point[1] - a[1]) / (b[1] - a[1]) + a[0]) inside = !inside;
    }
    return inside;
  }

  function polygonDistance(a, b) {
    if (containsPoint(a, b[0]) || containsPoint(b, a[0])) return 0;
    let minimum = Infinity;
    for (let i = 0; i < a.length; i++) for (let j = 0; j < b.length; j++) {
      const nextA = a[(i + 1) % a.length], nextB = b[(j + 1) % b.length];
      if (segmentsIntersect(a[i], nextA, b[j], nextB)) return 0;
      minimum = Math.min(minimum, pointSegmentDistance(a[i], b[j], nextB), pointSegmentDistance(nextA, b[j], nextB), pointSegmentDistance(b[j], a[i], nextA), pointSegmentDistance(nextB, a[i], nextA));
    }
    return minimum;
  }

  function shell(cell, state, surfaceY, inverted) {
    const influence = cell.f || 0;
    const opening = Math.min(0.65, state.opening * (state.rules.opening ? 1 - state.openingGain * influence : 1));
    const depth = state.depth * (state.rules.depth ? 1 - state.depthGain + state.depthGain * influence : 1);
    const baseY = surfaceY(cell.p[0], cell.p[1]);
    const innerY = baseY + (inverted ? 1 : -1) * depth;
    const outer = cell.poly.map(p => [p[0], baseY, p[1]]);
    const inner = cell.poly.map(p => [cell.p[0] + (p[0] - cell.p[0]) * opening, innerY, cell.p[1] + (p[1] - cell.p[1]) * opening]);
    const triangles = [];
    for (let i = 0; i < outer.length; i++) {
      const next = (i + 1) % outer.length;
      triangles.push([outer[i], outer[next], inner[next]], [outer[i], inner[next], inner[i]]);
    }
    for (let i = 1; i < inner.length - 1; i++) triangles.push([inner[0], inner[i], inner[i + 1]]);
    return { outer, inner, triangles, bounds: bounds(outer.concat(inner)) };
  }

  function shrinkTriangle(triangle) {
    const center = triangle[0].map((_, axis) => triangle.reduce((sum, p) => sum + p[axis] / 3, 0));
    return triangle.map(p => p.map((value, axis) => center[axis] + (value - center[axis]) * (1 - 1e-7)));
  }

  function inspect(cells, state, surfaceY, inverted) {
    const issues = [], valid = [];
    const requestedGap = Math.max(0, state.gap || 0) / 1000;
    const gapTolerance = Math.max(1e-6, requestedGap * 0.001);
    function issue(type, message, indexes) { issues.push({ type, message, cells: indexes }); }
    cells.forEach((cell, index) => {
      if (!cell || !Array.isArray(cell.poly) || cell.poly.length < 3 || !cell.poly.every(p => p.length === 2 && p.every(Number.isFinite)) || !cell.p || !cell.p.every(Number.isFinite)) {
        issue('invalid', 'Некорректный контур ячейки.', [index]); return;
      }
      const geometry = shell(cell, state, surfaceY, inverted);
      if (!geometry.outer.concat(geometry.inner).every(p => p.every(Number.isFinite))) {
        issue('invalid', 'Геометрия содержит неопределённые координаты.', [index]); return;
      }
      const smallEdge = [geometry.outer, geometry.inner].some(loop => loop.some((p, i) => distance(p, loop[(i + 1) % loop.length]) < MIN_FEATURE - EPSILON));
      if (smallEdge) issue('short-edge', 'Ребро короче 3 мм.', [index]);
      const narrow = geometry.inner.some((p, i) => {
        const next = (i + 1) % geometry.inner.length;
        return Math.min(pointSegmentDistance(p, geometry.outer[i], geometry.outer[next]), pointSegmentDistance(geometry.inner[next], geometry.outer[i], geometry.outer[next]), pointSegmentDistance(geometry.outer[i], p, geometry.inner[next]), pointSegmentDistance(geometry.outer[next], p, geometry.inner[next])) < MIN_FEATURE - EPSILON;
      });
      if (narrow) issue('narrow-face', 'Ширина складки меньше 3 мм.', [index]);
      valid.push({ index, cell, geometry, planBounds: bounds(cell.poly), triangles: geometry.triangles.map(triangle => { const points = shrinkTriangle(triangle); return { points, bounds: bounds(points) }; }) });
    });
    for (let i = 0; i < valid.length; i++) for (let j = i + 1; j < valid.length; j++) {
      const a = valid[i], b = valid[j], indexes = [a.index, b.index];
      if (requestedGap > 0 && boxesOverlap(a.planBounds, b.planBounds, requestedGap) && polygonDistance(a.cell.poly, b.cell.poly) < requestedGap - gapTolerance) issue('gap', 'Зазор между контурами меньше заданного.', indexes);
      if (!boxesOverlap(a.geometry.bounds, b.geometry.bounds)) continue;
      const intersect = a.triangles.some(first => b.triangles.some(second => boxesOverlap(first.bounds, second.bounds) && trianglesIntersect(first.points, second.points)));
      if (intersect) issue('intersection', 'Оболочки ячеек пересекаются в 3D.', indexes);
    }
    return { issues, checkedCells: valid.length, scope: 'Проверены треугольники оболочек, зазоры между переданными контурами в плане и элементы меньше 3 мм. Граничное касание без захода граней друг в друга исключено микроскопическим отступом треугольников. Прочность, крепления и пригодность к изготовлению не рассчитывались.' };
  }

  return { inspect, trianglesIntersect, polygonDistance, shell, bounds, boxesOverlap, pointSegmentDistance };
});
