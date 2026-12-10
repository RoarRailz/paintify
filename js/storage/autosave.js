export function createAutosave({ save, onStatus, onError }) {
  let timer = 0;
  let running = false;
  let again = false;

  async function flush() {
    if (running) {
      again = true;
      return;
    }
    running = true;
    onStatus("saving");
    try {
      await save();
      onStatus("saved");
    } catch (error) {
      onError(error);
      onStatus("error");
    } finally {
      running = false;
      if (again) {
        again = false;
        await flush();
      }
    }
  }

  return {
    schedule() {
      onStatus("dirty");
      clearTimeout(timer);
      timer = setTimeout(() => {
        flush();
      }, 400);
    },
    async flush() {
      clearTimeout(timer);
      await flush();
    },
  };
}
