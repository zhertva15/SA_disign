# Project Context

## Что это за проект

 TV-first прайс-лист Strike Arena в формате `1920x1080`, собранный как автономный HTML/CSS/JS-источник с экспортом в PNG и loop-видео для ТВ.

Этот репозиторий нужен для быстрой правки тарифов, композиции ТВ-слайдов, фирменных переходов и повторного экспорта финальных экранов и видео.

## Внешний источник материалов

Публичный бренд-архив Strike Arena: [Yandex Disk](https://disk.yandex.ru/d/j6dVuHIkb8qhpQ)

Важно: это не папка только с прайсами, а общий бренд-архив клуба.

## Что лежит на диске

На диске 16 верхнеуровневых разделов. Для этого репозитория важнее всего:

- `Price` — старые TV и A3 прайсы в `PSD/JPG`, плюс папка `Вектор для печати` с `AI/EPS/PDF`.
- `Font` — семейства `Korataki` и `Montserrat` с несколькими начертаниями.
- `Logo` — горизонтальные, вертикальные, монохромные и sign/circle-версии в `PNG/EPS/JPG`.
- `Graphic elements` — фоны `web/mobile`, вариации логотипа и векторные элементы.

Остальные разделы — смежные бренд-материалы, которые могут пригодиться как референс или source material: `1 Strike Arena KV`, `Arena rendrs`, `Dubai`, `Interior`, `Menu`, `Merch`, `Print`, `Vyveska`, `social media`, `Визитки`, `Рабочий стол`, `Ценник`.

## Самое важное для этого репозитория

- `Price` — использовать как референс по прошлым прайсам и печатным версиям.
- `Font` — source of truth для шрифтов `Korataki` и `Montserrat`.
- `Logo` — source of truth для логотипов и знака клуба.
- `Graphic elements` — source of truth для фирменных фонов, векторных элементов и вспомогательной графики.

## Что уже перенесено в репозиторий

- Шрифты: `Korataki bold/book` и `Montserrat regular/bold` лежат в `assets/brand/fonts/`.
- Логотип: горизонтальный `PNG` лежит в `assets/brand/images/strike-arena-logo-horizontal.png`.
- Дополнительные бренд-ассеты для transition: `strike-arena-logo-circle.png` и `strike-arena-logo-horizontal-monochrome.png` лежат в `assets/brand/images/`.
- Актуальные тарифные данные вынесены в `data/tariffs.csv`.
- Локальные исходники макета лежат в `src/`.
- Экспортированные ТВ-экраны лежат в `output/slides/`.
- Экспортированные промо-баннеры лежат в `output/promos/`.
- Печатные QR-макеты отзывов лежат в `output/review-print/`: вертикальный `A6` и горизонтальная карточка.
- Экспортированные карточки Яндекс Карт актуальной версии лежат в `output/yacards/`.
- Архивная `v1` версия карточек Яндекс Карт лежит в `output/yacards-v1/`.
- Финальные loop-видео лежат в `output/videos/`.

## Актуальный статус

- В проекте есть 4 статичных тарифа: `weekday-day`, `weekday-evening`, `weekend-day`, `weekend-evening`.
- Source of truth по ценам теперь не `src/tariffs.js`, а `data/tariffs.csv`.
- Поверх TV и Yandex Cards добавлен отдельный печатный формат с QR-кодом на страницу отзывов: вертикальный `A6` и горизонтальная карточка.
- Поверх TV и Yandex Cards добавлен отдельный контур для промо-баннеров и постовых картинок.
- Поверх TV-потока добавлен отдельный формат `Yandex Cards` для ручной загрузки товаров в Яндекс Карты.
- Для `Yandex Cards` актуальная `v2` использует room-level metadata из `data/yacards.json`, собирается как `6 комнат × 2 группы` и внутри каждой карточки показывает колонками `day/evening`, плюс строку `night`.
- Первая принятая версия сохранена отдельно как `v1` c собственными source-файлами и export-output.
- Поверх статичных тарифов реализован фирменный transition `Ion Strike v2`.
- Текущая видеосхема: `6s slide -> 5s transition -> 6s slide -> 5s transition -> 6s slide`.
- Для перехода используется browser-render pipeline через `Playwright`, а итоговые ролики кодируются через `ffmpeg`.
- На старте transition текущий прайс остаётся в кадре и плавно уходит в анимацию, без black-cut.
- В хвосте transition следующий прайс раскрывается с мягким `glass sweep` по белой типографике.
- Финальные ролики: `weekday-loop.mp4` и `weekend-loop.mp4`.
- Технический формат роликов: `1920x1080`, `H.264`, `yuv420p`, `25 fps`, без аудио, около `28s`.
- `v1` карточек Яндекс Карт сохранена как архивная ветка визуала, а текущая рабочая версия — `v2`.

## Где что менять в проекте

- Цены: `data/tariffs.csv`
- Room-level metadata карточек Яндекс Карт `v2`: `data/yacards.json`
- Snapshot metadata карточек Яндекс Карт `v1`: `data/yacards-v1.json`
- Маппинг CSV в slide-конфиг: `src/tariffs.js`
- Композиция и сборка слайда: `src/app.js`
- Визуальная система и layout: `src/styles.css`
- Точка входа: `src/index.html`
- Точка входа вертикального печатного QR-макета: `src/review-print.html`
- Точка входа горизонтального печатного QR-макета: `src/review-print-landscape.html`
- Точка входа промо-баннера `1000 бонусов`: `src/promos/bonus-loot.html`
- Точка входа карточек Яндекс Карт `v2`: `src/yacards.html`
- Точка входа карточек Яндекс Карт `v1`: `src/yacards-v1.html`
- Генератор карточек Яндекс Карт `v2` по группам `weekday/weekend` с day/evening columns и `night` row: `src/yacards.js`
- Архивный генератор карточек Яндекс Карт `v1`: `src/yacards-v1.js`
- Визуальная система актуальной `v2` карточки Яндекс Карт: `src/yacards.css`
- Архивная визуальная система `v1`: `src/yacards-v1.css`
- Экспорт PNG: `scripts/export-slides.mjs`
- Экспорт печатных QR-макетов: `scripts/export-review-print.mjs`
- Экспорт промо-баннеров: `scripts/export-promos.mjs`
- Экспорт карточек Яндекс Карт `v2`: `scripts/export-yacards.mjs`
- Экспорт карточек Яндекс Карт `v1`: `scripts/export-yacards-v1.mjs`
- Экспорт видео: `scripts/export-videos.mjs`
- Готовые PNG: `output/slides/`
- Готовый печатный QR-макет: `output/review-print/`
- Готовые карточки Яндекс Карт `v2` и manifest: `output/yacards/`
- Готовые карточки Яндекс Карт `v1` и manifest: `output/yacards-v1/`
- Готовые MP4: `output/videos/`

## Базовые команды

```bash
npm install
npm run export:all
```

Если нужны только PNG:

```bash
npm run export:slides
```

Если нужен печатный QR-макет:

```bash
npm run export:review-print
```

Если нужны промо-баннеры:

```bash
npm run export:promos
```

Если нужны карточки Яндекс Карт:

```bash
npm run export:yacards
```

Если нужна архивная `v1` версия карточек Яндекс Карт:

```bash
npm run export:yacards:v1
```

Если PNG уже готовы и нужно только видео:

```bash
npm run export:videos
```

Для видеосборки нужен `ffmpeg`:

```bash
brew install ffmpeg
```

## Что ещё стоит добавить позже

- Прямую ссылку или отдельную заметку про брендбук/KV PDF из раздела `1 Strike Arena KV`.
- Короткий changelog по текущему статусу макета и последним визуальным решениям.
- Явную пометку, какие папки на диске являются source of truth для логотипов, шрифтов, прайсов и фонов при будущих правках.
- Правила именования новых экспортов и новых версий прайса, если появятся дополнительные форматы или сценарии показа.

## Чего в этом файле нет специально

- Секретов, доступов и токенов.
- Длинных списков всех файлов внутри каждой папки.
- Промежуточных устаревших решений без пояснения, что они архивные.
