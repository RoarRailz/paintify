import { toolIcons } from "./icons.js";
import { getLang, t, toolList } from "./strings.js";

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
        <input class="layer-name" data-field="name" value="${esc(layer.name)}" aria-label="${esc(t("layerName"))}">
        <button type="button" data-act="eye" aria-label="${esc(t("visibility"))}" aria-pressed="${layer.visible}">${layer.visible ? "◉" : "○"}</button>
        <button type="button" data-act="lock" aria-label="${esc(t("lock"))}" aria-pressed="${layer.locked}">${layer.locked ? "🔒" : "🔓"}</button>
        <button type="button" data-act="up" aria-label="${esc(t("up"))}">↑</button>
        <button type="button" data-act="down" aria-label="${esc(t("down"))}">↓</button>
        <button type="button" data-act="delete" aria-label="${esc(t("deleteLayer"))}">✕</button>
      </div>`;
    })
    .join("");
  const active = state.board.layers.find((layer) => layer.id === state.board.activeLayerId);
  const opacity = Math.round((active?.opacity ?? 1) * 100);
  root.insertAdjacentHTML(
    "beforeend",
    `<label class="opacity">${esc(t("layerOpacity"))} <input data-field="opacity" type="range" min="0" max="100" value="${opacity}"></label>`,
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
    <p class="hint">${selected.length ? esc(t("selection")) : esc(t("emptyProps"))}</p>
    <label>${esc(t("stroke"))} <input type="color" data-style="stroke" value="${esc(style.stroke || "#1f2933")}"></label>
    <label>${esc(t("fill"))} <input type="color" data-style="fill" value="${esc(fill)}" ${style.fill ? "" : "disabled"}></label>
    <label class="check"><input type="checkbox" data-style="nofill" ${style.fill ? "" : "checked"}> ${esc(t("noFill"))}</label>
    <label>${esc(t("strokeWidth"))} <input type="number" data-style="strokeWidth" min="1" max="24" value="${style.strokeWidth || 2}"></label>
    <label>${esc(t("opacity"))} <input type="range" data-style="opacity" min="0" max="100" value="${Math.round((styleSource.opacity ?? 1) * 100)}"></label>
    ${
      arrows
        ? `<label>${esc(t("route"))} <select data-style="route">
            <option value="orthogonal" ${selected[0].route === "orthogonal" ? "selected" : ""}>${esc(t("orthogonal"))}</option>
            <option value="straight" ${selected[0].route === "straight" ? "selected" : ""}>${esc(t("straight"))}</option>
          </select></label>
          <label>${esc(t("head"))} <select data-style="head">
            ${["end", "start", "both", "none"].map((head) => `<option value="${head}" ${selected[0].head === head ? "selected" : ""}>${esc(headLabel(head))}</option>`).join("")}
          </select></label>
          <label>${esc(t("label"))} <input data-style="label" value="${esc(selected[0].label || "")}"></label>`
        : ""
    }
    ${
      selected.length
        ? `<div class="row">
            <button type="button" data-act="up">${esc(t("forward"))}</button>
            <button type="button" data-act="down">${esc(t("backward"))}</button>
            <button type="button" data-act="front">${esc(t("front"))}</button>
            <button type="button" data-act="back">${esc(t("back"))}</button>
          </div>`
        : ""
    }
    ${image ? `<button type="button" data-act="crop">${esc(state.cropping ? t("drawCrop") : t("crop"))}</button>` : ""}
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
  return { end: t("headEnd"), start: t("headStart"), both: t("headBoth"), none: t("headNone") }[head];
}

export function applyChrome() {
  document.documentElement.lang = getLang();
  for (const el of document.querySelectorAll("[data-i18n]")) el.textContent = t(el.dataset.i18n);
  for (const el of document.querySelectorAll("[data-i18n-label]")) {
    el.setAttribute("aria-label", t(el.dataset.i18nLabel));
  }
  const picker = document.querySelector("#lang");
  if (picker && document.activeElement !== picker) picker.value = getLang();
}

export function toolButtons(toolbar) {
  toolbar.replaceChildren();
  for (const tool of toolList()) {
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
