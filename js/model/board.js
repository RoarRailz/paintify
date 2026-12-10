import {
  SHAPE_TYPES,
  anchorPoint,
  clamp,
  objectBounds,
  pointInObject,
  rectsIntersect,
  snap,
} from "./geometry.js";

export function createId() {
  return crypto.randomUUID();
}

export function clone(value) {
  return structuredClone(value);
}

export function baseStyle() {
  return {
    stroke: "#1f2933",
    fill: "#ffffff",
    strokeWidth: 2,
    fontSize: 16,
    fontFamily: "sans-serif",
    textColor: "#1f2933",
    textAlign: "center",
  };
}

export function createLayer(name = "Warstwa 1") {
  return {
    id: createId(),
    name,
    visible: true,
    locked: false,
    opacity: 1,
    objects: [],
  };
}

export function nextBoardName(existingNames, base = "Tablica") {
  const taken = new Set(existingNames);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}

export function createBoard(existingNames = [], labels = {}) {
  const boardName = labels.board || "Tablica";
  const layerName = labels.layer || "Warstwa";
  const layer = createLayer(`${layerName} 1`);
  const now = new Date().toISOString();
  return {
    id: createId(),
    schemaVersion: 1,
    name: nextBoardName(existingNames, boardName),
    revision: 0,
    createdAt: now,
    updatedAt: now,
    viewport: { x: 0, y: 0, zoom: 1 },
    grid: { visible: true, size: 20, snap: true },
    activeLayerId: layer.id,
    layers: [layer],
  };
}

export function isShape(obj) {
  return SHAPE_TYPES.includes(obj?.type);
}

export function objectMap(board) {
  const map = new Map();
  for (const layer of board.layers) {
    for (const obj of layer.objects) map.set(obj.id, obj);
  }
  return map;
}

export function collectImageIds(board) {
  const ids = [];
  for (const layer of board.layers) {
    for (const obj of layer.objects) {
      if (obj.type === "image" && obj.imageId) ids.push(obj.imageId);
    }
  }
  return ids;
}

export function syncArrowBox(arrow) {
  const minX = Math.min(arrow.x1, arrow.x2);
  const minY = Math.min(arrow.y1, arrow.y2);
  const maxX = Math.max(arrow.x1, arrow.x2);
  const maxY = Math.max(arrow.y1, arrow.y2);
  arrow.x = (minX + maxX) / 2;
  arrow.y = (minY + maxY) / 2;
  arrow.width = Math.max(maxX - minX, 1);
  arrow.height = Math.max(maxY - minY, 1);
  return arrow;
}

export function refreshAttachments(board) {
  const map = objectMap(board);
  for (const layer of board.layers) {
    for (const obj of layer.objects) {
      if (obj.type !== "arrow") continue;
      for (const end of ["start", "end"]) {
        const key = end === "start" ? "startAttachment" : "endAttachment";
        const attachment = obj[key];
        if (!attachment) continue;
        const target = map.get(attachment.objectId);
        if (!isShape(target) || !["n", "s", "e", "w"].includes(attachment.side)) {
          obj[key] = null;
          continue;
        }
        const point = anchorPoint(target, attachment.side);
        if (end === "start") {
          obj.x1 = point.x;
          obj.y1 = point.y;
        } else {
          obj.x2 = point.x;
          obj.y2 = point.y;
        }
      }
      syncArrowBox(obj);
    }
  }
  return board;
}

export function activeLayer(board) {
  return board.layers.find((layer) => layer.id === board.activeLayerId) || null;
}

export function layerEditable(layer) {
  if (!layer) return { ok: false, error: "hidden" };
  if (layer.locked) return { ok: false, error: "locked" };
  if (!layer.visible) return { ok: false, error: "hidden" };
  return { ok: true };
}

export function addObject(board, object) {
  const next = clone(board);
  const layer = activeLayer(next);
  const gate = layerEditable(layer);
  if (!gate.ok) return { ok: false, error: gate.error, board };
  layer.objects.push(object);
  return { ok: true, board: refreshAttachments(next) };
}

export function createShape(type, x, y, width = 160, height = 80, style = baseStyle()) {
  return {
    id: createId(),
    type,
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    text: "",
    style: { ...style, textAlign: "center" },
  };
}

export function createText(x, y, style = baseStyle()) {
  return {
    id: createId(),
    type: "text",
    x,
    y,
    width: 160,
    height: 28,
    rotation: 0,
    opacity: 1,
    text: "",
    style: { ...style, fill: null, textAlign: "left" },
  };
}

