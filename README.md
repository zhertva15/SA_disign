# Strike Arena TV Price

TV-first макет прайс-листа для `1920x1080`, собранный как автономный HTML/CSS/JS-источник с экспортом в PNG и loop-видео для ТВ.

## Что внутри

- `src/index.html` — единая точка входа.
- `src/yacards.html` — отдельная точка входа для карточек товаров Яндекс Карт.
- `data/tariffs.csv` — source of truth для тарифов и спецтарифов.
- `data/yacards.json` — room-level metadata-слой для карточек Яндекс Карт.
- `src/tariffs.js` — загрузка CSV и маппинг строк в 4 slide-конфигурации для рендера.
- `src/styles.css` — визуальная система и layout.
- `src/app.js` — сборка обычных тарифных экранов и progress-driven transition-сцены `Ion Strike`.
- `src/yacards.js` — генерация `24` карточек `6 комнат × 4 группы` с точными ценами по `weekday/weekend` и `day/evening/night`.
- `src/yacards.css` — visual system карточек `1080x1080` в `thumbnail-first luxury` формате.
- `scripts/export-slides.sh` — локальный экспорт `weekday-day`, `weekday-evening`, `weekend-day`, `weekend-evening`.
- `scripts/export-yacards.mjs` — экспорт PNG-карточек и `yandex-upload.csv` для ручной загрузки в Яндекс Карты.
- `scripts/export-videos.mjs` — покадровая сборка `weekday-loop.mp4` и `weekend-loop.mp4` с фирменным `Ion Strike` transition через `Playwright + ffmpeg`.
- `assets/brand/images/strike-arena-logo-circle.png` — круговая sign-версия логотипа из бренд-архива.
- `assets/brand/images/strike-arena-logo-horizontal-monochrome.png` — монохромный lockup для выжигания логотипа в transition.
- `output/slides/*.png` — финальные растровые экраны после рендера.
- `output/yacards/*.png` — `24` квадратные карточки товаров для Яндекс Карт.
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

Если нужны только карточки Яндекс Карт:

```bash
npm run export:yacards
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
- `src/yacards.html` — gallery, сгруппированная по `Будни / День`, `Будни / Вечер`, `Выходные / День`, `Выходные / Вечер`
- `src/yacards.html?card=weekday-day-bootcamp` — одиночная карточка `1080x1080`

Если нужно заменить цены, правь `data/tariffs.csv`, затем заново запусти экспорт.

Если нужно поменять короткие названия комнат, room-colors или порядок карточек Яндекс Карт, правь `data/yacards.json`, затем заново запускай `npm run export:yacards`.
