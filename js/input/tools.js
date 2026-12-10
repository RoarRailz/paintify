import {
  addObject,
  createArrow,
  createShape,
  createStroke,
  createText,
  eraseStrokes,
  findAttachment,
  hitTest,
  isShape,
  objectMap,
  objectsInRect,
  replaceObject,
  setArrowEndpoint,
  snapMove,
  translateObjects,
} from "../model/board.js";
import {
  handlesFor,
  localToWorld,
  resizeFromHandle,
  rotationFromPointer,
  screenToWorld,
  worldToLocal,
} from "../model/geometry.js";

const CREATE_TOOLS = new Set(["rect", "roundRect", "ellipse", "diamond", "cylinder"]);

export function bindCanvas(canvas, api) {
  let gesture = null;
  let marquee = null;

  function worldFromEvent(event) {
    const rect = canvas.getBoundingClientRect();
    const size = api.cssSize();
    return screenToWorld(
      event.clientX - rect.left,
      event.clientY - rect.top,
      api.getBoard().viewport,
      size.width,
      size.height,
    );
  }

  function selectedObjects() {
    const ids = new Set(api.getSelection());
    const found = [];
    for (const layer of api.getBoard().layers) {
      for (const obj of layer.objects) if (ids.has(obj.id)) found.push(obj);
    }
    return found;
  }

  function hitOwnHandle(wx, wy) {
    const selected = selectedObjects();
    if (selected.length !== 1) return null;
    const zoom = api.getBoard().viewport.zoom;
    const radius = 10 / zoom;
    for (const handle of handlesFor(selected[0])) {
      if (Math.hypot(handle.x - wx, handle.y - wy) <= radius) return { obj: selected[0], handle: handle.id };
    }
    return null;
  }

  canvas.addEventListener("pointerdown", (event) => {
    if (api.isEditingText()) return;
    if (event.button === 1 || api.isSpaceDown() || api.getTool() === "hand") {
      gesture = { mode: "pan", x: event.clientX, y: event.clientY, viewport: { ...api.getBoard().viewport } };
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (event.button !== 0) return;

    const world = worldFromEvent(event);
    const tool = api.getTool();
    const board = api.getBoard();

    if (api.isCropping()) {
      const selected = selectedObjects();
      if (selected.length === 1 && selected[0].type === "image") {
        gesture = { mode: "crop", start: world, imageId: selected[0].id };
        canvas.setPointerCapture(event.pointerId);
      }
      return;
    }

    if (tool === "select") {
      if (event.detail >= 2) {
        const hit = hitTest(board, world.x, world.y, board.viewport.zoom);
        if (hit && (hit.type === "text" || isShape(hit))) {
          api.openText(hit.id);
          return;
        }
      }
      const handle = hitOwnHandle(world.x, world.y);
      if (handle) {
        gesture = { mode: "handle", ...handle, before: structuredClone(board), moved: false };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      const hit = hitTest(board, world.x, world.y, board.viewport.zoom);
      if (hit) {
        let ids = api.getSelection();
        if (event.shiftKey) ids = ids.includes(hit.id) ? ids.filter((id) => id !== hit.id) : [...ids, hit.id];
        else if (!ids.includes(hit.id)) ids = [hit.id];
        api.setSelection(ids);
        gesture = {
          mode: "move",
          ids: [...api.getSelection()],
          before: structuredClone(board),
          start: world,
          moved: false,
        };
        canvas.setPointerCapture(event.pointerId);
        return;
      }
      if (!event.shiftKey) api.setSelection([]);
      gesture = {
        mode: "marquee",
        start: world,
        shift: event.shiftKey,
        base: event.shiftKey ? [...api.getSelection()] : [],
      };
      marquee = { x: world.x, y: world.y, width: 0, height: 0 };
      canvas.setPointerCapture(event.pointerId);
      api.redraw();
      return;
    }

    if (CREATE_TOOLS.has(tool) || tool === "text" || tool === "arrow" || tool === "stroke" || tool === "eraser") {
      const gate = layerGate(board);
      if (!gate.ok) {
        api.flash(gate.error);
        return;
      }
    }

    const style = structuredClone(api.getNextStyle());
    if (CREATE_TOOLS.has(tool)) {
      gesture = {
        mode: "create",
        tool,
        start: world,
        tempId: crypto.randomUUID(),
        before: structuredClone(board),
        style,
      };
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (tool === "text") {
      const obj = createText(world.x, world.y, api.getNextStyle());
      const result = addObject(board, obj);
      if (!result.ok) {
        api.flash(result.error);
        return;
      }
      api.finish(board, result.board);
      api.setSelection([obj.id]);
      api.setTool("select");
      api.openText(obj.id);
      return;
    }
    if (tool === "arrow") {
      gesture = { mode: "arrow", start: world, tempId: crypto.randomUUID(), before: structuredClone(board), style };
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (tool === "stroke") {
      gesture = {
        mode: "stroke",
        points: [world],
        tempId: crypto.randomUUID(),
        before: structuredClone(board),
        style,
      };
      canvas.setPointerCapture(event.pointerId);
      return;
    }
    if (tool === "eraser") {
      gesture = { mode: "eraser", before: structuredClone(board), changed: false, last: world };
      canvas.setPointerCapture(event.pointerId);
    }
  });

  canvas.addEventListener("pointermove", (event) => {
    if (!gesture) return;
    const world = worldFromEvent(event);
    if (gesture.mode === "pan") {
      const zoom = gesture.viewport.zoom;
      api.setViewport({
        x: gesture.viewport.x - (event.clientX - gesture.x) / zoom,
        y: gesture.viewport.y - (event.clientY - gesture.y) / zoom,
        zoom,
      });
      return;
    }
    if (gesture.mode === "move") {
      let dx = world.x - gesture.start.x;
      let dy = world.y - gesture.start.y;
      const primary = objectMap(gesture.before).get(gesture.ids[0]);
      if (gesture.before.grid.snap && primary && primary.type !== "stroke") {
        const snapped = snapMove(gesture.before, primary, dx, dy);
        dx = snapped.dx;
        dy = snapped.dy;
      }
      if (Math.hypot(dx, dy) > 0.5) gesture.moved = true;
      api.preview(translateObjects(gesture.before, gesture.ids, dx, dy));
      return;
    }
    if (gesture.mode === "marquee") {
      marquee = box(gesture.start, world);
      const boardNow = api.getBoard();
      const hitsLive = objectsInRect(boardNow, marquee.x, marquee.y, marquee.x + marquee.width, marquee.y + marquee.height);
      api.setSelection(gesture.shift ? [...new Set([...gesture.base, ...hitsLive])] : hitsLive);
      api.redraw();
      return;
    }
    if (gesture.mode === "create") api.preview(buildShape(gesture, world).board);
    if (gesture.mode === "arrow") api.preview(buildArrow(gesture, world).board);
    if (gesture.mode === "stroke") {
      const last = gesture.points.at(-1);
      const min = 1.5 / api.getBoard().viewport.zoom;
      if (Math.hypot(world.x - last.x, world.y - last.y) >= min) gesture.points.push(world);
      if (gesture.points.length >= 2) api.preview(buildStroke(gesture).board);
    }
    if (gesture.mode === "eraser") eraseAlong(world);
    if (gesture.mode === "handle") {
      gesture.moved = true;
      api.preview(buildHandle(gesture, world));
    }
    if (gesture.mode === "crop") {
      marquee = box(gesture.start, world);
      api.redraw();
    }
  });

  function finishPointer(event) {
    if (!gesture) return;
    const world = worldFromEvent(event);
    const current = gesture;
    gesture = null;

    if (current.mode === "move") {
      if (current.moved) api.finish(current.before, api.getBoard());
      return;
    }
    if (current.mode === "marquee") {
      marquee = null;
      api.redraw();
      return;
    }
    if (current.mode === "create") {
      const result = buildShape(current, world);
      if (result.ok) {
        api.finish(current.before, result.board);
        api.setSelection([current.tempId]);
        api.setTool("select");
      }
      return;
    }
    if (current.mode === "arrow") {
      const result = buildArrow(current, world);
      if (result.ok) {
        api.finish(current.before, result.board);
        api.setSelection([current.tempId]);
        api.setTool("select");
      }
      return;
    }
    if (current.mode === "stroke") {
      if (current.points.length >= 2) {
        const result = buildStroke(current);
        if (result.ok) {
          api.finish(current.before, result.board);
          api.setSelection([current.tempId]);
          api.setTool("select");
        }
      } else api.preview(current.before);
      return;
    }
    if (current.mode === "eraser") {
      if (current.changed) api.keep(current.before);
      return;
    }
    if (current.mode === "handle") {
      if (current.moved) api.finish(current.before, api.getBoard());
      else api.preview(current.before);
      return;
    }
    if (current.mode === "crop") {
      const image = objectMap(api.getBoard()).get(current.imageId);
      const next = image && cropImage(image, current.start, world);
      marquee = null;
      if (!next) {
        api.flash("cropSmall");
        api.redraw();
        return;
      }
      api.finish(api.getBoard(), replaceObject(api.getBoard(), image.id, next));
      api.setCropping(false);
    }
  }

  canvas.addEventListener("pointerup", finishPointer);
  canvas.addEventListener("pointercancel", finishPointer);
  canvas.addEventListener("dblclick", (event) => {
    if (api.getTool() !== "select" || api.isEditingText()) return;
    gesture = null;
    const world = worldFromEvent(event);
    const board = api.getBoard();
    const hit = hitTest(board, world.x, world.y, board.viewport.zoom);
    if (hit && (hit.type === "text" || isShape(hit))) api.openText(hit.id);
  });

  canvas.addEventListener(
    "wheel",
    (event) => {
      event.preventDefault();
      const rect = canvas.getBoundingClientRect();
      const size = api.cssSize();
      const factor = event.deltaY < 0 ? 1.08 : 1 / 1.08;
      api.zoomAt(event.clientX - rect.left, event.clientY - rect.top, size.width, size.height, factor);
    },
    { passive: false },
  );

  function eraseAlong(world) {
    const radius = 14 / api.getBoard().viewport.zoom;
    const from = gesture.last;
    const steps = Math.max(1, Math.ceil(Math.hypot(world.x - from.x, world.y - from.y) / Math.max(radius / 2, 0.5)));
    let board = api.getBoard();
    for (let i = 1; i <= steps; i += 1) {
      const t = i / steps;
      const point = { x: from.x + (world.x - from.x) * t, y: from.y + (world.y - from.y) * t };
      const result = eraseStrokes(board, point.x, point.y, radius);
      if (!result.ok) {
        api.flash(result.error);
        break;
      }
      board = result.board;
      gesture.changed = true;
    }
    gesture.last = world;
    api.preview(board);
  }

  return {
    getMarquee: () => marquee,
  };
}

function layerGate(board) {
  const layer = board.layers.find((item) => item.id === board.activeLayerId);
  if (!layer || layer.locked) return { ok: false, error: "locked" };
  if (!layer.visible) return { ok: false, error: "hidden" };
  return { ok: true };
}

function buildShape(gesture, world) {
  let x1 = gesture.start.x;
  let y1 = gesture.start.y;
  let x2 = world.x;
  let y2 = world.y;
  if (gesture.before.grid.snap) {
    const size = gesture.before.grid.size;
    x1 = Math.round(x1 / size) * size;
    y1 = Math.round(y1 / size) * size;
    x2 = Math.round(x2 / size) * size;
    y2 = Math.round(y2 / size) * size;
  }
  const tiny = Math.hypot(x2 - x1, y2 - y1) < 4;
  const obj = createShape(
    gesture.tool,
    tiny ? x1 : (x1 + x2) / 2,
    tiny ? y1 : (y1 + y2) / 2,
    tiny ? 160 : Math.max(8, Math.abs(x2 - x1)),
    tiny ? 80 : Math.max(8, Math.abs(y2 - y1)),
    gesture.style,
  );
  obj.id = gesture.tempId;
  return addObject(gesture.before, obj);
}

function buildArrow(gesture, world) {
  const zoom = gesture.before.viewport.zoom;
  const startHit = findAttachment(gesture.before, gesture.start.x, gesture.start.y, zoom);
  const endHit = findAttachment(gesture.before, world.x, world.y, zoom);
  let start = startHit ? { x: startHit.x, y: startHit.y } : gesture.start;
  let end = endHit ? { x: endHit.x, y: endHit.y } : world;
  if (!startHit && gesture.before.grid.snap) start = snapPoint(start, gesture.before.grid.size);
  if (!endHit && gesture.before.grid.snap) end = snapPoint(end, gesture.before.grid.size);
  if (Math.hypot(end.x - start.x, end.y - start.y) < 4) end = { x: start.x + 80, y: start.y };
  const arrow = createArrow(start.x, start.y, end.x, end.y, gesture.style);
  arrow.id = gesture.tempId;
  if (startHit) arrow.startAttachment = { objectId: startHit.objectId, side: startHit.side };
  if (endHit && endHit.objectId !== startHit?.objectId) {
    arrow.endAttachment = { objectId: endHit.objectId, side: endHit.side };
  } else if (endHit && endHit.side !== startHit?.side) {
    arrow.endAttachment = { objectId: endHit.objectId, side: endHit.side };
  }
  return addObject(gesture.before, arrow);
}

function buildStroke(gesture) {
  const stroke = createStroke(gesture.points, gesture.style);
  stroke.id = gesture.tempId;
  return addObject(gesture.before, stroke);
}

function buildHandle(gesture, world) {
  const original = objectMap(gesture.before).get(gesture.obj.id);
  if (!original) return gesture.before;
  if (gesture.handle === "rotate") {
    const next = structuredClone(original);
    next.rotation = rotationFromPointer(original, world.x, world.y);
    return replaceObject(gesture.before, original.id, next);
  }
  if (original.type === "arrow" && (gesture.handle === "start" || gesture.handle === "end")) {
    let point = world;
    const attachment = findAttachment(gesture.before, point.x, point.y, gesture.before.viewport.zoom, [original.id]);
    if (!attachment && gesture.before.grid.snap) point = snapPoint(point, gesture.before.grid.size);
    return setArrowEndpoint(gesture.before, original.id, gesture.handle, point, attachment);
  }
  const pointer = gesture.before.grid.snap ? snapPoint(world, gesture.before.grid.size) : world;
  return replaceObject(gesture.before, original.id, resizeFromHandle(original, gesture.handle, pointer.x, pointer.y));
}

function snapPoint(point, size) {
  return { x: Math.round(point.x / size) * size, y: Math.round(point.y / size) * size };
}

function box(a, b) {
  return {
    x: Math.min(a.x, b.x),
    y: Math.min(a.y, b.y),
    width: Math.abs(b.x - a.x),
    height: Math.abs(b.y - a.y),
  };
}

function cropImage(image, start, end) {
  const a = worldToLocal(image, start.x, start.y);
  const b = worldToLocal(image, end.x, end.y);
  const left = Math.max(-image.width / 2, Math.min(a.x, b.x));
  const right = Math.min(image.width / 2, Math.max(a.x, b.x));
  const top = Math.max(-image.height / 2, Math.min(a.y, b.y));
  const bottom = Math.min(image.height / 2, Math.max(a.y, b.y));
  if (right - left < 4 || bottom - top < 4) return null;
  const crop = image.crop;
  const rx = crop.x + ((left + image.width / 2) / image.width) * crop.width;
  const ry = crop.y + ((top + image.height / 2) / image.height) * crop.height;
  const rw = ((right - left) / image.width) * crop.width;
  const rh = ((bottom - top) / image.height) * crop.height;
  if (rw < 1 || rh < 1) return null;
  const center = localToWorld(image, (left + right) / 2, (top + bottom) / 2);
  return {
    ...structuredClone(image),
    x: center.x,
    y: center.y,
    width: right - left,
    height: bottom - top,
    crop: { x: rx, y: ry, width: rw, height: rh },
  };
}
