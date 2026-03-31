import { createReadStream } from "node:fs";
import { access, mkdir, rm, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputDir = path.join(rootDir, "output", "slides");
const chromeExecutable = resolveChromeExecutable();
const slides = [
  "weekday-rooms",
  "weekend-rooms",
  "weekday-day",
  "weekday-evening",
  "weekend-day",
  "weekend-evening",
  "bootcamp",
  "squad",
  "trio",
  "duo",
  "solo",
  "ps5",
];

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
await access(chromeExecutable);

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url || "/", "http://127.0.0.1");
    let pathname = decodeURIComponent(requestUrl.pathname);
    if (pathname === "/") {
      pathname = "/src/index.html";
    }

    const filePath = path.normalize(path.join(rootDir, pathname));
    if (!filePath.startsWith(rootDir)) {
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

const port = await new Promise((resolve) => {
  server.listen(0, "127.0.0.1", () => {
    const address = server.address();
    resolve(typeof address === "object" && address ? address.port : 4173);
  });
});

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
  for (const slide of slides) {
    console.log(`Rendering ${slide}...`);
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });

    await page.goto(`http://127.0.0.1:${port}/src/index.html?slide=${slide}`, {
      waitUntil: "load",
    });
    await page.waitForFunction(() => typeof window.renderStrikeArenaScene === "function");
    await page.evaluate(async (slideId) => {
      await window.waitForStrikeArenaData?.();
      await window.renderStrikeArenaScene({ scene: "slide", slide: slideId });
      await document.fonts.ready;
      await window.waitForStrikeArenaAssets?.();
    }, slide);
    await page.screenshot({
      path: path.join(outputDir, `${slide}.png`),
      omitBackground: false,
    });
    await page.close();
    console.log(`Rendered ${slide}`);
  }
  console.log(`Exported slides to ${outputDir}`);
} catch (error) {
  exitCode = 1;
  console.error(error);
} finally {
  await Promise.allSettled([
    withTimeout(browser.close(), 1500),
    closeServer(server, 1500),
  ]);
}

process.exit(exitCode);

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
