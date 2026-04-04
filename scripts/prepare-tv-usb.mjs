import { copyFile } from "node:fs/promises";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const videosDir = path.join(rootDir, "output", "videos");
const defaultTargetDir = path.join(rootDir, "output", "tv-usb");
const destinationArg = process.argv[2];
const targetDir = destinationArg
  ? path.resolve(process.cwd(), destinationArg)
  : defaultTargetDir;

const files = [
  {
    name: "weekday-loop.mp4",
    description: "Использовать с понедельника по пятницу",
  },
  {
    name: "weekend-loop.mp4",
    description: "Использовать в субботу и воскресенье",
  },
];

await assertSourceVideos();
await ensureTargetDir(targetDir);

for (const file of files) {
  await copyFile(path.join(videosDir, file.name), path.join(targetDir, file.name));
}

await writeFile(
  path.join(targetDir, "00-START-HERE.txt"),
  startHereText(targetDir),
  "utf8",
);

await writeFile(
  path.join(targetDir, "01-TV-CHECKLIST.txt"),
  checklistText(),
  "utf8",
);

await writeFile(
  path.join(targetDir, "02-WEEKLY-SWITCH.txt"),
  weeklySwitchText(),
  "utf8",
);

console.log(`Prepared TV USB package in ${targetDir}`);

for (const file of files) {
  console.log(`- ${file.name} (${file.description})`);
}

console.log("- 00-START-HERE.txt");
console.log("- 01-TV-CHECKLIST.txt");
console.log("- 02-WEEKLY-SWITCH.txt");

function startHereText(targetPath) {
  return [
    "Пакет для флешки под ТВ",
    "",
    `Собрано: ${new Date().toISOString()}`,
    `Папка назначения: ${targetPath}`,
    "",
    "Что внутри:",
    "- weekday-loop.mp4",
    "- weekend-loop.mp4",
    "- 01-TV-CHECKLIST.txt",
    "- 02-WEEKLY-SWITCH.txt",
    "",
    "Как использовать:",
    "1. Скопируй эти файлы на флешку в формате exFAT или FAT32.",
    "2. Вставь флешку в телевизор.",
    "3. Открой встроенный медиаплеер и запусти weekday-loop.mp4 или weekend-loop.mp4.",
    "4. Включи Repeat / Loop / Повтор.",
    "5. Отключи Eco mode, Sleep timer, заставки и энергосбережение, если такие пункты есть.",
    "",
    "Важно:",
    "- В базовом сценарии переключение между буднями и выходными делается вручную.",
    "- Если телевизор не держит loop целый день, лучше перейти на внешний HDMI-плеер.",
    "",
    "Прямая сборка сразу на флешку:",
    "Можно указать путь к флешке напрямую, например:",
    "node scripts/prepare-tv-usb.mjs E:\\",
  ].join("\n");
}

function checklistText() {
  return [
    "Чеклист проверки на ТВ",
    "",
    "[ ] Открыть weekday-loop.mp4 с флешки",
    "[ ] Включить Repeat / Loop / Повтор",
    "[ ] Проверить, что между циклами нет черного экрана",
    "[ ] Проверить, что после одного прохода ТВ не выходит обратно в меню",
    "[ ] Отключить Eco mode",
    "[ ] Отключить Sleep timer",
    "[ ] Отключить заставку и авто-спящий режим, если они есть",
    "[ ] Оставить ролик минимум на 30 минут",
    "[ ] Оставить ролик на длительный тест 6-8 часов",
    "[ ] Выключить и включить ТВ и проверить, помнит ли он последний файл",
    "",
    "Критерии успеха:",
    "- Ролик крутится по кругу без участия человека.",
    "- На экране не висят системные плашки, меню и баннеры входа.",
    "- После выключения и включения ТВ легко вернуться к нужному ролику.",
  ].join("\n");
}

function weeklySwitchText() {
  return [
    "Ручное переключение по неделе",
    "",
    "Понедельник-пятница:",
    "- Включен weekday-loop.mp4",
    "",
    "Суббота-воскресенье:",
    "- Включен weekend-loop.mp4",
    "",
    "Рекомендуемый ритм:",
    "- В пятницу вечером или в субботу утром переключить на weekend-loop.mp4",
    "- В понедельник утром вернуть weekday-loop.mp4",
    "",
    "Если прошивка ТВ неожиданно умеет автозапуск или медиарасписание,",
    "эти же два файла можно оставить и позже улучшить схему показа.",
    "",
    "Если телевизор окажется ненадежным:",
    "- Перейти на дешевый HDMI-плеер, Android TV box или mini PC",
    "- Оставить те же имена файлов и ту же логику будни/выходные",
  ].join("\n");
}

async function assertSourceVideos() {
  for (const file of files) {
    const sourcePath = path.join(videosDir, file.name);

    let fileStat;

    try {
      fileStat = await stat(sourcePath);
    } catch {
      throw new Error(`Missing source video: ${sourcePath}`);
    }

    if (!fileStat.isFile()) {
      throw new Error(`Source path is not a file: ${sourcePath}`);
    }
  }
}

async function ensureTargetDir(targetPath) {
  if (isDriveRoot(targetPath)) {
    const targetStat = await stat(targetPath).catch(() => null);

    if (!targetStat?.isDirectory()) {
      throw new Error(`Target drive is not available: ${targetPath}`);
    }

    return;
  }

  await mkdir(targetPath, { recursive: true });
}

function isDriveRoot(targetPath) {
  return /^[A-Za-z]:\\$/.test(targetPath);
}
