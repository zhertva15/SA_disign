(function initStrikeArenaTariffs() {
  const CSV_PATH = "../data/tariffs.csv";
  const META = {
    brandLabel: "Strike Arena",
    title: "Прайс-лист",
    subtitle: "Игровое пространство",
    logo: "../assets/brand/images/strike-arena-logo-horizontal.png",
    logoMono: "../assets/brand/images/strike-arena-logo-horizontal-monochrome.png",
    logoMark: "../assets/brand/images/strike-arena-logo-circle.png",
  };

  const DURATION_SEQUENCE = ["1", "3", "5"];
  const DURATION_LABELS = {
    1: "1 час",
    3: "3 часа",
    5: "5 часов",
  };
  const PC_ITEM_ORDER = ["Bootcamp", "Squad", "Trio", "Duo", "Solo"];

  const SLIDE_DEFINITIONS = {
    "weekday-day": {
      scheduleId: "weekday",
      slotType: "day",
      specialSlotType: "morning",
      frame: "01 / 04",
      badge: "Будни / День",
      slotLabel: "Дневной слот",
      specialTitle: "Утренний тариф",
      note: "Будние дни. На экране только дневной слот, поэтому цены считываются быстрее.",
      summary: "Компьютерные тарифы на дневной слот. Утренний тариф вынесен в отдельный блок справа.",
    },
    "weekday-evening": {
      scheduleId: "weekday",
      slotType: "evening",
      specialSlotType: "night",
      frame: "02 / 04",
      badge: "Будни / Вечер",
      slotLabel: "Вечерний слот",
      specialTitle: "Ночной тариф",
      note: "Будние дни. На экране только вечерний слот, чтобы тарифы читались с расстояния.",
      summary: "Компьютерные тарифы на вечерний слот. Ночной тариф вынесен в отдельный блок справа.",
    },
    "weekend-day": {
      scheduleId: "weekend",
      slotType: "day",
      specialSlotType: "morning",
      frame: "03 / 04",
      badge: "Выходные / День",
      slotLabel: "Дневной слот",
      specialTitle: "Утренний тариф",
      note: "Выходные и праздничные дни. Дневной слот вынесен в отдельный экран.",
      summary: "Компьютерные тарифы на дневной слот выходных. Утренний тариф вынесен в отдельный блок справа.",
    },
    "weekend-evening": {
      scheduleId: "weekend",
      slotType: "evening",
      specialSlotType: "night",
      frame: "04 / 04",
      badge: "Выходные / Вечер",
      slotLabel: "Вечерний слот",
      specialTitle: "Ночной тариф",
      note: "Выходные и праздничные дни. Вечерний слот вынесен в отдельный экран.",
      summary: "Компьютерные тарифы на вечерний слот выходных. Ночной тариф вынесен в отдельный блок справа.",
    },
  };

  const ROOM_DEFINITIONS = {
    bootcamp: {
      item: "Bootcamp",
      platform: "pc",
      frame: "01 / 06",
      badge: "Bootcamp",
      category: "Компьютерная комната",
      accent: "green",
      summary: "Отдельный экран для зала Bootcamp со всеми основными тарифами и спецпредложениями.",
    },
    squad: {
      item: "Squad",
      platform: "pc",
      frame: "02 / 06",
      badge: "Squad",
      category: "Компьютерная комната",
      accent: "green",
      summary: "Отдельный экран для зала Squad со всеми основными тарифами и спецпредложениями.",
    },
    trio: {
      item: "Trio",
      platform: "pc",
      frame: "03 / 06",
      badge: "Trio",
      category: "Компьютерная комната",
      accent: "green",
      summary: "Отдельный экран для зала Trio со всеми основными тарифами и спецпредложениями.",
    },
    duo: {
      item: "Duo",
      platform: "pc",
      frame: "04 / 06",
      badge: "Duo",
      category: "Компьютерная комната",
      accent: "green",
      summary: "Отдельный экран для зала Duo со всеми основными тарифами и спецпредложениями.",
    },
    solo: {
      item: "Solo",
      platform: "pc",
      frame: "05 / 06",
      badge: "Solo",
      category: "Компьютерная комната",
      accent: "purple",
      summary: "Отдельный экран для зала Solo со всеми основными тарифами и спецпредложениями.",
    },
    ps5: {
      item: "PS5",
      platform: "ps",
      frame: "06 / 06",
      badge: "PS5",
      category: "Консольная зона",
      accent: "green",
      summary: "Отдельный экран для PlayStation 5 с дневными, вечерними и ночными тарифами.",
    },
  };

  const ROOM_MAIN_GROUPS = [
    {
      scheduleId: "weekday",
      slotType: "day",
      badge: "Будни / День",
      label: "Пн-Чт",
    },
    {
      scheduleId: "weekday",
      slotType: "evening",
      badge: "Будни / Вечер",
      label: "Пн-Чт",
    },
    {
      scheduleId: "weekend",
      slotType: "day",
      badge: "Выходные / День",
      label: "Пт-Вс",
    },
    {
      scheduleId: "weekend",
      slotType: "evening",
      badge: "Выходные / Вечер",
      label: "Пт-Вс",
    },
  ];

  const ROOM_SPECIAL_GROUPS = [
    {
      scheduleId: "weekday",
      slotType: "morning",
      badge: "Утро / Будни",
      label: "Пн-Чт",
    },
    {
      scheduleId: "weekday",
      slotType: "night",
      badge: "Ночь / Будни",
      label: "Пн-Чт",
    },
    {
      scheduleId: "weekend",
      slotType: "morning",
      badge: "Утро / Выходные",
      label: "Пт-Вс",
    },
    {
      scheduleId: "weekend",
      slotType: "night",
      badge: "Ночь / Выходные",
      label: "Пт-Вс",
    },
  ];

  const WEEKDAY_ROOM_GRID_ORDER = ["Bootcamp", "Trio", "Solo", "Squad", "Duo", "PS5"];

  const SHOP_SLIDES = {
    "shop-collection": {
      frame: "SHOP / 01",
      badge: "Shop",
      slotLabel: "Card system",
      slotTime: "Style inherited from current project",
      headerEyebrow: "Shop cards",
      headerTitle: "New format",
      summary:
        "A starter board for product cards that keeps the current Strike Arena fonts, palette, glow, and panel language.",
      hero: {
        label: "Featured drop",
        title: "Starter Box",
        copy:
          "A compact welcome kit for new guests: club card, sticker pack, drink token, and a small bonus for the next visit.",
        priceLabel: "from",
        price: "1490",
        accent: "green",
        meta: ["Welcome merch", "Gift-ready set", "Fast to scan from distance"],
      },
      cards: [
        {
          label: "Merch",
          title: "Neon Hoodie",
          copy: "Oversized fit with a bold back print and clean front mark.",
          badge: "Top seller",
          price: "3590",
          accent: "purple",
        },
        {
          label: "Accessories",
          title: "Sticker Pack",
          copy: "A bright mini-set for packaging, laptops, and club merch walls.",
          badge: "Impulse buy",
          price: "390",
          accent: "green",
        },
        {
          label: "Gift card",
          title: "Play Credit",
          copy: "A simple gift format that can sit near the cashier or in stories.",
          badge: "Easy gift",
          price: "1000",
          accent: "purple",
        },
        {
          label: "Bundle",
          title: "Weekend Combo",
          copy: "Game time, drink, and snack packed into one clear offer card.",
          badge: "Weekend pick",
          price: "2190",
          accent: "green",
        },
      ],
      notes: [
        "This slide is a visual starter for Shop and can be adapted to any future card content.",
        "Next we can rebuild this structure around your real products, categories, and copy.",
      ],
    },
    "shop-workspace": {
      frame: "SHOP / 02",
      badge: "Workspace",
      slotLabel: "400 x 400 px",
      slotTime: "Skeleton prep",
      headerEyebrow: "Shop cards",
      headerTitle: "Workspace",
      summary:
        "A clean 400 by 400 starter area with the same atmosphere as the current price tag screens.",
      workspace: {
        width: 400,
        height: 400,
        placeholders: {
          photo: "Фото",
          title: "Название",
          price: "Цена",
        },
      },
    },
  };

  window.strikeArenaSlidesReadyState = "loading";
  window.strikeArenaSlidesReady = loadStrikeArenaSlides()
    .then((config) => {
      window.strikeArenaSlides = config;
      window.strikeArenaSlidesReadyState = "ready";
      return config;
    })
    .catch((error) => {
      window.strikeArenaSlidesReadyState = "error";
      console.error("Failed to load Strike Arena tariffs from CSV.", error);
      throw error;
    });

  async function loadStrikeArenaSlides() {
    const response = await fetch(CSV_PATH, { cache: "no-store" });

    if (!response.ok) {
      throw new Error(`Unable to load ${CSV_PATH}: ${response.status} ${response.statusText}`);
    }

    const csvText = await response.text();
    const rows = parseCsv(csvText).map(normalizeRow);

    return {
      meta: META,
      slides: Object.fromEntries([
        ...Object.entries(SLIDE_DEFINITIONS).map(([slideId, definition]) => {
          return [slideId, buildSlide(definition, rows)];
        }),
        ["weekday-rooms", buildWeekdayRoomGridSlide(rows)],
        ["weekend-rooms", buildWeekendRoomGridSlide(rows)],
        ...Object.entries(ROOM_DEFINITIONS).map(([slideId, definition]) => {
          return [slideId, buildRoomSlide(definition, rows)];
        }),
        ...Object.entries(SHOP_SLIDES).map(([slideId, definition]) => {
          if (slideId === "shop-workspace") {
            return [slideId, buildShopWorkspaceSlide(definition)];
          }

          return [slideId, buildShopSlide(definition)];
        }),
      ]),
    };
  }

  function buildShopSlide(definition) {
    return {
      kind: "shop",
      frame: definition.frame,
      badge: definition.badge,
      slotLabel: definition.slotLabel,
      slotTime: definition.slotTime,
      summary: definition.summary,
      headerEyebrow: definition.headerEyebrow,
      headerTitle: definition.headerTitle,
      hero: definition.hero,
      cards: definition.cards,
      notes: definition.notes,
    };
  }

  function buildShopWorkspaceSlide(definition) {
    return {
      kind: "shop-workspace",
      frame: definition.frame,
      badge: definition.badge,
      slotLabel: definition.slotLabel,
      slotTime: definition.slotTime,
      summary: definition.summary,
      headerEyebrow: definition.headerEyebrow,
      headerTitle: definition.headerTitle,
      workspace: definition.workspace,
    };
  }

  function buildSlide(definition, rows) {
    const mainRows = findRows(rows, definition.scheduleId, definition.slotType);
    const specialRows = findRows(rows, definition.scheduleId, definition.specialSlotType);
    const slotTime = extractTimeWindow(mainRows, definition.scheduleId, definition.slotType);
    const specialTime = extractTimeWindow(specialRows, definition.scheduleId, definition.specialSlotType);

    return {
      kind: "segment",
      frame: definition.frame,
      badge: definition.badge,
      slotLabel: definition.slotLabel,
      slotTime,
      note: definition.note,
      summary: definition.summary,
      pcDurations: buildPcDurations(mainRows, definition.scheduleId, definition.slotType),
      psDurations: buildPsDurations(mainRows, definition.scheduleId, definition.slotType),
      special: {
        title: definition.specialTitle,
        hours: specialTime,
        rows: buildSpecialRows(specialRows),
      },
    };
  }

  function buildPcDurations(rows, scheduleId, slotType) {
    return DURATION_SEQUENCE.map((durationHours) => {
      const durationRows = PC_ITEM_ORDER.map((item) => {
        const entry = findPrice(rows, "pc", item, durationHours, scheduleId, slotType);
        return [item, entry.price];
      });

      return {
        duration: DURATION_LABELS[durationHours],
        rows: durationRows,
      };
    });
  }

  function buildPsDurations(rows, scheduleId, slotType) {
    return DURATION_SEQUENCE.map((durationHours) => {
      const entry = findPrice(rows, "ps", "PS5", durationHours, scheduleId, slotType);
      return [DURATION_LABELS[durationHours], entry.price];
    });
  }

  function buildSpecialRows(rows) {
    return rows
      .slice()
      .sort(compareByDisplayOrder)
      .map((row) => [row.item, row.price]);
  }

  function buildRoomSlide(definition, rows) {
    return {
      kind: "room",
      frame: definition.frame,
      badge: definition.badge,
      slotLabel: definition.category,
      slotTime: "Все тарифы комнаты",
      summary: definition.summary,
      accent: definition.accent,
      headerEyebrow: "Отдельные фреймы",
      headerTitle: "Комнаты",
      platform: definition.platform,
      roomName: definition.item,
      roomCategory: definition.category,
      mainGroups: ROOM_MAIN_GROUPS.map((group) => {
        const groupRows = findRows(rows, group.scheduleId, group.slotType);
        return {
          badge: group.badge,
          label: group.label,
          timeWindow: extractTimeWindow(groupRows, group.scheduleId, group.slotType),
          prices: buildRoomDurationPrices(
            groupRows,
            definition.platform,
            definition.item,
            group.scheduleId,
            group.slotType,
          ),
        };
      }),
      specialGroups: ROOM_SPECIAL_GROUPS.map((group) => {
        const groupRows = rows.filter((row) => {
          return row.scheduleId === group.scheduleId && row.slotType === group.slotType;
        });

        if (groupRows.length === 0) {
          return null;
        }

        const entry = groupRows.find((row) => {
          return row.platform === definition.platform && row.item === definition.item;
        });

        if (!entry) {
          return null;
        }

        return {
          badge: group.badge,
          label: group.label,
          timeWindow: extractTimeWindow(groupRows, group.scheduleId, group.slotType),
          price: entry.price,
        };
      }).filter(Boolean),
    };
  }

  function buildRoomDurationPrices(rows, platform, item, scheduleId, slotType) {
    return DURATION_SEQUENCE.map((durationHours) => {
      const entry = findPrice(rows, platform, item, durationHours, scheduleId, slotType);
      return [DURATION_LABELS[durationHours], entry.price];
    });
  }

  function buildWeekdayRoomGridSlide(rows) {
    const dayRows = findRows(rows, "weekday", "day");
    const eveningRows = findRows(rows, "weekday", "evening");
    const nightRows = findRows(rows, "weekday", "night");

    return {
      kind: "weekday-room-grid",
      frame: "01 / 01",
      badge: "Будни",
      slotLabel: "Вс-Пт",
      slotTime: "22:00-17:00",
      headerEyebrow: "Тарифы по комнатам",
      headerTitle: "Прайс-лист",
      dayColumnLabel: "08:00-17:00",
      eveningColumnLabel: "17:00-8:00",
      eveningValueTone: "lavender",
      footerNotes: [
        "*Выходные - время с 17:00 пятницы ( или препраздничного дня ) до 22:00 воскресенья( или последнего праздничного дня)",
        "ПРИ ОПЛАТЕ УСЛУГ ВЫ СОГЛАШАЕТЕСЬ С ПРАВИЛАМИ КЛУБА",
      ],
      roomCards: WEEKDAY_ROOM_GRID_ORDER.map((item) => {
        const platform = item === "PS5" ? "ps" : "pc";
        const nightEntry = nightRows.find((row) => row.platform === platform && row.item === item);

        return {
          name: item,
          rows: [
            {
              label: "1 час",
              dayPrice: findPrice(dayRows, platform, item, "1", "weekday", "day").price,
              eveningPrice: findPrice(eveningRows, platform, item, "1", "weekday", "evening").price,
            },
            {
              label: "3 часа",
              dayPrice: findPrice(dayRows, platform, item, "3", "weekday", "day").price,
              eveningPrice: findPrice(eveningRows, platform, item, "3", "weekday", "evening").price,
            },
            {
              label: "5 часов",
              dayPrice: findPrice(dayRows, platform, item, "5", "weekday", "day").price,
              eveningPrice: findPrice(eveningRows, platform, item, "5", "weekday", "evening").price,
            },
            {
              label: "Ночь",
              mergedPrice: nightEntry ? nightEntry.price : "—",
              mergedTime: "22:00-10:00",
            },
          ],
        };
      }),
    };
  }

  function buildWeekendRoomGridSlide(rows) {
    const dayRows = findRows(rows, "weekend", "day");
    const eveningRows = findRows(rows, "weekend", "evening");
    const nightRows = findRows(rows, "weekend", "night");

    return {
      kind: "weekday-room-grid",
      frame: "01 / 01",
      badge: "Выходные",
      slotLabel: "ПТ-ВС",
      slotTime: "17:00-22:00",
      headerEyebrow: "Тарифы по комнатам",
      headerTitle: "Прайс-лист",
      dayColumnLabel: "08:00-17:00",
      eveningColumnLabel: "17:00-8:00",
      eveningValueTone: "lavender",
      footerNotes: [
        "*Будни - время с 22:00 воскресенья ( или последнего праздничного дня ) до 17:00 пятницы ( или предпраздничного дня )",
        "ПРИ ОПЛАТЕ УСЛУГ ВЫ СОГЛАШАЕТЕСЬ С ПРАВИЛАМИ КЛУБА",
      ],
      roomCards: WEEKDAY_ROOM_GRID_ORDER.map((item) => {
        const platform = item === "PS5" ? "ps" : "pc";
        const nightEntry = nightRows.find((row) => row.platform === platform && row.item === item);

        return {
          name: item,
          rows: [
            {
              label: "1 час",
              dayPrice: findPrice(dayRows, platform, item, "1", "weekend", "day").price,
              eveningPrice: findPrice(eveningRows, platform, item, "1", "weekend", "evening").price,
            },
            {
              label: "3 часа",
              dayPrice: findPrice(dayRows, platform, item, "3", "weekend", "day").price,
              eveningPrice: findPrice(eveningRows, platform, item, "3", "weekend", "evening").price,
            },
            {
              label: "5 часов",
              dayPrice: findPrice(dayRows, platform, item, "5", "weekend", "day").price,
              eveningPrice: findPrice(eveningRows, platform, item, "5", "weekend", "evening").price,
            },
            {
              label: "Ночь",
              mergedPrice: nightEntry ? nightEntry.price : "—",
              mergedTime: "22:00-10:00",
            },
          ],
        };
      }),
    };
  }

  function findRows(rows, scheduleId, slotType) {
    const matched = rows.filter((row) => row.scheduleId === scheduleId && row.slotType === slotType);

    if (matched.length === 0) {
      throw new Error(`Missing rows for ${scheduleId}/${slotType} in CSV.`);
    }

    return matched;
  }

  function extractTimeWindow(rows, scheduleId, slotType) {
    const timeWindow = rows[0]?.timeWindow;

    if (!timeWindow) {
      throw new Error(`Missing time_window for ${scheduleId}/${slotType} in CSV.`);
    }

    return timeWindow;
  }

  function findPrice(rows, platform, item, durationHours, scheduleId, slotType) {
    const entry = rows.find((row) => {
      return row.platform === platform && row.item === item && row.durationHours === durationHours;
    });

    if (!entry) {
      throw new Error(
        `Missing price for ${scheduleId}/${slotType}/${platform}/${item}/${durationHours}.`,
      );
    }

    return entry;
  }

  function normalizeRow(row) {
    const price = Number.parseInt(row.price, 10);
    const displayOrder = Number.parseInt(row.display_order, 10);

    if (Number.isNaN(price) || Number.isNaN(displayOrder)) {
      throw new Error(`Invalid numeric value in CSV row: ${JSON.stringify(row)}`);
    }

    return {
      scheduleId: row.schedule_id,
      scheduleLabel: row.schedule_label,
      slotType: row.slot_type,
      timeWindow: row.time_window,
      platform: row.platform,
      item: row.item,
      durationHours: row.duration_hours || "",
      price,
      displayOrder,
    };
  }

  function compareByDisplayOrder(left, right) {
    return left.displayOrder - right.displayOrder;
  }

  function parseCsv(text) {
    const normalizedText = text.replace(/^\uFEFF/, "").trim();

    if (!normalizedText) {
      return [];
    }

    const lines = normalizedText
      .split(/\r?\n/)
      .map((line) => line.trim())
      .filter(Boolean);
    const headers = parseCsvLine(lines[0]);

    return lines.slice(1).map((line) => {
      const values = parseCsvLine(line);
      return Object.fromEntries(
        headers.map((header, index) => [header, values[index] ?? ""]),
      );
    });
  }

  function parseCsvLine(line) {
    const values = [];
    let current = "";
    let inQuotes = false;

    for (let index = 0; index < line.length; index += 1) {
      const char = line[index];

      if (char === "\"") {
        if (inQuotes && line[index + 1] === "\"") {
          current += "\"";
          index += 1;
        } else {
          inQuotes = !inQuotes;
        }

        continue;
      }

      if (char === "," && !inQuotes) {
        values.push(current);
        current = "";
        continue;
      }

      current += char;
    }

    values.push(current);
    return values;
  }
})();
