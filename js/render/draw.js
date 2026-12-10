import { clone, objectMap, visibleBounds } from "../model/board.js";
import { arrowPolyline, handlesFor } from "../model/geometry.js";

export function drawBoard(ctx, board, images, cssWidth, cssHeight, selection, options = {}) {
  const background = options.background ?? "#f7f6f3";
  ctx.clearRect(0, 0, cssWidth, cssHeight);
  ctx.fillStyle = background;
  ctx.fillRect(0, 0, cssWidth, cssHeight);

  const { x, y, zoom } = board.viewport;
  ctx.save();
  ctx.translate(cssWidth / 2, cssHeight / 2);
  ctx.scale(zoom, zoom);
  ctx.translate(-x, -y);

  if (!options.omitGrid && board.grid.visible) drawGrid(ctx, board, cssWidth, cssHeight);

  const resolve = (id) => objectMap(board).get(id);
  for (const layer of board.layers) {
    if (!layer.visible) continue;
    ctx.save();
    ctx.globalAlpha *= layer.opacity;
    for (const obj of layer.objects) drawObject(ctx, obj, images, resolve);
    ctx.restore();
  }

  if (!options.omitSelection && selection?.length) {
    const selected = new Set(selection);
    for (const layer of board.layers) {
      for (const obj of layer.objects) {
        if (selected.has(obj.id)) drawSelection(ctx, obj, zoom, selection.length === 1, resolve);
      }
    }
  }

  if (options.marquee) {
    const m = options.marquee;
    ctx.save();
    ctx.fillStyle = "rgba(15, 110, 120, 0.12)";
    ctx.strokeStyle = "#0f6e78";
    ctx.lineWidth = 1 / zoom;
    ctx.fillRect(m.x, m.y, m.width, m.height);
    ctx.strokeRect(m.x, m.y, m.width, m.height);
    ctx.restore();
  }

  ctx.restore();
}

function drawGrid(ctx, board, cssWidth, cssHeight) {
  const { x, y, zoom } = board.viewport;
  let step = board.grid.size || 20;
  while (step * zoom < 8) step *= 2;
  const left = x - cssWidth / 2 / zoom;
  const right = x + cssWidth / 2 / zoom;
  const top = y - cssHeight / 2 / zoom;
  const bottom = y + cssHeight / 2 / zoom;
  ctx.save();
  ctx.beginPath();
  ctx.strokeStyle = "#e3ddd2";
  ctx.lineWidth = 1 / zoom;
  const startX = Math.floor(left / step) * step;
  const startY = Math.floor(top / step) * step;
  for (let gx = startX; gx <= right; gx += step) {
    ctx.moveTo(gx, top);
    ctx.lineTo(gx, bottom);
  }
  for (let gy = startY; gy <= bottom; gy += step) {
    ctx.moveTo(left, gy);
    ctx.lineTo(right, gy);
  }
  ctx.stroke();
  ctx.restore();
}

function drawObject(ctx, obj, images, resolve) {
  ctx.save();
  ctx.globalAlpha *= obj.opacity ?? 1;
  if (obj.type === "arrow") drawArrow(ctx, obj, resolve);
  else if (obj.type === "stroke") drawStroke(ctx, obj);
  else if (obj.type === "image") drawImageObject(ctx, obj, images);
  else if (obj.type === "text") {
    ctx.translate(obj.x, obj.y);
    ctx.rotate(((obj.rotation || 0) * Math.PI) / 180);
    if (obj.text) drawLabel(ctx, obj.text, obj.style, obj.width, obj.height, obj.style?.textAlign || "left");
  } else {
    ctx.translate(obj.x, obj.y);
    ctx.rotate(((obj.rotation || 0) * Math.PI) / 180);
    traceShape(ctx, obj);
    paintShape(ctx, obj.style);
    if (obj.text) drawLabel(ctx, obj.text, obj.style, obj.width, obj.height, "center");
  }
  ctx.restore();
}

function traceShape(ctx, obj) {
  const w = obj.width;
  const h = obj.height;
  ctx.beginPath();
  if (obj.type === "ellipse") ctx.ellipse(0, 0, w / 2, h / 2, 0, 0, Math.PI * 2);
  else if (obj.type === "diamond") {
    ctx.moveTo(0, -h / 2);
    ctx.lineTo(w / 2, 0);
    ctx.lineTo(0, h / 2);
    ctx.lineTo(-w / 2, 0);
    ctx.closePath();
  } else if (obj.type === "roundRect") {
    const r = Math.min(16, w / 4, h / 4);
    ctx.roundRect(-w / 2, -h / 2, w, h, r);
  } else if (obj.type === "cylinder") {
    const ry = Math.min(14, h * 0.22, w * 0.3);
    ctx.moveTo(-w / 2, -h / 2 + ry);
    ctx.lineTo(-w / 2, h / 2 - ry);
    ctx.ellipse(0, h / 2 - ry, w / 2, ry, 0, Math.PI, 0, true);
    ctx.lineTo(w / 2, -h / 2 + ry);
    ctx.ellipse(0, -h / 2 + ry, w / 2, ry, 0, 0, Math.PI * 2);
  } else {
    ctx.rect(-w / 2, -h / 2, w, h);
  }
}

