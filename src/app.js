(function renderStrikeArenaSlide() {
  const config = window.strikeArenaSlides;
  const root = document.getElementById("app");

  if (!config || !root) {
    return;
  }

  const params = new URLSearchParams(window.location.search);
  const slideId = params.get("slide") || "weekday-day";
  const slide = config.slides[slideId] || config.slides["weekday-day"];
  const { meta } = config;

  document.title = `${meta.brandLabel} | ${slide.badge}`;

  const scene = h("section", "scene scene--segment");
  scene.append(buildChrome(meta, slide), buildSegmentSlide(slide), buildWatermark());
  root.replaceChildren(scene);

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

    const logo = document.createElement("img");
    logo.className = "brand-block__logo";
    logo.src = metaConfig.logo;
    logo.alt = metaConfig.brandLabel;
    brand.append(logo);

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
      row.append(
        h("div", "ps-row__duration", duration),
        buildPsPrice(price),
      );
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
