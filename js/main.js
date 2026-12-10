import {
  addLayer,
  addObject,
  applyStyle,
  baseStyle,
  clone,
  collectImageIds,
  createBoard,
  createId,
  createImageObject,
  deleteLayer,
  deleteObjects,
  duplicateObjects,
  insertObjects,
  moveLayer,
  objectMap,
  reorderObject,
  setActiveLayer,
  setBoardName,
  setGrid,
  setViewport as applyViewport,
  translateObjects,
  updateLayer,
  updateObjects,
} from "./model/board.js";
import { createHistory, historyImageIds, redo, remember, undo } from "./model/history.js";
import { zoomAt } from "./model/geometry.js";
import { exportDocument, fileNameFor, importDocument, validateBoard } from "./model/serialize.js";
import { drawBoard, measureTextHeight, renderPngCanvas } from "./render/draw.js";
import { createStore, openDatabase } from "./storage/db.js";
import { createAutosave } from "./storage/autosave.js";
import { bindCanvas } from "./input/tools.js";
import { applyChrome, renderUi, toolButtons } from "./ui/dom.js";
import { boardNames, loadLang, msg, setLang, toolList } from "./ui/strings.js";

loadLang();
applyChrome();

const els = {
  boardName: document.querySelector("#board-name"),
  boardList: document.querySelector("#board-list"),
  tools: document.querySelector("#tools"),
  canvas: document.querySelector("#canvas"),
  stage: document.querySelector(".stage"),
  props: document.querySelector("#props"),
  layers: document.querySelector("#layers"),
  undo: document.querySelector("#undo"),
  redo: document.querySelector("#redo"),
  zoom: document.querySelector("#zoom-label"),
  saveState: document.querySelector("#save-state"),
  lang: document.querySelector("#lang"),
  banner: document.querySelector("#banner"),
  bannerText: document.querySelector("#banner-text"),
  bannerAction: document.querySelector("#banner-action"),
  toast: document.querySelector("#toast"),
  textEditor: document.querySelector("#text-editor"),
  gridVisible: document.querySelector("#grid-visible"),
  gridSnap: document.querySelector("#grid-snap"),
  fileBoard: document.querySelector("#file-board"),
  fileImage: document.querySelector("#file-image"),
};

const state = {
  board: createBoard([], boardNames()),
  boardList: [],
  selection: [],
  tool: "select",
  nextStyle: baseStyle(),
  images: new Map(),
  history: createHistory(),
  clipboard: [],
  cropping: false,
  memoryOnly: false,
  conflict: false,
  pendingRemote: null,
  lastSavedRevision: 0,
  editing: null,
  cancelEdit: false,
  space: false,
};

let store = null;
let toastTimer = 0;
let styleBefore = null;
const autosave = createAutosave({
  save: persist,
  onStatus: (status) => {
    if (state.memoryOnly) {
      state.saveStatus = "";
      els.saveState.textContent = "";
      return;
    }
    state.saveStatus = status;
    els.saveState.textContent = msg[status] || "";
  },
  onError: (error) => {
    flash(error?.name === "QuotaExceededError" ? "noRoom" : "error");
  },
});

const pointer = bindCanvas(els.canvas, {
  getBoard: () => state.board,
  preview,
  finish,
  keep,
  getSelection: () => state.selection,
  setSelection: (ids) => {
    state.selection = ids;
    render();
    paint();
  },
  getTool: () => state.tool,
  getNextStyle: () => state.nextStyle,
  isSpaceDown: () => state.space,
  isCropping: () => state.cropping,
  setCropping: (value) => {
    state.cropping = value;
    if (value) flash("cropHint");
    render();
  },
  isEditingText: () => !els.textEditor.hidden,
  imageMeta: (id) => state.images.get(id) || null,
  cssSize,
  openText,
  flash,
  redraw: paint,
  setTool,
  setViewport,
  zoomAt: (sx, sy, width, height, factor) => {
    const viewport = state.board.viewport;
    setViewport(zoomAt(viewport, sx, sy, width, height, viewport.zoom * factor));
  },
});

toolButtons(els.tools);
els.tools.addEventListener("click", (event) => {
  const button = event.target.closest("[data-tool]");
  if (button) setTool(button.dataset.tool);
});

