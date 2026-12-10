import { toolIcons } from "./icons.js";
import { tools } from "./strings.js";

export function renderUi(state, els) {
  if (document.activeElement !== els.boardName) els.boardName.value = state.board.name;
  const items = state.boardList.map((item) =>
    item.id === state.board.id ? { ...item, name: state.board.name } : item,
  );
  if (!items.some((item) => item.id === state.board.id)) {
    items.unshift({ id: state.board.id, name: state.board.name });
  }
  if (document.activeElement !== els.boardList) {
    els.boardList.innerHTML = items
      .map((item) => `<option value="${esc(item.id)}">${esc(item.name)}</option>`)
      .join("");
    els.boardList.value = state.board.id;
  }

  els.zoom.textContent = `${Math.round(state.board.viewport.zoom * 100)}%`;
  els.undo.disabled = state.history.past.length === 0;
  els.redo.disabled = state.history.future.length === 0;
  for (const button of els.tools.querySelectorAll("[data-tool]")) {
    const on = button.dataset.tool === state.tool;
    button.setAttribute("aria-pressed", on ? "true" : "false");
  }
  if (document.activeElement !== els.gridVisible) els.gridVisible.checked = state.board.grid.visible;
  if (document.activeElement !== els.gridSnap) els.gridSnap.checked = state.board.grid.snap;

  if (!isTypingIn(els.layers)) renderLayers(state, els.layers);
  if (!isTypingIn(els.props)) renderProps(state, els.props);
}

function isTypingIn(root) {
  const el = document.activeElement;
  return Boolean(el && root.contains(el) && el.matches("input, textarea, select"));
}

function renderLayers(state, root) {
  const layers = [...state.board.layers].reverse();
  root.innerHTML = layers
    .map((layer) => {
      const active = layer.id === state.board.activeLayerId ? " active" : "";
      return `<div class="layer${active}" data-id="${esc(layer.id)}">
        <input class="layer-name" data-field="name" value="${esc(layer.name)}" aria-label="Nazwa warstwy">
        <button type="button" data-act="eye" aria-label="Widoczność" aria-pressed="${layer.visible}">${layer.visible ? "◉" : "○"}</button>
        <button type="button" data-act="lock" aria-label="Blokada" aria-pressed="${layer.locked}">${layer.locked ? "🔒" : "🔓"}</button>
        <button type="button" data-act="up" aria-label="Wyżej">↑</button>
        <button type="button" data-act="down" aria-label="Niżej">↓</button>
        <button type="button" data-act="delete" aria-label="Usuń warstwę">✕</button>
      </div>`;
    })
    .join("");
  const active = state.board.layers.find((layer) => layer.id === state.board.activeLayerId);
  const opacity = Math.round((active?.opacity ?? 1) * 100);
  root.insertAdjacentHTML(
    "beforeend",
    `<label class="opacity">Krycie aktywnej warstwy <input data-field="opacity" type="range" min="0" max="100" value="${opacity}"></label>`,
  );
}

function renderProps(state, root) {
  const selected = selectedObjects(state);
  const styleSource = selected.find((obj) => obj.style) || { style: state.nextStyle, opacity: state.nextStyle.opacity ?? 1 };
  const style = styleSource.style || state.nextStyle;
  const arrows = selected.length > 0 && selected.every((obj) => obj.type === "arrow");
  const image = selected.length === 1 && selected[0].type === "image" ? selected[0] : null;
  const fill = style.fill || "#ffffff";
  root.innerHTML = `
    <p class="hint">${selected.length ? "Zaznaczenie" : "Nic nie jest zaznaczone. Kolory poniżej dotyczą następnego obiektu."}</p>
    <label>Obrys <input type="color" data-style="stroke" value="${esc(style.stroke || "#1f2933")}"></label>
    <label>Wypełnienie <input type="color" data-style="fill" value="${esc(fill)}" ${style.fill ? "" : "disabled"}></label>
    <label class="check"><input type="checkbox" data-style="nofill" ${style.fill ? "" : "checked"}> Bez wypełnienia</label>
    <label>Grubość <input type="number" data-style="strokeWidth" min="1" max="24" value="${style.strokeWidth || 2}"></label>
    <label>Krycie <input type="range" data-style="opacity" min="0" max="100" value="${Math.round((styleSource.opacity ?? 1) * 100)}"></label>
    ${
      arrows
        ? `<label>Przebieg <select data-style="route">
            <option value="orthogonal" ${selected[0].route === "orthogonal" ? "selected" : ""}>Łamana</option>
            <option value="straight" ${selected[0].route === "straight" ? "selected" : ""}>Prosta</option>
          </select></label>
          <label>Grot <select data-style="head">
            ${["end", "start", "both", "none"].map((head) => `<option value="${head}" ${selected[0].head === head ? "selected" : ""}>${headLabel(head)}</option>`).join("")}
          </select></label>
          <label>Podpis <input data-style="label" value="${esc(selected[0].label || "")}"></label>`
        : ""
    }
    ${
      selected.length
        ? `<div class="row">
            <button type="button" data-act="up">Wyżej</button>
            <button type="button" data-act="down">Niżej</button>
            <button type="button" data-act="front">Na wierzch</button>
            <button type="button" data-act="back">Na spód</button>
          </div>`
        : ""
    }
    ${image ? `<button type="button" data-act="crop">${state.cropping ? "Rysuj przycięcie" : "Przytnij"}</button>` : ""}
  `;
}

function selectedObjects(state) {
  const ids = new Set(state.selection);
  const found = [];
  for (const layer of state.board.layers) {
    for (const obj of layer.objects) if (ids.has(obj.id)) found.push(obj);
  }
  return found;
}

function headLabel(head) {
  return { end: "Koniec", start: "Początek", both: "Oba", none: "Brak" }[head];
}

export function toolButtons(toolbar) {
  toolbar.replaceChildren();
  for (const tool of tools) {
    const button = document.createElement("button");
    button.type = "button";
    button.dataset.tool = tool.id;
    button.setAttribute("aria-label", tool.label);
    button.title = `${tool.label} (${tool.key.toUpperCase()})`;
    button.innerHTML = toolIcons[tool.id];
    toolbar.append(button);
  }
}

function esc(value) {
  return String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;",
  }[char]));
}
