import { spawn } from "node:child_process";
import { createReadStream } from "node:fs";
import {
  access,
  copyFile,
  link,
  mkdir,
  readdir,
  rm,
  stat,
} from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const slidesDir = path.join(rootDir, "output", "slides");
const videosDir = path.join(rootDir, "output", "videos");
const buildDir = path.join(rootDir, "output", ".video-build");
const ffmpegExecutable = process.env.FFMPEG_BIN || "ffmpeg";
const chromeExecutable = resolveChromeExecutable();
const exportMode = process.env.EXPORT_MODE === "motion-only" ? "motion-only" : "all";

const renderConfig = {
  fps: 25,
  holdSeconds: 6,
  transitionSeconds: 5,
  motionSeconds: 20,
  crf: 18,
  preset: "medium",
  width: 1920,
  height: 1080,
};

const loops = [
  {
    name: "weekday-loop",
    slides: ["weekday-day", "weekday-evening", "weekday-day"],
  },
  {
    name: "weekend-loop",
    slides: ["weekend-day", "weekend-evening", "weekend-day"],
  },
];

const motionLoops = [
  {
    name: "weekday-rooms-neon",
    slide: "weekday-rooms",
    variant: "neon",
  },
  {
    name: "weekend-rooms-neon",
    slide: "weekend-rooms",
    variant: "neon",
  },
];

const holdFrames = renderConfig.fps * renderConfig.holdSeconds;
const transitionFrames = renderConfig.fps * renderConfig.transitionSeconds;
const motionFrames = renderConfig.fps * renderConfig.motionSeconds;
const activeLoops = exportMode === "motion-only" ? [] : loops;
const activeMotionLoops = motionLoops;

await assertFfmpegAvailable();
await assertSlidesAvailable();
await access(chromeExecutable);

if (exportMode !== "motion-only") {
  await rm(videosDir, { recursive: true, force: true });
}
await rm(buildDir, { recursive: true, force: true });
await mkdir(videosDir, { recursive: true });
await mkdir(buildDir, { recursive: true });

const server = createStaticServer(rootDir);
const port = await listenServer(server);
const browser = await chromium.launch({
  headless: true,
  executablePath: chromeExecutable,
  args: [
    "--disable-gpu",
    "--hide-scrollbars",
    "--no-first-run",
    "--no-default-browser-check",
    "--disable-extensions",
  ],
});

let exitCode = 0;

try {
  const page = await browser.newPage({
    viewport: { width: renderConfig.width, height: renderConfig.height },
    deviceScaleFactor: 1,
  });

  const baseUrl = `http://127.0.0.1:${port}/src/index.html`;
  await page.goto(baseUrl, { waitUntil: "load" });
  await page.waitForFunction(() => typeof window.renderStrikeArenaScene === "function");
  await page.evaluate(async () => {
    await window.waitForStrikeArenaData?.();
    await document.fonts.ready;
    await window.renderStrikeArenaScene({ scene: "slide", slide: "weekday-day" });
    await window.waitForStrikeArenaAssets?.();
  });

  const transitions = uniqueTransitions(activeLoops);

  for (const transition of transitions) {
    console.log(`Rendering transition ${transition.from} -> ${transition.to}...`);
    await renderTransitionFrames(page, transition, baseUrl);
  }

  for (const motionLoop of activeMotionLoops) {
    console.log(`Rendering motion frames for ${motionLoop.name}...`);
    await renderMotionFrames(page, motionLoop, baseUrl);
  }

  await page.close();

  for (const loop of activeLoops) {
    console.log(`Assembling ${loop.name}.mp4...`);
    const framesDir = await buildLoopFrames(loop);
    const outputPath = path.join(videosDir, `${loop.name}.mp4`);
    await encodeVideoFromFrames(framesDir, outputPath);
    console.log(`Rendered ${loop.name}.mp4`);
  }

  for (const motionLoop of activeMotionLoops) {
    console.log(`Assembling ${motionLoop.name}.mp4...`);
    const outputPath = path.join(videosDir, `${motionLoop.name}.mp4`);
    await encodeVideoFromFrames(motionDir(motionLoop.name), outputPath);
    console.log(`Rendered ${motionLoop.name}.mp4`);
  }

  console.log(`Exported videos to ${videosDir}`);
} catch (error) {
  exitCode = 1;
  console.error(error);
} finally {
  await Promise.allSettled([
    withTimeout(browser.close(), 1500),
    closeServer(server, 1500),
  ]);

  await rm(buildDir, { recursive: true, force: true });
}

process.exit(exitCode);

