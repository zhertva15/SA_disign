(function initStrikeArenaYaCardsRenderer() {
  const CSV_PATH = "../data/tariffs.csv";
  const META_PATH = "../data/yacards-v1.json";
  const root = document.getElementById("app");

  const GROUP_DEFINITIONS = [
    {
      id: "weekday-day",
      scheduleId: "weekday",
      slotType: "day",
      nightSlotType: "night",
      category: "Будни / День",
      badgePrimary: "ДЕНЬ",
      badgeSecondary: "БУДНИ",
      themeColor: "#79d8ff",
      themeGlow: "rgba(121, 216, 255, 0.22)",
    },
    {
      id: "weekday-evening",
      scheduleId: "weekday",
      slotType: "evening",
      nightSlotType: "night",
      category: "Будни / Вечер",
      badgePrimary: "ВЕЧЕР",
      badgeSecondary: "БУДНИ",
      themeColor: "#8369ff",
      themeGlow: "rgba(131, 105, 255, 0.24)",
    },
    {
      id: "weekend-day",
      scheduleId: "weekend",
      slotType: "day",
      nightSlotType: "night",
      category: "Выходные / День",
      badgePrimary: "ДЕНЬ",
      badgeSecondary: "ВЫХОДНЫЕ",
      themeColor: "#ffd36d",
      themeGlow: "rgba(255, 211, 109, 0.24)",
    },
    {
      id: "weekend-evening",
      scheduleId: "weekend",
      slotType: "evening",
      nightSlotType: "night",
      category: "Выходные / Вечер",
      badgePrimary: "ВЕЧЕР",
      badgeSecondary: "ВЫХОДНЫЕ",
      themeColor: "#ff6fc7",
      themeGlow: "rgba(255, 111, 199, 0.24)",
    },
  ];

  const TARIFF_TILES = [
    { key: "1h", label: "1 ЧАС", durationHours: "1" },
    { key: "3h", label: "3 ЧАСА", durationHours: "3" },
    { key: "5h", label: "5 ЧАСОВ", durationHours: "5" },
    { key: "night", label: "НОЧЬ", durationHours: "" },
  ];

  const STATIC_META = {
    brandLabel: "Strike Arena",
    gallerySubtitle: "Yandex Cards",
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
        galleryTitle: metadata.galleryTitle || "Yandex Cards • Точные тарифы",
        galleryNote:
          metadata.galleryNote || "24 карточки для Яндекс Карт: 6 комнат × 4 группы расписания.",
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
      titleSize: Number.isFinite(Number(room.titleSize))
        ? Number(room.titleSize)
        : estimateTitleSize(title),
      url: typeof room.url === "string" ? room.url : "",
    };
  }

  function buildCardConfig(room, groupDefinition, rows, defaultUrl) {
    const platform = room.kind === "console" ? "ps" : "pc";
    const baseRowFilter = (row) => row.platform === platform && row.item === room.title;
    const groupRowFilter = (row) =>
      baseRowFilter(row) &&
      row.scheduleId === groupDefinition.scheduleId &&
      row.slotType === groupDefinition.slotType;
    const nightRowFilter = (row) =>
      baseRowFilter(row) &&
      row.scheduleId === groupDefinition.scheduleId &&
      row.slotType === groupDefinition.nightSlotType;

    const packageTiles = TARIFF_TILES.map((tile) => {
      const row =
        tile.key === "night"
          ? rows.find(nightRowFilter)
          : rows.find((candidate) => {
              return groupRowFilter(candidate) && candidate.durationHours === tile.durationHours;
            });

      if (!row) {
        throw new Error(`Missing tariff row for ${groupDefinition.id}/${room.roomId}/${tile.key}.`);
      }

      return {
        key: tile.key,
        label: tile.label,
        value: row.price,
        valueLabel: formatPrice(row.price),
      };
    });

    return {
      cardId: `${groupDefinition.id}-${room.roomId}`,
      roomId: room.roomId,
      kind: room.kind,
      title: room.title,
      name: room.name,
      monogram: room.monogram,
      category: groupDefinition.category,
      badgePrimary: groupDefinition.badgePrimary,
      badgeSecondary: groupDefinition.badgeSecondary,
      accentColor: room.accentColor,
      accentGlow: room.accentGlow,
      themeColor: groupDefinition.themeColor,
      themeGlow: groupDefinition.themeGlow,
      titleSize: room.titleSize,
      listPrice: packageTiles[0].value,
      tariffs: packageTiles,
      manifestDescription: `${room.name} • ${groupDefinition.category} • 1/3/5 часов и ночь`,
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
      h("p", "ya-gallery__caption", `${card.category} • 1 час ${card.tariffs[0].valueLabel}`),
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
    const aura = h("div", "ya-card__aura");
    const beam = h("div", "ya-card__beam");
    const corner = h("div", "ya-card__corner");
    const monogram = h("div", "ya-card__monogram", card.monogram);

    const header = h("header", "ya-card__header");
    header.append(
      buildImage(config.meta.logo, config.meta.brandLabel, "ya-card__logo"),
      buildScheduleBadge(card),
    );

    const content = h("div", "ya-card__content");
    const titleBlock = h("div", "ya-card__title-block");
    titleBlock.append(h("h2", "ya-card__title", card.title));

    const tariffs = h("div", "ya-card__tariffs");
    card.tariffs.forEach((tariff) => {
      const tile = h("div", "ya-card__tariff");
      tile.dataset.tariff = tariff.key;
      tile.append(
        h("span", "ya-card__tariff-label", tariff.label),
        h("strong", "ya-card__tariff-value", tariff.valueLabel),
      );
      tariffs.append(tile);
    });

    content.append(titleBlock, tariffs);
    article.append(stage, mesh, aura, beam, corner, monogram, header, content);
    return article;
  }

  function buildScheduleBadge(card) {
    const badge = h("div", "ya-card__schedule");
    badge.append(
      h("span", "ya-card__schedule-secondary", card.badgeSecondary),
      h("span", "ya-card__schedule-primary", card.badgePrimary),
    );
    return badge;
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
      return 124;
    }

    if (title.length >= 6) {
      return 142;
    }

    if (title.length >= 5) {
      return 152;
    }

    return 172;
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
