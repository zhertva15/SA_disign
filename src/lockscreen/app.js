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
    particleCount: 960,
    dustCount: 220,
    promptText: "Нажмите любую клавишу",
    center: { x: 960, y: 540 },
    palette: {
      white: { r: 248, g: 249, b: 251 },
      green: { r: 0, g: 240, b: 94 },
      purple: { r: 138, g: 60, b: 255 },
    },
    field: {
      driftX: 76,
      driftY: 56,
      parallax: 104,
    },
    flow: {
      groups: 6,
      radiusMin: 160,
      radiusMax: 430,
      ribbonMin: 22,
      ribbonMax: 82,
    },
    logo: {
      maskSize: 860,
      cropRadiusRatio: 0.39,
      pointStep: 2,
      displaySize: 450,
      jitter: 1.2,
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

  window.renderStrikeArenaLockscreenScene = renderStrikeArenaLockscreenScene;
  window.waitForStrikeArenaLockscreenAssets = waitForStrikeArenaLockscreenAssets;
  window.waitForStrikeArenaLockscreenReady = waitForStrikeArenaLockscreenAssets;

  const assetsReady = loadAssets();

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
    const logoCharge = smoothstep(0.58, 0.74, progress) * (1 - smoothstep(0.84, 0.95, progress));
    const promptOpacity = 0.46 + (((Math.sin(progress * TAU * 2.15) + 1) * 0.5) * 0.16);

    ctx.clearRect(0, 0, CONFIG.width, CONFIG.height);
    drawBackground(progress, logoCharge);
    drawDust(progress, logoCharge);
    drawParticleField(progress);
    drawLogoBloom(progress, logoCharge);

    prompt.style.opacity = `${promptOpacity.toFixed(3)}`;
    root.dataset.scene = "ready";
    root.dataset.version = "v2";
  }

  function drawBackground(progress, logoCharge) {
    const baseGradient = ctx.createLinearGradient(0, 0, CONFIG.width, CONFIG.height);
    baseGradient.addColorStop(0, "#040506");
    baseGradient.addColorStop(0.54, "#090d11");
    baseGradient.addColorStop(1, "#150f1f");

    ctx.fillStyle = baseGradient;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    const sweep = Math.sin(progress * TAU);
    const greenGlow = ctx.createRadialGradient(
      CONFIG.width * (0.16 + (sweep * 0.022)),
      CONFIG.height * (0.2 - (sweep * 0.025)),
      0,
      CONFIG.width * 0.16,
      CONFIG.height * 0.2,
      560,
    );
    greenGlow.addColorStop(0, "rgba(0, 240, 94, 0.28)");
    greenGlow.addColorStop(0.42, "rgba(0, 240, 94, 0.12)");
    greenGlow.addColorStop(1, "rgba(0, 240, 94, 0)");
    ctx.fillStyle = greenGlow;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    const purpleGlow = ctx.createRadialGradient(
      CONFIG.width * (0.8 - (sweep * 0.028)),
      CONFIG.height * (0.2 + (sweep * 0.024)),
      0,
      CONFIG.width * 0.8,
      CONFIG.height * 0.2,
      520,
    );
    purpleGlow.addColorStop(0, "rgba(138, 60, 255, 0.22)");
    purpleGlow.addColorStop(0.44, "rgba(138, 60, 255, 0.1)");
    purpleGlow.addColorStop(1, "rgba(138, 60, 255, 0)");
    ctx.fillStyle = purpleGlow;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    const centralBloom = ctx.createRadialGradient(
      CONFIG.center.x,
      CONFIG.center.y,
      0,
      CONFIG.center.x,
      CONFIG.center.y,
      620,
    );
    centralBloom.addColorStop(0, `rgba(255, 255, 255, ${(0.03 + (logoCharge * 0.07)).toFixed(3)})`);
    centralBloom.addColorStop(0.2, `rgba(0, 240, 94, ${(0.05 + (logoCharge * 0.18)).toFixed(3)})`);
    centralBloom.addColorStop(0.48, `rgba(138, 60, 255, ${(0.02 + (logoCharge * 0.08)).toFixed(3)})`);
    centralBloom.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = centralBloom;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    ctx.save();
    ctx.globalAlpha = 0.08;
    ctx.strokeStyle = "rgba(255, 255, 255, 0.15)";
    ctx.lineWidth = 1;

    for (let x = 96; x < CONFIG.width; x += 96) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CONFIG.height * 0.72);
      ctx.stroke();
    }

    for (let y = 96; y < CONFIG.height * 0.78; y += 96) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CONFIG.width, y);
      ctx.stroke();
    }

    ctx.restore();

    const vignette = ctx.createRadialGradient(
      CONFIG.center.x,
      CONFIG.center.y,
      480,
      CONFIG.center.x,
      CONFIG.center.y,
      1180,
    );
    vignette.addColorStop(0, "rgba(0, 0, 0, 0)");
    vignette.addColorStop(1, "rgba(0, 0, 0, 0.48)");
    ctx.fillStyle = vignette;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);
  }

  function drawDust(progress, logoCharge) {
    ctx.save();
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "screen";

    for (const particle of state.dust) {
      const driftX = Math.sin((progress * TAU * particle.speedX) + particle.phase) * particle.amplitudeX;
      const driftY = Math.cos((progress * TAU * particle.speedY) + particle.phase2) * particle.amplitudeY;
      const x = wrap(particle.baseX + driftX, -24, CONFIG.width + 24);
      const y = wrap(particle.baseY + driftY, -24, CONFIG.height + 24);
      const angle = particle.angle + (Math.sin((progress * TAU) + particle.phase3) * 0.32);
      const length = particle.length;
      const alpha = clamp(particle.alpha + (logoCharge * 0.04), 0.03, 0.28);
      const tint = particle.tint > 0.9
        ? "rgba(138, 60, 255, 1)"
        : particle.tint > 0.52
          ? "rgba(0, 240, 94, 1)"
          : "rgba(248, 249, 251, 1)";

      ctx.strokeStyle = tint;
      ctx.lineWidth = particle.size;
      ctx.globalAlpha = alpha;
      ctx.beginPath();
      ctx.moveTo(x - (Math.cos(angle) * length * 0.5), y - (Math.sin(angle) * length * 0.5));
      ctx.lineTo(x + (Math.cos(angle) * length * 0.5), y + (Math.sin(angle) * length * 0.5));
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawParticleField(progress) {
    const orientationDelta = 0.0014;
    const particleStates = state.particles.map((particle) => {
      const current = computeParticleState(particle, progress);
      const next = computeParticleState(particle, normalizeCycleProgress(progress + orientationDelta));
      const motionAngle = Math.atan2(next.y - current.y, next.x - current.x);

      return {
        current,
        angle: lerpAngle(motionAngle, current.logoAngle, current.logoAngleMix),
      };
    });

    ctx.save();
    ctx.lineCap = "round";
    ctx.globalCompositeOperation = "screen";

    for (const item of particleStates) {
      const { current, angle } = item;
      ctx.strokeStyle = current.haloColor;
      ctx.lineWidth = current.size + current.haloWidth;
      ctx.globalAlpha = current.haloAlpha;
      ctx.beginPath();
      ctx.moveTo(
        current.x - (Math.cos(angle) * current.length * 0.54),
        current.y - (Math.sin(angle) * current.length * 0.54),
      );
      ctx.lineTo(
        current.x + (Math.cos(angle) * current.length * 0.54),
        current.y + (Math.sin(angle) * current.length * 0.54),
      );
      ctx.stroke();
    }

    ctx.restore();

    ctx.save();
    ctx.lineCap = "round";

    for (const item of particleStates) {
      const { current, angle } = item;

      ctx.shadowBlur = 0;
      ctx.strokeStyle = current.color;
      ctx.lineWidth = current.size;
      ctx.globalAlpha = current.alpha;
      ctx.beginPath();
      ctx.moveTo(
        current.x - (Math.cos(angle) * current.length * 0.5),
        current.y - (Math.sin(angle) * current.length * 0.5),
      );
      ctx.lineTo(
        current.x + (Math.cos(angle) * current.length * 0.5),
        current.y + (Math.sin(angle) * current.length * 0.5),
      );
      ctx.stroke();

      ctx.strokeStyle = current.hotColor;
      ctx.lineWidth = Math.max(1.1, current.size * 0.48);
      ctx.globalAlpha = current.hotAlpha;
      ctx.beginPath();
      ctx.moveTo(
        current.x - (Math.cos(angle) * current.length * 0.36),
        current.y - (Math.sin(angle) * current.length * 0.36),
      );
      ctx.lineTo(
        current.x + (Math.cos(angle) * current.length * 0.36),
        current.y + (Math.sin(angle) * current.length * 0.36),
      );
      ctx.stroke();
    }

    ctx.restore();
  }

  function drawLogoBloom(progress, logoCharge) {
    if (logoCharge <= 0.001) {
      return;
    }

    const bloom = ctx.createRadialGradient(
      CONFIG.center.x,
      CONFIG.center.y,
      0,
      CONFIG.center.x,
      CONFIG.center.y,
      280,
    );
    bloom.addColorStop(0, `rgba(255, 255, 255, ${(logoCharge * 0.12).toFixed(3)})`);
    bloom.addColorStop(0.28, `rgba(0, 240, 94, ${(logoCharge * 0.12).toFixed(3)})`);
    bloom.addColorStop(0.6, `rgba(138, 60, 255, ${(logoCharge * 0.05).toFixed(3)})`);
    bloom.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = bloom;
    ctx.fillRect(0, 0, CONFIG.width, CONFIG.height);

    ctx.save();
    ctx.globalCompositeOperation = "screen";
    ctx.globalAlpha = 0.018 + (logoCharge * 0.032);
    drawStrikeArenaMarkMask(ctx, CONFIG.center.x, CONFIG.center.y, 252);
    ctx.restore();
  }

  function computeParticleState(particle, progress) {
    const streamMix = smoothstep(0.24, 0.46, progress);
    const orbitMix = smoothstep(0.36, 0.6, progress) * (1 - (smoothstep(0.78, 0.92, progress) * 0.28));
    const logoMix = smoothstep(0.56, 0.7, progress) * (1 - smoothstep(0.84, 0.94, progress));
    const settleMix = smoothstep(0.64, 0.76, progress) * (1 - smoothstep(0.84, 0.94, progress));
    const releaseMix = smoothstep(0.88, 1, progress);

    const fieldPosition = computeFieldPosition(particle, progress);
    const flowPosition = computeFlowPosition(particle, progress);
    const logoPosition = computeLogoPosition(particle, progress);

    const streamPosition = mixPoint(fieldPosition, flowPosition, streamMix);
    const orbitPosition = mixPoint(streamPosition, flowPosition, orbitMix);
    const pulledToLogo = mixPoint(orbitPosition, logoPosition, logoMix);
    const settledToLogo = mixPoint(pulledToLogo, logoPosition, settleMix * 0.48);
    const finalPosition = mixPoint(settledToLogo, fieldPosition, releaseMix);

    const activeColor = mixColor(paletteColorForParticle(particle), particle.logoColor, logoMix * 0.98);
    const glowColor = mixColor(activeColor, CONFIG.palette.white, 0.36 + (logoMix * 0.34));
    const hotColor = mixColor(activeColor, CONFIG.palette.white, 0.78);
    const size = particle.size * lerp(1.02 + (streamMix * 0.08), 0.72, settleMix);
    const length = particle.length * (1 - (settleMix * 0.78)) * (1 - (releaseMix * 0.08));
    const alpha = clamp(
      particle.alpha + (streamMix * 0.12) + (logoMix * 0.26) - (releaseMix * 0.06),
      0.24,
      1,
    );
    const haloAlpha = clamp(alpha * (0.24 + (particle.energy * 0.16) + (logoMix * 0.14)), 0.1, 0.78);
    const hotAlpha = clamp(alpha * (0.18 + (particle.energy * 0.14) + (logoMix * 0.18)), 0.08, 0.48);

    return {
      x: finalPosition.x,
      y: finalPosition.y,
      size,
      length,
      alpha,
      haloAlpha,
      hotAlpha,
      haloWidth: 2.8 + (particle.energy * 1.2) + (logoMix * 0.6),
      color: toRgba(activeColor),
      haloColor: toRgba(glowColor),
      hotColor: toRgba(hotColor),
      logoAngle: particle.logoAngle,
      logoAngleMix: smoothstep(0.62, 0.76, progress) * (1 - smoothstep(0.86, 0.94, progress)),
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
      x: wrap(particle.baseX + driftX + parallax, -90, CONFIG.width + 90),
      y: wrap(particle.baseY + driftY - (parallax * 0.18), -90, CONFIG.height + 90),
    };
  }

  function computeFlowPosition(particle, progress) {
    const time = progress * TAU;
    const groupOffset = (particle.group / CONFIG.flow.groups) * TAU;
    const orbitAngle =
      groupOffset +
      (progress * TAU * 0.7) +
      (Math.sin((time * 0.92) + particle.phase) * 0.42) +
      (Math.cos((time * 1.28) + particle.phase3) * 0.16);
    const radius =
      particle.flowRadius +
      (Math.sin((time * 2.18) + particle.phase2) * particle.flowPulse) +
      (Math.cos((time * 1.54) + particle.phase4) * 22);
    const ribbon =
      Math.sin((time * 1.72) + particle.ribbonPhase) * particle.ribbon +
      Math.cos((time * 2.86) + particle.phase2) * (particle.ribbon * 0.22);
    const spiralLift = Math.sin((time * 1.08) + particle.phase4) * particle.spiral;

    return {
      x:
        CONFIG.center.x +
        (Math.cos(orbitAngle) * radius * (1.02 + (particle.depth * 0.4))) +
        ribbon +
        particle.flowBiasX,
      y:
        CONFIG.center.y +
        (Math.sin(orbitAngle) * radius * (0.58 + (particle.depth * 0.22))) +
        (ribbon * 0.22) +
        particle.flowBiasY +
        spiralLift,
    };
  }

  function computeLogoPosition(particle, progress) {
    const time = progress * TAU;
    const settle = smoothstep(0.68, 0.8, progress);
    const jitter = (1 - settle) * particle.logoJitter;

    return {
      x: particle.logoX + (Math.sin((time * 2.8) + particle.phase3) * jitter),
      y: particle.logoY + (Math.cos((time * 2.36) + particle.phase4) * jitter),
    };
  }

  function sampleLogoTargets() {
    const maskCanvas = createDrawingSurface(CONFIG.logo.maskSize, CONFIG.logo.maskSize);
    const maskContext = maskCanvas.getContext("2d", { willReadFrequently: true });

    if (!maskContext) {
      throw new Error("Unable to create mask context.");
    }

    const center = CONFIG.logo.maskSize * 0.5;
    const cropRadius = CONFIG.logo.maskSize * CONFIG.logo.cropRadiusRatio;

    maskContext.clearRect(0, 0, CONFIG.logo.maskSize, CONFIG.logo.maskSize);
    drawStrikeArenaMarkMask(maskContext, center, center, CONFIG.logo.maskSize * 0.72);

    const imageData = maskContext.getImageData(0, 0, CONFIG.logo.maskSize, CONFIG.logo.maskSize);
    const candidates = [];

    for (let y = 0; y < CONFIG.logo.maskSize; y += CONFIG.logo.pointStep) {
      for (let x = 0; x < CONFIG.logo.maskSize; x += CONFIG.logo.pointStep) {
        if (Math.hypot(x - center, y - center) > cropRadius) {
          continue;
        }

        const index = ((y * CONFIG.logo.maskSize) + x) * 4;
        const alpha = imageData.data[index + 3];

        if (alpha < 84) {
          continue;
        }

        const color = {
          r: imageData.data[index],
          g: imageData.data[index + 1],
          b: imageData.data[index + 2],
        };

        candidates.push({
          x,
          y,
          color,
          angle: resolveLogoTargetAngle(x, y, color, center),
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
        angle: candidate.angle,
      });
    }

    return sampled;
  }

  function resolveLogoTargetAngle(x, y, color, center) {
    const dx = x - center;
    const dy = y - center;
    const polar = Math.atan2(dy, dx);
    const isGreen = color.g > 140 && color.g > color.r && color.g > color.b;

    if (isGreen) {
      return polar + (Math.PI * 0.5);
    }

    if (Math.abs(dy) > Math.abs(dx)) {
      return dy < 0 ? -(Math.PI * 0.5) : Math.PI * 0.5;
    }

    return dx < 0 ? Math.PI : 0;
  }

  function drawStrikeArenaMarkMask(context, centerX, centerY, size) {
    const petalWidth = size * 0.22;
    const petalHeight = size * 0.29;
    const petalOffset = size * 0.2;
    const crescentOuter = size * 0.154;
    const crescentInner = size * 0.108;
    const crescentShift = size * 0.018;
    const innerDotRadius = size * 0.034;

    context.save();

    drawCrescent(context, centerX, centerY - crescentShift, crescentOuter, crescentInner, 222, 318, "#00f05e");
    drawCrescent(context, centerX + crescentShift, centerY, crescentOuter, crescentInner, -48, 48, "#00f05e");
    drawCrescent(context, centerX, centerY + crescentShift, crescentOuter, crescentInner, 42, 138, "#00f05e");
    drawCrescent(context, centerX - crescentShift, centerY, crescentOuter, crescentInner, 132, 228, "#00f05e");

    drawPetal(context, centerX, centerY - petalOffset, petalWidth * 0.94, petalHeight, -Math.PI / 2, "#f8f9fb");
    drawPetal(context, centerX + petalOffset, centerY, petalWidth, petalHeight * 0.96, 0, "#f8f9fb");
    drawPetal(context, centerX, centerY + petalOffset, petalWidth * 0.94, petalHeight, Math.PI / 2, "#f8f9fb");
    drawPetal(context, centerX - petalOffset, centerY, petalWidth, petalHeight * 0.96, Math.PI, "#f8f9fb");

    context.fillStyle = "#f8f9fb";
    context.beginPath();
    context.arc(centerX, centerY, innerDotRadius, 0, TAU);
    context.fill();

    context.restore();
  }

  function drawPetal(context, centerX, centerY, width, height, rotation, color) {
    context.save();
    context.translate(centerX, centerY);
    context.rotate(rotation);
    context.fillStyle = color;
    context.beginPath();
    context.moveTo(-(width * 0.56), 0);
    context.bezierCurveTo(
      -(width * 0.3), -(height * 0.54),
      width * 0.02, -(height * 0.62),
      width * 0.36, -(height * 0.14),
    );
    context.quadraticCurveTo(width * 0.5, 0, width * 0.36, height * 0.14);
    context.bezierCurveTo(
      width * 0.02, height * 0.62,
      -(width * 0.3), height * 0.54,
      -(width * 0.56), 0,
    );
    context.closePath();
    context.fill();
    context.restore();
  }

  function drawCrescent(context, centerX, centerY, outerRadius, innerRadius, startDegrees, endDegrees, color) {
    context.save();
    context.fillStyle = color;
    context.beginPath();
    context.arc(centerX, centerY, outerRadius, degreesToRadians(startDegrees), degreesToRadians(endDegrees));
    context.arc(centerX, centerY, innerRadius, degreesToRadians(endDegrees), degreesToRadians(startDegrees), true);
    context.closePath();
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
      const logoTarget = logoTargets[(index * 19) % logoTargets.length];

      particles.push({
        baseX: (((column + 0.5) / columns) * CONFIG.width) + ((rand0 - 0.5) * 70),
        baseY: (((row + 0.5) / rows) * CONFIG.height) + ((rand1 - 0.5) * 70),
        group: index % CONFIG.flow.groups,
        depth: lerp(0.14, 1, rand2),
        phase: rand0 * TAU,
        phase2: rand1 * TAU,
        phase3: rand2 * TAU,
        phase4: rand3 * TAU,
        driftSpeedX: lerp(0.34, 1.06, rand3),
        driftSpeedY: lerp(0.4, 1.16, rand4),
        driftAmplitudeX: lerp(18, CONFIG.field.driftX, rand5),
        driftAmplitudeY: lerp(16, CONFIG.field.driftY, rand6),
        secondaryDriftX: lerp(10, 30, rand7),
        secondaryDriftY: lerp(8, 26, rand8),
        flowRadius: lerp(CONFIG.flow.radiusMin, CONFIG.flow.radiusMax, rand4),
        flowPulse: lerp(14, 66, rand5),
        ribbon: lerp(CONFIG.flow.ribbonMin, CONFIG.flow.ribbonMax, rand6),
        ribbonPhase: rand7 * TAU,
        spiral: lerp(8, 34, rand8),
        flowBiasX: (rand8 - 0.5) * 160,
        flowBiasY: (rand9 - 0.5) * 96,
        logoX: logoTarget.x,
        logoY: logoTarget.y,
        logoColor: logoTarget.color,
        logoAngle: logoTarget.angle,
        logoJitter: lerp(0.6, CONFIG.logo.jitter, rand0),
        size: lerp(1.9, 4.9, rand6),
        length: lerp(7.5, 18, rand7),
        alpha: lerp(0.42, 0.92, rand8),
        accentBias: rand9,
        energy: lerp(0.18, 1, rand5),
      });
    }

    return particles;
  }

  function createDustParticles() {
    const dust = [];

    for (let index = 0; index < CONFIG.dustCount; index += 1) {
      const rand0 = randomAt(index + 3000, 0.11);
      const rand1 = randomAt(index + 3000, 0.23);
      const rand2 = randomAt(index + 3000, 0.37);
      const rand3 = randomAt(index + 3000, 0.49);
      const rand4 = randomAt(index + 3000, 0.61);
      const rand5 = randomAt(index + 3000, 0.73);

      dust.push({
        baseX: rand0 * CONFIG.width,
        baseY: rand1 * CONFIG.height,
        amplitudeX: lerp(12, 42, rand2),
        amplitudeY: lerp(8, 30, rand3),
        speedX: lerp(0.12, 0.44, rand4),
        speedY: lerp(0.16, 0.56, rand5),
        phase: rand2 * TAU,
        phase2: rand3 * TAU,
        phase3: rand4 * TAU,
        angle: rand5 * TAU,
        length: lerp(1.4, 4.4, rand0),
        size: lerp(0.6, 1.9, rand1),
        alpha: lerp(0.04, 0.18, rand2),
        tint: rand4,
      });
    }

    return dust;
  }

  function paletteColorForParticle(particle) {
    if (particle.accentBias > 0.94) {
      return mixColor(CONFIG.palette.green, CONFIG.palette.purple, 0.72);
    }

    if (particle.accentBias > 0.62) {
      return mixColor(CONFIG.palette.white, CONFIG.palette.green, 0.72);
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

  function lerpAngle(from, to, amount) {
    return from + (shortestAngleDelta(from, to) * amount);
  }

  function shortestAngleDelta(from, to) {
    return Math.atan2(Math.sin(to - from), Math.cos(to - from));
  }

  function smoothstep(edge0, edge1, value) {
    if (edge0 === edge1) {
      return value >= edge1 ? 1 : 0;
    }

    const t = clamp((value - edge0) / (edge1 - edge0), 0, 1);
    return t * t * (3 - (2 * t));
  }
})();