document.querySelector("#undo").addEventListener("click", doUndo);
document.querySelector("#redo").addEventListener("click", doRedo);
document.querySelector("#zoom-in").addEventListener("click", () => zoomCenter(1.08));
document.querySelector("#zoom-out").addEventListener("click", () => zoomCenter(1 / 1.08));
document.querySelector("#zoom-reset").addEventListener("click", () => setViewport({ ...state.board.viewport, zoom: 1 }));
document.querySelector("#new-board").addEventListener("click", () => newBoard());
document.querySelector("#dup-board").addEventListener("click", () => duplicateBoard());
document.querySelector("#del-board").addEventListener("click", () => deleteCurrent());
document.querySelector("#add-layer").addEventListener("click", () => {
  finish(clone(state.board), addLayer(state.board, boardNames().layer));
});
document.querySelector("#export-png").addEventListener("click", exportPng);
document.querySelector("#export-file").addEventListener("click", exportFile);
document.querySelector("#import-file").addEventListener("click", () => els.fileBoard.click());
document.querySelector("#import-image").addEventListener("click", () => els.fileImage.click());
els.fileBoard.addEventListener("change", async () => {
  const file = els.fileBoard.files?.[0];
  els.fileBoard.value = "";
  if (!file) return;
  importText(await file.text());
});
els.fileImage.addEventListener("change", async () => {
  const file = els.fileImage.files?.[0];
  els.fileImage.value = "";
  if (file) await addImageBlob(file);
});
els.bannerAction.addEventListener("click", () => loadNewer());
els.boardList.addEventListener("change", () => openBoard(els.boardList.value));
els.gridVisible.addEventListener("change", () => {
  state.board = setGrid(state.board, { visible: els.gridVisible.checked });
  schedule();
  paint();
});
els.gridSnap.addEventListener("change", () => {
  state.board = setGrid(state.board, { snap: els.gridSnap.checked });
  schedule();
});

let nameBefore = null;
els.boardName.addEventListener("focus", () => {
  nameBefore = clone(state.board);
});
els.boardName.addEventListener("change", () => {
  const next = setBoardName(nameBefore || state.board, els.boardName.value);
  if (nameBefore) finish(nameBefore, next);
  nameBefore = null;
});

els.layers.addEventListener("click", (event) => {
  const row = event.target.closest("[data-id]");
  if (!row) return;
  const id = row.dataset.id;
  const act = event.target.closest("[data-act]")?.dataset.act;
  if (!act) {
    state.board = setActiveLayer(state.board, id);
    for (const item of els.layers.querySelectorAll(".layer")) {
      item.classList.toggle("active", item.dataset.id === id);
    }
    schedule();
    render();
    return;
  }
  const before = clone(state.board);
  const layer = before.layers.find((item) => item.id === id);
  if (act === "eye") finish(before, updateLayer(before, id, { visible: !layer.visible }));
  if (act === "lock") finish(before, updateLayer(before, id, { locked: !layer.locked }));
  if (act === "up") finish(before, moveLayer(before, id, 1));
  if (act === "down") finish(before, moveLayer(before, id, -1));
  if (act === "delete") {
    const result = deleteLayer(before, id);
    if (!result.ok) flash(result.error === "last-layer" ? "lastLayer" : "invalid");
    else finish(before, result.board);
  }
});
let layerBefore = null;
els.layers.addEventListener("pointerdown", () => {
  layerBefore = clone(state.board);
});
els.layers.addEventListener("change", (event) => {
  const row = event.target.closest("[data-id]");
  if (event.target.dataset.field === "name" && row) {
    const before = clone(state.board);
    finish(before, updateLayer(before, row.dataset.id, { name: event.target.value }));
  }
  if (event.target.dataset.field === "opacity" && layerBefore) {
    finish(layerBefore, state.board);
    layerBefore = null;
  }
});
els.layers.addEventListener("input", (event) => {
  if (event.target.dataset.field !== "opacity") return;
  const base = layerBefore || state.board;
  preview(updateLayer(base, state.board.activeLayerId, { opacity: Number(event.target.value) / 100 }));
});

