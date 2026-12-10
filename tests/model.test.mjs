import assert from "node:assert/strict";
import test from "node:test";
import {
  addObject,
  applyStyle,
  createArrow,
  createBoard,
  createShape,
  deleteLayer,
  deleteObjects,
  translateObjects,
} from "../js/model/board.js";
import {
  anchorPoint,
  arrowPolyline,
  isOrthogonal,
  localToWorld,
  resizeFromHandle,
  worldToLocal,
  zoomAt,
} from "../js/model/geometry.js";
import { createHistory, redo, remember, undo } from "../js/model/history.js";
import { exportDocument, importDocument } from "../js/model/serialize.js";

test("nowa tablica ma jedną warstwę i nazwę Tablica", () => {
  const board = createBoard();
  assert.equal(board.schemaVersion, 1);
  assert.equal(board.name, "Tablica");
  assert.equal(board.revision, 0);
  assert.equal(board.layers.length, 1);
  assert.equal(board.layers[0].name, "Warstwa 1");
  assert.equal(board.viewport.zoom, 1);
  assert.equal(board.grid.snap, true);
  assert.equal(createBoard(["Tablica"]).name, "Tablica 2");
});

test("powiększenie nie wychodzi poza 0.1 i 4", () => {
  const viewport = { x: 0, y: 0, zoom: 1 };
  const zoomed = zoomAt(viewport, 100, 50, 200, 100, 10);
  assert.equal(zoomed.zoom, 4);
  const far = zoomAt(viewport, 0, 0, 200, 100, 0.01);
  assert.equal(far.zoom, 0.1);
  const world = { x: viewport.x + (100 - 100) / 1, y: viewport.y + (50 - 50) / 1 };
  assert.equal(zoomed.x, world.x - (100 - 100) / 4);
});

test("obrót i powrót do układu lokalnego są zgodne", () => {
  const obj = { x: 10, y: 20, rotation: 90, width: 100, height: 40 };
  const world = localToWorld(obj, 50, 0);
  const local = worldToLocal(obj, world.x, world.y);
  assert.ok(Math.abs(local.x - 50) < 1e-6);
  assert.ok(Math.abs(local.y - 0) < 1e-6);
  const east = anchorPoint({ ...obj, rotation: 0, x: 0, y: 0 }, "e");
  assert.equal(east.x, 50);
  assert.equal(east.y, 0);
});

test("zmiana rozmiaru od prawej zostawia lewą krawędź", () => {
  const original = { x: 0, y: 0, width: 100, height: 40, rotation: 0 };
  const next = resizeFromHandle(original, "e", 80, 0);
  assert.equal(next.width, 130);
  assert.ok(Math.abs(next.x - 15) < 1e-6);
  assert.ok(Math.abs(next.x - next.width / 2 + 50) < 1e-6);
});

test("strzałka łamana jest ortogonalna i jedzie za blokiem", () => {
  let board = createBoard();
  const block = createShape("rect", 0, 0, 100, 40);
  board = addObject(board, block).board;
  const anchor = anchorPoint(block, "e");
  let arrow = createArrow(anchor.x, anchor.y, 200, 0);
  arrow.startAttachment = { objectId: block.id, side: "e" };
  board = addObject(board, arrow).board;
  board = translateObjects(board, [block.id], 30, 10);
  const moved = board.layers[0].objects.find((obj) => obj.type === "arrow");
  const movedBlock = board.layers[0].objects.find((obj) => obj.id === block.id);
  const expected = anchorPoint(movedBlock, "e");
  assert.ok(Math.abs(moved.x1 - expected.x) < 1e-6);
  assert.ok(Math.abs(moved.y1 - expected.y) < 1e-6);
  const line = arrowPolyline(moved, (id) => board.layers[0].objects.find((obj) => obj.id === id));
  assert.equal(isOrthogonal(line), true);
  assert.deepEqual(line[0], { x: moved.x1, y: moved.y1 });
  assert.deepEqual(line.at(-1), { x: moved.x2, y: moved.y2 });
});

test("usunięcie bloku zostawia koniec strzałki i czyści przyczepienie", () => {
  let board = createBoard();
  const block = createShape("rect", 0, 0, 100, 40);
  board = addObject(board, block).board;
  const anchor = anchorPoint(block, "e");
  const arrow = createArrow(anchor.x, anchor.y, 180, 20);
  arrow.startAttachment = { objectId: block.id, side: "e" };
  board = addObject(board, arrow).board;
  board = deleteObjects(board, [block.id]);
  const kept = board.layers[0].objects[0];
  assert.equal(kept.startAttachment, null);
  assert.equal(kept.x1, anchor.x);
  assert.equal(kept.y1, anchor.y);
});

test("ostatniej warstwy nie da się usunąć, a styl ma widełki", () => {
  const board = createBoard();
  const blocked = deleteLayer(board, board.layers[0].id);
  assert.equal(blocked.ok, false);
  assert.equal(blocked.board.layers.length, 1);
  const shape = createShape("rect", 0, 0, 40, 40);
  const withShape = addObject(board, shape).board;
  const styled = applyStyle(withShape, [shape.id], { strokeWidth: 100, fontSize: 1, opacity: 2 });
  const obj = styled.layers[0].objects[0];
  assert.equal(obj.style.strokeWidth, 24);
  assert.equal(obj.style.fontSize, 10);
  assert.equal(obj.opacity, 1);
});

test("cofanie wraca do poprzedniego dokumentu i nie trzyma więcej niż 50 kroków", () => {
  const history = createHistory();
  let current = createBoard();
  for (let i = 0; i < 60; i += 1) {
    const before = structuredClone(current);
    current = { ...current, name: `T${i}` };
    remember(history, before);
  }
  assert.equal(history.past.length, 50);
  const previous = undo(history, current);
  assert.equal(previous.name, "T58");
  assert.equal(redo(history, previous).name, "T59");
});

test("plik wersji 1 przechodzi round-trip, inna wersja jest odrzucana", () => {
  let board = createBoard();
  board.revision = 4;
  const shape = createShape("rect", 12, 8, 80, 40);
  shape.text = "Moduł";
  board = addObject(board, shape).board;
  const arrow = createArrow(52, 8, 120, 8);
  arrow.label = "wywołuje";
  board = addObject(board, arrow).board;
  const file = exportDocument(board, [
    {
      id: "img-1",
      mime: "image/png",
      width: 2,
      height: 2,
      dataBase64: "aaaa",
    },
  ]);
  const raw = JSON.stringify(file);
  const imported = importDocument(raw);
  assert.equal(imported.ok, true);
  assert.notEqual(imported.board.id, board.id);
  assert.equal(imported.board.revision, 1);
  assert.equal(imported.board.layers[0].objects[0].text, "Moduł");
  assert.equal(imported.board.layers[0].objects[1].label, "wywołuje");
  assert.equal(imported.images[0].dataBase64, "aaaa");
  assert.notEqual(imported.images[0].id, "img-1");

  const foreign = JSON.parse(raw);
  foreign.schemaVersion = 2;
  assert.equal(importDocument(JSON.stringify(foreign)).error, "unsupported");
  assert.equal(importDocument("{").error, "unreadable");
  const broken = JSON.parse(raw);
  broken.board.viewport.zoom = 9;
  assert.equal(importDocument(JSON.stringify(broken)).error, "invalid");
});
