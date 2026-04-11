(function initStrikeArenaLockscreen() {
  const root = document.getElementById("app");
  const canvas = document.getElementById("lockscreen-canvas");
  const prompt = document.getElementById("lockscreen-prompt");

  if (!root || !(canvas instanceof HTMLCanvasElement) || !prompt) {
    return;
  }

  const ctx = canvas.getContext("2d");

  if (!ctx) {
    prompt.textContent = "Не удалось запустить заставку";
    return;
  }

  const TAU = Math.PI * 2;
  const CONFIG = {
    width: 1920,
    height: 1080,
    durationMs: 12000,
    particleCount: 1040,
    dustCount: 180,
    promptText: "Нажмите любую клавишу",
    center: { x: 960, y: 540 },
    palette: {
      white: { r: 248, g: 249, b: 251 },
      green: { r: 0, g: 240, b: 94 },
      purple: { r: 138, g: 60, b: 255 },
    },
    field: {
      driftX: 74,
      driftY: 52,
      parallax: 96,
    },
    flow: {
      groups: 6,
      radiusMin: 150,
      radiusMax: 420,
      ribbonMin: 18,
      ribbonMax: 68,
    },
    logo: {
      maskSize: 760,
      cropRadiusRatio: 0.22,
      pointStep: 2,
      displaySize: 420,
      jitter: 4,
    },
  };

  const state = {
    animationFrame: 0,
    loopStartAt: 0,
    particles: [],
    dust: [],
  };

  prompt.textContent = CONFIG.promptText;
  canvas.width = CONFIG.width;
  canvas.height = CONFIG.height;

  const assetsReady = loadAssets();

  window.renderStrikeArenaLockscreenScene = renderStrikeArenaLockscreenScene;
  window.waitForStrikeArenaLockscreenAssets = waitForStrikeArenaLockscreenAssets;
  window.waitForStrikeArenaLockscreenReady = waitForStrikeArenaLockscreenAssets;

  void bootstrap();

  async function bootstrap() {
    try {
      await assetsReady;
      const initialState = await renderStrikeArenaLockscreenScene(readSceneStateFromUrl());

      if (initialState.progress === null) {
        startAnimation();
      }
    } catch (error) {
      root.dataset.scene = "error";
      prompt.textContent = "Не удалось загрузить заставку";
      console.error("Failed to initialize Strike Arena lockscreen.", error);
    }
  }

  async function loadAssets() {
    const logoTargets = sampleLogoTargets();
    state.particles = createParticles(logoTargets);
    state.dust = createDustParticles();
  }

  async function renderStrikeArenaLockscreenScene(stateInput = {}) {
    await assetsReady;
    const normalizedState = normalizeSceneState(stateInput);

    if (normalizedState.progress === null) {
      draw(getAutoProgress());
    } else {
      stopAnimation();
      draw(normalizedState.progress);
    }

    return normalizedState;
  }

  function waitForStrikeArenaLockscreenAssets() {
    return assetsReady;
  }

  function startAnimation() {
    if (state.animationFrame) {
      return;
    }

    state.loopStartAt = performance.now() - (getAutoProgress() * CONFIG.durationMs);
    state.animationFrame = window.requestAnimationFrame(tick);
  }

  function stopAnimation() {
    if (!state.animationFrame) {
      return;
    }

    window.cancelAnimationFrame(state.animationFrame);
    state.animationFrame = 0;
  }

  function tick(timestamp) {
    if (!state.loopStartAt) {
      state.loopStartAt = timestamp;
    }

    const progress = normalizeCycleProgress((timestamp - state.loopStartAt) / CONFIG.durationMs);
    draw(progress);
    state.animationFrame = window.requestAnimationFrame(tick);
  }

  function draw(progress) {
    const logoGlow = smoothstep(0.62, 0.74, progress) * (1 - smoothstep(0.8, 0.94, progress));
    const promptOpacity = 0.42 + (((Math.sin(progress * TAU * 2.2) + 1) * 0.5) * 0.14);

    ctx.clearRect(0, 0, CONFIG.width, CONFIG.height);
    drawBackground(progress, logoGlow);
    drawDust(progress);
    drawParticleField(progress);
    drawLogoBloom(progress, logoGlow);

    prompt.style.opacity = `${promptOpacity.toFixed(3)}`;
    root.dataset.scene = "ready";
  }

  function drawBackground(progress, logoGlow) {
    const baseGradient = ctx.createLinearGradient(0, 0, CONFIG.width, CONFIG.height);
    baseGradient.addColorStop(0, "#040506");
    baseGradient.addColorStop(0.58, "#0a0d11");
    baseGradient.addColorStop(1, "#130d1d");

    ctx.fillStyle = baseGradient;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    const sweep = Math.sin(progress * TAU);
    const greenGlow = ctx.createRadialGradient(
      CONFIG.width * (0.18 + (sweep * 0.02)),
      CONFIG.height * (0.18 - (sweep * 0.03)),
      0,
      CONFIG.width * 0.18,
      CONFIG.height * 0.18,
      420,
    );
    greenGlow.addColorStop(0, "rgba(0, 240, 94, 0.18)");
    greenGlow.addColorStop(0.46, "rgba(0, 240, 94, 0.08)");
    greenGlow.addColorStop(1, "rgba(0, 240, 94, 0)");
    ctx.fillStyle = greenGlow;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    const purpleGlow = ctx.createRadialGradient(
      CONFIG.width * (0.78 - (sweep * 0.03)),
      CONFIG.height * (0.22 + (sweep * 0.02)),
      0,
      CONFIG.width * 0.78,
      CONFIG.height * 0.22,
      440,
    );
    purpleGlow.addColorStop(0, "rgba(138, 60, 255, 0.16)");
    purpleGlow.addColorStop(0.44, "rgba(138, 60, 255, 0.08)");
    purpleGlow.addColorStop(1, "rgba(138, 60, 255, 0)");
    ctx.fillStyle = purpleGlow;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    const coreGlow = ctx.createRadialGradient(
      CONFIG.center.x,
      CONFIG.center.y,
      0,
      CONFIG.center.x,
      CONFIG.center.y,
      520,
    );
    coreGlow.addColorStop(0, `rgba(255, 255, 255, ${(0.024 + (logoGlow * 0.055)).toFixed(3)})`);
    coreGlow.addColorStop(0.3, `rgba(0, 240, 94, ${(0.028 + (logoGlow * 0.1)).toFixed(3)})`);
    coreGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = coreGlow;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    ctx.save();
    ctx.globalAlpha = 0.09;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
    ctx.lineWidth = 1;

    for (let x = 96; x < CONFIG.width; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CONFIG.height * 0.7);
      ctx.stroke();
    }

    for (let y = 96; y < CONFIG.height * 0.76; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CONFIG.width, y);
      ctx.stroke();
    }

    ctx.restore();

    const vignette = ctx.createRadialGradient(
      CONFIG.center.x,
      CONFIG.center.y,
      420,
      CONFIG.center.x,
      CONFIG.center.y,
      1140,
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(0, 0, 0, 0.42)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  }

  function drawDust(progress) {
    const trailPulse = 0.16 + (((Math.sin(progress * TAU * 1.7) + 1) * 0.5) * 0.05);

    ctx.save();
    ctx.lineCap = "round";

    for (const particle of state.dust) {
      const driftX = Math.sin((progress * TAU * particle.speedX) + particle.phase) * particle.amplitudeX;
      const driftY = Math.cos((progress * TAU * particle.speedY) + particle.phase2) * particle.amplitudeY;
      const x = wrap(particle.baseX + driftX, -24, CONFIG.width + 24);
      const y = wrap(particle.baseY + driftY, -24, CONFIG.height + 24);
      const angle = particle.angle + (Math.sin((progress * TAU) + particle.phase3) * 0.3);
      const length = particle.length;
      const alpha = particle.alpha + trailPulse;

      ctx.strokeStyle = `rgba(248, 249, 251, ${alpha.toFixed(3)})`;
      ctx.lineWidth = particle.size;
      ctx.beginPath();
      ctx.moveTo(x - (Math.cos(angle) * length * 0.5), y - (Math.sin(angle) * length * 0.5));
      ctx.lineTo(x + (Math.cos(angle) * length * 0.5), y + (Math.sin(angle) * length * 0.5));
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawParticleField(progress) {
    const orientationDelta = 0.0013;

    ctx.save();
    ctx.lineCap = "round";

    for (const particle of state.particles) {
      const current = computeParticleState(particle, progress, fieldMix, logoMix, releaseMix);
      const next = computeParticleState(
        particle,
        normalizeCycleProgress(progress + orientationDelta),
        fieldMix,
        logoMix,
        releaseMix,
      );
      const angle = Math.atan2(next.y - current.y, next.x - current.x);
      const glowAlpha = current.alpha * 0.35;

      ctx.strokeStyle = current.colorGlow;
      ctx.lineWidth = current.size + 2.8;
      ctx.beginPath();
      ctx.moveTo(
        current.x - (Math.cos(angle) * current.length * 0.44),
        current.y - (Math.sin(angle) * current.length * 0.44),
      );
      ctx.lineTo(
        current.x + (Math.cos(angle) * current.length * 0.44),
        current.y + (Math.sin(angle) * current.length * 0.44),
      );
      ctx.globalAlpha = glowAlpha;
      ctx.stroke();

      ctx.strokeStyle = current.color;
      ctx.lineWidth = current.size;
      ctx.beginPath();
      ctx.moveTo(
        current.x - (Math.cos(angle) * current.length * 0.5),
        current.y - (Math.sin(angle) * current.length * 0.5),
      );
      ctx.lineTo(
        current.x + (Math.cos(angle) * current.length * 0.5),
        current.y + (Math.sin(angle) * current.length * 0.5),
      );
      ctx.globalAlpha = current.alpha;
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawLogoBloom(progress, logoGlow) {
    if (logoGlow <= 0.001) {
      return;
    }

    const arcPulse = 0.82 + (Math.sin((progress * TAU * 3.4) - 0.6) * 0.08);

    ctx.save();
    ctx.translate(CONFIG.center.x, CONFIG.center.y);
    ctx.rotate((-Math.PI / 4) + (Math.sin(progress * TAU * 0.85) * 0.04));
    ctx.strokeStyle = `rgba(0, 240, 94, ${(logoGlow * 0.38).toFixed(3)})`;
    ctx.lineWidth = 3;
    ctx.shadowBlur = 28;
    ctx.shadowColor = `rgba(0, 240, 94, ${(logoGlow * 0.34).toFixed(3)})`;
    ctx.beginPath();
    ctx.roundRect(-84, -84, 168, 168, 32);
    ctx.stroke();
    ctx.restore();

    const bloom = ctx.createRadialGradient(
      CONFIG.center.x,
      CONFIG.center.y,
      0,
      CONFIG.center.x,
      CONFIG.center.y,
      220,
    );
    bloom.addColorStop(0, `rgba(255, 255, 255, ${(logoGlow * 0.12 * arcPulse).toFixed(3)})`);
    bloom.addColorStop(0.24, `rgba(0, 240, 94, ${(logoGlow * 0.14).toFixed(3)})`);
    bloom.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  }

  function computeParticleState(particle, progress) {
    const fieldPosition = computeFieldPosition(particle, progress);
    const flowPosition = computeFlowPosition(particle, progress);
    const logoPosition = computeLogoPosition(particle, progress);

    const flowMix = smoothstep(0.28, 0.54, progress) * (1 - (smoothstep(0.74, 0.92, progress) * 0.36));
    const logoMix = smoothstep(0.58, 0.72, progress) * (1 - smoothstep(0.8, 0.92, progress));
    const releaseMix = smoothstep(0.82, 1, progress);

    const flowInterpolated = mixPoint(fieldPosition, flowPosition, flowMix);
    const logoInterpolated = mixPoint(flowInterpolated, logoPosition, logoMix);
    const finalPosition = mixPoint(logoInterpolated, fieldPosition, releaseMix);
    const size = particle.size * (1 + (logoMix * 0.18));
    const length = particle.length * (1 - (logoMix * 0.16)) * (1 - (releaseMix * 0.08));
    const baseAlpha = lerp(particle.alpha, particle.alpha + 0.2, logoMix);
    const fadeAtEdges = 1 - (0.1 * smoothstep(0.93, 1, progress));
    const alpha = clamp(baseAlpha * fadeAtEdges, 0.1, 0.98);
    const baseColor = paletteColorForParticle(particle);
    const logoColor = particle.logoColor;
    const activeColor = mixColor(baseColor, logoColor, logoMix * 0.96);
    const glowColor = mixColor(activeColor, CONFIG.palette.white, 0.24 + (logoMix * 0.26));

    return {
      x: finalPosition.x,
      y: finalPosition.y,
      size,
      length,
      alpha,
      color: toRgba(activeColor),
      colorGlow: toRgba(glowColor),
    };
  }

  function computeFieldPosition(particle, progress) {
    const time = progress * TAU;
    const driftX =
      (Math.sin((time * particle.driftSpeedX) + particle.phase) * particle.driftAmplitudeX) +
      (Math.cos((time * (particle.driftSpeedY * 0.72)) + particle.phase2) * particle.secondaryDriftX);
    const driftY =
      (Math.cos((time * particle.driftSpeedY) + particle.phase2) * particle.driftAmplitudeY) +
      (Math.sin((time * (particle.driftSpeedX * 0.84)) + particle.phase3) * particle.secondaryDriftY);
    const parallax = Math.sin(time + particle.phase2) * particle.depth * CONFIG.field.parallax;

    return {
      x: wrap(particle.baseX + driftX + parallax, -80, CONFIG.width + 80),
      y: wrap(particle.baseY + driftY - (parallax * 0.18), -80, CONFIG.height + 80),
    };
  }

  function computeFlowPosition(particle, progress) {
    const time = progress * TAU;
    const groupOffset = (particle.group / CONFIG.flow.groups) * TAU;
    const orbitAngle =
      groupOffset +
      (progress * TAU * 0.65) +
      (Math.sin((time * 0.8) + particle.phase) * 0.46) +
      (Math.cos((time * 1.2) + particle.phase3) * 0.18);
    const radius =
      particle.flowRadius +
      (Math.sin((time * 2.2) + particle.phase2) * particle.flowPulse) +
      (Math.cos((time * 1.4) + particle.phase4) * 24);
    const ribbon =
      Math.sin((time * 1.6) + particle.ribbonPhase) * particle.ribbon +
      Math.cos((time * 2.8) + particle.phase2) * (particle.ribbon * 0.22);

    return {
      x:
        CONFIG.center.x +
        (Math.cos(orbitAngle) * radius * (1.02 + (particle.depth * 0.42))) +
        ribbon +
        particle.flowBiasX,
      y:
        CONFIG.center.y +
        (Math.sin(orbitAngle) * radius * (0.56 + (particle.depth * 0.24))) +
        (ribbon * 0.24) +
        particle.flowBiasY,
    };
  }

  function computeLogoPosition(particle, progress) {
    const time = progress * TAU;
    const jitter = (1 - smoothstep(0.72, 0.9, progress)) * particle.logoJitter;

    return {
      x: particle.logoX + (Math.sin((time * 2.4) + particle.phase3) * jitter),
      y: particle.logoY + (Math.cos((time * 2.1) + particle.phase4) * jitter),
    };
  }

  function sampleLogoTargets() {
    const maskCanvas = createDrawingSurface(CONFIG.logo.maskSize, CONFIG.logo.maskSize);
    const maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });

    if (!maskContext) {
      throw new Error("Unable to create mask context.");
    }

    const cropRadius = CONFIG.logo.maskSize * CONFIG.logo.cropRadiusRatio;
    const center = CONFIG.logo.maskSize * 0.5;

    maskContext.clearRect(0, 0, CONFIG.logo.maskSize, CONFIG.logo.maskSize);
    drawStrikeArenaMarkMask(maskContext, center, center, CONFIG.logo.maskSize * 0.77);

    const imageData = maskContext.getImageData(0, 0, CONFIG.logo.maskSize, CONFIG.logo.maskSize);
    const candidates = [];

    for (let y = 0; y < CONFIG.logo.maskSize; y += CONFIG.logo.pointStep) {
      for (let x = 0; x < CONFIG.logo.maskSize; x += CONFIG.logo.pointStep) {
        const distance = Math.hypot(x - center, y - center);

        if (distance > cropRadius) {
          continue;
        }

        const index = ((y * CONFIG.logo.maskSize) + x) * 4;
        const alpha = imageData.data[index + 3];

        if (alpha < 110) {
          continue;
        }

        candidates.push({
          x,
          y,
          color: {
            r: imageData.data[index],
            g: imageData.data[index + 1],
            b: imageData.data[index + 2],
          },
        });
      }
    }

    if (candidates.length === 0) {
      throw new Error("Logo mask sampling returned no pixels.");
    }

    shuffleInPlace(candidates, 0x51f15e);

    const sampled = [];
    const scale = CONFIG.logo.displaySize / (cropRadius * 2);

    for (let index = 0; index < CONFIG.particleCount; index += 1) {
      const candidate = candidates[index % candidates.length];

      sampled.push({
        x: CONFIG.center.x + ((candidate.x - center) * scale),
        y: CONFIG.center.y + ((candidate.y - center) * scale),
        color: normalizeMaskColor(candidate.color),
      });
    }

    return sampled;
  }

  function drawStrikeArenaMarkMask(context, centerX, centerY, size) {
    const diamondSize = size * 0.19;
    const diamondOffset = size * 0.188;
    const arcRadius = size * 0.136;
    const arcWidth = size * 0.047;
    const innerDotRadius = size * 0.036;

    context.save();
    context.clearRect(0, 0, CONFIG.logo.maskSize, CONFIG.logo.maskSize);

    drawArcSegment(context, centerX, centerY - (size * 0.014), arcRadius, 222, 318, arcWidth, "#00f05e");
    drawArcSegment(context, centerX + (size * 0.014), centerY, arcRadius, -48, 48, arcWidth, "#00f05e");
    drawArcSegment(context, centerX, centerY + (size * 0.014), arcRadius, 42, 138, arcWidth, "#00f05e");
    drawArcSegment(context, centerX - (size * 0.014), centerY, arcRadius, 132, 228, arcWidth, "#00f05e");

    drawRoundedDiamond(context, centerX, centerY - diamondOffset, diamondSize, diamondSize, "#f8f9fb");
    drawRoundedDiamond(context, centerX + diamondOffset, centerY, diamondSize, diamondSize, "#f8f9fb");
    drawRoundedDiamond(context, centerX, centerY + diamondOffset, diamondSize, diamondSize, "#f8f9fb");
    drawRoundedDiamond(context, centerX - diamondOffset, centerY, diamondSize, diamondSize, "#f8f9fb");

    context.fillStyle = "#f8f9fb";
    context.beginPath();
    context.arc(centerX, centerY, innerDotRadius, 0, TAU);
    context.fill();
    context.restore();
  }

  function drawArcSegment(context, centerX, centerY, radius, startDegrees, endDegrees, width, color) {
    context.save();
    context.strokeStyle = color;
    context.lineWidth = width;
    context.lineCap = "round";
    context.beginPath();
    context.arc(centerX, centerY, radius, degreesToRadians(startDegrees), degreesToRadians(endDegrees));
    context.stroke();
    context.restore();
  }

  function drawRoundedDiamond(context, centerX, centerY, width, height, color) {
    const radius = Math.min(width, height) * 0.18;
    context.save();
    context.translate(centerX, centerY);
    context.rotate(Math.PI / 4);
    context.fillStyle = color;
    context.beginPath();
    context.roundRect(-(width * 0.5), -(height * 0.5), width, height, radius);
    context.fill();
    context.restore();
  }

  function normalizeMaskColor(color) {
    const luminance = ((color.r * 0.2126) + (color.g * 0.7152) + (color.b * 0.0722)) / 255;

    if (color.g > 140 && color.g > color.r && color.g > color.b) {
      return CONFIG.palette.green;
    }

    if (luminance > 0.75) {
      return CONFIG.palette.white;
    }

    return mixColor(CONFIG.palette.green, CONFIG.palette.white, 0.45);
  }

  function createParticles(logoTargets) {
    const particles = [];
    const columns = Math.ceil(Math.sqrt(CONFIG.particleCount * (CONFIG.width / CONFIG.height)));
    const rows = Math.ceil(CONFIG.particleCount / columns);

    for (let index = 0; index < CONFIG.particleCount; index += 1) {
      const column = index % columns;
      const row = Math.floor(index / columns);
      const rand0 = randomAt(index, 0.17);
      const rand1 = randomAt(index, 0.29);
      const rand2 = randomAt(index, 0.41);
      const rand3 = randomAt(index, 0.53);
      const rand4 = randomAt(index, 0.67);
      const rand5 = randomAt(index, 0.79);
      const rand6 = randomAt(index, 0.91);
      const rand7 = randomAt(index, 1.03);
      const rand8 = randomAt(index, 1.17);
      const rand9 = randomAt(index, 1.29);
      const logoTarget = logoTargets[(index * 17) % logoTargets.length];

      particles.push({
        baseX: (((column + 0.5) / columns) * CONFIG.width) + ((rand0 - 0.5) * 72),
        baseY: (((row + 0.5) / rows) * CONFIG.height) + ((rand1 - 0.5) * 72),
        group: index % CONFIG.flow.groups,
        depth: lerp(0.14, 1, rand2),
        phase: rand0 * TAU,
        phase2: rand1 * TAU,
        phase3: rand2 * TAU,
        phase4: rand3 * TAU,
        driftSpeedX: lerp(0.36, 1.08, rand3),
        driftSpeedY: lerp(0.42, 1.14, rand4),
        driftAmplitudeX: lerp(16, CONFIG.field.driftX, rand5),
        driftAmplitudeY: lerp(14, CONFIG.field.driftY, rand6),
        secondaryDriftX: lerp(8, 28, rand7),
        secondaryDriftY: lerp(8, 24, rand8),
        flowRadius: lerp(CONFIG.flow.radiusMin, CONFIG.flow.radiusMax, rand4),
        flowPulse: lerp(14, 62, rand5),
        ribbon: lerp(CONFIG.flow.ribbonMin, CONFIG.flow.ribbonMax, rand6),
        ribbonPhase: rand7 * TAU,
        flowBiasX: (rand8 - 0.5) * 150,
        flowBiasY: (rand9 - 0.5) * 96,
        logoX: logoTarget.x,
        logoY: logoTarget.y,
        logoColor: logoTarget.color,
        logoJitter: lerp(0.8, CONFIG.logo.jitter, rand0),
        size: lerp(1.8, 4.6, rand6),
        length: lerp(8, 20, rand7),
        alpha: lerp(0.34, 0.86, rand8),
        accentBias: rand9,
      });
    }

    return particles;
  }

  function createDustParticles() {
    const dust = [];

    for (let index = 0; index < CONFIG.dustCount; index += 1) {
      const rand0 = randomAt(index + 2000, 0.11);
      const rand1 = randomAt(index + 2000, 0.23);
      const rand2 = randomAt(index + 2000, 0.37);
      const rand3 = randomAt(index + 2000, 0.49);
      const rand4 = randomAt(index + 2000, 0.61);
      const rand5 = randomAt(index + 2000, 0.73);

      dust.push({
        baseX: rand0 * CONFIG.width,
        baseY: rand1 * CONFIG.height,
        amplitudeX: lerp(12, 40, rand2),
        amplitudeY: lerp(8, 28, rand3),
        speedX: lerp(0.12, 0.42, rand4),
        speedY: lerp(0.16, 0.54, rand5),
        phase: rand2 * TAU,
        phase2: rand3 * TAU,
        phase3: rand4 * TAU,
        angle: rand5 * TAU,
        length: lerp(1.5, 4.2, rand0),
        size: lerp(0.6, 1.8, rand1),
        alpha: lerp(0.06, 0.18, rand2),
      });
    }

    return dust;
  }

  function paletteColorForParticle(particle) {
    if (particle.accentBias > 0.93) {
      return mixColor(CONFIG.palette.white, CONFIG.palette.purple, 0.48);
    }

    if (particle.accentBias > 0.66) {
      return mixColor(CONFIG.palette.white, CONFIG.palette.green, 0.54);
    }

    return CONFIG.palette.white;
  }

  function readSceneStateFromUrl() {
    const params = new URLSearchParams(window.location.search);
    const progressValue = params.get("progress");

    return {
      progress: progressValue === null ? null : progressValue,
    };
  }

  function normalizeSceneState(stateInput) {
    if (stateInput.progress === null || stateInput.progress === undefined || stateInput.progress === "") {
      return { progress: null };
    }

    return {
      progress: clamp(Number.parseFloat(stateInput.progress), 0, 1),
    };
  }

  function getAutoProgress() {
    if (!state.loopStartAt) {
      return 0;
    }

    return normalizeCycleProgress((performance.now() - state.loopStartAt) / CONFIG.durationMs);
  }

  function createDrawingSurface(width, height) {
    if (typeof OffscreenCanvas === "function") {
      return new OffscreenCanvas(width, height);
    }

    const element = document.createElement("canvas");
    element.width = width;
    element.height = height;
    return element;
  }

  function shuffleInPlace(array, seed) {
    let value = seed >>> 0;

    for (let index = array.length - 1; index > 0; index -= 1) {
      value = ((value * 1664525) + 1013904223) >>> 0;
      const swapIndex = value % (index + 1);
      const current = array[index];
      array[index] = array[swapIndex];
      array[swapIndex] = current;
    }

    return array;
  }

  function randomAt(index, offset) {
    const value = Math.sin((index + 1) * 127.1 + (offset * 311.7)) * 43758.5453123;
    return value - Math.floor(value);
  }

  function mixPoint(from, to, amount) {
    return {
      x: lerp(from.x, to.x, amount),
      y: lerp(from.y, to.y, amount),
    };
  }

  function mixColor(from, to, amount) {
    return {
      r: Math.round(lerp(from.r, to.r, amount)),
      g: Math.round(lerp(from.g, to.g, amount)),
      b: Math.round(lerp(from.b, to.b, amount)),
    };
  }

  function toRgba(color) {
    return `rgb(${color.r}, ${color.g}, ${color.b})`;
  }

  function degreesToRadians(value) {
    return (value * Math.PI) / 180;
  }

  function normalizeCycleProgress(value) {
    const normalized = value % 1;
    return normalized < 0 ? normalized + 1 : normalized;
  }

  function wrap(value, min, max) {
    const range = max - min;

    if (range === 0) {
      return min;
    }

    let wrapped = (value - min) % range;
    if (wrapped < 0) {
      wrapped += range;
    }

    return wrapped + min;
  }

  function clamp(value, min, max) {
    if (Number.isNaN(value)) {
      return min;
    }

    return Math.min(Math.max(value, min), max);
  }

  function lerp(from, to, amount) {
    return from + ((to - from) * amount);
  }

  function smoothstep(edge0, edge1, value) {
    if (edge0 === edge1) {
      return value >= edge1 ? 1 : 0;
    }

    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - (2 * t));
  }
})();
