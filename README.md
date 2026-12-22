# Backup by Paker / Backup by Paker — zabezpieczy Twoje pliki

[English](README.en.md)

Kopie zapasowe z rodziny Paker.

| Wersja | Folder | Co robi |
|---|---|---|
| Komputer (Windows, Linux) | `desktop/` | **Zadania kopii folderów**: przyrostowa (kopiuje tylko zmiany, niczego nie usuwa) lub lustrzana (usunięte pliki trafiają do archiwum `.paker-deleted` w kopii), podgląd, SHA-256, wykluczenia, przywracanie, sprawdzanie kopii, dziennik |
| Android | `android/` | **Archiwum ZIP** wybranych plików (zapis do Pobranych), sprawdzanie i rozpakowywanie ZIP |
| Strona | `web/` | To samo co na Androidzie (PWA) |

## Jak to działa na komputerze
- Kopia trafia do `<miejsce docelowe>/<nazwa zadania>/<nazwa folderu>/…`; obok powstaje `paker-backup.json` z listą plików i sum kontrolnych.
- Plik jest kopiowany do pliku tymczasowego i dopiero po poprawnym zapisaniu (i opcjonalnej weryfikacji SHA-256) zastępuje stary, więc przerwana kopia nie psuje poprzedniej.
- Porównanie plików: rozmiar i czas zmiany (z tolerancją 2 s dla FAT/exFAT).
- Dowiązania symboliczne są pomijane. Miejsce docelowe nie może leżeć wewnątrz kopiowanego folderu.
- **Przywracanie** nigdy nie nadpisuje nowszych plików.
- Automatyczne uruchamianie „co N godzin” działa tylko wtedy, gdy program jest otwarty (nie jest to usługa systemowa).

## Ograniczenia
- Na Androidzie i w przeglądarce nie ma kopii folderów (WebView i przeglądarki nie pozwalają na trwały dostęp do folderów), tylko archiwum ZIP; limit ok. 34 MB na Androidzie. ZIP bez hasła i bez ZIP64 (do ok. 4 GB).
- To nie jest kopia całego systemu ani obrazu dysku.

## Uruchomienie
- Komputer: `cd desktop && npm install && npm run sync && npm start`
- Strona: `./sync.sh` i otwórz `web/index.html`
- Android: `./sync.sh && cd android && gradle assembleDebug` (JDK 17 + Android SDK)
- Testy: `node tests/test.js`

## Wydanie
Wypchnij tag `vX.Y.Z` — workflow `Release` zbuduje APK, instalator Windows (`Backup-Windows.exe`) i AppImage.

Licencja programu: GPL v3.
