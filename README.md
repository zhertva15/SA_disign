# Strike Arena TV Price

TV-first макет прайс-листа для `1920x1080`, собранный как автономный HTML/CSS/JS-источник с экспортом в PNG и loop-видео для ТВ.

## Что внутри

- `src/index.html` — единая точка входа.
- `data/tariffs.csv` — source of truth для тарифов и спецтарифов.
- `src/tariffs.js` — загрузка CSV и маппинг строк в 4 slide-конфигурации для рендера.
- `src/styles.css` — визуальная система и layout.
- `src/app.js` — сборка обычных тарифных экранов и progress-driven transition-сцены `Ion Strike`.
- `scripts/export-slides.sh` — локальный экспорт `weekday-day`, `weekday-evening`, `weekend-day`, `weekend-evening`.
- `scripts/export-videos.mjs` — покадровая сборка `weekday-loop.mp4` и `weekend-loop.mp4` с фирменным `Ion Strike` transition через `Playwright + ffmpeg`.
- `assets/brand/images/strike-arena-logo-circle.png` — круговая sign-версия логотипа из бренд-архива.
- `assets/brand/images/strike-arena-logo-horizontal-monochrome.png` — монохромный lockup для выжигания логотипа в transition.
- `output/slides/*.png` — финальные растровые экраны после рендера.
- `output/videos/*.mp4` — loop-видео для будней и выходных.

## Пересборка

```bash
npm install
npm run export:all
```

Если нужны только PNG:

```bash
npm run export:slides
```

Если PNG уже готовы и нужно только видео:

```bash
npm run export:videos
```

Если нужно собрать готовый пакет для флешки под ТВ:

```bash
npm run prepare:tv-usb
```

`export:videos` собирает цикл по схеме `6s slide -> 5s Ion Strike -> 6s slide -> 5s Ion Strike -> 6s slide`.

В `Ion Strike v2` вход в transition больше не уходит в чёрный: исходный прайс остаётся в кадре, постепенно заряжается и растворяется через burn/fracture, а в хвосте раскрытия по следующему прайсу проходит мягкий `glass sweep`.

Для сборки видео требуется `ffmpeg`:

```bash
brew install ffmpeg
```

## TV Playback

- Готовый workflow для ТВ описан в [`docs/tv-playback.md`](/C:/Users/ALWAEZ/Documents/projects/misha/SA_disign/docs/tv-playback.md).
- `npm run prepare:tv-usb` собирает папку `output/tv-usb/` с роликами и текстовыми инструкциями для флешки.
- Базовый операционный режим: бесконечный loop на самом ТВ и ручное переключение `weekday/weekend`.

## Ручной просмотр

Открой в браузере:

- `src/index.html?slide=weekday-day`
- `src/index.html?slide=weekday-evening`
- `src/index.html?slide=weekend-day`
- `src/index.html?slide=weekend-evening`

Если нужно заменить цены, правь только `data/tariffs.csv`, затем заново запусти экспорт.
