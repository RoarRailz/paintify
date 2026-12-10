import { SHAPE_TYPES } from "./geometry.js";
import { clone, createId, isShape, objectMap } from "./board.js";

const MIME = new Set(["image/png", "image/jpeg", "image/webp", "image/gif"]);
const TYPES = new Set([...SHAPE_TYPES, "text", "stroke", "image", "arrow"]);
const HEADS = new Set(["end", "start", "both", "none"]);
const ROUTES = new Set(["straight", "orthogonal"]);
const MAX_PIXELS = 16_000_000;

export function exportDocument(board, images) {
  return {
    kind: "schemat-board",
    schemaVersion: 1,
    board: clone(board),
    images: images.map((image) => ({
      id: image.id,
      mime: image.mime,
      width: image.width,
      height: image.height,
      dataBase64: image.dataBase64,
    })),
  };
}

export function importDocument(text) {
  let data;
  try {
    data = JSON.parse(text);
  } catch {
    return { ok: false, error: "unreadable" };
  }
  if (!data || typeof data !== "object" || data.kind !== "schemat-board" || data.schemaVersion !== 1) {
    return { ok: false, error: "unsupported" };
  }
  if (!data.board || !Array.isArray(data.images)) return { ok: false, error: "invalid" };

  const images = [];
  const idMap = new Map();
  for (const image of data.images) {
    if (!image || typeof image.id !== "string" || !MIME.has(image.mime)) {
      return { ok: false, error: "invalid" };
    }
    if (!Number.isFinite(image.width) || !Number.isFinite(image.height)) {
      return { ok: false, error: "invalid" };
    }
    if (image.width < 1 || image.height < 1 || image.width * image.height > MAX_PIXELS) {
      return { ok: false, error: "invalid" };
    }
    if (typeof image.dataBase64 !== "string" || image.dataBase64.length === 0) {
      return { ok: false, error: "invalid" };
    }
    const id = createId();
    idMap.set(image.id, id);
    images.push({
      id,
      mime: image.mime,
      width: image.width,
      height: image.height,
      dataBase64: image.dataBase64,
    });
  }

  const board = clone(data.board);
  board.id = createId();
  board.revision = 1;
  board.schemaVersion = 1;
  if (!board.name || !String(board.name).trim()) board.name = "Tablica";
  for (const layer of board.layers || []) {
    for (const obj of layer.objects || []) {
      if (obj?.type === "image" && idMap.has(obj.imageId)) obj.imageId = idMap.get(obj.imageId);
    }
  }

  const imageIndex = new Map(images.map((image) => [image.id, image]));
  if (validateBoard(board, imageIndex)) return { ok: false, error: "invalid" };
  return { ok: true, board, images };
}

export function validateBoard(board, imageIndex = null) {
  if (!board || board.schemaVersion !== 1) return "invalid";
  if (!Array.isArray(board.layers) || board.layers.length < 1) return "invalid";
  if (!board.layers.some((layer) => layer.id === board.activeLayerId)) return "invalid";
  const zoom = board.viewport?.zoom;
  if (!Number.isFinite(board.viewport?.x) || !Number.isFinite(board.viewport?.y)) return "invalid";
  if (!Number.isFinite(zoom) || zoom < 0.1 || zoom > 4) return "invalid";
  if (!board.grid || typeof board.grid.visible !== "boolean" || typeof board.grid.snap !== "boolean") {
    return "invalid";
  }

  const ids = new Set();
  for (const layer of board.layers) {
    if (typeof layer.id !== "string" || typeof layer.name !== "string" || !layer.name.trim()) return "invalid";
    if (typeof layer.visible !== "boolean" || typeof layer.locked !== "boolean") return "invalid";
    if (typeof layer.opacity !== "number" || layer.opacity < 0 || layer.opacity > 1) return "invalid";
    if (!Array.isArray(layer.objects)) return "invalid";
    for (const obj of layer.objects) {
      if (!obj || typeof obj.id !== "string" || ids.has(obj.id) || !TYPES.has(obj.type)) return "invalid";
      ids.add(obj.id);
      if (typeof obj.opacity !== "number" || obj.opacity < 0 || obj.opacity > 1) return "invalid";
      if (!Number.isFinite(obj.x) || !Number.isFinite(obj.y)) return "invalid";
      if (obj.type === "arrow") {
        if (!ROUTES.has(obj.route) || !HEADS.has(obj.head)) return "invalid";
        if (![obj.x1, obj.y1, obj.x2, obj.y2].every(Number.isFinite)) return "invalid";
        if (!obj.style?.stroke) return "invalid";
      } else if (obj.type === "stroke") {
        if (!Array.isArray(obj.points) || obj.points.length < 2) return "invalid";
        if (!obj.style?.stroke) return "invalid";
      } else if (obj.type === "image") {
        if (!(obj.width > 0) || !(obj.height > 0)) return "invalid";
        if (typeof obj.imageId !== "string") return "invalid";
        const crop = obj.crop;
        if (!crop || !(crop.width >= 1) || !(crop.height >= 1)) return "invalid";
        if (crop.x < 0 || crop.y < 0) return "invalid";
        if (imageIndex) {
          const meta = imageIndex.get(obj.imageId);
          if (!meta) return "invalid";
          if (crop.x + crop.width > meta.width + 0.01) return "invalid";
          if (crop.y + crop.height > meta.height + 0.01) return "invalid";
        }
      } else if (!(obj.width > 0) || !(obj.height > 0)) {
        return "invalid";
      }
    }
  }

  const map = objectMap(board);
  for (const layer of board.layers) {
    for (const obj of layer.objects) {
      if (obj.type !== "arrow") continue;
      for (const attachment of [obj.startAttachment, obj.endAttachment]) {
        if (!attachment) continue;
        const target = map.get(attachment.objectId);
        if (!isShape(target) || !["n", "s", "e", "w"].includes(attachment.side)) return "invalid";
      }
    }
  }
  return null;
}

export function fileNameFor(board) {
  const safe = String(board.name || "Tablica")
    .replace(/[\\/:*?"<>|]+/g, "-")
    .trim();
  return `${safe || "Tablica"}.schemat.json`;
}
