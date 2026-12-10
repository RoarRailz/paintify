/** Geometria tablicy. Oś Y w dół, obrót w stopniach wokół środka obiektu. */

export const SHAPE_TYPES = ["rect", "roundRect", "ellipse", "diamond", "cylinder"];

export function clamp(value, min, max) {
  return Math.min(max, Math.max(min, value));
}

export function snap(value, size) {
  if (!size) return value;
  return Math.round(value / size) * size;
}

export function localToWorld(obj, lx, ly) {
  const r = ((obj.rotation || 0) * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return {
    x: obj.x + lx * c - ly * s,
    y: obj.y + lx * s + ly * c,
  };
}

export function worldToLocal(obj, wx, wy) {
  const r = ((obj.rotation || 0) * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  const dx = wx - obj.x;
  const dy = wy - obj.y;
  return {
    x: dx * c + dy * s,
    y: -dx * s + dy * c,
  };
}

export function screenToWorld(sx, sy, viewport, width, height) {
  return {
    x: viewport.x + (sx - width / 2) / viewport.zoom,
    y: viewport.y + (sy - height / 2) / viewport.zoom,
  };
}

export function worldToScreen(wx, wy, viewport, width, height) {
  return {
    x: (wx - viewport.x) * viewport.zoom + width / 2,
    y: (wy - viewport.y) * viewport.zoom + height / 2,
  };
}

export function zoomAt(viewport, sx, sy, width, height, nextZoom) {
  const world = screenToWorld(sx, sy, viewport, width, height);
  const zoom = clamp(nextZoom, 0.1, 4);
  return {
    x: world.x - (sx - width / 2) / zoom,
    y: world.y - (sy - height / 2) / zoom,
    zoom,
  };
}

const SIDES = {
  n: { x: 0, y: -1 },
  s: { x: 0, y: 1 },
  w: { x: -1, y: 0 },
  e: { x: 1, y: 0 },
};

export function anchorPoint(obj, side) {
  const hw = obj.width / 2;
  const hh = obj.height / 2;
  const local = {
    n: { x: 0, y: -hh },
    s: { x: 0, y: hh },
    w: { x: -hw, y: 0 },
    e: { x: hw, y: 0 },
  }[side];
  return localToWorld(obj, local.x, local.y);
}

export function outwardNormal(obj, side) {
  const n = SIDES[side];
  const r = ((obj.rotation || 0) * Math.PI) / 180;
  const c = Math.cos(r);
  const s = Math.sin(r);
  return { x: n.x * c - n.y * s, y: n.x * s + n.y * c };
}

export function nearestSide(obj, wx, wy, maxDist) {
  let best = null;
  for (const side of ["n", "s", "e", "w"]) {
    const p = anchorPoint(obj, side);
    const d = Math.hypot(p.x - wx, p.y - wy);
    if (d <= maxDist && (!best || d < best.distance)) {
      best = { objectId: obj.id, side, distance: d, x: p.x, y: p.y };
    }
  }
  return best;
}

export function inferredSide(from, to) {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  if (Math.abs(dx) >= Math.abs(dy)) return dx >= 0 ? "e" : "w";
  return dy >= 0 ? "s" : "n";
}

export function orthogonalPoints(start, startSide, startObj, end, endSide, endObj) {
  const na = startObj ? outwardNormal(startObj, startSide) : SIDES[startSide];
  const nb = endObj ? outwardNormal(endObj, endSide) : SIDES[endSide];
  const stub = 16;
  const A = { x: start.x + na.x * stub, y: start.y + na.y * stub };
  const B = { x: end.x + nb.x * stub, y: end.y + nb.y * stub };
  const startH = Math.abs(na.x) >= Math.abs(na.y);
  const endH = Math.abs(nb.x) >= Math.abs(nb.y);
  const pts = [start, A];
  if (startH && endH) {
    const midX = (A.x + B.x) / 2;
    pts.push({ x: midX, y: A.y }, { x: midX, y: B.y });
  } else if (!startH && !endH) {
    const midY = (A.y + B.y) / 2;
    pts.push({ x: A.x, y: midY }, { x: B.x, y: midY });
  } else if (startH && !endH) {
    pts.push({ x: B.x, y: A.y });
  } else {
    pts.push({ x: A.x, y: B.y });
  }
  pts.push(B, end);
  return pts;
}

export function arrowPolyline(arrow, resolve) {
  const start = { x: arrow.x1, y: arrow.y1 };
  const end = { x: arrow.x2, y: arrow.y2 };
  if (arrow.route === "straight") return [start, end];
  const startSide = arrow.startAttachment?.side || inferredSide(start, end);
  const endSide = arrow.endAttachment?.side || inferredSide(end, start);
  const startObj = arrow.startAttachment && resolve ? resolve(arrow.startAttachment.objectId) : null;
  const endObj = arrow.endAttachment && resolve ? resolve(arrow.endAttachment.objectId) : null;
  return orthogonalPoints(start, startSide, startObj, end, endSide, endObj);
}

export function isOrthogonal(points) {
  for (let i = 1; i < points.length; i += 1) {
    const a = points[i - 1];
    const b = points[i];
    if (Math.abs(a.x - b.x) > 1e-6 && Math.abs(a.y - b.y) > 1e-6) return false;
  }
  return true;
}

function aabbOf(points) {
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const minX = Math.min(...xs);
  const minY = Math.min(...ys);
  const maxX = Math.max(...xs);
  const maxY = Math.max(...ys);
  return { x: minX, y: minY, width: Math.max(maxX - minX, 1), height: Math.max(maxY - minY, 1) };
}

export function strokeWorldPoints(obj) {
  return obj.points.map((p) => localToWorld(obj, p.x, p.y));
}

export function objectBounds(obj, resolve) {
  if (obj.type === "arrow") return aabbOf(arrowPolyline(obj, resolve));
  if (obj.type === "stroke") return aabbOf(strokeWorldPoints(obj));
  const hw = obj.width / 2;
  const hh = obj.height / 2;
  return aabbOf(
    [
      [-hw, -hh],
      [hw, -hh],
      [hw, hh],
      [-hw, hh],
    ].map(([lx, ly]) => localToWorld(obj, lx, ly)),
  );
}

export function pointInObject(obj, wx, wy, zoom, resolve) {
  const threshold = Math.max(obj.style?.strokeWidth || 2, 8) / 2 + 6 / (zoom || 1);
  if (obj.type === "arrow") {
    return distanceToPolyline(wx, wy, arrowPolyline(obj, resolve)) <= threshold;
  }
  if (obj.type === "stroke") {
    return distanceToPolyline(wx, wy, strokeWorldPoints(obj)) <= threshold;
  }
  const local = worldToLocal(obj, wx, wy);
  const nx = local.x / (obj.width / 2);
  const ny = local.y / (obj.height / 2);
  if (obj.type === "ellipse") return nx * nx + ny * ny <= 1;
  if (obj.type === "diamond") return Math.abs(nx) + Math.abs(ny) <= 1;
  return Math.abs(local.x) <= obj.width / 2 && Math.abs(local.y) <= obj.height / 2;
}

function distanceToPolyline(wx, wy, points) {
  let best = Infinity;
  for (let i = 1; i < points.length; i += 1) {
    best = Math.min(best, distanceToSegment(wx, wy, points[i - 1], points[i]));
  }
  return best;
}

function distanceToSegment(px, py, a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const len = dx * dx + dy * dy;
  if (len === 0) return Math.hypot(px - a.x, py - a.y);
  const t = clamp(((px - a.x) * dx + (py - a.y) * dy) / len, 0, 1);
  return Math.hypot(px - (a.x + t * dx), py - (a.y + t * dy));
}

export function resizeFromHandle(original, handle, wx, wy) {
  const local = worldToLocal(original, wx, wy);
  let left = -original.width / 2;
  let right = original.width / 2;
  let top = -original.height / 2;
  let bottom = original.height / 2;
  const min = 8;
  if (handle.includes("e")) right = Math.max(local.x, left + min);
  if (handle.includes("w")) left = Math.min(local.x, right - min);
  if (handle.includes("s")) bottom = Math.max(local.y, top + min);
  if (handle.includes("n")) top = Math.min(local.y, bottom - min);
  const width = right - left;
  const height = bottom - top;
  const center = localToWorld(original, (left + right) / 2, (top + bottom) / 2);
  return { ...original, x: center.x, y: center.y, width, height };
}

export function rotationFromPointer(obj, wx, wy) {
  return (Math.atan2(wy - obj.y, wx - obj.x) * 180) / Math.PI + 90;
}

export function rectsIntersect(a, b) {
  return a.x < b.x + b.width && a.x + a.width > b.x && a.y < b.y + b.height && a.y + a.height > b.y;
}

export function handlesFor(obj) {
  if (!obj) return [];
  if (obj.type === "arrow") {
    return [
      { id: "start", x: obj.x1, y: obj.y1 },
      { id: "end", x: obj.x2, y: obj.y2 },
    ];
  }
  if (obj.type === "stroke") return [];
  const hw = obj.width / 2;
  const hh = obj.height / 2;
  const spots = {
    nw: [-hw, -hh],
    n: [0, -hh],
    ne: [hw, -hh],
    e: [hw, 0],
    se: [hw, hh],
    s: [0, hh],
    sw: [-hw, hh],
    w: [-hw, 0],
  };
  const handles = Object.entries(spots).map(([id, [lx, ly]]) => ({ id, ...localToWorld(obj, lx, ly) }));
  handles.push({ id: "rotate", ...localToWorld(obj, 0, -hh - 28) });
  return handles;
}
