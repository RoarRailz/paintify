# Schemat

A browser board for software diagrams: blocks, arrows, layers, and pasted screenshots. Drawings stay in that browser. Only the site code belongs on GitHub.

## Run locally

From the project directory:

```bash
python3 -m http.server 4173
```

Then open `http://localhost:4173`.

Model tests (no browser):

```bash
node --test tests/model.test.mjs
```

Boards are not in the repository. They are saved in the browser. The `.schemat.json` file from **Pobierz plik** is the copy you can move to another computer.
