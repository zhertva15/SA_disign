import { copyFile } from "node:fs/promises";
import { mkdir, stat, writeFile } from "node:fs/promises";
import path from "node:path";
import { fileURLToPath } from "node:url";

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const rootDir = path.resolve(__dirname, "..");
const videosDir = path.join(rootDir, "output", "videos");
const defaultTargetDir = path.join(rootDir, "output", "tv-usb-rooms");
const destinationArg = process.argv[2];
const targetDir = destinationArg
  ? path.resolve(process.cwd(), destinationArg)
  : defaultTargetDir;

const files = [
  {
    sourceName: "weekday-rooms-neon.mp4",
    targetName: "weekday-rooms-neon.mp4",
    description: "Будни: room prices для понедельника-пятницы",
  },
  {
    sourceName: "weekend-rooms-neon.mp4",
    targetName: "weekend-rooms-neon.mp4",
    description: "Выходные: room prices для субботы-воскресенья",
  },
];

await assertSourceVideos();
await ensureTargetDir(targetDir);

for (const file of files) {
  await copyFile(
    path.join(videosDir, file.sourceName),
    path.join(targetDir, file.targetName),
  );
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

console.log(`Prepared room-video TV USB package in ${targetDir}`);

for (const file of files) {
  console.log(`- ${file.targetName} (${file.description})`);
}

console.log("- 00-START-HERE.txt");
console.log("- 01-TV-CHECKLIST.txt");
console.log("- 02-WEEKLY-SWITCH.txt");

function startHereText(targetPath) {
  return [
    "Пакет для ТВ с room-видео",
    "",
    `Собрано: ${new Date().toISOString()}`,
    `Папка назначения: ${targetPath}`,
    "",
    "Что внутри:",
    "- weekday-rooms-neon.mp4",
    "- weekend-rooms-neon.mp4",
    "- 01-TV-CHECKLIST.txt",
    "- 02-WEEKLY-SWITCH.txt",
    "",
    "Как использовать:",
    "1. Скопируй эти файлы на флешку в формате exFAT или FAT32.",
    "2. Вставь флешку в телевизор.",
    "3. Открой встроенный медиаплеер и запусти weekday-rooms-neon.mp4 или weekend-rooms-neon.mp4.",
    "4. Включи Repeat / Loop / Повтор.",
    "5. Отключи Eco mode, Sleep timer, заставки и энергосбережение, если такие пункты есть.",
    "",
    "Важно:",
    "- Это два отдельных ролика: будни и выходные.",
    "- Переключение между weekday и weekend делается вручную.",
    "- Если ТВ плохо держит loop целый день, лучше перейти на внешний HDMI-плеер.",
    "",
    "Прямая сборка сразу на флешку:",
    "\"C:\\Program Files\\nodejs\\node.exe\" scripts/prepare-tv-usb-rooms.mjs E:\\",
  ].join("\n");
}

function checklistText() {
  return [
    "Чеклист проверки на ТВ",
    "",
    "[ ] Открыть weekday-rooms-neon.mp4 с флешки",
    "[ ] Включить Repeat / Loop / Повтор",
    "[ ] Проверить, что между циклами нет черного экрана",
    "[ ] Проверить, что текст и цены читаются с расстояния просмотра",
    "[ ] Проверить, что glow и движение не мешают чтению цен",
    "[ ] Отключить Eco mode",
    "[ ] Отключить Sleep timer",
    "[ ] Отключить заставку и авто-спящий режим, если они есть",
    "[ ] Оставить ролик минимум на 30 минут",
    "[ ] Оставить ролик на длительный тест 6-8 часов",
    "[ ] Выключить и включить ТВ и проверить, легко ли снова открыть нужный файл",
    "",
    "Критерии успеха:",
    "- Видео крутится по кругу без участия человека.",
    "- На экране не висят системные меню и баннеры.",
    "- Цены читаются быстро и без напряжения.",
  ].join("\n");
}

function weeklySwitchText() {
  return [
    "Ручное переключение по неделе",
    "",
    "Понедельник-пятница:",
    "- Включен weekday-rooms-neon.mp4",
    "",
    "Суббота-воскресенье:",
    "- Включен weekend-rooms-neon.mp4",
    "",
    "Рекомендуемый ритм:",
    "- В пятницу вечером или в субботу утром переключить на weekend-rooms-neon.mp4",
    "- В понедельник утром вернуть weekday-rooms-neon.mp4",
    "",
    "Если телевизор окажется ненадежным:",
    "- Перейти на дешевый HDMI-плеер, Android TV box или mini PC",
    "- Оставить те же два файла и ту же логику будни/выходные",
  ].join("\n");
}

async function assertSourceVideos() {
  for (const file of files) {
    const sourcePath = path.join(videosDir, file.sourceName);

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