function uniqueTransitions(loopConfig) {
  const seen = new Set();
  const items = [];

  for (const loop of loopConfig) {
    for (let index = 0; index < loop.slides.length - 1; index += 1) {
      const from = loop.slides[index];
      const to = loop.slides[index + 1];
      const key = transitionKey(from, to);

      if (!seen.has(key)) {
        seen.add(key);
        items.push({ from, to, key });
      }
    }
  }

  return items;
}

async function renderTransitionFrames(page, transition, baseUrl) {
  const outputDir = transitionDir(transition.key);
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  await page.goto(baseUrl, { waitUntil: "load" });
  await page.waitForFunction(() => typeof window.renderStrikeArenaScene === "function");

  for (let frameIndex = 0; frameIndex < transitionFrames; frameIndex += 1) {
    const progress = transitionFrames === 1 ? 1 : frameIndex / (transitionFrames - 1);

    await page.evaluate(async (sceneState) => {
      await window.waitForStrikeArenaData?.();
      await window.renderStrikeArenaScene(sceneState);
      await document.fonts.ready;
      await window.waitForStrikeArenaAssets?.();
    }, {
      scene: "transition",
      from: transition.from,
      to: transition.to,
      progress,
    });

    await page.waitForTimeout(16);

    await page.screenshot({
      path: path.join(outputDir, frameName(frameIndex)),
      omitBackground: false,
      timeout: 0,
    });
  }
}

async function renderMotionFrames(page, motionLoop, baseUrl) {
  const outputDir = motionDir(motionLoop.name);
  await rm(outputDir, { recursive: true, force: true });
  await mkdir(outputDir, { recursive: true });

  await page.goto(baseUrl, { waitUntil: "load" });
  await page.waitForFunction(() => typeof window.renderStrikeArenaScene === "function");

  for (let frameIndex = 0; frameIndex < motionFrames; frameIndex += 1) {
    const progress = motionFrames === 0 ? 0 : frameIndex / motionFrames;

    await page.evaluate(async (sceneState) => {
      await window.waitForStrikeArenaData?.();
      await window.renderStrikeArenaScene(sceneState);
      await document.fonts.ready;
      await window.waitForStrikeArenaAssets?.();
    }, {
      scene: "slide",
      slide: motionLoop.slide,
      motionVariant: motionLoop.variant,
      motionProgress: progress,
    });

    await page.waitForTimeout(16);

    await page.screenshot({
      path: path.join(outputDir, frameName(frameIndex)),
      omitBackground: false,
      timeout: 0,
    });
  }
}

async function buildLoopFrames(loop) {
  const framesDir = path.join(buildDir, "frames", loop.name);
  await rm(framesDir, { recursive: true, force: true });
  await mkdir(framesDir, { recursive: true });

  let frameIndex = 0;

  frameIndex = await appendStillFrames(framesDir, slidePath(loop.slides[0]), holdFrames, frameIndex);
  frameIndex = await appendTransitionFrames(
    framesDir,
    transitionDir(transitionKey(loop.slides[0], loop.slides[1])),
    frameIndex,
  );
  frameIndex = await appendStillFrames(framesDir, slidePath(loop.slides[1]), holdFrames, frameIndex);
  frameIndex = await appendTransitionFrames(
    framesDir,
    transitionDir(transitionKey(loop.slides[1], loop.slides[2])),
    frameIndex,
  );
  await appendStillFrames(framesDir, slidePath(loop.slides[2]), holdFrames, frameIndex);

  return framesDir;
}

async function appendStillFrames(framesDir, sourcePath, count, startIndex) {
  for (let offset = 0; offset < count; offset += 1) {
    await linkOrCopy(sourcePath, path.join(framesDir, frameName(startIndex + offset)));
  }

  return startIndex + count;
}

async function appendTransitionFrames(framesDir, sourceDir, startIndex) {
  const files = (await readdir(sourceDir))
    .filter((item) => item.endsWith(".png"))
    .sort();

  for (const [offset, file] of files.entries()) {
    await linkOrCopy(
      path.join(sourceDir, file),
      path.join(framesDir, frameName(startIndex + offset)),
    );
  }

  return startIndex + files.length;
}

async function encodeVideoFromFrames(framesDir, outputPath) {
  const totalFrames = (await readdir(framesDir)).filter((item) => item.endsWith(".png")).length;

  const args = [
    "-y",
    "-hide_banner",
    "-loglevel",
    "error",
    "-framerate",
    String(renderConfig.fps),
    "-start_number",
    "0",
    "-i",
    path.join(framesDir, "frame-%04d.png"),
    "-frames:v",
    String(totalFrames),
    "-an",
    "-c:v",
    "libx264",
    "-preset",
    renderConfig.preset,
    "-crf",
    String(renderConfig.crf),
    "-profile:v",
    "high",
    "-level:v",
    "4.1",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    outputPath,
  ];

  await runCommand(ffmpegExecutable, args, `Failed to encode ${path.basename(outputPath)}`);
}

