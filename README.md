# Bosch Laundry Card

Custom Lovelace card for Home Assistant to show remaining time and progress for a Bosch washing machine or dryer.

## Features

- Visual card for a single Bosch laundry device
- GUI editor inside Home Assistant
- Entity picker for required entities
- Shows operating state
- Shows remaining time
- Shows progress bar
- Handles unavailable entities cleanly when device is powered off

## HACS

Add this repository as a **Frontend** repository in HACS.

## Card type

```yaml
type: custom:bosch-laundry-card
```

## Example configuration

```yaml
type: custom:bosch-laundry-card
title: Waschmaschine
icon: mdi:washing-machine
status_entity: sensor.waschmaschine_betriebszustand
progress_entity: sensor.waschmaschine_programm_fortschritt
end_time_entity: sensor.waschmaschine_programm_endzeit
remaining_entity: number.waschmaschine_beenden_in_relativ
```

## Development

```bash
npm install
npm run build
```

Build output:

`dist/bosch-laundry-card.js`