export function createArrow(x1, y1, x2, y2, style = baseStyle()) {
  const arrow = {
    id: createId(),
    type: "arrow",
    x: 0,
    y: 0,
    width: 1,
    height: 1,
    rotation: 0,
    opacity: 1,
    x1,
    y1,
    x2,
    y2,
    route: "orthogonal",
    head: "end",
    label: "",
    startAttachment: null,
    endAttachment: null,
    style: { ...style, fill: null },
  };
  return syncArrowBox(arrow);
}

export function createStroke(worldPoints, style = baseStyle()) {
  const xs = worldPoints.map((p) => p.x);
  const ys = worldPoints.map((p) => p.y);
  const minX = Math.min(...xs);
  const maxX = Math.max(...xs);
  const minY = Math.min(...ys);
  const maxY = Math.max(...ys);
  const x = (minX + maxX) / 2;
  const y = (minY + maxY) / 2;
  return {
    id: createId(),
    type: "stroke",
    x,
    y,
    width: Math.max(maxX - minX, 1),
    height: Math.max(maxY - minY, 1),
    rotation: 0,
    opacity: 1,
    points: worldPoints.map((p) => ({ x: p.x - x, y: p.y - y })),
    style: { ...style, fill: null },
  };
}

export function createImageObject(imageId, x, y, width, height, crop) {
  return {
    id: createId(),
    type: "image",
    x,
    y,
    width,
    height,
    rotation: 0,
    opacity: 1,
    imageId,
    crop: { ...crop },
  };
}

function eachObject(board, fn) {
  for (const layer of board.layers) {
    for (const obj of layer.objects) fn(obj, layer);
  }
}

export function translateObjects(board, ids, dx, dy) {
  const set = new Set(ids);
  const next = clone(board);
  eachObject(next, (obj, layer) => {
    if (!set.has(obj.id) || layer.locked || !layer.visible) return;
    if (obj.type === "arrow") {
      if (!obj.startAttachment) {
        obj.x1 += dx;
        obj.y1 += dy;
      }
      if (!obj.endAttachment) {
        obj.x2 += dx;
        obj.y2 += dy;
      }
      syncArrowBox(obj);
    } else {
      obj.x += dx;
      obj.y += dy;
    }
  });
  return refreshAttachments(next);
}

export function snapMove(board, obj, dx, dy) {
  if (!board.grid.snap || !obj) return { dx, dy };
  const size = board.grid.size;
  if (obj.type === "arrow") {
    return {
      dx: snap(obj.x1 + dx, size) - obj.x1,
      dy: snap(obj.y1 + dy, size) - obj.y1,
    };
  }
  return {
    dx: snap(obj.x + dx, size) - obj.x,
    dy: snap(obj.y + dy, size) - obj.y,
  };
}

export function updateObjects(board, ids, patcher) {
  const set = new Set(ids);
  const next = clone(board);
  eachObject(next, (obj, layer) => {
    if (!set.has(obj.id) || layer.locked || !layer.visible) return;
    patcher(obj);
    if (obj.type === "arrow") syncArrowBox(obj);
  });
  return refreshAttachments(next);
}

export function deleteObjects(board, ids) {
  const set = new Set(ids);
  const next = clone(board);
  for (const layer of next.layers) {
    if (layer.locked) continue;
    layer.objects = layer.objects.filter((obj) => !set.has(obj.id));
  }
  return refreshAttachments(next);
}

export function reorderObject(board, id, how) {
  const next = clone(board);
  for (const layer of next.layers) {
    const index = layer.objects.findIndex((obj) => obj.id === id);
    if (index < 0) continue;
    if (layer.locked || !layer.visible) return board;
    const [obj] = layer.objects.splice(index, 1);
    if (how === "front") layer.objects.push(obj);
    else if (how === "back") layer.objects.unshift(obj);
    else if (how === "up") layer.objects.splice(Math.min(layer.objects.length, index + 1), 0, obj);
    else if (how === "down") layer.objects.splice(Math.max(0, index - 1), 0, obj);
    else layer.objects.splice(index, 0, obj);
    break;
  }
  return next;
}

export function insertObjects(board, objects, dx = 16, dy = 16) {
  const next = clone(board);
  const layer = activeLayer(next);
  const gate = layerEditable(layer);
  if (!gate.ok) return { ok: false, error: gate.error, board, ids: [] };
  const ids = [];
  for (const source of objects) {
    const copy = clone(source);
    copy.id = createId();
    if (copy.type === "arrow") {
      copy.startAttachment = null;
      copy.endAttachment = null;
      copy.x1 += dx;
      copy.y1 += dy;
      copy.x2 += dx;
      copy.y2 += dy;
      syncArrowBox(copy);
    } else {
      copy.x += dx;
      copy.y += dy;
    }
    layer.objects.push(copy);
    ids.push(copy.id);
  }
  return { ok: true, board: refreshAttachments(next), ids };
}