els.props.addEventListener("focusin", () => {
  styleBefore = clone(state.board);
});
els.props.addEventListener("input", (event) => applyStyleEvent(event.target, false));
els.props.addEventListener("change", (event) => applyStyleEvent(event.target, true));
els.props.addEventListener("click", (event) => {
  const act = event.target.closest("[data-act]")?.dataset.act;
  if (!act) return;
  if (act === "crop") {
    state.cropping = !state.cropping;
    if (state.cropping) flash("cropHint");
    render();
    return;
  }
  if (!state.selection.length) return;
  const before = clone(state.board);
  let next = before;
  for (const id of state.selection) next = reorderObject(next, id, act);
  finish(before, next);
});

window.addEventListener("keydown", onKeyDown);
window.addEventListener("keyup", (event) => {
  if (event.key === " ") state.space = false;
});
window.addEventListener("paste", onPaste);
window.addEventListener("copy", onCopy);
window.addEventListener("cut", onCut);
window.addEventListener("pointerdown", () => {
  if (state.persistAsked || !navigator.storage?.persist) return;
  state.persistAsked = true;
  navigator.storage.persist().catch(() => {});
});
window.addEventListener("beforeunload", (event) => {
  if (!state.memoryOnly) return;
  event.preventDefault();
  event.returnValue = "";
});
document.addEventListener("visibilitychange", onVisibility);
els.textEditor.addEventListener("blur", commitText);
els.textEditor.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    event.preventDefault();
    state.cancelEdit = true;
    els.textEditor.blur();
  } else if (event.key === "Enter") {
    event.preventDefault();
    if (state.editing) state.editing.ready = true;
    els.textEditor.blur();
    state.selection = [];
    paint();
    render();
  }
  event.stopPropagation();
});

new ResizeObserver(() => {
  fitCanvas();
  paint();
}).observe(els.stage);

boot().catch((error) => {
  console.error(error);
  state.memoryOnly = true;
  showBanner("private");
  fitCanvas();
  paint();
  render();
});

async function boot() {
  try {
    store = createStore(await openDatabase());
    await store.probe();
  } catch {
    state.memoryOnly = true;
    showBanner("private");
  }
  if (!state.memoryOnly) {
    const meta = await store.getMeta();
    const loaded = meta?.lastBoardId ? await store.loadBoard(meta.lastBoardId) : null;
    if (loaded && !validateBoard(loaded)) {
      state.board = loaded;
      state.lastSavedRevision = loaded.revision || 1;
      await hydrate(loaded);
    } else {
      if (loaded) flash("corrupt");
      const names = (await store.listBoards()).map((item) => item.name);
      state.board = createBoard(names, boardNames());
      await persist();
    }
    await refreshList();
  }
  fitCanvas();
  paint();
  render();
}

function cssSize() {
  const rect = els.stage.getBoundingClientRect();
  return { width: rect.width, height: rect.height };
}

function fitCanvas() {
  const { width, height } = cssSize();
  const dpr = window.devicePixelRatio || 1;
  els.canvas.width = Math.max(1, Math.round(width * dpr));
  els.canvas.height = Math.max(1, Math.round(height * dpr));
}

function paint() {
  const ctx = els.canvas.getContext("2d");
  const { width, height } = cssSize();
  const dpr = window.devicePixelRatio || 1;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const selection = state.editing
    ? state.selection.filter((id) => id !== state.editing.id)
    : state.selection;
  drawBoard(ctx, state.board, state.images, width, height, selection, { marquee: pointer.getMarquee() });
}

function render() {
  renderUi(state, els);
}

function preview(board) {
  state.board = board;
  paint();
}

function finish(before, after) {
  if (!after || before === after) return;
  remember(state.history, before);
  state.board = after;
  schedule();
  paint();
  render();
}

function keep(before) {
  remember(state.history, before);
  schedule();
  render();
}

function setViewport(viewport) {
  state.board = applyViewport(state.board, viewport);
  schedule();
  paint();
  els.zoom.textContent = `${Math.round(state.board.viewport.zoom * 100)}%`;
}

function zoomCenter(factor) {
  const size = cssSize();
  const viewport = state.board.viewport;
  setViewport(zoomAt(viewport, size.width / 2, size.height / 2, size.width, size.height, viewport.zoom * factor));
}

function schedule() {
  if (state.memoryOnly || state.conflict) return;
  autosave.schedule();
}

