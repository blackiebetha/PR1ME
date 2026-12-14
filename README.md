# PR1ME

Personal Sports Performance System.

## Struttura
- `index.html`: applicazione e schermate
- `assets/css/styles.css`: stile mobile-first
- `assets/js/app.js`: navigazione, dati locali e funzioni
- `manifest.json`: configurazione PWA
- `sw.js`: cache offline di base

## Avvio
Apri `index.html` tramite un server locale oppure pubblica il repository con GitHub Pages.

## Dati
La prima versione salva i dati in `localStorage` del browser/dispositivo. Usa la funzione **Esporta backup JSON** nel Profilo per scaricare una copia. I dati non sono ancora sincronizzati tra dispositivi.

## Prossimi sviluppi
1. Backend e autenticazione
2. Database PostgreSQL con regole di accesso
3. Importazione backup e sincronizzazione
4. Grafici e test di performance
5. Coach AI tramite backend sicuro
