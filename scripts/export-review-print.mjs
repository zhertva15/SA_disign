import { createReadStream } from "node:fs";
import { access, mkdir, rm, stat } from "node:fs/promises";
import http from "node:http";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { chromium } from "playwright-core";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const outputDir = path.join(rootDir, "output", "review-print");
const chromeExecutable =
  process.env.CHROME_BIN ||
  "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome";

const renderConfigs = [
  {
    pagePath: "/src/review-print.html",
    width: 1240,
    height: 1748,
    pngName: "review-qr-card.png",
    pdfName: "review-qr-card.pdf",
  },
  {
    pagePath: "/src/review-print-landscape.html",
    width: 1748,
    height: 1240,
    pngName: "review-qr-card-horizontal.png",
    pdfName: "review-qr-card-horizontal.pdf",
  },
];

await rm(outputDir, { recursive: true, force: true });
await mkdir(outputDir, { recursive: true });
await access(chromeExecutable);

const server = http.createServer(async (req, res) => {
  try {
    const requestUrl = new URL(req.url || "/", "http://127.0.0.1");
    let pathname = decodeURIComponent(requestUrl.pathname);

    if (pathname === "/") {
      pathname = "/src/review-print.html";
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
    resolve(typeof address === "object" && address ? address.port : 4175);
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
  for (const renderConfig of renderConfigs) {
    const page = await browser.newPage({
      viewport: { width: renderConfig.width, height: renderConfig.height },
      deviceScaleFactor: 1,
    });

    const pageUrl = `http://127.0.0.1:${port}${renderConfig.pagePath}`;
    await page.goto(pageUrl, { waitUntil: "load" });
    await page.emulateMedia({ media: "screen" });
    await waitForPageAssets(page);

    const pngPath = path.join(outputDir, renderConfig.pngName);
    const pdfPath = path.join(outputDir, renderConfig.pdfName);

    await page.screenshot({
      path: pngPath,
      omitBackground: false,
      timeout: 0,
    });

    await page.pdf({
      path: pdfPath,
      printBackground: true,
      preferCSSPageSize: true,
      margin: {
        top: "0",
        right: "0",
        bottom: "0",
        left: "0",
      },
    });

    await page.close();
    console.log(`Exported review print to ${pngPath}`);
    console.log(`Exported review print PDF to ${pdfPath}`);
  }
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

function waitForPageAssets(page) {
  return page.evaluate(async () => {
    await document.fonts.ready;

    const images = Array.from(document.images);
    await Promise.all(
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
  });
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