async function persist() {
  if (state.memoryOnly || state.conflict || !store) return;
  const board = clone(state.board);
  board.revision = state.lastSavedRevision + 1;
  board.updatedAt = new Date().toISOString();
  await store.saveBoard(board);
  state.board.revision = board.revision;
  state.board.updatedAt = board.updatedAt;
  state.lastSavedRevision = board.revision;
  await store.setMeta({ lastBoardId: board.id });
  await gc();
  await refreshList();
  render();
}

async function refreshList() {
  state.boardList = state.memoryOnly
    ? [{ id: state.board.id, name: state.board.name, updatedAt: state.board.updatedAt, revision: state.board.revision }]
    : await store.listBoards();
}

async function hydrate(board) {
  if (!store) return;
  for (const id of new Set(collectImageIds(board))) {
    if (state.images.has(id)) continue;
    const record = await store.getImage(id);
    if (!record?.blob) continue;
    const bitmap = await createImageBitmap(record.blob);
    state.images.set(id, { ...record, bitmap });
  }
}

async function gc() {
  const keep = new Set();
  for (const board of await store.allBoards()) {
    for (const id of collectImageIds(board)) keep.add(id);
  }
  for (const id of historyImageIds(state.history)) keep.add(id);
  for (const obj of state.clipboard) if (obj.type === "image") keep.add(obj.imageId);
  for (const id of await store.allImageIds()) {
    if (!keep.has(id)) {
      await store.deleteImage(id);
      state.images.delete(id);
    }
  }
}

async function openBoard(id, { save = true } = {}) {
  if (!store || id === state.board.id) return;
  if (save && !state.conflict) await autosave.flush();
  const board = await store.loadBoard(id);
  if (!board || validateBoard(board)) {
    flash("corrupt");
    els.boardList.value = state.board.id;
    return;
  }
  state.board = board;
  state.lastSavedRevision = board.revision || 1;
  state.history = createHistory();
  state.selection = [];
  state.conflict = false;
  state.pendingRemote = null;
  showBanner(state.memoryOnly ? "private" : null);
  await hydrate(board);
  paint();
  render();
}

async function newBoard() {
  if (!state.conflict) await autosave.flush();
  const names = state.boardList.map((item) => item.name);
  state.board = createBoard(names, boardNames());
  state.lastSavedRevision = 0;
  state.history = createHistory();
  state.selection = [];
  state.conflict = false;
  await persist();
  await refreshList();
  paint();
  render();
}

async function duplicateBoard() {
  if (!state.conflict) await autosave.flush();
  const copy = clone(state.board);
  copy.id = createId();
  copy.name = uniqueName(`${state.board.name} ${boardNames().copy}`);
  copy.revision = 0;
  const idMap = new Map();
  for (const id of new Set(collectImageIds(copy))) {
    const record = state.images.get(id);
    if (!record) continue;
    const nextId = createId();
    idMap.set(id, nextId);
    const stored = { id: nextId, mime: record.mime, width: record.width, height: record.height, blob: record.blob, bitmap: record.bitmap };
    if (store && !state.memoryOnly) await store.putImage(stored);
    state.images.set(nextId, stored);
  }
  for (const layer of copy.layers) {
    for (const obj of layer.objects) {
      if (obj.type === "image" && idMap.has(obj.imageId)) obj.imageId = idMap.get(obj.imageId);
    }
  }
  state.board = copy;
  state.lastSavedRevision = 0;
  state.history = createHistory();
  state.selection = [];
  await persist();
  await refreshList();
  paint();
  render();
}

async function deleteCurrent() {
  if (!window.confirm(msg.confirmDelete)) return;
  const id = state.board.id;
  if (store && !state.memoryOnly) {
    await store.deleteBoard(id);
    await gc();
  }
  const rest = state.memoryOnly ? [] : (await store.listBoards()).filter((item) => item.id !== id);
  state.history = createHistory();
  state.selection = [];
  if (!rest.length) {
    state.board = createBoard([], boardNames());
    state.lastSavedRevision = 0;
    await persist();
  } else {
    state.boardList = rest;
    await openBoard(rest[0].id, { save: false });
    return;
  }
  await refreshList();
  paint();
  render();
}