function paintShape(ctx, style) {
  const fill = style?.fill;
  if (fill) {
    ctx.fillStyle = fill;
    ctx.fill();
  }
  ctx.strokeStyle = style?.stroke || "#1f2933";
  ctx.lineWidth = style?.strokeWidth || 2;
  if (style?.strokeWidth !== 0) ctx.stroke();
}

function drawLabel(ctx, text, style, width, height, align) {
  ctx.save();
  ctx.beginPath();
  ctx.rect(-width / 2 + 6, -height / 2 + 4, Math.max(4, width - 12), Math.max(4, height - 8));
  ctx.clip();
  ctx.fillStyle = style?.textColor || "#1f2933";
  ctx.font = `${style?.fontSize || 16}px ${style?.fontFamily || "sans-serif"}`;
  ctx.textAlign = align === "left" ? "left" : "center";
  ctx.textBaseline = "top";
  const lines = wrapLines(ctx, text, Math.max(8, width - 12));
  const lineH = (style?.fontSize || 16) * 1.25;
  const total = lines.length * lineH;
  let y = align === "left" ? -height / 2 + 6 : -total / 2;
  const x = align === "left" ? -width / 2 + 8 : 0;
  for (const line of lines) {
    ctx.fillText(line, x, y);
    y += lineH;
  }
  ctx.restore();
}

function wrapLines(ctx, text, maxWidth) {
  const lines = [];
  for (const para of String(text).split("\n")) {
    const words = para.split(/\s+/).filter(Boolean);
    if (!words.length) {
      lines.push("");
      continue;
    }
    let line = "";
    for (const word of words) {
      const next = line ? `${line} ${word}` : word;
      if (line && ctx.measureText(next).width > maxWidth) {
        lines.push(line);
        line = word;
      } else line = next;
    }
    lines.push(line);
  }
  return lines.length ? lines : [""];
}

export function measureTextHeight(text, style, width) {
  const canvas = document.createElement("canvas");
  const ctx = canvas.getContext("2d");
  const fontSize = style?.fontSize || 16;
  ctx.font = `${fontSize}px ${style?.fontFamily || "sans-serif"}`;
  const lines = wrapLines(ctx, text || "", Math.max(8, width - 12));
  return Math.max(fontSize * 1.4, lines.length * fontSize * 1.25 + 10);
}

function drawStroke(ctx, obj) {
  const pts = obj.points;
  if (!pts?.length) return;
  ctx.beginPath();
  ctx.moveTo(obj.x + pts[0].x, obj.y + pts[0].y);
  for (let i = 1; i < pts.length; i += 1) ctx.lineTo(obj.x + pts[i].x, obj.y + pts[i].y);
  ctx.strokeStyle = obj.style?.stroke || "#1f2933";
  ctx.lineWidth = obj.style?.strokeWidth || 2;
  ctx.lineCap = "round";
  ctx.lineJoin = "round";
  ctx.stroke();
}

function drawArrow(ctx, obj, resolve) {
  const points = arrowPolyline(obj, resolve);
  ctx.beginPath();
  ctx.moveTo(points[0].x, points[0].y);
  for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
  ctx.strokeStyle = obj.style?.stroke || "#1f2933";
  ctx.lineWidth = obj.style?.strokeWidth || 2;
  ctx.lineJoin = "round";
  ctx.lineCap = "round";
  ctx.stroke();
  const size = 12 + (obj.style?.strokeWidth || 2);
  if (obj.head === "end" || obj.head === "both") drawHead(ctx, points.at(-2), points.at(-1), size);
  if (obj.head === "start" || obj.head === "both") drawHead(ctx, points[1], points[0], size);
  if (obj.label) {
    const mid = points[Math.floor(points.length / 2)];
    ctx.font = `${obj.style?.fontSize || 14}px ${obj.style?.fontFamily || "sans-serif"}`;
    ctx.textAlign = "center";
    ctx.textBaseline = "bottom";
    ctx.lineWidth = 4;
    ctx.strokeStyle = "#f7f6f3";
    ctx.strokeText(obj.label, mid.x, mid.y - 4);
    ctx.fillStyle = obj.style?.textColor || "#1f2933";
    ctx.fillText(obj.label, mid.x, mid.y - 4);
  }
}

