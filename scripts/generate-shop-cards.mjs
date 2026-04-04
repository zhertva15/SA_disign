import { readFile } from "node:fs/promises";
import { createReadStream } from "node:fs";
import { mkdir, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { chromium } from "playwright-core";
import { spawn } from "node:child_process";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const cardsPath = path.join(rootDir, "data", "shop-cards.json");
const cutoutDir = path.join(rootDir, "output", "shop");
const chromeExecutable = "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe";
const powershellExecutable = "powershell.exe";

const cards = JSON.parse(await readFile(cardsPath, "utf8"));
await mkdir(cutoutDir, { recursive: true });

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

try {
  for (const card of cards) {
    const cutoutPath = path.join(cutoutDir, card.cutoutFile);
    console.log(`Cutting out ${card.title}...`);
    await runPowerShell([
      "-ExecutionPolicy",
      "Bypass",
      "-File",
      path.join(rootDir, "scripts", "remove-white-bg.ps1"),
      "-SourcePath",
      card.sourceImage,
      "-OutputPath",
      cutoutPath,
    ]);

    console.log(`Rendering ${card.outputFile}...`);
    const page = await browser.newPage({
      viewport: { width: 1920, height: 1080 },
      deviceScaleFactor: 1,
    });

    await page.goto(`http://127.0.0.1:${port}/src/index.html?slide=shop-workspace`, {
      waitUntil: "load",
    });

    await page.waitForFunction(() => typeof window.renderStrikeArenaScene === "function");
    await page.evaluate(async () => {
      await window.waitForStrikeArenaData?.();
      await window.renderStrikeArenaScene({ scene: "slide", slide: "shop-workspace" });
      await document.fonts.ready;
      await window.waitForStrikeArenaAssets?.();
    });

    await page.evaluate((payload) => {
      const title = document.querySelector(".shop-slot--title .shop-slot__placeholder");
      const price = document.querySelector(".shop-slot--price .shop-slot__placeholder");
      const photoSlot = document.querySelector(".shop-slot--photo");

      if (title) {
        title.textContent = payload.displayTitle;
      }

      if (price) {
        price.textContent = payload.price;
      }

      if (photoSlot) {
        photoSlot.replaceChildren();
        const image = document.createElement("img");
        image.src = payload.imagePath;
        image.alt = payload.title;
        image.className = "shop-slot__product-image";
        photoSlot.append(image);
      }
    }, {
      title: card.title,
      displayTitle: card.displayTitle,
      price: card.price,
      imagePath: `../output/shop/${card.cutoutFile}`,
    });

    await page.evaluate(async () => {
      await document.fonts.ready;
      const image = document.querySelector(".shop-slot__product-image");
      if (image && !image.complete) {
        await new Promise((resolve) => {
          image.addEventListener("load", resolve, { once: true });
          image.addEventListener("error", resolve, { once: true });
        });
      }

      const exportStyle = document.createElement("style");
      exportStyle.textContent = `
        html, body, #app, .scene, .content, .content--shop-workspace, .shop-workspace-layout { background: transparent !important; }
        .scene::before, .scene::after, .watermark, .scene__header, .shop-workspace-intro { display: none !important; }
        body { overflow: visible !important; }
        .shop-workspace-layout { min-height: auto !important; place-items: start !important; }
        .content--shop-workspace { padding: 0 !important; gap: 0 !important; }
        .shop-workspace-board { box-shadow: none !important; }
      `;
      document.head.append(exportStyle);
    });

    const board = await page.locator(".shop-workspace-board").boundingBox();
    if (!board) {
      throw new Error(`Workspace board not found for ${card.title}.`);
    }

    await page.screenshot({
      path: path.join("C:\\Users\\ALWAEZ\\shop", card.outputFile),
      omitBackground: true,
      clip: {
        x: board.x,
        y: board.y,
        width: 400,
        height: 400,
      },
    });

    await page.close();
  }
} finally {
  await browser.close();
  await new Promise((resolve) => server.close(resolve));
}

function contentType(filePath) {
  switch (path.extname(filePath).toLowerCase()) {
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

function runPowerShell(args) {
  return new Promise((resolve, reject) => {
    const child = spawn(powershellExecutable, args, {
      cwd: rootDir,
      stdio: ["ignore", "pipe", "pipe"],
    });

    let stderr = "";
    child.stderr.on("data", (chunk) => {
      stderr += chunk.toString();
    });

    child.on("exit", (code) => {
      if (code === 0) {
        resolve();
      } else {
        reject(new Error(stderr || `PowerShell exited with code ${code}`));
      }
    });
  });
}