async function linkOrCopy(sourcePath, destinationPath) {
  try {
    await link(sourcePath, destinationPath);
  } catch (error) {
    await copyFile(sourcePath, destinationPath);
  }
}

function slidePath(slideId) {
  return path.join(slidesDir, `${slideId}.png`);
}

function transitionDir(key) {
  return path.join(buildDir, "transitions", key);
}

function motionDir(name) {
  return path.join(buildDir, "motions", name);
}

function transitionKey(from, to) {
  return `${from}--${to}`;
}

function frameName(index) {
  return `frame-${String(index).padStart(4, "0")}.png`;
}

async function assertFfmpegAvailable() {
  try {
    await runCommand(ffmpegExecutable, ["-version"]);
  } catch (error) {
    throw new Error(
      [
        `ffmpeg is required to build videos, but "${ffmpegExecutable}" is not available.`,
        "Install ffmpeg or set FFMPEG_BIN to the executable path.",
      ].join(" "),
      { cause: error },
    );
  }
}

async function assertSlidesAvailable() {
  const requiredSlides = new Set([
    ...activeLoops.flatMap((loop) => loop.slides),
    ...activeMotionLoops.map((loop) => loop.slide),
  ]);
  const missingSlides = [];

  for (const slide of requiredSlides) {
    try {
      await access(slidePath(slide));
    } catch {
      missingSlides.push(slide);
    }
  }

  if (missingSlides.length > 0) {
    throw new Error(
      `Missing source slides: ${missingSlides.join(", ")}. Run \`npm run export:slides\` first.`,
    );
  }
}

function resolveChromeExecutable() {
  if (process.env.CHROME_BIN) {
    return process.env.CHROME_BIN;
  }

  if (process.platform === "win32") {
    return "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
  }

  if (process.platform === "darwin") {
    return "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";
  }

  return "/usr/bin/google-chrome";
}

function createStaticServer(baseDir) {
  return http.createServer(async (req, res) => {
    try {
      const requestUrl = new URL(req.url || "/", "http://127.0.0.1");
      let pathname = decodeURIComponent(requestUrl.pathname);

      if (pathname === "/") {
        pathname = "/src/index.html";
      }

      const filePath = path.normalize(path.join(baseDir, pathname));

      if (!filePath.startsWith(baseDir)) {
        res.writeHead(403);
        res.end("Forbidden");
        return;
      }

      const fileStat = await stat(filePath);

      if (fileStat.isDirectory()) {
        res.writeHead(403);
        res.end("Directory access is forbidden");
        return;
      }

      res.writeHead(200, { "Content-Type": contentType(filePath) });
      createReadStream(filePath).pipe(res);
    } catch {
      res.writeHead(404);
      res.end("Not found");
    }
  });
}

function listenServer(serverInstance) {
  return new Promise((resolve) => {
    serverInstance.listen(0, "127.0.0.1", () => {
      const address = serverInstance.address();
      resolve(typeof address === "object" && address ? address.port : 4173);
    });
  });
}

function contentType(filePath) {
  const extension = path.extname(filePath).toLowerCase();

  switch (extension) {
    case ".html":
      return "text/html; charset=utf-8";
    case ".js":
      return "application/javascript; charset=utf-8";
    case ".css":
      return "text/css; charset=utf-8";
    case ".png":
      return "image/png";
    case ".jpg":
    case ".jpeg":
      return "image/jpeg";
    case ".svg":
      return "image/svg+xml; charset=utf-8";
    case ".otf":
      return "font/otf";
    case ".ttf":
      return "font/ttf";
    default:
      return "application/octet-stream";
  }
}

function withTimeout(promise, timeoutMs) {
  return Promise.race([
    promise,
    new Promise((resolve) => {
      const timer = setTimeout(resolve, timeoutMs);
      timer.unref?.();
    }),
  ]);
}

function closeServer(serverInstance, timeoutMs) {
  return new Promise((resolve) => {
    let settled = false;

    const finish = () => {
      if (!settled) {
        settled = true;
        resolve();
      }
    };

    serverInstance.close(finish);
    serverInstance.closeAllConnections?.();

    const timer = setTimeout(finish, timeoutMs);
    timer.unref?.();
  });
}

function runCommand(command, args, errorMessage) {
  return new Promise((resolve, reject) => {
    const child = spawn(command, args, {
      cwd: rootDir,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stderr = "";
    let spawnError;

    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("error", (error) => {
      spawnError = error;
    });

    child.on("close", (code) => {
      if (code === 0 && !spawnError) {
        resolve();
        return;
      }

      reject(
        new Error(
          [errorMessage, stderr.trim()].filter(Boolean).join("\n"),
          { cause: spawnError },
        ),
      );
    });
  });
}