function uniqueName(base) {
  const names = new Set(state.boardList.map((item) => item.name));
  if (!names.has(base)) return base;
  let n = 2;
  while (names.has(`${base} ${n}`)) n += 1;
  return `${base} ${n}`;
}

function setTool(id) {
  state.tool = id;
  state.cropping = false;
  els.canvas.style.cursor = id === "hand" ? "grab" : id === "select" ? "default" : "crosshair";
  render();
}

function doUndo() {
  const previous = undo(state.history, clone(state.board));
  if (!previous) return;
  previous.viewport = state.board.viewport;
  state.board = previous;
  state.selection = state.selection.filter((id) => objectMap(state.board).has(id));
  schedule();
  paint();
  render();
}

function doRedo() {
  const next = redo(state.history, clone(state.board));
  if (!next) return;
  next.viewport = state.board.viewport;
  state.board = next;
  schedule();
  paint();
  render();
}

function applyStyleEvent(target, commit) {
  const key = target.dataset?.style;
  if (!key) return;
  const value = readControl(target, key);
  if (!state.selection.length) {
    if (key === "nofill") state.nextStyle.fill = value ? null : "#ffffff";
    else if (key === "opacity") state.nextStyle.opacity = value;
    else if (key !== "label" && key !== "route" && key !== "head") state.nextStyle[key] = value;
    return;
  }
  const patch = {};
  if (key === "nofill") patch.fill = value ? null : "#ffffff";
  else if (key === "opacity") patch.opacity = value;
  else patch[key] = value;
  const base = styleBefore || state.board;
  const next = applyStyle(base, state.selection, patch);
  if (commit && styleBefore) {
    finish(styleBefore, next);
    styleBefore = null;
  } else preview(next);
}

function readControl(target, key) {
  if (key === "nofill") return target.checked;
  if (key === "opacity") return Number(target.value) / 100;
  if (key === "strokeWidth") return Number(target.value);
  return target.value;
}

function openText(id) {
  const obj = objectMap(state.board).get(id);
  if (!obj) return;
  const size = cssSize();
  const screen = worldToScreen(obj.x, obj.y, state.board.viewport, size.width, size.height);
  const zoom = state.board.viewport.zoom;
  els.textEditor.hidden = false;
  els.textEditor.value = obj.text || "";
  els.textEditor.style.left = `${screen.x - (obj.width * zoom) / 2}px`;
  els.textEditor.style.top = `${screen.y - (obj.height * zoom) / 2}px`;
  els.textEditor.style.width = `${Math.max(48, obj.width * zoom)}px`;
  els.textEditor.style.height = `${Math.max(32, obj.height * zoom)}px`;
  els.textEditor.style.fontSize = `${(obj.style?.fontSize || 16) * zoom}px`;
  state.editing = { id, before: clone(state.board), ready: false };
  paint();
  setTimeout(() => {
    if (state.editing?.id !== id) return;
    state.editing.ready = true;
    els.textEditor.focus({ preventScroll: true });
  }, 0);
}

function worldToScreen(wx, wy, viewport, width, height) {
  return {
    x: (wx - viewport.x) * viewport.zoom + width / 2,
    y: (wy - viewport.y) * viewport.zoom + height / 2,
  };
}

function commitText() {
  if (!state.editing?.ready) return;
  const { id, before } = state.editing;
  state.editing = null;
  els.textEditor.hidden = true;
  if (state.cancelEdit) {
    state.cancelEdit = false;
    return;
  }
  const obj = objectMap(before).get(id);
  if (!obj) return;
  if ((obj.text || "") === els.textEditor.value) return;
  let next = applyStyle(before, [id], { text: els.textEditor.value });
  if (obj.type === "text") {
    const height = measureTextHeight(els.textEditor.value, obj.style, obj.width);
    next = updateObjects(next, [id], (item) => {
      item.height = height;
    });
  }
  finish(before, next);
}

