(function initStrikeArenaYaCardsRenderer() {
  const CSV_PATH = "../data/tariffs.csv";
  const META_PATH = "../data/yacards.json";
  const root = document.getElementById("app");

  const GROUP_DEFINITIONS = [
    {
      id: "weekday",
      scheduleId: "weekday",
      category: "Будни",
      badge: "БУДНИ",
      themeColor: "#7aa8ff",
      themeGlow: "rgba(122, 168, 255, 0.26)",
    },
    {
      id: "weekend",
      scheduleId: "weekend",
      category: "Выходные",
      badge: "ВЫХОДНЫЕ",
      themeColor: "#ffd26d",
      themeGlow: "rgba(255, 210, 109, 0.26)",
    },
  ];

  const COLUMN_DEFINITIONS = [
    { key: "day", label: "08:00–17:00", slotType: "day" },
    { key: "evening", label: "17:00–08:00", slotType: "evening" },
  ];

  const DURATION_ROWS = [
    { key: "1h", label: "1 ЧАС", durationHours: "1" },
    { key: "3h", label: "3 ЧАСА", durationHours: "3" },
    { key: "5h", label: "5 ЧАСОВ", durationHours: "5" },
  ];

  const STATIC_META = {
    brandLabel: "Strike Arena",
    gallerySubtitle: "Yandex Cards v2",
    logo: "../assets/brand/images/strike-arena-logo-horizontal-monochrome.png",
  };

  let config = null;

  if (!root) {
    return;
  }

  window.renderStrikeArenaYaCardsScene = renderStrikeArenaYaCardsScene;
  window.waitForStrikeArenaYaCardsData = waitForStrikeArenaYaCardsData;
  window.waitForStrikeArenaYaCardsAssets = waitForStrikeArenaYaCardsAssets;
  window.getStrikeArenaYaCardsManifest = getStrikeArenaYaCardsManifest;

  window.strikeArenaYaCardsReadyState = "loading";
  window.strikeArenaYaCardsReady = loadStrikeArenaYaCards()
    .then((loadedConfig) => {
      config = loadedConfig;
      window.strikeArenaYaCards = loadedConfig;
      window.strikeArenaYaCardsReadyState = "ready";
      return loadedConfig;
    })
    .catch((error) => {
      window.strikeArenaYaCardsReadyState = "error";
      console.error("Failed to load Strike Arena Yandex cards data.", error);
      throw error;
    });

  void bootstrap();

  async function bootstrap() {
    try {
      await renderStrikeArenaYaCardsScene(readSceneStateFromUrl());
    } catch (error) {
      document.body.dataset.mode = "error";
      root.dataset.mode = "error";
      root.replaceChildren(h("div", "ya-error", "Не удалось загрузить карточки для Яндекс Карт."));
      console.error("Failed to initialize Yandex cards renderer.", error);
    }
  }

  async function renderStrikeArenaYaCardsScene(stateInput = {}) {
    await waitForStrikeArenaYaCardsData();
    const state = normalizeSceneState(stateInput);
    const scene =
      state.mode === "card"
        ? buildSingleCardScene(resolveCard(state.cardId))
        : buildGalleryScene(config.groups);

    document.body.dataset.mode = state.mode;
    root.dataset.mode = state.mode;
    root.replaceChildren(scene);

    if (state.mode === "card") {
      const card = resolveCard(state.cardId);
      document.title = `${card.name} | ${card.category} | ${config.meta.brandLabel}`;
      return { ...state, cardId: card.cardId };
    }

    document.title = `${config.meta.brandLabel} | ${config.meta.gallerySubtitle}`;
    return state;
  }

  async function waitForStrikeArenaYaCardsData() {
    if (config) {
      return config;
    }

    const loadedConfig =
      await (window.strikeArenaYaCardsReady || Promise.resolve(window.strikeArenaYaCards));

    if (!loadedConfig) {
      throw new Error("Strike Arena Yandex cards data is not available.");
    }

    config = loadedConfig;
    return config;
  }

  function waitForStrikeArenaYaCardsAssets() {
    const images = Array.from(root.querySelectorAll("img"));

    if (images.length === 0) {
      return Promise.resolve();
    }

    return Promise.all(
      images.map((image) => {
        if (image.complete) {
          return Promise.resolve();
        }

        return new Promise((resolve) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        });
      }),
    );
  }

  function getStrikeArenaYaCardsManifest() {
    if (!config) {
      return [];
    }

    return config.cards.map((card) => ({
      card_id: card.cardId,
      name: card.name,
      category: card.category,
      price: card.listPrice,
      description: card.manifestDescription,
      url: card.url || "",
    }));
  }

  async function loadStrikeArenaYaCards() {
    const [tariffsResponse, metaResponse] = await Promise.all([
      fetch(CSV_PATH, { cache: "no-store" }),
      fetch(META_PATH, { cache: "no-store" }),
    ]);

    if (!tariffsResponse.ok) {
      throw new Error(`Unable to load ${CSV_PATH}: ${tariffsResponse.status} ${tariffsResponse.statusText}`);
    }

    if (!metaResponse.ok) {
      throw new Error(`Unable to load ${META_PATH}: ${metaResponse.status} ${metaResponse.statusText}`);
    }

    const rows = parseCsv(await tariffsResponse.text()).map(normalizeRow);
    const metadata = await metaResponse.json();
    const rooms = (metadata.rooms || [])
      .slice()
      .sort((left, right) => (left.sortOrder || 0) - (right.sortOrder || 0))
      .map((room, index) => normalizeRoom(room, index));

    const groups = GROUP_DEFINITIONS.map((groupDefinition) => {
      const cards = rooms.map((room) => buildCardConfig(room, groupDefinition, rows, metadata.defaultUrl || ""));
      return {
        ...groupDefinition,
        cards,
      };
    });

    const cards = groups.flatMap((group) => group.cards);

    return {
      meta: {
        ...STATIC_META,
        galleryTitle: metadata.galleryTitle || "Yandex Cards • v2",
        galleryNote:
          metadata.galleryNote ||
          "12 карточек для Яндекс Карт: 6 комнат × 2 группы с дневными, вечерними и ночными тарифами.",
        defaultUrl: metadata.defaultUrl || "",
      },
      rooms,
      groups,
      cards,
      cardsById: Object.fromEntries(cards.map((card) => [card.cardId, card])),
    };
  }

  function normalizeRoom(room, index) {
    const title = String(room.title || "").trim();

    if (!title) {
      throw new Error(`Yandex room metadata is missing title: ${JSON.stringify(room)}`);
    }

    return {
      roomId: String(room.roomId || room.id || title).trim().toLowerCase(),
      kind: room.kind === "console" ? "console" : "pc",
      title,
      name: String(room.mapsTitle || title).trim(),
      monogram: String(room.monogram || buildRoomMonogram(title)).trim().toUpperCase(),
      accentColor: String(room.accentColor || fallbackAccent(index)).trim(),
      accentGlow: String(room.accentGlow || fallbackGlow(index)).trim(),
      sortOrder: room.sortOrder || index + 1,
      titleSize:
        Number.isFinite(Number(room.titleSize)) && Number(room.titleSize) > 0
          ? Number(room.titleSize)
          : estimateTitleSize(title),
      url: typeof room.url === "string" ? room.url : "",
    };
  }

  function buildCardConfig(room, groupDefinition, rows, defaultUrl) {
    const platform = room.kind === "console" ? "ps" : "pc";
    const isRoomRow = (row) => row.platform === platform && row.item === room.title;
    const isGroupRow = (row, slotType) =>
      isRoomRow(row) && row.scheduleId === groupDefinition.scheduleId && row.slotType === slotType;

    const durationRows = DURATION_ROWS.map((durationDefinition) => {
      const values = COLUMN_DEFINITIONS.map((columnDefinition) => {
        const row = rows.find((candidate) => {
          return (
            isGroupRow(candidate, columnDefinition.slotType) &&
            candidate.durationHours === durationDefinition.durationHours
          );
        });

        if (!row) {
          throw new Error(
            `Missing tariff row for ${groupDefinition.id}/${room.roomId}/${durationDefinition.key}/${columnDefinition.key}.`,
          );
        }

        return {
          columnKey: columnDefinition.key,
          value: row.price,
          valueLabel: formatPrice(row.price),
        };
      });

      return {
        key: durationDefinition.key,
        label: durationDefinition.label,
        values,
      };
    });

    const nightRow = rows.find((candidate) => isGroupRow(candidate, "night"));

    if (!nightRow) {
      throw new Error(`Missing tariff row for ${groupDefinition.id}/${room.roomId}/night.`);
    }

    return {
      cardId: `${groupDefinition.id}-${room.roomId}`,
      roomId: room.roomId,
      kind: room.kind,
      title: room.title,
      name: room.name,
      category: groupDefinition.category,
      badge: groupDefinition.badge,
      accentColor: room.accentColor,
      accentGlow: room.accentGlow,
      themeColor: groupDefinition.themeColor,
      themeGlow: groupDefinition.themeGlow,
      titleSize: room.titleSize,
      monogram: room.monogram,
      columns: COLUMN_DEFINITIONS,
      rows: durationRows,
      night: {
        label: "НОЧЬ",
        value: nightRow.price,
        valueLabel: formatPrice(nightRow.price),
      },
      listPrice: durationRows[0].values[0].value,
      manifestDescription: `${room.name} • ${groupDefinition.category} • 08:00–17:00 / 17:00–08:00 / ночь`,
      url: room.url || defaultUrl,
    };
  }

  function buildGalleryScene(groups) {
    const page = h("section", "ya-page ya-page--gallery");
    const intro = h("header", "ya-gallery__intro");
    intro.append(
      h("p", "ya-gallery__eyebrow", config.meta.gallerySubtitle),
      h("h1", "ya-gallery__title", config.meta.galleryTitle),
      h("p", "ya-gallery__note", config.meta.galleryNote),
    );

    page.append(intro);

    groups.forEach((group) => {
      page.append(buildGroupSection(group));
    });

    return page;
  }

  function buildGroupSection(group) {
    const section = h("section", "ya-group");
    section.dataset.groupId = group.id;

    const header = h("div", "ya-group__header");
    header.append(
      h("p", "ya-group__eyebrow", "Группа"),
      h("h2", "ya-group__title", group.category),
    );

    const grid = h("div", "ya-group__grid");
    group.cards.forEach((card) => {
      grid.append(buildGalleryItem(card));
    });

    section.append(header, grid);
    return section;
  }

  function buildSingleCardScene(card) {
    const page = h("section", "ya-page ya-page--card");
    page.append(buildCardElement(card, "single"));
    return page;
  }

  function buildGalleryItem(card) {
    const item = h("article", "ya-gallery__item");
    item.append(buildCardElement(card, "preview"));

    const meta = h("div", "ya-gallery__meta");
    meta.append(
      h("p", "ya-gallery__name", card.name),
      h("p", "ya-gallery__caption", `${card.category} • 1 час ${card.listPrice} ₽`),
    );

    item.append(meta);
    return item;
  }

  function buildCardElement(card, mode) {
    const article = h("article", "ya-card");
    article.dataset.cardId = card.cardId;
    article.dataset.kind = card.kind;
    article.style.setProperty("--card-scale", mode === "preview" ? "0.28" : "1");
    article.style.setProperty("--room-accent", card.accentColor);
    article.style.setProperty("--room-glow", card.accentGlow);
    article.style.setProperty("--group-accent", card.themeColor);
    article.style.setProperty("--group-glow", card.themeGlow);
    article.style.setProperty("--room-title-size", `${card.titleSize}px`);

    const stage = h("div", "ya-card__stage");
    const mesh = h("div", "ya-card__mesh");
    const beam = h("div", "ya-card__beam");
    const aura = h("div", "ya-card__aura");
    const monogram = h("div", "ya-card__monogram", card.monogram);

    const header = h("header", "ya-card__header");
    header.append(
      buildImage(config.meta.logo, config.meta.brandLabel, "ya-card__logo"),
      h("span", "ya-card__badge", card.badge),
    );

    const titleWrap = h("div", "ya-card__title-wrap");
    titleWrap.append(h("h2", "ya-card__title", card.title));

    const tableShell = h("div", "ya-card__table-shell");
    tableShell.append(buildTariffTable(card));

    article.append(stage, mesh, beam, aura, monogram, header, titleWrap, tableShell);
    return article;
  }

  function buildTariffTable(card) {
    const table = h("div", "ya-card__table");
    table.append(h("div", "ya-card__table-corner"));

    card.columns.forEach((column) => {
      table.append(h("div", "ya-card__table-head", column.label));
    });

    card.rows.forEach((row) => {
      table.append(h("div", "ya-card__row-label", row.label));
      row.values.forEach((value) => {
        table.append(h("div", "ya-card__value-cell", value.valueLabel));
      });
    });

    table.append(h("div", "ya-card__row-label ya-card__row-label--night", card.night.label));
    const nightCell = h("div", "ya-card__value-cell ya-card__value-cell--night", card.night.valueLabel);
    nightCell.style.gridColumn = "2 / 4";
    table.append(nightCell);

    return table;
  }

  function resolveCard(cardId) {
    return config.cardsById[cardId] || config.cards[0];
  }

  function readSceneStateFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return {
      cardId: params.get("card") || "",
    };
  }

  function normalizeSceneState(stateInput) {
    const cardId = typeof stateInput.cardId === "string" ? stateInput.cardId : stateInput.card || "";
    return {
      mode: cardId ? "card" : "gallery",
      cardId,
    };
  }

  function estimateTitleSize(title) {
    if (title.length >= 8) {
      return 92;
    }

    if (title.length >= 6) {
      return 116;
    }

    if (title.length >= 4) {
      return 140;
    }

    return 168;
  }

  function fallbackAccent(index) {
    return ["#ff5b4d", "#ff7b46", "#ff5f7e", "#ffab4a", "#d3b06c", "#7a63ff"][index % 6];
  }

  function fallbackGlow(index) {
    return [
      "rgba(255, 91, 77, 0.42)",
      "rgba(255, 123, 70, 0.42)",
      "rgba(255, 95, 126, 0.4)",
      "rgba(255, 171, 74, 0.38)",
      "rgba(211, 176, 108, 0.38)",
      "rgba(122, 99, 255, 0.42)",
    ][index % 6];
  }

  function buildRoomMonogram(title) {
    const normalized = String(title || "")
      .replace(/[^A-Za-zА-Яа-я0-9]/g, "")
      .toUpperCase();

    if (normalized.length <= 2) {
      return normalized || "SA";
    }

    if (normalized.startsWith("PS")) {
      return "PS";
    }

    return normalized.slice(0, 2);
  }

  function formatPrice(value) {
    return `${new Intl.NumberFormat("ru-RU").format(value)} ₽`;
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
      return Object.fromEntries(headers.map((header, index) => [header, values[index] ?? ""]));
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
      } else if (char === "," && !inQuotes) {
        values.push(current);
        current = "";
      } else {
        current += char;
      }
    }

    values.push(current);
    return values;
  }

  function buildImage(src, alt, className) {
    const image = document.createElement("img");
    image.src = src;
    image.alt = alt;
    image.className = className;
    return image;
  }

  function h(tag, className, text) {
    const element = document.createElement(tag);

    if (className) {
      element.className = className;
    }

    if (text) {
      element.textContent = text;
    }

    return element;
  }
})();
