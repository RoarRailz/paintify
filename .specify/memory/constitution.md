<!--
Sync Impact Report
- Version change: unratified template → 1.0.0
- Modified principles: placeholders → I–V (praca lokalna, strona statyczna,
  edytowalny zrzut, obiekty schematu, prostota)
- Added sections: Ograniczenia produktu, Przepływ pracy
- Removed sections: none
- Follow-up TODOs: none
-->

# Schemat Constitution

## Core Principles

### I. Praca zostaje na urządzeniu

Każda tablica MUSI dać się odtworzyć po zamknięciu przeglądarki, na tym samym
urządzeniu i w tej samej przeglądarce, bez konta i bez wysyłania treści na
serwer. Zapis odbywa się sam. Eksport pliku jest drogą ratunkową, gdy
użytkownik wyczyści dane strony. Utrata otwartej tablicy przy zwykłym
zamknięciu karty jest naruszeniem tej zasady.

### II. Publiczna strona bez serwera

Aplikacja MUSI działać jako statyczne pliki serwowane za darmo z GitHuba.
Nie wolno wymagać płatnego hostingu, bazy, konta użytkownika ani procesu
działającego po stronie serwera. Funkcja, której nie da się dostarczyć
z przeglądarki i statycznych plików, nie wchodzi do pierwszej wersji.

### III. Zrzut ekranu zostaje edytowalny

Wklejony lub wczytany obraz MUSI pozostać osobnym obiektem: da się go
przesunąć, przeskalować i przyciąć. Rysowanie i strzałki na obrazie MUSZĄ
żyć obok niego, a nie zamieniać go na stałe w jeden obraz. Spłaszczenie
do obrazka jest dozwolone tylko przy jawnym eksporcie.

### IV. Schemat jest z obiektów, nie z pikseli

Bloki, napisy i strzałki używane przy projektowaniu programów MUSZĄ być
osobnymi obiektami: zaznaczenie, przesunięcie, rozmiar, tekst i usunięcie.
Strzałka przyczepiona do bloku MUSI podążać za tym blokiem. Odręczna kreska
jest dodatkiem do schematu, nie jedynym sposobem rysowania.

### V. Prostota pierwszej wersji

Pierwsza wersja MUSI być jednoosobowym edytorem na jednej stronie.
Konta, współpraca na żywo, historia wersji poza cofaniem w sesji oraz
osobna aplikacja mobilna są poza zakresem, dopóki ta konstytucja nie
zostanie zmieniona. Zależność, krok budowania albo drugi projekt w repozytorium
MUSI być wpisany w Complexity Tracking planu razem z odrzuconą prostszą drogą.

## Ograniczenia produktu

- Interfejs jest po polsku.
- Treść tablic (rysunki, zrzuty, napisy) nie opuszcza przeglądarki, dopóki
  użytkownik sam nie pobierze pliku.
- W repozytorium nie ma sekretów, kluczy ani danych użytkownika.
- Obsługiwany jest aktualny Chrome, Safari i Firefox na komputerze.
  Telefon nie jest celem projektowym.
- Tablica z około 200 obiektami i kilkoma zrzutami pełnoekranowymi MUSI
  dać się przesuwać bez wrażenia zacięcia.
- Cofanie dotyczy bieżącej sesji. Po ponownym otwarciu wraca ostatni zapisany
  stan, nie stos cofania.

## Przepływ pracy

- Zachowanie produktu opisuje specyfikacja, zanim powstanie plan.
- Plan przechodzi Constitution Check przed badaniami i ponownie po projekcie.
- Naruszenie zasady bez wpisu w Complexity Tracking zatrzymuje plan.
- Implementacja startuje dopiero z `tasks.md` wywiedzionym z planu.
- Zmiana zachowania widocznego dla użytkownika aktualizuje specyfikację
  w tym samym kawałku pracy.

## Governance

Ta konstytucja stoi wyżej niż lokalne skróty i wygodę implementacji.
Zmiana wymaga wpisu w Sync Impact Report, podbicia wersji i daty poprawki.
Wersja rośnie semantycznie: MAJOR przy usunięciu lub przedefiniowaniu zasady,
MINOR przy nowej zasadzie, PATCH przy doprecyzowaniu bez zmiany sensu.
Przegląd zgodności odbywa się w Constitution Check każdego planu.
Nie ma osobnego pliku wytycznych poza tą konstytucją i artefaktami Spec Kit.

**Version**: 1.0.0 | **Ratified**: 2026-12-10 | **Last Amended**: 2026-12-10