async function addImageBlob(blob) {
  let bitmap;
  try {
    bitmap = await createImageBitmap(blob);
  } catch {
    flash("invalid");
    return;
  }
  if (bitmap.width * bitmap.height > 16_000_000) {
    bitmap.close?.();
    flash("tooBig");
    return;
  }
  const id = createId();
  const record = {
    id,
    mime: blob.type || "image/png",
    width: bitmap.width,
    height: bitmap.height,
    blob,
    bitmap,
  };
  if (store && !state.memoryOnly) {
    try {
      await store.putImage(record);
    } catch (error) {
      bitmap.close?.();
      flash(error?.name === "QuotaExceededError" ? "noRoom" : "error");
      return;
    }
  }
  state.images.set(id, record);
  const displayW = Math.min(bitmap.width, 640);
  const displayH = bitmap.height * (displayW / bitmap.width);
  const obj = createImageObject(id, state.board.viewport.x, state.board.viewport.y, displayW, displayH, {
    x: 0,
    y: 0,
    width: bitmap.width,
    height: bitmap.height,
  });
  const result = addObject(state.board, obj);
  if (!result.ok) {
    flash(result.error);
    return;
  }
  finish(state.board, result.board);
  state.selection = [obj.id];
  render();
}

async function exportPng() {
  const canvas = renderPngCanvas(state.board, state.images);
  const blob = await new Promise((resolve) => canvas.toBlob(resolve, "image/png"));
  if (blob) download(`${safeName(state.board.name)}.png`, blob);
}

async function exportFile() {
  const ids = [...new Set(collectImageIds(state.board))];
  const images = [];
  for (const id of ids) {
    const record = state.images.get(id);
    if (!record?.blob) {
      flash("corrupt");
      return;
    }
    images.push({
      id,
      mime: record.mime,
      width: record.width,
      height: record.height,
      dataBase64: await blobToBase64(record.blob),
    });
  }
  const json = JSON.stringify(exportDocument(state.board, images));
  download(fileNameFor(state.board), new Blob([json], { type: "application/json" }));
}

async function importText(text) {
  const result = importDocument(text);
  if (!result.ok) {
    flash(result.error);
    return;
  }
  if (!state.conflict) await autosave.flush();
  for (const image of result.images) {
    const blob = base64ToBlob(image.dataBase64, image.mime);
    const bitmap = await createImageBitmap(blob);
    const record = { ...image, blob, bitmap };
    if (store && !state.memoryOnly) await store.putImage(record);
    state.images.set(image.id, record);
  }
  state.board = result.board;
  state.lastSavedRevision = 0;
  state.history = createHistory();
  state.selection = [];
  state.conflict = false;
  await persist();
  await refreshList();
  paint();
  render();
}

async function onPaste(event) {
  if (document.activeElement?.matches("textarea, input")) return;
  const items = [...(event.clipboardData?.items || [])];
  if (state.clipboard.length) {
    event.preventDefault();
    const result = insertObjects(state.board, state.clipboard);
    if (!result.ok) {
      flash(result.error);
      return;
    }
    finish(state.board, result.board);
    state.selection = result.ids;
    paint();
    render();
    return;
  }
  const imageItem = items.find((item) => item.type.startsWith("image/"));
  if (imageItem) {
    event.preventDefault();
    const file = imageItem.getAsFile();
    if (file) await addImageBlob(file);
    return;
  }
  event.preventDefault();
  flash("noImage");
}

function onCut(event) {
  if (document.activeElement?.matches("textarea, input, select")) return;
  if (!state.selection.length) return;
  event.preventDefault();
  const map = objectMap(state.board);
  const before = clone(state.board);
  const next = deleteObjects(before, state.selection);
  const left = objectMap(next);
  const removed = state.selection.filter((id) => map.has(id) && !left.has(id));
  if (!removed.length) {
    flash("locked");
    return;
  }
  state.clipboard = removed.map((id) => clone(map.get(id)));
  finish(before, next);
  state.selection = [];
  paint();
  render();
}

function onCopy(event) {
  if (document.activeElement?.matches("textarea, input")) return;
  if (!state.selection.length) return;
  event.preventDefault();
  const map = objectMap(state.board);
  state.clipboard = state.selection.map((id) => map.get(id)).filter(Boolean);
}

