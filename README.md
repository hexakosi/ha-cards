# ha-cards

Custom Home Assistant cards.

## Bosch Laundry Card

Eine Lovelace Custom Card für Bosch Waschmaschine oder Trockner.

### Features

- GUI-Konfiguration im Home-Assistant-Karteneditor
- Anzeige von Betriebszustand
- Anzeige der Restzeit
- Fortschrittsbalken
- robust bei `unavailable`, wenn Geräte ausgeschaltet sind

### Entwicklung

```bash
npm install
npm run build
```

### Einbindung

Die gebaute Datei liegt unter:

`dist/bosch-laundry-card.js`
