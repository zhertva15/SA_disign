import { createReadStream } from "node:fs";
import { access, mkdir, rm, stat, writeFile } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputDir = path.join(rootDir, "output", "yacards-v1");
const chromeExecutable =
  process.env.CHROME_BIN ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
await access(chromeExecutable);

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url || "/", "http://127.0.0.1");
    let pathname = decodeURIComponent(requestUrl.pathname);

    if (pathname === "/") {
      pathname = "/src/yacards-v1.html";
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
    resolve(typeof address === "object" && address ? address.port : 4174);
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
  const page = await browser.newPage({
    viewport: { width: 1080, height: 1080 },
    deviceScaleFactor: 1,
  });

  const baseUrl = `http://127.0.0.1:${port}/src/yacards-v1.html`;
  await page.goto(baseUrl, { waitUntil: "load" });
  await page.waitForFunction(() => typeof window.renderStrikeArenaYaCardsScene === "function");
  await page.evaluate(async () => {
    await window.waitForStrikeArenaYaCardsData?.();
    await document.fonts.ready;
    await window.renderStrikeArenaYaCardsScene({ cardId: "weekday-day-bootcamp" });
    await window.waitForStrikeArenaYaCardsAssets?.();
  });

  const manifestRows = await page.evaluate(() => window.getStrikeArenaYaCardsManifest?.() || []);

  for (const row of manifestRows) {
    console.log(`Rendering ${row.card_id}...`);
    await page.evaluate(async (cardId) => {
      await window.waitForStrikeArenaYaCardsData?.();
      await window.renderStrikeArenaYaCardsScene({ cardId });
      await document.fonts.ready;
      await window.waitForStrikeArenaYaCardsAssets?.();
    }, row.card_id);

    await page.screenshot({
      path: path.join(outputDir, `${row.card_id}.png`),
      omitBackground: false,
      timeout: 0,
    });
    console.log(`Rendered ${row.card_id}`);
  }

  await writeFile(
    path.join(outputDir, "yandex-upload.csv"),
    buildManifestCsv(manifestRows),
    "utf8",
  );

  await page.close();
  console.log(`Exported Yandex cards to ${outputDir}`);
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

function buildManifestCsv(rows) {
  const headers = ["card_id", "name", "category", "price", "description", "url", "image_path"];
  const lines = [headers.join(",")];

  rows.forEach((row) => {
    lines.push(
      [
        row.card_id,
        row.name,
        row.category,
        row.price,
        row.description,
        row.url || "",
        `output/yacards-v1/${row.card_id}.png`,
      ]
        .map(toCsvValue)
        .join(","),
    );
  });

  return `${lines.join("\n")}\n`;
}

function toCsvValue(value) {
  const stringValue = String(value ?? "");

  if (!/[",\n]/.test(stringValue)) {
    return stringValue;
  }

  return `"${stringValue.replace(/"/g, "\"\"")}"`;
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
    case ".json":
      return "application/json; charset=utf-8";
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
