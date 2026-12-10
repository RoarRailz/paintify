const packs = {
  en: {
    names: { board: "Board", layer: "Layer", copy: "copy" },
    tools: [
      { id: "select", key: "v", label: "Select" },
      { id: "hand", key: "h", label: "Hand" },
      { id: "rect", key: "r", label: "Rectangle" },
      { id: "roundRect", key: "u", label: "Rounded rectangle" },
      { id: "ellipse", key: "o", label: "Ellipse" },
      { id: "diamond", key: "d", label: "Diamond" },
      { id: "cylinder", key: "c", label: "Cylinder" },
      { id: "text", key: "t", label: "Text" },
      { id: "arrow", key: "a", label: "Arrow" },
      { id: "stroke", key: "p", label: "Pen" },
      { id: "eraser", key: "e", label: "Eraser" },
    ],
    msg: {
      locked: "This layer is locked.",
      hidden: "This layer is hidden.",
      lastLayer: "A board must have at least one layer.",
      noImage: "The clipboard has no image.",
      noRoom: "The browser is out of space. The board was not changed.",
      tooBig: "The image is too large (over 16 megapixels).",
      private: "The browser will not save your work. The board disappears when you close it. You can download the file.",
      unreadable: "The file cannot be read.",
      unsupported: "This file is not supported.",
      invalid: "The file cannot be read.",
      corrupt: "This board's save is unreadable. It stays on the list.",
      conflict: "Another tab has a newer version of this board.",
      loadNewer: "Load",
      saved: "Saved",
      saving: "Saving…",
      dirty: "Unsaved changes",
      error: "Could not save",
      cropSmall: "The crop is too small.",
      cropHint: "Drag a rectangle on the image to crop it.",
      confirmDelete: "Delete this board? This cannot be undone.",
    },
    ui: {
      language: "Language",
      loadNewer: "Load",
      boardName: "Board name",
      boardList: "Boards",
      newBoard: "New",
      duplicate: "Duplicate",
      delete: "Delete",
      undo: "Undo",
      redo: "Redo",
      zoomOut: "Zoom out",
      zoomIn: "Zoom in",
      exportPng: "Download image",
      exportFile: "Download file",
      importFile: "Open file",
      importImage: "Open image",
      textContent: "Text",
      props: "Properties",
      layers: "Layers",
      addLayer: "Add layer",
      view: "View",
      grid: "Grid",
      snap: "Snap",
      layerName: "Layer name",
      visibility: "Visibility",
      lock: "Lock",
      up: "Up",
      down: "Down",
      deleteLayer: "Delete layer",
      layerOpacity: "Active layer opacity",
      selection: "Selection",
      emptyProps: "Nothing is selected. The colors below apply to the next object.",
      stroke: "Stroke",
      fill: "Fill",
      noFill: "No fill",
      strokeWidth: "Width",
      opacity: "Opacity",
      route: "Route",
      orthogonal: "Elbow",
      straight: "Straight",
      head: "Arrowhead",
      headEnd: "End",
      headStart: "Start",
      headBoth: "Both",
      headNone: "None",
      label: "Label",
      forward: "Forward",
      backward: "Backward",
      front: "To front",
      back: "To back",
      crop: "Crop",
      drawCrop: "Draw crop",
    },
  },
  pl: {
    names: { board: "Tablica", layer: "Warstwa", copy: "kopia" },
    tools: [
      { id: "select", key: "v", label: "Wskaźnik" },
      { id: "hand", key: "h", label: "Rączka" },
      { id: "rect", key: "r", label: "Prostokąt" },
      { id: "roundRect", key: "u", label: "Prostokąt zaokrąglony" },
      { id: "ellipse", key: "o", label: "Elipsa" },
      { id: "diamond", key: "d", label: "Romb" },
      { id: "cylinder", key: "c", label: "Walec" },
      { id: "text", key: "t", label: "Napis" },
      { id: "arrow", key: "a", label: "Strzałka" },
      { id: "stroke", key: "p", label: "Kreska" },
      { id: "eraser", key: "e", label: "Gumka" },
    ],
    msg: {
      locked: "Ta warstwa jest zablokowana.",
      hidden: "Ta warstwa jest ukryta.",
      lastLayer: "Tablica musi mieć co najmniej jedną warstwę.",
      noImage: "W schowku nie ma obrazu.",
      noRoom: "Brak miejsca w przeglądarce. Tablica nie została zmieniona.",
      tooBig: "Obraz jest za duży (powyżej 16 megapikseli).",
      private: "Przeglądarka nie zapisze pracy. Po zamknięciu tablica zniknie. Możesz pobrać plik.",
      unreadable: "Nie da się odczytać pliku.",
      unsupported: "Ten plik nie jest obsługiwany.",
      invalid: "Nie da się odczytać pliku.",
      corrupt: "Zapis tej tablicy jest nieczytelny. Został na liście.",
      conflict: "W innej karcie jest nowsza wersja tej tablicy.",
      loadNewer: "Wczytaj",
      saved: "Zapisano",
      saving: "Zapisywanie…",
      dirty: "Niezapisane zmiany",
      error: "Nie udało się zapisać",
      cropSmall: "Przycięcie jest za małe.",
      cropHint: "Przeciągnij prostokąt na obrazie, żeby go przyciąć.",
      confirmDelete: "Usunąć tę tablicę? Tej operacji nie da się cofnąć.",
    },
    ui: {
      language: "Język",
      loadNewer: "Wczytaj",
      boardName: "Nazwa tablicy",
      boardList: "Lista tablic",
      newBoard: "Nowa",
      duplicate: "Duplikuj",
      delete: "Usuń",
      undo: "Cofnij",
      redo: "Ponów",
      zoomOut: "Pomniejsz",
      zoomIn: "Powiększ",
      exportPng: "Pobierz obraz",
      exportFile: "Pobierz plik",
      importFile: "Wczytaj plik",
      importImage: "Wczytaj obraz",
      textContent: "Treść napisu",
      props: "Właściwości",
      layers: "Warstwy",
      addLayer: "Dodaj warstwę",
      view: "Widok",
      grid: "Siatka",
      snap: "Przyciąganie",
      layerName: "Nazwa warstwy",
      visibility: "Widoczność",
      lock: "Blokada",
      up: "Wyżej",
      down: "Niżej",
      deleteLayer: "Usuń warstwę",
      layerOpacity: "Krycie aktywnej warstwy",
      selection: "Zaznaczenie",
      emptyProps: "Nic nie jest zaznaczone. Kolory poniżej dotyczą następnego obiektu.",
      stroke: "Obrys",
      fill: "Wypełnienie",
      noFill: "Bez wypełnienia",
      strokeWidth: "Grubość",
      opacity: "Krycie",
      route: "Przebieg",
      orthogonal: "Łamana",
      straight: "Prosta",
      head: "Grot",
      headEnd: "Koniec",
      headStart: "Początek",
      headBoth: "Oba",
      headNone: "Brak",
      label: "Podpis",
      forward: "Wyżej",
      backward: "Niżej",
      front: "Na wierzch",
      back: "Na spód",
      crop: "Przytnij",
      drawCrop: "Rysuj przycięcie",
    },
  },
};

const STORAGE_KEY = "schemat.lang";
let lang = "en";

export function getLang() {
  return lang;
}

export function setLang(next) {
  lang = next === "pl" ? "pl" : "en";
  try {
    localStorage.setItem(STORAGE_KEY, lang);
  } catch {
    /* private mode */
  }
  if (typeof document !== "undefined") document.documentElement.lang = lang;
  return lang;
}

export function loadLang() {
  let stored = null;
  try {
    stored = localStorage.getItem(STORAGE_KEY);
  } catch {
    stored = null;
  }
  return setLang(stored === "pl" ? "pl" : "en");
}

export function t(key) {
  return packs[lang].ui[key] ?? packs.en.ui[key] ?? String(key);
}

export function toolList() {
  return packs[lang].tools;
}

export function boardNames() {
  return packs[lang].names;
}

export const msg = new Proxy(
  {},
  {
    get(_target, key) {
      if (typeof key !== "string") return undefined;
      return packs[lang].msg[key] ?? packs.en.msg[key];
    },
  },
);
