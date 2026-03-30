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
      slides: Object.fromEntries(
        Object.entries(SLIDE_DEFINITIONS).map(([slideId, definition]) => {
          return [slideId, buildSlide(definition, rows)];
        }),
      ),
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
