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
      document.title = `${meta.brandLabel} | ${slide.badge}`;
      scene = buildSlideScene(meta, slide);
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
    };
  }

  function normalizeSceneState(stateInput) {
    const scene = stateInput.scene === "transition" ? "transition" : "slide";
    const slide = resolveSlideId(stateInput.slide || "weekday-day");
    const fallbackPair = defaultTransitionTarget(slide);
    const from = resolveSlideId(stateInput.from || fallbackPair.from);
    const to = resolveSlideId(stateInput.to || fallbackPair.to);
    const progress = clamp(Number.parseFloat(stateInput.progress ?? 0) || 0, 0, 1);

    return { scene, slide, from, to, progress };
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

  function buildSlideScene(metaConfig, slideConfig) {
    const scene = h("section", "scene scene--segment");
    scene.append(buildChrome(metaConfig, slideConfig), buildSegmentSlide(slideConfig), buildWatermark());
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
    const header = h("header", "scene__header");

    const titleStack = h("div", "title-stack");
    titleStack.append(
      h("p", "title-stack__eyebrow", metaConfig.subtitle),
      h("h1", "title-stack__title", metaConfig.title),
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

  function buildWatermark() {
    return h("div", "watermark", "STRIKE ARENA  STRIKE ARENA  STRIKE ARENA");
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

  function easeOutCubic(value) {
    return 1 - Math.pow(1 - value, 3);
  }

  function easeInOutCubic(value) {
    return value < 0.5
      ? 4 * value * value * value
      : 1 - (Math.pow(-2 * value + 2, 3) / 2);
  }
})();
