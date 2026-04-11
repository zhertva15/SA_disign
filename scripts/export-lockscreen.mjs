import { spawn } from "node:child_process";
import { access, copyFile, mkdir, readdir, rm } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath, pathToFileURL } from "node:url";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const version = "v2";
const outputRootDir = path.join(rootDir, "output", "lockscreen");
const outputDir = path.join(outputRootDir, version);
const videosDir = path.join(rootDir, "output", "videos");
const buildDir = path.join(rootDir, "output", ".lockscreen-build");
const ffmpegExecutable = process.env.FFMPEG_BIN || "ffmpeg";
const chromeExecutable =
  process.env.CHROME_BIN ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const renderConfig = {
  fps: 25,
  durationSeconds: 12,
  crf: 18,
  preset: "medium",
  width: 1920,
  height: 1080,
  posterProgress: 0.74,
  frameCount: 25 * 12,
};

await assertFfmpegAvailable();
await access(chromeExecutable);

await rm(outputDir, { recursive: true, force: true });
await rm(buildDir, { recursive: true, force: true });
await mkdir(outputRootDir, { recursive: true });
await mkdir(outputDir, { recursive: true });
await mkdir(videosDir, { recursive: true });
await mkdir(buildDir, { recursive: true });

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
  page.on("console", (message) => {
    if (message.type() === "error" || message.type() === "warning") {
      console.log(`[browser:${message.type()}] ${message.text()}`);
    }
  });
  page.on("pageerror", (error) => {
    console.error(`[pageerror] ${error.message}`);
  });

  const baseUrl = pathToFileURL(path.join(rootDir, "src", "lockscreen", "index.html")).href;
  console.log(`Opening ${baseUrl}...`);
  await page.goto(baseUrl, { waitUntil: "domcontentloaded", timeout: 0 });
  const rendererType = await page.evaluate(() => typeof window.renderStrikeArenaLockscreenScene);
  if (rendererType !== "function") {
    throw new Error("Lockscreen renderer is not available after page load.");
  }
  console.log("Renderer is ready.");
  await page.evaluate(async () => {
    await window.waitForStrikeArenaLockscreenReady?.();
    await document.fonts.ready;
    await window.renderStrikeArenaLockscreenScene({ progress: 0 });
  });

  const framesDir = path.join(buildDir, "frames");
  await mkdir(framesDir, { recursive: true });

  console.log("Rendering poster...");
  const posterPath = path.join(outputDir, "poster.png");
  await renderFrame(page, renderConfig.posterProgress, posterPath);

  console.log("Rendering lockscreen frames...");
  for (let frameIndex = 0; frameIndex < renderConfig.frameCount; frameIndex += 1) {
    const progress = frameIndex / renderConfig.frameCount;
    await renderFrame(page, progress, path.join(framesDir, frameName(frameIndex)));
  }

  const outputPath = path.join(videosDir, `lockscreen-loop-${version}.mp4`);
  console.log(`Encoding lockscreen-loop-${version}.mp4...`);
  await encodeVideoFromFrames(framesDir, outputPath);
  await copyFile(posterPath, path.join(outputRootDir, `poster-${version}.png`));
  await copyFile(posterPath, path.join(outputRootDir, "poster.png"));
  await copyFile(outputPath, path.join(videosDir, "lockscreen-loop.mp4"));

  await page.close();
  console.log(`Exported poster to ${outputDir}`);
  console.log(`Exported video to ${outputPath}`);
} catch (error) {
  exitCode = 1;
  console.error(error);
} finally {
  await Promise.allSettled([
    withTimeout(browser.close(), 1500),
  ]);

  await rm(buildDir, { recursive: true, force: true });
}

process.exit(exitCode);

async function renderFrame(page, progress, outputPath) {
  await page.evaluate(async (sceneProgress) => {
    await window.waitForStrikeArenaLockscreenReady?.();
    await document.fonts.ready;
    await window.renderStrikeArenaLockscreenScene({ progress: sceneProgress });
  }, progress);

  await page.waitForTimeout(16);
  await page.screenshot({
    path: outputPath,
    omitBackground: false,
    timeout: 0,
  });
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

async function assertFfmpegAvailable() {
  try {
    await runCommand(ffmpegExecutable, ["-version"]);
  } catch (error) {
    throw new Error(
      [
        `ffmpeg is required to build videos, but "${ffmpegExecutable}" is not available.`,
        "Install it with `brew install ffmpeg` or set FFMPEG_BIN to the executable path.",
      ].join(" "),
      { cause: error },
    );
  }
}

function frameName(index) {
  return `frame-${String(index).padStart(4, "0")}.png`;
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
