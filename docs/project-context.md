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
- Экспортированные карточки Яндекс Карт лежат в `output/yacards/`.
- Финальные loop-видео лежат в `output/videos/`.

## Актуальный статус

- В проекте есть 4 статичных тарифа: `weekday-day`, `weekday-evening`, `weekend-day`, `weekend-evening`.
- Source of truth по ценам теперь не `src/tariffs.js`, а `data/tariffs.csv`.
- Поверх TV-потока добавлен отдельный формат `Yandex Cards` для ручной загрузки товаров в Яндекс Карты.
- Для `Yandex Cards` room-level metadata лежат в `data/yacards.json`, а финальные карточки собираются как `6 комнат × 4 группы` и по-прежнему вычисляют цены из `data/tariffs.csv`.
- Поверх статичных тарифов реализован фирменный transition `Ion Strike v2`.
- Текущая видеосхема: `6s slide -> 5s transition -> 6s slide -> 5s transition -> 6s slide`.
- Для перехода используется browser-render pipeline через `Playwright`, а итоговые ролики кодируются через `ffmpeg`.
- На старте transition текущий прайс остаётся в кадре и плавно уходит в анимацию, без black-cut.
- В хвосте transition следующий прайс раскрывается с мягким `glass sweep` по белой типографике.
- Финальные ролики: `weekday-loop.mp4` и `weekend-loop.mp4`.
- Технический формат роликов: `1920x1080`, `H.264`, `yuv420p`, `25 fps`, без аудио, около `28s`.
- По итогам текущей итерации результат принят: пользователь доволен текущей версией.

## Где что менять в проекте

- Цены: `data/tariffs.csv`
- Room-level metadata карточек Яндекс Карт: `data/yacards.json`
- Маппинг CSV в slide-конфиг: `src/tariffs.js`
- Композиция и сборка слайда: `src/app.js`
- Визуальная система и layout: `src/styles.css`
- Точка входа: `src/index.html`
- Точка входа карточек Яндекс Карт: `src/yacards.html`
- Генератор карточек Яндекс Карт по группам `weekday/weekend × day/evening`: `src/yacards.js`
- Визуальная система `thumbnail-first luxury` карточек Яндекс Карт: `src/yacards.css`
- Экспорт PNG: `scripts/export-slides.mjs`
- Экспорт карточек Яндекс Карт: `scripts/export-yacards.mjs`
- Экспорт видео: `scripts/export-videos.mjs`
- Готовые PNG: `output/slides/`
- Готовые карточки Яндекс Карт (`24 PNG`) и manifest: `output/yacards/`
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

Если нужны карточки Яндекс Карт:

```bash
npm run export:yacards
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
