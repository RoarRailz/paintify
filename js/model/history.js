import { collectImageIds } from "./board.js";

export function createHistory(limit = 50) {
  return { past: [], future: [], limit };
}

export function remember(history, snapshot) {
  history.past.push(snapshot);
  if (history.past.length > history.limit) history.past.shift();
  history.future = [];
}

export function undo(history, current) {
  if (!history.past.length) return null;
  const previous = history.past.pop();
  history.future.push(current);
  return previous;
}

export function redo(history, current) {
  if (!history.future.length) return null;
  const next = history.future.pop();
  history.past.push(current);
  return next;
}

export function historyImageIds(history) {
  const ids = new Set();
  for (const board of [...history.past, ...history.future]) {
    for (const id of collectImageIds(board)) ids.add(id);
  }
  return ids;
}