function drawHead(ctx, from, to, size) {
  if (!from || !to) return;
  const angle = Math.atan2(to.y - from.y, to.x - from.x);
  ctx.beginPath();
  ctx.moveTo(to.x, to.y);
  ctx.lineTo(to.x - size * Math.cos(angle - 0.4), to.y - size * Math.sin(angle - 0.4));
  ctx.lineTo(to.x - size * Math.cos(angle + 0.4), to.y - size * Math.sin(angle + 0.4));
  ctx.closePath();
  ctx.fillStyle = ctx.strokeStyle;
  ctx.fill();
}

function drawImageObject(ctx, obj, images) {
  ctx.translate(obj.x, obj.y);
  ctx.rotate(((obj.rotation || 0) * Math.PI) / 180);
  const record = images.get(obj.imageId);
  if (!record?.bitmap) {
    ctx.fillStyle = "#efe8dc";
    ctx.fillRect(-obj.width / 2, -obj.height / 2, obj.width, obj.height);
    return;
  }
  const crop = obj.crop;
  ctx.drawImage(
    record.bitmap,
    crop.x,
    crop.y,
    crop.width,
    crop.height,
    -obj.width / 2,
    -obj.height / 2,
    obj.width,
    obj.height,
  );
}

function drawSelection(ctx, obj, zoom, withHandles, resolve) {
  const bounds = obj.type === "arrow" || obj.type === "stroke" ? null : obj;
  ctx.save();
  ctx.strokeStyle = "#0f6e78";
  ctx.fillStyle = "#ffffff";
  ctx.lineWidth = 1.5 / zoom;
  if (obj.type === "arrow") {
    const points = arrowPolyline(obj, resolve);
    ctx.beginPath();
    ctx.moveTo(points[0].x, points[0].y);
    for (let i = 1; i < points.length; i += 1) ctx.lineTo(points[i].x, points[i].y);
    ctx.stroke();
  } else if (obj.type === "stroke") {
    drawStroke(ctx, obj);
    ctx.strokeStyle = "#0f6e78";
    ctx.lineWidth = (obj.style?.strokeWidth || 2) + 2 / zoom;
    ctx.globalAlpha = 0.35;
    ctx.stroke();
  } else {
    ctx.translate(bounds.x, bounds.y);
    ctx.rotate(((bounds.rotation || 0) * Math.PI) / 180);
    ctx.strokeRect(-bounds.width / 2, -bounds.height / 2, bounds.width, bounds.height);
    ctx.rotate(-((bounds.rotation || 0) * Math.PI) / 180);
    ctx.translate(-bounds.x, -bounds.y);
  }
  if (withHandles) {
    const size = 7 / zoom;
    for (const handle of handlesFor(obj)) {
      if (handle.id === "rotate") {
        const top = handlesFor(obj).find((item) => item.id === "n");
        if (top) {
          ctx.beginPath();
          ctx.moveTo(top.x, top.y);
          ctx.lineTo(handle.x, handle.y);
          ctx.stroke();
        }
        ctx.beginPath();
        ctx.arc(handle.x, handle.y, size * 0.7, 0, Math.PI * 2);
        ctx.fill();
        ctx.stroke();
      } else {
        ctx.fillRect(handle.x - size / 2, handle.y - size / 2, size, size);
        ctx.strokeRect(handle.x - size / 2, handle.y - size / 2, size, size);
      }
    }
  }
  ctx.restore();
}

export function renderPngCanvas(board, images) {
  const box = visibleBounds(board);
  if (!box) {
    const canvas = document.createElement("canvas");
    canvas.width = 800;
    canvas.height = 600;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#ffffff";
    ctx.fillRect(0, 0, 800, 600);
    return canvas;
  }
  const pad = 24;
  const w = box.width + pad * 2;
  const h = box.height + pad * 2;
  const scale = Math.min(1, 8192 / Math.max(w, h));
  const canvas = document.createElement("canvas");
  canvas.width = Math.max(1, Math.round(w * scale));
  canvas.height = Math.max(1, Math.round(h * scale));
  const ctx = canvas.getContext("2d");
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.setTransform(scale, 0, 0, scale, 0, 0);
  const framed = clone(board);
  framed.viewport = { x: box.x + box.width / 2, y: box.y + box.height / 2, zoom: 1 };
  framed.grid = { ...framed.grid, visible: false };
  drawBoard(ctx, framed, images, w, h, [], { background: "#ffffff", omitGrid: true, omitSelection: true });
  return canvas;
}
