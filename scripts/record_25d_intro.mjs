#!/usr/bin/env node
/**
 * 《广富林的前世今生》首页 2.5D 视差序幕高清录屏脚本（1920×1080 H.264 MP4）
 *
 * 运行方式（在项目根目录执行）：
 *   npx -y -p playwright-core node scripts/record_25d_intro.mjs
 *
 * 可选参数：
 *   --fps=60          帧率（默认 30，支持 60 超顺滑版）
 *   --width=1920      画面宽度（默认 1920）
 *   --height=1080     画面高度（默认 1080）
 *   --keep-ui         保留右上角“返回顶部/跳过序幕”浮层按钮（默认录制纯净宣传片版）
 *   --out=文件名.mp4   自定义输出路径（默认项目根目录 广富林的前世今生_2.5D序幕.mp4）
 */

import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { fileURLToPath, pathToFileURL } from 'node:url';
import { spawn, spawnSync } from 'node:child_process';

function loadPlaywrightCore() {
  const candidates = [
    ...(process.env.NODE_PATH ? process.env.NODE_PATH.split(path.delimiter) : []),
    '/tmp/gfl-rec/node_modules',
    path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..', 'node_modules'),
  ].filter(Boolean);

  for (const base of candidates) {
    try {
      const req = createRequire(path.join(base, '_resolve.js'));
      return req('playwright-core');
    } catch (_) {
      // try next path
    }
  }
  try {
    const req = createRequire(import.meta.url);
    return req('playwright-core');
  } catch (err) {
    console.error('\n❌ 未找到 playwright-core，请先运行：');
    console.error('   npm --prefix /tmp/gfl-rec install --silent playwright-core\n');
    process.exit(1);
  }
}

const { chromium } = loadPlaywrightCore();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const ROOT_DIR = path.resolve(__dirname, '..');

// Parse CLI flags
const args = Object.fromEntries(
  process.argv.slice(2).map((arg) => {
    const clean = arg.replace(/^--/, '');
    const [k, v] = clean.split('=');
    return [k, v === undefined ? true : v];
  })
);

const FPS = Math.max(24, Math.min(60, Number(args.fps) || 30));
const WIDTH = Number(args.width) || 1920;
const HEIGHT = Number(args.height) || 1080;
const KEEP_UI = Boolean(args['keep-ui']);
const OUTPUT_MP4 = path.resolve(
  ROOT_DIR,
  typeof args.out === 'string' ? args.out : '广富林的前世今生_2.5D序幕.mp4'
);
const TARGET_HTML = path.join(
  ROOT_DIR,
  '04-交互式数字展厅',
  '广富林的前世今生_数字展厅.html'
);

// 1. Check ffmpeg availability
const ffmpegCheck = spawnSync('ffmpeg', ['-version'], { stdio: 'ignore' });
if (ffmpegCheck.status !== 0) {
  console.error('\n❌ 未检测到 ffmpeg，请先安装后再运行：');
  console.error('   brew install ffmpeg\n');
  process.exit(1);
}

if (!fs.existsSync(TARGET_HTML)) {
  console.error(`\n❌ 未找到展厅文件：${TARGET_HTML}\n`);
  process.exit(1);
}

// 2. Locate installed Chrome/Edge on macOS (avoids downloading Chromium)
function findBrowserExecutable() {
  const candidates = [
    '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
    '/Applications/Microsoft Edge.app/Contents/MacOS/Microsoft Edge',
    '/Applications/Chromium.app/Contents/MacOS/Chromium',
    '/Applications/Arc.app/Contents/MacOS/Arc',
  ];
  return candidates.find((p) => fs.existsSync(p)) || null;
}