function onKeyDown(event) {
  const typing = document.activeElement?.matches("input, textarea, select");
  const key = event.key.toLowerCase();
  if ((event.metaKey || event.ctrlKey) && key === "z") {
    event.preventDefault();
    if (event.shiftKey) doRedo();
    else doUndo();
    return;
  }
  if ((event.metaKey || event.ctrlKey) && key === "d") {
    event.preventDefault();
    if (!state.selection.length) return;
    const result = duplicateObjects(state.board, state.selection);
    finish(state.board, result.board);
    state.selection = result.ids;
    paint();
    render();
    return;
  }
  if ((event.metaKey || event.ctrlKey) && (key === "+" || key === "=")) {
    event.preventDefault();
    zoomCenter(1.08);
    return;
  }
  if ((event.metaKey || event.ctrlKey) && key === "-") {
    event.preventDefault();
    zoomCenter(1 / 1.08);
    return;
  }
  if ((event.metaKey || event.ctrlKey) && key === "0") {
    event.preventDefault();
    setViewport({ ...state.board.viewport, zoom: 1 });
    return;
  }
  if (typing) return;
  if (event.key === " ") {
    state.space = true;
    event.preventDefault();
    return;
  }
  if (event.key === "Escape") {
    state.cropping = false;
    render();
    return;
  }
  if ((event.key === "Delete" || event.key === "Backspace") && state.selection.length) {
    event.preventDefault();
    const before = clone(state.board);
    finish(before, deleteObjects(before, state.selection));
    state.selection = [];
    render();
    return;
  }
  if (state.selection.length && ["ArrowLeft", "ArrowRight", "ArrowUp", "ArrowDown"].includes(event.key)) {
    event.preventDefault();
    const step = event.shiftKey ? 10 : 1;
    const dx = event.key === "ArrowLeft" ? -step : event.key === "ArrowRight" ? step : 0;
    const dy = event.key === "ArrowUp" ? -step : event.key === "ArrowDown" ? step : 0;
    const before = clone(state.board);
    finish(before, translateObjects(before, state.selection, dx, dy));
    return;
  }
  if (event.metaKey || event.ctrlKey || event.altKey) return;
  if (state.editing) return;
  const tool = toolList().find((item) => item.key === key);
  if (tool) setTool(tool.id);
}

async function onVisibility() {
  if (document.visibilityState === "hidden") {
    if (!state.conflict) await autosave.flush();
    return;
  }
  if (state.memoryOnly || !store) return;
  const fresh = await store.loadBoard(state.board.id);
  if (fresh && fresh.revision > state.lastSavedRevision) {
    state.conflict = true;
    state.pendingRemote = fresh;
    showBanner("conflict");
  }
}

async function loadNewer() {
  const fresh = state.pendingRemote;
  if (!fresh || validateBoard(fresh)) {
    flash("corrupt");
    return;
  }
  state.board = fresh;
  state.lastSavedRevision = fresh.revision;
  state.history = createHistory();
  state.selection = [];
  state.conflict = false;
  state.pendingRemote = null;
  showBanner(null);
  await hydrate(fresh);
  paint();
  render();
}

function showBanner(kind) {
  els.banner.dataset.kind = kind || "";
  if (kind === "conflict") {
    els.banner.hidden = false;
    els.bannerText.textContent = msg.conflict;
    els.bannerAction.hidden = false;
    els.bannerAction.textContent = msg.loadNewer;
    return;
  }
  if (kind === "private") {
    els.banner.hidden = false;
    els.bannerText.textContent = msg.private;
    els.bannerAction.hidden = true;
    return;
  }
  els.banner.hidden = true;
}

function flash(code) {
  els.toast.hidden = false;
  els.toast.textContent = msg[code] || String(code);
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    els.toast.hidden = true;
  }, 3200);
}

function download(filename, blob) {
  const link = document.createElement("a");
  link.href = URL.createObjectURL(blob);
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(link.href), 1500);
}

function safeName(name) {
  const fallback = boardNames().board;
  return String(name || fallback).replace(/[\\/:*?"<>|]+/g, "-").trim() || fallback;
}

els.lang.addEventListener("change", () => {
  setLang(els.lang.value);
  applyChrome();
  toolButtons(els.tools);
  if (state.saveStatus) els.saveState.textContent = msg[state.saveStatus] || "";
  if (!els.banner.hidden) showBanner(els.banner.dataset.kind);
  render();
});

function blobToBase64(blob) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(",")[1]);
    reader.onerror = () => reject(reader.error);
    reader.readAsDataURL(blob);
  });
}

function base64ToBlob(data, mime) {
  const binary = atob(data);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return new Blob([bytes], { type: mime });
}
