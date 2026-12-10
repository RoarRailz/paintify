const DB_NAME = "schemat";
const DB_VERSION = 1;

function requestToPromise(request) {
  return new Promise((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

export function openDatabase() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains("boards")) db.createObjectStore("boards", { keyPath: "id" });
      if (!db.objectStoreNames.contains("images")) db.createObjectStore("images", { keyPath: "id" });
      if (!db.objectStoreNames.contains("meta")) db.createObjectStore("meta");
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function txDone(tx) {
  return new Promise((resolve, reject) => {
    tx.oncomplete = () => resolve();
    tx.onerror = () => reject(tx.error);
    tx.onabort = () => reject(tx.error || new Error("abort"));
  });
}

export function createStore(db) {
  return {
    async saveBoard(board) {
      const tx = db.transaction("boards", "readwrite");
      tx.objectStore("boards").put(board);
      await txDone(tx);
    },
    async loadBoard(id) {
      const tx = db.transaction("boards", "readonly");
      return requestToPromise(tx.objectStore("boards").get(id));
    },
    async deleteBoard(id) {
      const tx = db.transaction("boards", "readwrite");
      tx.objectStore("boards").delete(id);
      await txDone(tx);
    },
    async listBoards() {
      const tx = db.transaction("boards", "readonly");
      const all = await requestToPromise(tx.objectStore("boards").getAll());
      return all
        .map((board) => ({
          id: board.id,
          name: board.name,
          updatedAt: board.updatedAt,
          revision: board.revision,
        }))
        .sort((a, b) => String(b.updatedAt).localeCompare(String(a.updatedAt)));
    },
    async allBoards() {
      const tx = db.transaction("boards", "readonly");
      return requestToPromise(tx.objectStore("boards").getAll());
    },
    async putImage(record) {
      const tx = db.transaction("images", "readwrite");
      tx.objectStore("images").put({
        id: record.id,
        mime: record.mime,
        width: record.width,
        height: record.height,
        blob: record.blob,
      });
      await txDone(tx);
    },
    async getImage(id) {
      const tx = db.transaction("images", "readonly");
      return requestToPromise(tx.objectStore("images").get(id));
    },
    async allImageIds() {
      const tx = db.transaction("images", "readonly");
      return requestToPromise(tx.objectStore("images").getAllKeys());
    },
    async deleteImage(id) {
      const tx = db.transaction("images", "readwrite");
      tx.objectStore("images").delete(id);
      await txDone(tx);
    },
    async getMeta() {
      const tx = db.transaction("meta", "readonly");
      return requestToPromise(tx.objectStore("meta").get("app"));
    },
    async setMeta(value) {
      const tx = db.transaction("meta", "readwrite");
      tx.objectStore("meta").put(value, "app");
      await txDone(tx);
    },
    async probe() {
      const tx = db.transaction("meta", "readwrite");
      tx.objectStore("meta").put({ ok: true }, "probe");
      tx.objectStore("meta").delete("probe");
      await txDone(tx);
    },
  };
}