// 3. Choreographed 33-second timeline matching exact scene transition boundaries T=[[0.16,0.22],[0.36,0.42],[0.56,0.62],[0.76,0.82]]
const KEYFRAMES = [
  // [timeSec, progressP, easeType]
  [0.0, 0.0, 'hold'],        // 开篇大字封面（九峰与银杏屋顶）
  [2.8, 0.011, 'linear'],    // 封面微推呼吸
  [4.3, 0.072, 'ease'],      // 标题淡出 → 第一幕文案显现
  [7.6, 0.112, 'linear'],    // 第一幕精读滞留
  [10.4, 0.223, 'ease'],     // 横向卷轴划像 → 第二幕完全展开
  [13.8, 0.290, 'linear'],   // 第二幕精读滞留
  [16.6, 0.423, 'ease'],     // 纵向帘幕划像 → 第三幕完全展开
  [20.0, 0.472, 'linear'],   // 第三幕精读滞留
  [22.8, 0.623, 'ease'],     // 横向卷轴划像 → 第四幕完全展开
  [26.2, 0.653, 'linear'],   // 第四幕精读滞留
  [29.0, 0.826, 'ease'],     // 纵向帘幕划像 → 第五幕终章完全展开
  [33.0, 0.888, 'linear'],   // 终章水下馆定格缓推
];

const TOTAL_DURATION = KEYFRAMES[KEYFRAMES.length - 1][0];
const TOTAL_FRAMES = Math.round(TOTAL_DURATION * FPS);

function easeInOutCubic(t) {
  return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
}

function sampleProgress(timeSec) {
  if (timeSec <= KEYFRAMES[0][0]) return KEYFRAMES[0][1];
  for (let i = 0; i < KEYFRAMES.length - 1; i++) {
    const [t0, p0] = KEYFRAMES[i];
    const [t1, p1, mode] = KEYFRAMES[i + 1];
    if (timeSec <= t1) {
      const u = Math.max(0, Math.min(1, (timeSec - t0) / Math.max(1e-6, t1 - t0)));
      const k = mode === 'ease' ? easeInOutCubic(u) : u;
      return p0 + (p1 - p0) * k;
    }
  }
  return KEYFRAMES[KEYFRAMES.length - 1][1];
}

// Gentle sinusoidal virtual mouse sweep to showcase genuine 2.5D layered depth parallax
function samplePointer(timeSec) {
  const nx = Math.sin((timeSec / TOTAL_DURATION) * Math.PI * 4) * 0.55;
  const ny = Math.cos((timeSec / TOTAL_DURATION) * Math.PI * 3) * 0.35;
  return {
    x: WIDTH * (0.5 + nx * 0.45),
    y: HEIGHT * (0.5 + ny * 0.45),
  };
}

