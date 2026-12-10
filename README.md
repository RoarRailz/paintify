# Schemat

Tablica do schematów programistycznych w przeglądarce: bloki, strzałki, warstwy i wklejone zrzuty ekranu. Rysunki zostają w tej przeglądarce. Na GitHuba trafia tylko kod strony.

## Uruchomienie lokalne

W katalogu projektu:

```bash
python3 -m http.server 4173
```

Potem otwórz `http://localhost:4173`.

Testy modelu (bez przeglądarki):

```bash
node --test tests/model.test.mjs
```

## GitHub Pages

1. Wrzuć to repozytorium jako publiczne.
2. Settings → Pages → Deploy from branch `main`, katalog `/` (root).
3. Nie dodawaj akcji budującej. Strona jest gotowymi plikami.

Tablice nie są w repozytorium. Zapis jest w przeglądarce. Plik `.schemat.json` (Pobierz plik) jest kopią, którą można przenieść na inny komputer.
