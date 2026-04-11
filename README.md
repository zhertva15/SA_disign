# Strike Arena TV Price

TV-first макет прайс-листа для `1920x1080`, собранный как автономный HTML/CSS/JS-источник с экспортом в PNG и loop-видео для ТВ.

## Что внутри

- `src/index.html` — единая точка входа.
- `src/review-print.html` — печатный `A6` макет с QR-кодом для отзывов.
- `src/yacards.html` — отдельная точка входа для карточек товаров Яндекс Карт.
- `src/yacards-v1.html` — архивный entrypoint первой принятой версии карточек Яндекс Карт.
- `data/tariffs.csv` — source of truth для тарифов и спецтарифов.
- `data/yacards.json` — room-level metadata-слой для актуальной `v2` версии карточек Яндекс Карт.
- `data/yacards-v1.json` — snapshot metadata для сохранённой `v1` версии.
- `src/tariffs.js` — загрузка CSV и маппинг строк в 4 slide-конфигурации для рендера.
- `src/styles.css` — визуальная система и layout.
- `src/app.js` — сборка обычных тарифных экранов и progress-driven transition-сцены `Ion Strike`.
- `src/yacards.js` — генерация `12` карточек `6 комнат × 2 группы`, где внутри карточки показаны колонки `08:00–17:00` и `17:00–08:00`, плюс строка `Ночь`.
- `src/yacards.css` — visual system актуальной `v2` карточки `1080x1080`.
- `src/yacards-v1.js` / `src/yacards-v1.css` — архивный renderer и стили первой версии.
- `scripts/export-slides.mjs` — локальный экспорт `weekday-day`, `weekday-evening`, `weekend-day`, `weekend-evening`.
- `scripts/export-review-print.mjs` — экспорт печатного `A6` файла с QR-кодом отзывов в `PNG` и `PDF`.
- `scripts/export-yacards.mjs` — экспорт актуальной `v2` версии PNG-карточек и `yandex-upload.csv`.
- `scripts/export-yacards-v1.mjs` — экспорт сохранённой `v1` версии PNG-карточек.
- `scripts/export-videos.mjs` — покадровая сборка `weekday-loop.mp4` и `weekend-loop.mp4` с фирменным `Ion Strike` transition через `Playwright + ffmpeg`.
- `assets/brand/images/strike-arena-logo-circle.png` — круговая sign-версия логотипа из бренд-архива.
- `assets/brand/images/strike-arena-logo-horizontal-monochrome.png` — монохромный lockup для выжигания логотипа в transition.
- `output/slides/*.png` — финальные растровые экраны после рендера.
- `output/review-print/*` — финальный печатный файл с QR-кодом отзывов.
- `output/yacards/*.png` — актуальные квадратные карточки `v2` для Яндекс Карт.
- `output/yacards-v1/*.png` — сохранённая `v1` версия карточек Яндекс Карт.
- `output/yacards/yandex-upload.csv` — manifest с названием, категорией, ценой, описанием, ссылкой и путём к картинке.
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

Если нужен печатный QR-макет для отзывов:

```bash
npm run export:review-print
```

Если нужны только карточки Яндекс Карт:

```bash
npm run export:yacards
```

Если нужно пересобрать сохранённую `v1` версию карточек:

```bash
npm run export:yacards:v1
```

Если PNG уже готовы и нужно только видео:

```bash
npm run export:videos
```

`export:videos` собирает цикл по схеме `6s slide -> 5s Ion Strike -> 6s slide -> 5s Ion Strike -> 6s slide`.

В `Ion Strike v2` вход в transition больше не уходит в чёрный: исходный прайс остаётся в кадре, постепенно заряжается и растворяется через burn/fracture, а в хвосте раскрытия по следующему прайсу проходит мягкий `glass sweep`.

Для сборки видео требуется `ffmpeg`:

```bash
brew install ffmpeg
```

## Ручной просмотр

Открой в браузере:

- `src/index.html?slide=weekday-day`
- `src/index.html?slide=weekday-evening`
- `src/index.html?slide=weekend-day`
- `src/index.html?slide=weekend-evening`
- `src/review-print.html` — печатный `A6` макет с QR-кодом отзывов
- `src/yacards.html` — gallery актуальной `v2`, сгруппированная по `Будни` и `Выходные`
- `src/yacards.html?card=weekday-bootcamp` — одиночная карточка `v2`
- `src/yacards-v1.html` — gallery архивной `v1`
- `src/yacards-v1.html?card=weekday-day-bootcamp` — одиночная карточка `v1`

Если нужно заменить цены, правь `data/tariffs.csv`, затем заново запусти экспорт.

Если нужно поменять короткие названия комнат, room-colors или порядок карточек `v2`, правь `data/yacards.json`, затем заново запускай `npm run export:yacards`.