async function main() {
  const executablePath = findBrowserExecutable();
  console.log(`\n🎬 开始录制《广富林的前世今生》2.5D 视差序幕`);
  console.log(`   分辨率：${WIDTH}×${HEIGHT} | 帧率：${FPS} fps | 时长：${TOTAL_DURATION}s (${TOTAL_FRAMES} 帧)`);
  console.log(`   输出文件：${OUTPUT_MP4}`);
  if (executablePath) {
    console.log(`   浏览器内核：${executablePath}\n`);
  }

  const browser = await chromium.launch({
    headless: true,
    ...(executablePath ? { executablePath } : { channel: 'chrome' }),
    args: [
      `--window-size=${WIDTH},${HEIGHT}`,
      '--hide-scrollbars',
      '--disable-gpu-vsync',
      '--force-color-profile=srgb',
    ],
  });

  const context = await browser.newContext({
    viewport: { width: WIDTH, height: HEIGHT },
    deviceScaleFactor: 1,
    reducedMotion: 'no-preference',
  });

  const page = await context.newPage();
  const fileUrl = pathToFileURL(TARGET_HTML).href;
  await page.goto(fileUrl, { waitUntil: 'load' });

  // Wait for embedded fonts & all 2.5D WebP layers to decode completely
  await page.evaluate(async () => {
    await document.fonts.ready;
    const imgs = Array.from(document.querySelectorAll('#plx-stage img'));
    await Promise.all(
      imgs.map((img) =>
        img.complete ? img.decode().catch(() => {}) : new Promise((r) => {
          img.onload = r;
          img.onerror = r;
        })
      )
    );
  });

  // Lock #plx-stage to full viewport (DO NOT set overflow-x: hidden on html/body as it breaks position:sticky)
  await page.addStyleTag({
    content: `
      html { scroll-behavior: auto !important; scrollbar-width: none !important; }
      body { scrollbar-width: none !important; overflow-x: clip !important; }
      ::-webkit-scrollbar { display: none !important; }
      #plx-stage {
        position: fixed !important;
        inset: 0 !important;
        top: 0 !important;
        left: 0 !important;
        width: 100vw !important;
        height: 100vh !important;
        z-index: 9999 !important;
      }
      .site-nav { display: none !important; }
      ${KEEP_UI ? '' : '#plx-corner-header, .plx-finale-actions { display: none !important; }'}
    `,
  });

  // Measure scrollable distance of the 2.5D intro track
  const scrollable = await page.evaluate(() => {
    const track = document.getElementById('plx-intro-track');
    return Math.max(1, (track ? track.offsetHeight : window.innerHeight * 5.6) - window.innerHeight);
  });

  // Sanity-check that #plx-stage stays pinned at top=0 when scrolled mid-track
  await page.evaluate((y) => window.scrollTo(0, y), scrollable * 0.5);
  const stageTop = await page.evaluate(() => {
    const s = document.getElementById('plx-stage');
    return s ? s.getBoundingClientRect().top : -999;
  });
  if (Math.abs(stageTop) > 1) {
    throw new Error(`#plx-stage 未锁定视口 (top=${stageTop})，已中止录制`);
  }
  await page.evaluate(() => window.scrollTo(0, 0));

  // Launch ffmpeg pipe for broadcast-grade H.264 MP4 encoding
  const ffmpeg = spawn(
    'ffmpeg',
    [
      '-y',
      '-f', 'image2pipe',
      '-vcodec', 'mjpeg',
      '-r', String(FPS),
      '-i', '-',
      '-c:v', 'libx264',
      '-preset', 'slow',
      '-crf', '16',
      '-pix_fmt', 'yuv420p',
      '-movflags', '+faststart',
      OUTPUT_MP4,
    ],
    { stdio: ['pipe', 'ignore', 'pipe'] }
  );

  let ffmpegErr = '';
  ffmpeg.stderr.on('data', (chunk) => {
    ffmpegErr += chunk.toString();
  });

  const client = await context.newCDPSession(page);

  // Warm up initial frame at p=0 and let currentP settle completely to 0
  await page.evaluate(() => window.scrollTo(0, 0));
  await page.waitForTimeout(700);

  const startTs = Date.now();

  for (let frame = 0; frame < TOTAL_FRAMES; frame++) {
    const timeSec = frame / FPS;
    const p = sampleProgress(timeSec);
    const scrollY = p * scrollable;
    const ptr = samplePointer(timeSec);

    await page.evaluate((y) => {
      window.scrollTo({ top: y, behavior: 'instant' });
    }, scrollY);

    await page.mouse.move(ptr.x, ptr.y);

    // Let requestAnimationFrame smoothing advance cleanly
    await page.evaluate(
      () =>
        new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve))
        )
    );

    const { data } = await client.send('Page.captureScreenshot', {
      format: 'jpeg',
      quality: 95,
      fromSurface: true,
    });

    const buf = Buffer.from(data, 'base64');
    if (!ffmpeg.stdin.write(buf)) {
      await new Promise((resolve) => ffmpeg.stdin.once('drain', resolve));
    }

    if (frame % Math.max(1, Math.floor(FPS / 2)) === 0 || frame === TOTAL_FRAMES - 1) {
      const pct = (((frame + 1) / TOTAL_FRAMES) * 100).toFixed(1).padStart(5, ' ');
      const elapsed = ((Date.now() - startTs) / 1000).toFixed(1);
      process.stdout.write(`\r   渲染进度：${pct}% (${frame + 1}/${TOTAL_FRAMES} 帧) · 已用 ${elapsed}s`);
    }
  }

  ffmpeg.stdin.end();
  const exitCode = await new Promise((resolve) => ffmpeg.on('close', resolve));
  await browser.close();

  console.log('\n');
  if (exitCode !== 0) {
    console.error('❌ ffmpeg 编码失败：\n', ffmpegErr.slice(-800));
    process.exit(1);
  }

  const sizeMB = (fs.statSync(OUTPUT_MP4).size / (1024 * 1024)).toFixed(2);
  console.log(`✅ 录制完成！`);
  console.log(`   文件位置：${OUTPUT_MP4}`);
  console.log(`   文件大小：${sizeMB} MB（1920×1080 · ${FPS}fps · H.264/yuv420p）\n`);
}

main().catch((err) => {
  console.error('\n❌ 录制中断：', err);
  process.exit(1);
});