export function duplicateObjects(board, ids, dx = 16, dy = 16) {
  const set = new Set(ids);
  const next = clone(board);
  const copies = [];
  eachObject(next, (obj, layer) => {
    if (!set.has(obj.id) || layer.locked || !layer.visible) return;
    const copy = clone(obj);
    copy.id = createId();
    if (copy.type === "arrow") {
      copy.startAttachment = null;
      copy.endAttachment = null;
      copy.x1 += dx;
      copy.y1 += dy;
      copy.x2 += dx;
      copy.y2 += dy;
      syncArrowBox(copy);
    } else {
      copy.x += dx;
      copy.y += dy;
    }
    layer.objects.push(copy);
    copies.push(copy.id);
  });
  return { board: refreshAttachments(next), ids: copies };
}

export function addLayer(board, layerWord = "Warstwa") {
  const next = clone(board);
  const n = next.layers.length + 1;
  const layer = createLayer(`${layerWord} ${n}`);
  next.layers.push(layer);
  next.activeLayerId = layer.id;
  return next;
}

export function setActiveLayer(board, id) {
  if (!board.layers.some((layer) => layer.id === id)) return board;
  const next = clone(board);
  next.activeLayerId = id;
  return next;
}

export function updateLayer(board, id, patch) {
  const next = clone(board);
  const layer = next.layers.find((item) => item.id === id);
  if (!layer) return board;
  if (patch.name !== undefined) {
    const name = String(patch.name).trim();
    layer.name = name || layer.name;
  }
  if (patch.visible !== undefined) layer.visible = Boolean(patch.visible);
  if (patch.locked !== undefined) layer.locked = Boolean(patch.locked);
  if (patch.opacity !== undefined) layer.opacity = clamp(Number(patch.opacity), 0, 1);
  return next;
}

export function deleteLayer(board, id) {
  if (board.layers.length <= 1) return { ok: false, error: "last-layer", board };
  const next = clone(board);
  const index = next.layers.findIndex((layer) => layer.id === id);
  if (index < 0) return { ok: false, error: "missing", board };
  next.layers.splice(index, 1);
  if (next.activeLayerId === id) {
    const neighbor = next.layers[Math.max(0, index - 1)];
    next.activeLayerId = neighbor.id;
  }
  return { ok: true, board: refreshAttachments(next) };
}

export function moveLayer(board, id, direction) {
  const next = clone(board);
  const index = next.layers.findIndex((layer) => layer.id === id);
  if (index < 0) return board;
  const target = index + direction;
  if (target < 0 || target >= next.layers.length) return board;
  const [layer] = next.layers.splice(index, 1);
  next.layers.splice(target, 0, layer);
  return next;
}

export function setBoardName(board, name) {
  const next = clone(board);
  const trimmed = String(name ?? "").trim();
  next.name = trimmed || next.name || "Tablica";
  return next;
}

export function setViewport(board, viewport) {
  const next = clone(board);
  next.viewport = {
    x: Number(viewport.x),
    y: Number(viewport.y),
    zoom: clamp(Number(viewport.zoom), 0.1, 4),
  };
  return next;
}

export function setGrid(board, patch) {
  const next = clone(board);
  if (patch.visible !== undefined) next.grid.visible = Boolean(patch.visible);
  if (patch.snap !== undefined) next.grid.snap = Boolean(patch.snap);
  if (patch.size !== undefined) next.grid.size = Math.max(4, Number(patch.size) || 20);
  return next;
}

export function applyStyle(board, ids, patch) {
  return updateObjects(board, ids, (obj) => {
    obj.style = obj.style || baseStyle();
    if (patch.stroke !== undefined) obj.style.stroke = patch.stroke;
    if (patch.fill !== undefined) obj.style.fill = patch.fill;
    if (patch.textColor !== undefined) obj.style.textColor = patch.textColor;
    if (patch.strokeWidth !== undefined) {
      obj.style.strokeWidth = clamp(Number(patch.strokeWidth), 1, 24);
    }
    if (patch.fontSize !== undefined) obj.style.fontSize = clamp(Number(patch.fontSize), 10, 72);
    if (patch.opacity !== undefined) obj.opacity = clamp(Number(patch.opacity), 0, 1);
    if (obj.type === "arrow") {
      if (patch.route === "straight" || patch.route === "orthogonal") obj.route = patch.route;
      if (["end", "start", "both", "none"].includes(patch.head)) obj.head = patch.head;
      if (patch.label !== undefined) obj.label = String(patch.label);
    }
    if (patch.text !== undefined && (isShape(obj) || obj.type === "text")) obj.text = String(patch.text);
  });
}

