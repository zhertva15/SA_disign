# Strike Arena TV Price

TV-first макет прайс-листа для `1920x1080`, собранный как автономный HTML/CSS/JS-источник с экспортом в PNG.

## Что внутри

- `src/index.html` — единая точка входа.
- `src/tariffs.js` — все цены и подписи в одном месте.
- `src/styles.css` — визуальная система и layout.
- `src/app.js` — сборка 4 состояний слайда по параметру `?slide=...`.
- `scripts/export-slides.sh` — локальный экспорт `weekday-day`, `weekday-evening`, `weekend-day`, `weekend-evening`.
- `output/slides/*.png` — финальные растровые экраны после рендера.

## Пересборка

```bash
npm install
npm run export
```

## Ручной просмотр

Открой в браузере:

- `src/index.html?slide=weekday-day`
- `src/index.html?slide=weekday-evening`
- `src/index.html?slide=weekend-day`
- `src/index.html?slide=weekend-evening`

Если нужно заменить цены, правь только `src/tariffs.js`, затем заново запусти экспорт.
