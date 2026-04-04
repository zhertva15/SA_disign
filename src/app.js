(function initStrikeArenaRenderer() {
  let config = window.strikeArenaSlides || null;
  const root = document.getElementById("app");

  if (!root) {
    return;
  }

  window.renderStrikeArenaScene = renderStrikeArenaScene;
  window.waitForStrikeArenaAssets = waitForStrikeArenaAssets;
  window.waitForStrikeArenaData = waitForStrikeArenaData;

  void bootstrap();

  async function bootstrap() {
    try {
      await renderStrikeArenaScene(readSceneStateFromUrl());
    } catch (error) {
      root.replaceChildren(h("div", "scene-error", "Не удалось загрузить тарифы."));
      root.dataset.scene = "error";
      console.error("Failed to initialize Strike Arena renderer.", error);
    }
  }

  async function renderStrikeArenaScene(stateInput = {}) {
    await waitForStrikeArenaData();
    const state = normalizeSceneState(stateInput);
    const { meta } = config;

    let scene;

    if (state.scene === "transition") {
      const fromSlide = resolveSlide(state.from);
      const toSlide = resolveSlide(state.to);
      document.title = `${meta.brandLabel} | ${fromSlide.badge} -> ${toSlide.badge}`;
      scene = buildTransitionScene(meta, fromSlide, toSlide, state.progress);
    } else {
      const slide = resolveSlide(state.slide);
      const motionLabel = state.motionVariant ? ` | ${state.motionVariant}` : "";
      document.title = `${meta.brandLabel} | ${slide.badge}${motionLabel}`;
      scene = buildSlideScene(meta, slide, state);
    }

    root.replaceChildren(scene);
    root.dataset.scene = state.scene;
    return state;
  }

  async function waitForStrikeArenaData() {
    if (config) {
      return config;
    }

    const loadedConfig = await (window.strikeArenaSlidesReady || Promise.resolve(window.strikeArenaSlides));

    if (!loadedConfig) {
      throw new Error("Strike Arena tariff data is not available.");
    }

    config = loadedConfig;
    return config;
  }

  function waitForStrikeArenaAssets() {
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

  function readSceneStateFromUrl() {
    const params = new URLSearchParams(window.location.search);
    return {
      scene: params.get("scene") || "slide",
      slide: params.get("slide") || "weekday-day",
      from: params.get("from") || params.get("slide") || "weekday-day",
      to: params.get("to") || "weekday-evening",
      progress: params.get("progress") || "0",
      motionVariant: params.get("motionVariant") || "",
      motionProgress: params.get("motionProgress") || "0",
    };
  }

  function normalizeSceneState(stateInput) {
    const scene = stateInput.scene === "transition" ? "transition" : "slide";
    const slide = resolveSlideId(stateInput.slide || "weekday-day");
    const fallbackPair = defaultTransitionTarget(slide);
    const from = resolveSlideId(stateInput.from || fallbackPair.from);
    const to = resolveSlideId(stateInput.to || fallbackPair.to);
    const progress = clamp(Number.parseFloat(stateInput.progress ?? 0) || 0, 0, 1);
    const motionVariant = normalizeMotionVariant(stateInput.motionVariant);
    const motionProgress = clamp(Number.parseFloat(stateInput.motionProgress ?? 0) || 0, 0, 1);

    return { scene, slide, from, to, progress, motionVariant, motionProgress };
  }

  function defaultTransitionTarget(slideId) {
    switch (slideId) {
      case "weekday-evening":
        return { from: "weekday-evening", to: "weekday-day" };
      case "weekend-day":
        return { from: "weekend-day", to: "weekend-evening" };
      case "weekend-evening":
        return { from: "weekend-evening", to: "weekend-day" };
      default:
        return { from: "weekday-day", to: "weekday-evening" };
    }
  }

  function resolveSlideId(id) {
    return config.slides[id] ? id : "weekday-day";
  }

  function resolveSlide(id) {
    const resolvedId = resolveSlideId(id);
    return {
      id: resolvedId,
      ...config.slides[resolvedId],
    };
  }

  function buildSlideScene(metaConfig, slideConfig, sceneState = {}) {
    const sceneClasses = ["scene", "scene--segment"];
    const isWeekdayRoomGrid = slideConfig.kind === "weekday-room-grid";
    const isShop = slideConfig.kind === "shop";
    const isShopWorkspace = slideConfig.kind === "shop-workspace";
    const motionVariant = isWeekdayRoomGrid ? normalizeMotionVariant(sceneState.motionVariant) : null;

    if (isWeekdayRoomGrid) {
      sceneClasses.push("scene--weekday-room-grid");
    }

    if (isShop) {
      sceneClasses.push("scene--shop");
    }

    if (isShopWorkspace) {
      sceneClasses.push("scene--shop-workspace");
    }

    if (motionVariant) {
      sceneClasses.push("scene--motion", `scene--motion-${motionVariant}`);
    }

    const scene = h("section", sceneClasses.join(" "));
    let content;

    if (slideConfig.kind === "weekday-room-grid") {
      content = buildWeekdayRoomGrid(slideConfig);
    } else if (slideConfig.kind === "shop-workspace") {
      content = buildShopWorkspace(slideConfig, metaConfig);
    } else if (slideConfig.kind === "shop") {
      content = buildShopSlide(slideConfig);
    } else if (slideConfig.kind === "room") {
      content = buildRoomSlide(slideConfig);
    } else {
      content = buildSegmentSlide(slideConfig);
    }

    if (motionVariant) {
      scene.dataset.motionVariant = motionVariant;
      applyWeekdayRoomMotionVariables(
        scene,
        buildWeekdayRoomMotionState(motionVariant, sceneState.motionProgress ?? 0),
      );
      scene.append(buildWeekdayRoomMotionLayer());
    }

    scene.append(buildChrome(metaConfig, slideConfig), content, buildWatermark());
    return scene;
  }

  function buildTransitionScene(metaConfig, fromSlide, toSlide, progress) {
    const transitionState = buildTransitionState(progress);
    const scene = h("section", "scene scene--transition");
    applyTransitionVariables(scene, transitionState);

    const sourceScene = buildImage(
      `../output/slides/${fromSlide.id}.png`,
      fromSlide.badge,
      "transition-source",
    );
    const targetScene = buildImage(
      `../output/slides/${toSlide.id}.png`,
      toSlide.badge,
      "transition-target",
    );
    const targetSweep = buildImage(
      `../output/slides/${toSlide.id}.png`,
      `${toSlide.badge} glass sweep`,
      "transition-target transition-target--sweep",
    );

    const pressure = h("div", "ion-transition__pressure");
    const matte = h("div", "ion-transition__matte");
    const ambientGreen = h("div", "ion-transition__ambient ion-transition__ambient--green");
    const ambientPurple = h("div", "ion-transition__ambient ion-transition__ambient--purple");
    const grid = h("div", "ion-transition__grid");
    const fracture = h("div", "ion-transition__fracture");
    const strike = h("div", "ion-transition__strike");
    const strikeSecondary = h("div", "ion-transition__strike ion-transition__strike--secondary");
    const burn = h("div", "ion-transition__burn");
    const curtain = h("div", "ion-transition__curtain");
    const flash = h("div", "ion-transition__flash");
    const glassSweep = h("div", "ion-transition__glass-sweep");

    const brand = h("div", "ion-transition__brand");
    const eyebrow = h("p", "ion-transition__eyebrow", "Ion Strike");
    const mark = buildImage(metaConfig.logoMark, metaConfig.brandLabel, "ion-transition__mark");
    const lockup = buildImage(
      metaConfig.logoMono || metaConfig.logo,
      metaConfig.brandLabel,
      "ion-transition__lockup",
    );

    const destination = h("div", "ion-transition__destination");
    destination.append(
      h("p", "ion-transition__destination-badge", toSlide.badge),
      h("p", "ion-transition__destination-time", `${toSlide.slotLabel} • ${toSlide.slotTime}`),
    );

    const route = h("div", "ion-transition__route");
    route.append(
      h("span", "ion-transition__route-item ion-transition__route-item--from", fromSlide.badge),
      h("span", "ion-transition__route-separator"),
      h("span", "ion-transition__route-item ion-transition__route-item--to", toSlide.badge),
    );

    brand.append(eyebrow, mark, lockup, destination);
    scene.append(
      sourceScene,
      targetScene,
      targetSweep,
      pressure,
      matte,
      ambientGreen,
      ambientPurple,
      grid,
      fracture,
      strike,
      strikeSecondary,
      burn,
      brand,
      route,
      curtain,
      flash,
      glassSweep,
    );

    return scene;
  }

  function buildTransitionState(progress) {
    const entry = easeInOutCubic(phase(progress, 0, 0.16, 0.22, 0.36));
    const fracture = easeInOutCubic(phase(progress, 0.22, 0.34, 0.5, 0.68));
    const hero = easeInOutCubic(phase(progress, 0.44, 0.56, 0.7, 0.86));
    const reveal = easeInOutCubic(segment(progress, 0.76, 1));
    const sourceExit = easeInOutCubic(segment(progress, 0.18, 0.62));
    const targetReveal = easeOutCubic(segment(progress, 0.72, 0.94));
    const afterglow = easeOutCubic(phase(progress, 0.6, 0.72, 0.88, 1));
    const flash = clamp(
      (Math.pow(pulse(progress, 0.38, 0.11), 1.5) * 0.42) +
        (Math.pow(pulse(progress, 0.61, 0.13), 1.25) * 0.7) +
        Math.pow(pulse(progress, 0.86, 0.08), 1.75),
      0,
      1,
    );
    const charge = clamp(entry + (fracture * 0.18), 0, 1);
    const strike = clamp(fracture + (afterglow * 0.18), 0, 1);
    const brand = clamp((fracture * 0.24) + hero, 0, 1);
    const sweepTravel = easeInOutCubic(segment(progress, 0.82, 0.96));
    const sweepFade = 1 - easeOutCubic(segment(progress, 0.96, 1));
    const sweepOpacity = clamp(sweepTravel * sweepFade * 0.92, 0, 1);
    const curtainProgress = easeInOutCubic(segment(progress, 0.24, 0.92));
    const sourceEnergy = clamp((entry * 0.74) + (fracture * 0.34), 0, 1);

    return {
      progress,
      entry,
      charge,
      strike,
      brand,
      reveal,
      afterglow,
      flash,
      sourceEnergy,
      matteOpacity: clamp(0.08 + (entry * 0.12) + (fracture * 0.24) + (hero * 0.12) - (reveal * 0.32), 0, 0.46),
      matteBlur:
        lerp(0, 6, clamp((entry * 0.18) + (fracture * 0.62) + (afterglow * 0.18), 0, 1)) *
        (1 - (reveal * 0.92)),
      sourceOpacity: clamp(1 - (sourceExit * 0.88) - (reveal * 0.18), 0, 1),
      sourceScale: lerp(1, 1.035, easeInOutCubic(segment(progress, 0, 0.6))),
      sourceBlur: lerp(0, 18, sourceExit),
      sourceBrightness: lerp(1, 0.34, clamp((entry * 0.28) + (sourceExit * 0.72), 0, 1)),
      sourceSaturate: lerp(1, 0.62, sourceExit),
      targetOpacity: clamp(targetReveal, 0, 1),
      targetScale: lerp(1.05, 1, easeOutCubic(segment(progress, 0.72, 0.94))),
      targetBlur: lerp(20, 0, easeOutCubic(segment(progress, 0.74, 0.95))),
      targetBrightness: lerp(0.56, 1, easeOutCubic(segment(progress, 0.74, 0.95))),
      targetSaturate: lerp(0.78, 1, easeOutCubic(segment(progress, 0.74, 0.95))),
      brandOpacity: clamp((easeOutCubic(segment(progress, 0.3, 0.58)) * 0.62) + (hero * 0.72), 0, 1) * (1 - reveal),
      markOpacity: easeOutCubic(segment(progress, 0.32, 0.58)) * (1 - (reveal * 0.42)),
      markScale: lerp(0.82, 1, easeOutCubic(segment(progress, 0.36, 0.62))),
      lockupOpacity: easeOutCubic(segment(progress, 0.48, 0.72)) * (1 - (reveal * 0.62)),
      lockupScale: lerp(0.92, 1, easeOutCubic(segment(progress, 0.48, 0.72))),
      captionOpacity: easeOutCubic(segment(progress, 0.52, 0.78)) * (1 - (reveal * 0.72)),
      routeOpacity: clamp(0.12 + (entry * 0.16) + (fracture * 0.28) + (hero * 0.22) - (reveal * 0.12), 0, 1),
      curtainOpacity: clamp(0.08 + (fracture * 0.5) + (hero * 0.24), 0, 0.82) * (1 - (reveal * 0.92)),
      curtainShift: lerp(-112, 124, curtainProgress),
      splitShift:
        (pulse(progress, 0.28, 0.09) * 10) +
        (pulse(progress, 0.41, 0.08) * 16) +
        (pulse(progress, 0.61, 0.1) * 8),
      sweepOpacity,
      sweepPosition: lerp(-24, 126, sweepTravel),
      sweepGlow: clamp((sweepOpacity * 0.9) + (reveal * 0.18), 0, 1),
    };
  }

  function applyTransitionVariables(scene, transitionState) {
    const styleMap = {
      "--progress": transitionState.progress,
      "--entry": transitionState.entry,
      "--charge": transitionState.charge,
      "--strike": transitionState.strike,
      "--brand": transitionState.brand,
      "--reveal": transitionState.reveal,
      "--afterglow": transitionState.afterglow,
      "--flash": transitionState.flash,
      "--source-energy": transitionState.sourceEnergy,
      "--matte-opacity": transitionState.matteOpacity,
      "--matte-blur": `${transitionState.matteBlur}px`,
      "--source-opacity": transitionState.sourceOpacity,
      "--source-scale": transitionState.sourceScale,
      "--source-blur": `${transitionState.sourceBlur}px`,
      "--source-brightness": transitionState.sourceBrightness,
      "--source-saturate": transitionState.sourceSaturate,
      "--target-opacity": transitionState.targetOpacity,
      "--target-scale": transitionState.targetScale,
      "--target-blur": `${transitionState.targetBlur}px`,
      "--target-brightness": transitionState.targetBrightness,
      "--target-saturate": transitionState.targetSaturate,
      "--brand-opacity": transitionState.brandOpacity,
      "--mark-opacity": transitionState.markOpacity,
      "--mark-scale": transitionState.markScale,
      "--lockup-opacity": transitionState.lockupOpacity,
      "--lockup-scale": transitionState.lockupScale,
      "--caption-opacity": transitionState.captionOpacity,
      "--route-opacity": transitionState.routeOpacity,
      "--curtain-opacity": transitionState.curtainOpacity,
      "--curtain-shift": `${transitionState.curtainShift}%`,
      "--split-shift": `${transitionState.splitShift}px`,
      "--sweep-opacity": transitionState.sweepOpacity,
      "--sweep-position": `${transitionState.sweepPosition}%`,
      "--sweep-glow": transitionState.sweepGlow,
    };

    Object.entries(styleMap).forEach(([name, value]) => {
      scene.style.setProperty(name, `${value}`);
    });
  }

  function buildChrome(metaConfig, slideConfig) {
    const headerClass =
      slideConfig.kind === "weekday-room-grid"
        ? "scene__header scene__header--weekday-room-grid"
        : "scene__header";
    const header = h("header", headerClass);
    const eyebrowText = slideConfig.headerEyebrow || metaConfig.subtitle;
    const titleText = slideConfig.headerTitle || metaConfig.title;

    const titleStack = h("div", "title-stack");
    titleStack.append(
      h("p", "title-stack__eyebrow", eyebrowText),
      h("h1", "title-stack__title", titleText),
    );

    const badgeWrap = h("div", "day-badge-wrap");
    badgeWrap.append(
      h("div", "day-badge", slideConfig.badge),
      h("p", "day-badge-wrap__caption", `${slideConfig.slotLabel} • ${slideConfig.slotTime}`),
    );

    const brand = h("div", "brand-block");
    brand.append(h("div", "frame-label", slideConfig.frame));
    brand.append(buildImage(metaConfig.logo, metaConfig.brandLabel, "brand-block__logo"));

    header.append(titleStack, badgeWrap, brand);
    return header;
  }

  function buildRoomSlide(slideConfig) {
    const accent = slideConfig.accent || "green";
    const content = h("section", `content content--room content--room-${accent}`);
    const layout = h("div", "room-layout");

    const hero = h("article", `panel room-hero room-hero--${accent}`);
    hero.append(
      h("div", "panel__glow"),
      h("p", "panel__eyebrow", slideConfig.roomCategory),
      h("h2", "room-hero__title", slideConfig.roomName),
      h("p", "room-hero__summary", slideConfig.summary),
    );

    const heroMeta = h("div", "room-hero__meta");
    heroMeta.append(
      buildRoomMetaItem("Формат", slideConfig.platform === "ps" ? "PS5" : "PC"),
      buildRoomMetaItem("Фрейм", slideConfig.frame),
      buildRoomMetaItem("Источник", "data/tariffs.csv"),
    );
    hero.append(heroMeta);

    const mainGrid = h("div", "room-main-grid");
    slideConfig.mainGroups.forEach((group) => {
      mainGrid.append(buildRoomGroupCard(group));
    });

    const specialPanel = h("article", `panel room-specials room-specials--${accent}`);
    specialPanel.append(
      h("div", "panel__glow"),
      h("p", "panel__eyebrow", "Спецтарифы"),
      h("h2", "room-specials__title", "Отдельные условия"),
    );

    const specialList = h("div", "room-specials__list");
    if (slideConfig.specialGroups.length > 0) {
      slideConfig.specialGroups.forEach((group) => {
        specialList.append(buildRoomSpecialCard(group));
      });
    } else {
      specialList.append(
        buildRoomSpecialCard({
          badge: "Без спецтарифа",
          label: "Инфо",
          timeWindow: "Нужно подтвердить отдельно",
          price: "—",
        }),
      );
    }
    specialPanel.append(specialList);

    layout.append(hero, mainGrid, specialPanel);
    content.append(layout);
    return content;
  }

  function buildWeekdayRoomGrid(slideConfig) {
    const content = h("section", "content content--weekday-room-grid");
    const layout = h("div", "weekday-room-grid");

    slideConfig.roomCards.forEach((cardConfig, cardIndex) => {
      layout.append(buildWeekdayRoomCard(cardConfig, slideConfig, cardIndex));
    });

    content.append(layout);

    if (slideConfig.footerNotes?.length) {
      const footnotes = h("div", "weekday-room-grid__footnotes");
      slideConfig.footerNotes.forEach((note, index) => {
        const noteClass =
          index === 0
            ? "weekday-room-grid__footnote weekday-room-grid__footnote--detail"
            : "weekday-room-grid__footnote weekday-room-grid__footnote--legal";
        footnotes.append(h("p", noteClass, note));
      });
      content.append(footnotes);
    }

    return content;
  }

  function buildShopSlide(slideConfig) {
    const content = h("section", "content content--shop");
    const intro = h("div", "shop-intro");
    intro.append(
      h("p", "shop-intro__label", "Shop system"),
      h("p", "shop-intro__copy", slideConfig.summary),
    );

    const layout = h("div", "shop-layout");
    layout.append(buildShopHero(slideConfig.hero), buildShopCardGrid(slideConfig.cards));
    content.append(intro, layout);

    if (slideConfig.notes?.length) {
      const noteList = h("div", "shop-notes");
      slideConfig.notes.forEach((note) => {
        noteList.append(h("p", "shop-notes__item", note));
      });
      content.append(noteList);
    }

    return content;
  }

  function buildShopWorkspace(slideConfig, metaConfig) {
    const content = h("section", "content content--shop-workspace");
    const intro = h("div", "shop-workspace-intro");
    intro.append(
      h("p", "shop-workspace-intro__label", "Workspace setup"),
      h("p", "shop-workspace-intro__copy", slideConfig.summary),
    );

    const layout = h("div", "shop-workspace-layout");
    const board = h("div", "shop-workspace-board");
    board.style.width = `${slideConfig.workspace.width}px`;
    board.style.height = `${slideConfig.workspace.height}px`;

    const boardCorners = h("div", "shop-workspace-board__corners");
    const boardGlow = h("div", "shop-workspace-board__glow");
    const boardGrid = h("div", "shop-workspace-board__grid");
    const template = buildShopWorkspaceTemplate(metaConfig, slideConfig.workspace);

    board.append(boardCorners, boardGlow, boardGrid, template);
    layout.append(board);
    content.append(intro, layout);
    return content;
  }

  function buildShopWorkspaceTemplate(metaConfig, workspaceConfig = {}) {
    const placeholders = workspaceConfig.placeholders || {};
    const product = workspaceConfig.product || null;
    const template = h("div", "shop-workspace-template");

    const logoSlot = h("section", "shop-slot shop-slot--logo");
    const logoWrap = h("div", "shop-slot__logo-wrap");
    logoWrap.append(buildImage(metaConfig.logo, metaConfig.brandLabel, "shop-slot__logo"));
    logoSlot.append(logoWrap);

    const photoSlot = h("section", "shop-slot shop-slot--photo");
    if (product?.image) {
      photoSlot.append(
        buildImage(
          product.image,
          product.imageAlt || product.title || placeholders.photo || "Фото",
          "shop-slot__product-image",
        ),
      );
    } else {
      photoSlot.append(h("div", "shop-slot__placeholder", placeholders.photo || "Фото"));
    }

    const titleSlot = h("section", "shop-slot shop-slot--title");
    titleSlot.append(
      h("div", "shop-slot__placeholder", product?.title || placeholders.title || "Название"),
    );

    const priceSlot = h("section", "shop-slot shop-slot--price");
    priceSlot.append(
      h("div", "shop-slot__placeholder", product?.price || placeholders.price || "Цена"),
    );

    template.append(logoSlot, photoSlot, titleSlot, priceSlot);
    return template;
  }

  function buildSegmentSlide(slideConfig) {
    const content = h("section", "content content--segment");
    const layout = h("div", "segment-layout");
    layout.append(buildPcPanel(slideConfig), buildPsPanel(slideConfig));
    content.append(layout);
    return content;
  }

  function buildPcPanel(slideConfig) {
    const panel = h("article", "panel segment-panel segment-panel--pc");
    panel.append(h("div", "panel__glow"));

    const header = h("div", "segment-panel__header");
    const headerText = h("div", "segment-panel__heading");
    headerText.append(
      h("p", "panel__eyebrow", "Компьютерные тарифы"),
      h("h2", "segment-panel__title", slideConfig.slotLabel),
    );
    header.append(headerText, buildSlotPill(slideConfig.slotTime));

    const table = h("div", "pc-table");
    const head = h("div", "pc-table__row pc-table__row--head");
    head.append(h("div", "pc-table__hall-label", "Залы"));
    slideConfig.pcDurations.forEach((item) => {
      head.append(h("div", "pc-table__duration", item.duration));
    });
    table.append(head);

    slideConfig.pcDurations[0].rows.forEach(([hall], rowIndex) => {
      const row = h("div", "pc-table__row");
      row.append(h("div", "pc-table__hall", hall));
      slideConfig.pcDurations.forEach((duration) => {
        row.append(buildPcPrice(duration.rows[rowIndex][1]));
      });
      table.append(row);
    });

    panel.append(header, table);
    return panel;
  }

  function buildPsPanel(slideConfig) {
    const panel = h("article", "panel segment-panel segment-panel--ps");
    panel.append(
      h("div", "panel__glow"),
      h("p", "panel__eyebrow", "PlayStation"),
      h("h2", "segment-panel__title segment-panel__title--ps", "PS5"),
      buildSlotPill(slideConfig.slotTime),
    );

    const list = h("div", "ps-list");
    slideConfig.psDurations.forEach(([duration, price]) => {
      const row = h("div", "ps-row");
      row.append(h("div", "ps-row__duration", duration), buildPsPrice(price));
      list.append(row);
    });

    panel.append(list);
    return panel;
  }

  function buildRoomMetaItem(label, value) {
    const item = h("div", "room-meta-item");
    item.append(
      h("span", "room-meta-item__label", label),
      h("span", "room-meta-item__value", value),
    );
    return item;
  }

  function buildRoomGroupCard(group) {
    const card = h("article", "panel room-card");
    card.append(h("div", "panel__glow"));

    const top = h("div", "room-card__top");
    const heading = h("div", "room-card__heading");
    heading.append(
      h("p", "panel__eyebrow", group.label),
      h("h3", "room-card__title", group.badge),
    );
    top.append(heading, buildSlotPill(group.timeWindow));
    card.append(top);

    const priceList = h("div", "room-card__prices");
    group.prices.forEach(([duration, price]) => {
      const row = h("div", "room-card__price-row");
      row.append(
        h("span", "room-card__duration", duration),
        h("span", "room-card__value", `${price}`),
      );
      priceList.append(row);
    });
    card.append(priceList);

    return card;
  }

  function buildRoomSpecialCard(group) {
    const card = h("div", "room-special-card");
    const copy = h("div", "room-special-card__copy");
    copy.append(
      h("p", "panel__eyebrow", group.label),
      h("h3", "room-special-card__title", group.badge),
      h("p", "room-special-card__time", group.timeWindow),
    );

    const price = h("div", "room-special-card__price");
    price.append(h("span", "room-special-card__value", `${group.price}`));

    card.append(copy, price);
    return card;
  }

  function buildWeekdayRoomCard(cardConfig, slideConfig, cardIndex = 0) {
    const card = h("article", "panel weekday-room-card");
    const columnOffset = (cardIndex % 3) * 9;
    const rowOffset = Math.floor(cardIndex / 3) * 5;
    card.style.setProperty("--card-shift", `${columnOffset + rowOffset}%`);
    card.append(h("div", "panel__glow"));

    const namePlate = h("div", "weekday-room-card__nameplate");
    namePlate.append(h("span", "weekday-room-card__name", cardConfig.name));
    card.append(namePlate);

    const table = h("div", "weekday-room-card__table");
    const head = h("div", "weekday-room-card__row weekday-room-card__row--head");
    head.append(
      h("div", "weekday-room-card__cell weekday-room-card__cell--label weekday-room-card__cell--head-label", "Время действия"),
      h("div", "weekday-room-card__cell weekday-room-card__cell--head", slideConfig.dayColumnLabel),
      h("div", "weekday-room-card__cell weekday-room-card__cell--head", slideConfig.eveningColumnLabel),
    );
    table.append(head);

    cardConfig.rows.forEach((rowConfig) => {
      const isMerged = Object.hasOwn(rowConfig, "mergedPrice");
      const rowClass = isMerged
        ? "weekday-room-card__row weekday-room-card__row--night"
        : "weekday-room-card__row";
      const row = h("div", rowClass);
      row.append(h("div", "weekday-room-card__cell weekday-room-card__cell--label", rowConfig.label));

      if (isMerged) {
        const mergedCell = h(
          "div",
          "weekday-room-card__cell weekday-room-card__cell--night",
        );
        const time = h("span", "weekday-room-card__night-time", rowConfig.mergedTime);
        const price = h("span", "weekday-room-card__night-value", `${rowConfig.mergedPrice}`);
        mergedCell.append(time, price);
        row.append(mergedCell);
      } else {
        const eveningValueClass =
          slideConfig.eveningValueTone === "lavender"
            ? "weekday-room-card__cell weekday-room-card__cell--value weekday-room-card__cell--value-lavender"
            : "weekday-room-card__cell weekday-room-card__cell--value";
        row.append(
          h("div", "weekday-room-card__cell weekday-room-card__cell--value", `${rowConfig.dayPrice}`),
          h("div", eveningValueClass, `${rowConfig.eveningPrice}`),
        );
      }

      table.append(row);
    });

    card.append(table);
    return card;
  }

  function buildPcPrice(value) {
    const cell = h("div", "pc-table__price");
    cell.append(h("span", "pc-table__price-value", `${value}`));
    return cell;
  }

  function buildPsPrice(value) {
    const cell = h("div", "ps-row__price");
    cell.append(h("span", "ps-row__price-value", `${value}`));
    return cell;
  }

  function buildSlotPill(text) {
    return h("div", "slot-pill", text);
  }

  function buildShopHero(heroConfig) {
    const accent = heroConfig.accent || "green";
    const hero = h("article", `panel shop-hero shop-hero--${accent}`);
    hero.append(h("div", "panel__glow"));

    const top = h("div", "shop-hero__top");
    const copy = h("div", "shop-hero__copy");
    copy.append(
      h("p", "panel__eyebrow", heroConfig.label),
      h("h2", "shop-hero__title", heroConfig.title),
      h("p", "shop-hero__text", heroConfig.copy),
    );

    const price = h("div", "shop-hero__price");
    price.append(
      h("span", "shop-hero__price-label", heroConfig.priceLabel),
      h("span", "shop-hero__price-value", `${heroConfig.price}`),
    );

    top.append(copy, price);
    hero.append(top);

    const meta = h("div", "shop-hero__meta");
    heroConfig.meta.forEach((item) => {
      meta.append(h("div", "shop-hero__meta-item", item));
    });
    hero.append(meta);

    return hero;
  }

  function buildShopCardGrid(cards) {
    const grid = h("div", "shop-card-grid");
    cards.forEach((cardConfig) => {
      const accent = cardConfig.accent || "green";
      const card = h("article", `panel shop-card shop-card--${accent}`);
      card.append(h("div", "panel__glow"));

      const badge = h("div", "shop-card__badge", cardConfig.badge);
      const copy = h("div", "shop-card__copy");
      copy.append(
        h("p", "panel__eyebrow", cardConfig.label),
        h("h3", "shop-card__title", cardConfig.title),
        h("p", "shop-card__text", cardConfig.copy),
      );

      const footer = h("div", "shop-card__footer");
      footer.append(
        h("span", "shop-card__price-label", "from"),
        h("span", "shop-card__price", `${cardConfig.price}`),
      );

      card.append(badge, copy, footer);
      grid.append(card);
    });

    return grid;
  }

  function buildWatermark() {
    return h("div", "watermark", "STRIKE ARENA  STRIKE ARENA  STRIKE ARENA");
  }

  function buildWeekdayRoomMotionLayer() {
    const layer = h("div", "weekday-room-motion");
    layer.append(
      h("div", "weekday-room-motion__ambient weekday-room-motion__ambient--green"),
      h("div", "weekday-room-motion__ambient weekday-room-motion__ambient--purple"),
      h("div", "weekday-room-motion__veil"),
    );
    return layer;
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

  function clamp(value, min, max) {
    return Math.min(max, Math.max(min, value));
  }

  function normalizeMotionVariant(value) {
    switch (value) {
      case "executive":
      case "fresh":
      case "neon":
        return value;
      default:
        return null;
    }
  }

  function segment(value, start, end) {
    if (value <= start) {
      return 0;
    }

    if (value >= end) {
      return 1;
    }

    return (value - start) / (end - start);
  }

  function phase(value, start, inEnd, outStart, end) {
    if (value <= start || value >= end) {
      return 0;
    }

    if (value < inEnd) {
      return segment(value, start, inEnd);
    }

    if (value <= outStart) {
      return 1;
    }

    return 1 - segment(value, outStart, end);
  }

  function lerp(start, end, amount) {
    return start + ((end - start) * amount);
  }

  function pulse(value, center, radius) {
    return clamp(1 - (Math.abs(value - center) / radius), 0, 1);
  }

  function cyclicalPhase(progress, phase = 0) {
    return 0.5 - (0.5 * Math.cos((progress + phase) * Math.PI * 2));
  }

  function wave(progress, cycles = 1, phase = 0) {
    return Math.sin(((progress * cycles) + phase) * Math.PI * 2);
  }

  function easeOutCubic(value) {
    return 1 - Math.pow(1 - value, 3);
  }

  function easeInOutCubic(value) {
    return value < 0.5
      ? 4 * value * value * value
      : 1 - (Math.pow(-2 * value + 2, 3) / 2);
  }

  function buildWeekdayRoomMotionState(variant, progress) {
    const loop = clamp(progress, 0, 1);
    const breathe = cyclicalPhase(loop, 0);
    const shimmer = cyclicalPhase(loop, 0.14);
    const cardSweep = cyclicalPhase(loop, 0.34);

    switch (variant) {
      case "fresh": {
        const greenDrift = wave(loop, 1.35, 0.12);
        const purpleDrift = wave(loop, 1.15, 0.42);
        const energy = cyclicalPhase(loop, 0.08);
        const fastSweep = cyclicalPhase(loop, 0.22);
        const trailingSweep = cyclicalPhase(loop, 0.52);
        return {
          greenX: 18 + (greenDrift * 4.5),
          greenY: 24 + (wave(loop, 1.2, 0.08) * 5.5),
          greenOpacity: 0.2 + (energy * 0.12),
          greenScale: 1.06 + (energy * 0.06),
          purpleX: 84 + (purpleDrift * 4),
          purpleY: 16 + (wave(loop, 1.4, 0.24) * 5),
          purpleOpacity: 0.18 + (energy * 0.11),
          purpleScale: 1.04 + (energy * 0.06),
          veilOpacity: 0.14 + (energy * 0.08),
          veilShift: 50 + (greenDrift * 12),
          headerSweepPosition: lerp(-18, 124, fastSweep),
          headerSweepOpacity: 0.12 + (fastSweep * 0.22),
          headerGlow: 0.32 + (energy * 0.18),
          badgeGlow: 0.28 + (energy * 0.18),
          brandGlow: 0.2 + (energy * 0.14),
          cardSweepPosition: lerp(-20, 122, trailingSweep),
          cardSweepOpacity: 0.1 + (trailingSweep * 0.16),
          cardEdge: 0.28 + (energy * 0.16),
          cardGlow: 0.24 + (energy * 0.14),
          nameplateGlow: 0.24 + (energy * 0.18),
          valueGlow: 0.16 + (energy * 0.08),
        };
      }
      case "neon": {
        const neonPulse =
          (pulse(loop, 0.18, 0.11) * 0.34) +
          (pulse(loop, 0.54, 0.13) * 0.44) +
          (pulse(loop, 0.84, 0.09) * 0.28);
        const steady = cyclicalPhase(loop, 0.2);
        const headerSweep = cyclicalPhase(loop, 0.12);
        const cardSweepPhase = cyclicalPhase(loop, 0.34);
        return {
          greenX: 18 + (wave(loop, 0.82, 0.1) * 2.4),
          greenY: 24.8 + (wave(loop, 0.9, 0.2) * 2.9),
          greenOpacity: 0.21 + (steady * 0.09) + (neonPulse * 0.06),
          greenScale: 1.06 + (steady * 0.045),
          purpleX: 84 + (wave(loop, 0.76, 0.42) * 2.8),
          purpleY: 16.2 + (wave(loop, 0.84, 0.16) * 3),
          purpleOpacity: 0.2 + (steady * 0.09) + (neonPulse * 0.07),
          purpleScale: 1.06 + (steady * 0.05),
          veilOpacity: 0.16 + (steady * 0.08),
          veilShift: 50 + (wave(loop, 0.66, 0.14) * 8),
          headerSweepPosition: lerp(-14, 120, headerSweep),
          headerSweepOpacity: 0.1 + (headerSweep * 0.05) + (neonPulse * 0.14),
          headerGlow: 0.4 + (steady * 0.21) + (neonPulse * 0.1),
          badgeGlow: 0.38 + (steady * 0.21) + (neonPulse * 0.13),
          brandGlow: 0.29 + (steady * 0.16),
          cardSweepPosition: lerp(-14, 120, cardSweepPhase),
          cardSweepOpacity: 0.1 + (neonPulse * 0.11),
          cardEdge: 0.33 + (steady * 0.14) + (neonPulse * 0.12),
          cardGlow: 0.35 + (steady * 0.16),
          nameplateGlow: 0.35 + (steady * 0.18) + (neonPulse * 0.13),
          valueGlow: 0.2 + (steady * 0.08),
        };
      }
      case "executive":
      default: {
        return {
          greenX: 18 + (wave(loop, 0.7, 0.08) * 2.2),
          greenY: 24 + (wave(loop, 0.7, 0.22) * 2.4),
          greenOpacity: 0.14 + (breathe * 0.08),
          greenScale: 1.03 + (breathe * 0.03),
          purpleX: 84 + (wave(loop, 0.65, 0.32) * 2),
          purpleY: 16 + (wave(loop, 0.6, 0.14) * 2.2),
          purpleOpacity: 0.14 + (breathe * 0.07),
          purpleScale: 1.03 + (breathe * 0.03),
          veilOpacity: 0.1 + (breathe * 0.05),
          veilShift: 50 + (wave(loop, 0.55, 0.12) * 6),
          headerSweepPosition: lerp(-22, 122, shimmer),
          headerSweepOpacity: shimmer * 0.16,
          headerGlow: 0.22 + (breathe * 0.12),
          badgeGlow: 0.2 + (breathe * 0.1),
          brandGlow: 0.16 + (breathe * 0.08),
          cardSweepPosition: lerp(-24, 120, cardSweep),
          cardSweepOpacity: cardSweep * 0.11,
          cardEdge: 0.2 + (breathe * 0.1),
          cardGlow: 0.18 + (breathe * 0.08),
          nameplateGlow: 0.18 + (breathe * 0.08),
          valueGlow: 0.12 + (breathe * 0.05),
        };
      }
    }
  }

  function applyWeekdayRoomMotionVariables(scene, motionState) {
    const styleMap = {
      "--motion-green-x": `${motionState.greenX}%`,
      "--motion-green-y": `${motionState.greenY}%`,
      "--motion-green-opacity": motionState.greenOpacity,
      "--motion-green-scale": motionState.greenScale,
      "--motion-purple-x": `${motionState.purpleX}%`,
      "--motion-purple-y": `${motionState.purpleY}%`,
      "--motion-purple-opacity": motionState.purpleOpacity,
      "--motion-purple-scale": motionState.purpleScale,
      "--motion-veil-opacity": motionState.veilOpacity,
      "--motion-veil-shift": `${motionState.veilShift}%`,
      "--motion-header-sweep-position": `${motionState.headerSweepPosition}%`,
      "--motion-header-sweep-opacity": motionState.headerSweepOpacity,
      "--motion-header-glow": motionState.headerGlow,
      "--motion-badge-glow": motionState.badgeGlow,
      "--motion-brand-glow": motionState.brandGlow,
      "--motion-card-sweep-position": `${motionState.cardSweepPosition}%`,
      "--motion-card-sweep-opacity": motionState.cardSweepOpacity,
      "--motion-card-edge": motionState.cardEdge,
      "--motion-card-glow": motionState.cardGlow,
      "--motion-nameplate-glow": motionState.nameplateGlow,
      "--motion-value-glow": motionState.valueGlow,
    };

    Object.entries(styleMap).forEach(([name, value]) => {
      scene.style.setProperty(name, `${value}`);
    });
  }
})();