export function setArrowEndpoint(board, arrowId, end, point, attachment) {
  return updateObjects(board, [arrowId], (obj) => {
    if (obj.type !== "arrow") return;
    const key = end === "start" ? "startAttachment" : "endAttachment";
    if (attachment) {
      obj[key] = { objectId: attachment.objectId, side: attachment.side };
      if (end === "start") {
        obj.x1 = attachment.x;
        obj.y1 = attachment.y;
      } else {
        obj.x2 = attachment.x;
        obj.y2 = attachment.y;
      }
    } else {
      obj[key] = null;
      if (end === "start") {
        obj.x1 = point.x;
        obj.y1 = point.y;
      } else {
        obj.x2 = point.x;
        obj.y2 = point.y;
      }
    }
  });
}

export function findAttachment(board, wx, wy, zoom, ignoreIds = []) {
  const ignore = new Set(ignoreIds);
  const maxDist = 14 / (zoom || 1);
  let best = null;
  eachObject(board, (obj, layer) => {
    if (!isShape(obj) || ignore.has(obj.id) || layer.locked || !layer.visible) return;
    for (const side of ["n", "s", "e", "w"]) {
      const p = anchorPoint(obj, side);
      const distance = Math.hypot(p.x - wx, p.y - wy);
      if (distance <= maxDist && (!best || distance < best.distance)) {
        best = { objectId: obj.id, side, distance, x: p.x, y: p.y };
      }
    }
  });
  return best;
}

export function hitTest(board, wx, wy, zoom) {
  const map = objectMap(board);
  for (let i = board.layers.length - 1; i >= 0; i -= 1) {
    const layer = board.layers[i];
    if (!layer.visible || layer.locked) continue;
    for (let j = layer.objects.length - 1; j >= 0; j -= 1) {
      const obj = layer.objects[j];
      if (pointInObject(obj, wx, wy, zoom, (id) => map.get(id))) return obj;
    }
  }
  return null;
}

export function objectsInRect(board, x0, y0, x1, y1) {
  const rect = {
    x: Math.min(x0, x1),
    y: Math.min(y0, y1),
    width: Math.abs(x1 - x0),
    height: Math.abs(y1 - y0),
  };
  const map = objectMap(board);
  const ids = [];
  for (const layer of board.layers) {
    if (!layer.visible || layer.locked) continue;
    for (const obj of layer.objects) {
      const bounds = objectBounds(obj, (id) => map.get(id));
      if (rectsIntersect(rect, bounds)) ids.push(obj.id);
    }
  }
  return ids;
}

export function visibleBounds(board) {
  const map = objectMap(board);
  let box = null;
  for (const layer of board.layers) {
    if (!layer.visible) continue;
    for (const obj of layer.objects) {
      const b = objectBounds(obj, (id) => map.get(id));
      const pad = (obj.style?.strokeWidth || 0) / 2;
      const expanded = {
        x: b.x - pad,
        y: b.y - pad,
        width: b.width + pad * 2,
        height: b.height + pad * 2,
      };
      if (!box) box = expanded;
      else {
        const x = Math.min(box.x, expanded.x);
        const y = Math.min(box.y, expanded.y);
        const right = Math.max(box.x + box.width, expanded.x + expanded.width);
        const bottom = Math.max(box.y + box.height, expanded.y + expanded.height);
        box = { x, y, width: right - x, height: bottom - y };
      }
    }
  }
  return box;
}

export function replaceObject(board, id, nextObject) {
  const next = clone(board);
  for (const layer of next.layers) {
    const index = layer.objects.findIndex((obj) => obj.id === id);
    if (index < 0) continue;
    if (layer.locked || !layer.visible) return board;
    layer.objects[index] = nextObject;
    break;
  }
  return refreshAttachments(next);
}

export function eraseStrokes(board, wx, wy, radius) {
  const next = clone(board);
  const layer = activeLayer(next);
  const gate = layerEditable(layer);
  if (!gate.ok) return { ok: false, error: gate.error, board };
  const kept = [];
  for (const obj of layer.objects) {
    if (obj.type !== "stroke") {
      kept.push(obj);
      continue;
    }
    const world = obj.points.map((p) => ({ x: obj.x + p.x, y: obj.y + p.y }));
    const runs = [];
    let run = [];
    for (const point of world) {
      if (Math.hypot(point.x - wx, point.y - wy) <= radius) {
        if (run.length >= 2) runs.push(run);
        run = [];
      } else {
        run.push(point);
      }
    }
    if (run.length >= 2) runs.push(run);
    if (runs.length === 1 && runs[0].length === world.length) {
      kept.push(obj);
      continue;
    }
    for (const points of runs) {
      const stroke = createStroke(points, obj.style);
      stroke.opacity = obj.opacity;
      kept.push(stroke);
    }
  }
  layer.objects = kept;
  return { ok: true, board: next };
}
