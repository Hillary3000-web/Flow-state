// Seeds a demo account in a local FlowState and captures the README's screenshots
// and GIF into docs/images. See README.md in this folder for how to run it.
//
// It talks to a LOCAL API and database only, and deletes and recreates the demo
// account each run. Never point it at production.

import { execFileSync } from 'node:child_process';
import { mkdirSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import gifenc from 'gifenc';
import { chromium } from 'playwright';
import { PNG } from 'pngjs';

const { GIFEncoder, quantize, applyPalette } = gifenc;

const WEB = process.env.WEB_URL ?? 'http://localhost:5173';
const API = `${process.env.API_URL ?? 'http://localhost:8080'}/api/v1`;
const DB_CONTAINER = process.env.DB_CONTAINER ?? 'flowstate-demo-db';
const TZ = Intl.DateTimeFormat().resolvedOptions().timeZone;
const OUT = join(dirname(fileURLToPath(import.meta.url)), '..', 'images');

// A throwaway account that exists only in the local demo database.
const DEMO = {
  email: 'demo@flowstate.test',
  username: 'alex',
  password: 'demo-password-123',
  full_name: 'Alex Morgan',
};

for (const url of [WEB, API]) {
  const { hostname } = new URL(url);
  if (!['localhost', '127.0.0.1', '[::1]'].includes(hostname)) {
    throw new Error(`Refusing to run against ${url}: this script resets data and is for local use only.`);
  }
}

/* ─── Helpers ───────────────────────────────────────── */

const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

function psql(sql) {
  return execFileSync(
    'docker',
    ['exec', '-i', DB_CONTAINER, 'psql', '-q', '-At', '-v', 'ON_ERROR_STOP=1', '-U', 'postgres', '-d', 'flowstate'],
    { input: sql },
  ).toString();
}

let token = '';
async function api(method, path, body) {
  const res = await fetch(`${API}${path}`, {
    method,
    headers: {
      'Content-Type': 'application/json',
      'X-Timezone': TZ,
      ...(token && { Authorization: `Bearer ${token}` }),
    },
    body: body && JSON.stringify(body),
  });
  const json = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(`${method} ${path} → ${res.status} ${JSON.stringify(json)}`);
  return json.data ?? json;
}

// A seeded random generator, so every run produces the same demo history.
function mulberry32(seed) {
  return () => {
    seed |= 0;
    seed = (seed + 0x6d2b79f5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
const rand = mulberry32(42);
const pick = (list) => list[Math.floor(rand() * list.length)];

/** A local calendar date (YYYY-MM-DD), `days` days from today. */
function localDate(days) {
  const d = new Date();
  d.setDate(d.getDate() + days);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

/** A timestamp `daysAgo` days back at the given local hour and minute. */
function at(daysAgo, hour, minute = 0) {
  const d = new Date();
  d.setDate(d.getDate() - daysAgo);
  d.setHours(hour, minute, 0, 0);
  return d.toISOString();
}

const q = (s) => `'${String(s).replaceAll("'", "''")}'`;

/* ─── Seed ──────────────────────────────────────────── */

async function seed() {
  psql(`DELETE FROM users WHERE email = ${q(DEMO.email)};`);
  const auth = await api('POST', '/auth/register', DEMO);
  token = auth.tokens.access_token ?? auth.tokens.access;
  const userId = auth.user.id;

  // Open tasks, due around today.
  const open = [
    ['Reply to Sam about the venue', 'P2', localDate(-1)],
    ['Finish the quarterly report', 'P1', localDate(0)],
    ['Review the design mockups', 'P2', localDate(0)],
    ['Book a dentist appointment', 'P3', localDate(1)],
    ['Update portfolio website', 'P3', localDate(3)],
    ['Plan the weekend hike', 'P4', null],
  ];
  for (const [title, priority, due_date] of open) {
    await api('POST', '/tasks', { title, priority, due_date });
  }

  // Habits, two of them already done today.
  const habits = [];
  for (const title of ['Morning run', 'Read 20 pages', 'Drink 2 litres of water', 'Meditate for 10 minutes']) {
    habits.push(await api('POST', '/habits', { title, recurrence_rule: 'DAILY' }));
  }
  await api('POST', `/habits/${habits[0].id}/checkin`);
  await api('POST', `/habits/${habits[2].id}/checkin`);

  // 90 days of history, written straight to the database with past dates.
  const doneTitles = [
    'Send the weekly update', 'Fix the login bug', 'Grocery shopping', 'Call the bank',
    'Write blog post draft', 'Pay the electricity bill', 'Clean up the inbox', 'Prepare meeting notes',
    'Water the plants', 'Renew gym membership', 'Back up the laptop', 'Plan next sprint',
  ];
  const rows = { tasks: [], focus: [], habits: [] };
  for (let day = 1; day <= 90; day++) {
    const weekend = [0, 6].includes(new Date(at(day, 12)).getDay());
    const tasksDone = Math.round(rand() * (weekend ? 2 : 5) + (day < 30 ? 1 : 0));
    for (let i = 0; i < tasksDone; i++) {
      const done = at(day, 9 + Math.floor(rand() * 9), Math.floor(rand() * 60));
      rows.tasks.push(`(${q(userId)}, ${q(pick(doneTitles))}, 'P3', 'done', ${q(done)}, ${q(at(day + 2, 9))}, ${q(done)})`);
    }
    const sessions = Math.floor(rand() * (weekend ? 2 : 4));
    for (let i = 0; i < sessions; i++) {
      const minutes = pick([25, 25, 45, 60]);
      const start = at(day, 9 + i * 2, Math.floor(rand() * 30));
      const end = new Date(Date.parse(start) + minutes * 60_000).toISOString();
      rows.focus.push(`(${q(userId)}, ${q(start)}, ${q(end)}, ${minutes * 60}, ${minutes}, TRUE)`);
    }
  }
  // Focus done earlier today.
  rows.focus.push(`(${q(userId)}, ${q(new Date(Date.now() - 3 * 3600_000).toISOString())}, ${q(new Date(Date.now() - 3 * 3600_000 + 45 * 60_000).toISOString())}, 2700, 45, TRUE)`);

  // Habit check-ins: an unbroken recent streak, then a miss, then mostly kept.
  const streaks = [12, 6, 21, 3];
  habits.forEach((habit, h) => {
    for (let day = 1; day <= 60; day++) {
      const done = day <= streaks[h] || (day > streaks[h] + 1 && rand() < 0.75);
      if (done) rows.habits.push(`(${q(userId)}, ${q(habit.id)}, ${q(localDate(-day))}, TRUE)`);
    }
  });

  psql(`
    INSERT INTO tasks (user_id, title, priority, status, completed_at, created_at, updated_at) VALUES ${rows.tasks.join(',\n')};
    INSERT INTO focus_sessions (user_id, started_at, ended_at, duration_seconds, target_minutes, is_completed) VALUES ${rows.focus.join(',\n')};
    INSERT INTO habit_streaks (user_id, task_id, streak_date, completed_today) VALUES ${rows.habits.join(',\n')}
      ON CONFLICT (user_id, task_id, streak_date) DO NOTHING;
  `);
  console.log(`Seeded ${DEMO.email}: ${rows.tasks.length} completed tasks, ${rows.focus.length} focus sessions, ${rows.habits.length} habit check-ins.`);
}

/* ─── Capture ───────────────────────────────────────── */

async function newPage(browser, options = {}) {
  const context = await browser.newContext({
    viewport: { width: 1280, height: 800 },
    deviceScaleFactor: 2,
    timezoneId: TZ,
    locale: 'en-US',
    ...options,
  });
  // Sign in by handing the app its tokens, as it stores them after logging in.
  await context.addInitScript((t) => localStorage.setItem('access_token', t), token);
  return context.newPage();
}

async function open(page, path, waitFor) {
  await page.goto(`${WEB}${path}`);
  await page.getByText(waitFor, { exact: false }).first().waitFor();
  await page.waitForLoadState('networkidle');
  await sleep(1200); // charts, fonts and emoji animations settle
}

async function shot(page, name) {
  await page.screenshot({ path: join(OUT, name) });
  console.log(`  ${name}`);
}

async function stills(browser) {
  const page = await newPage(browser);

  // The tour shows on first visit: capture a step, then finish it.
  await page.goto(`${WEB}/today`);
  const popover = page.locator('.driver-popover');
  await popover.waitFor();
  await page.getByRole('button', { name: 'Next' }).click();
  await sleep(800);
  await shot(page, 'tour.png');
  await page.keyboard.press('Escape');
  await page.waitForResponse((r) => r.url().endsWith('/auth/me') && r.request().method() === 'PATCH');

  await open(page, '/today', 'Up next');
  await shot(page, 'today.png');
  await open(page, '/habits', 'streak');
  await shot(page, 'habits.png');
  await open(page, '/analytics', 'Analytics');
  await shot(page, 'analytics.png');
  await open(page, '/focus', 'Start focus');
  await page.getByRole('button', { name: 'Start focus' }).click();
  await sleep(3500);
  await shot(page, 'focus.png');
  await page.getByRole('button', { name: /pause/i }).click().catch(() => {});

  await api('PATCH', '/auth/me', { theme: 'dark' });
  await open(page, '/today', 'Up next');
  await shot(page, 'today-dark.png');
  await api('PATCH', '/auth/me', { theme: 'light' });
  await page.context().close();

  const phone = await newPage(browser, { viewport: { width: 390, height: 844 }, deviceScaleFactor: 3, isMobile: true, hasTouch: true });
  await open(phone, '/today', 'Up next');
  await shot(phone, 'mobile.png');
  await phone.context().close();
}

/** Records the page as a GIF while `script` runs, at about `fps` frames a second. */
async function recordGif(page, file, script, { fps = 8, width = 960 } = {}) {
  const frames = [];
  let recording = true;
  const recorder = (async () => {
    while (recording) {
      const t = Date.now();
      frames.push({ t, png: await page.screenshot() });
      await sleep(Math.max(0, 1000 / fps - (Date.now() - t)));
    }
  })();
  await script();
  recording = false;
  await recorder;

  const gif = GIFEncoder();
  let last = null;
  for (let i = 0; i < frames.length; i++) {
    const delay = (frames[i + 1]?.t ?? frames[i].t + 1500) - frames[i].t;
    if (last && frames[i].png.equals(last.png)) {
      last.delay += delay; // merge identical frames into one longer frame
      continue;
    }
    last = { png: frames[i].png, delay };
    frames[i].keep = last;
  }
  for (const frame of frames.filter((f) => f.keep).map((f) => f.keep)) {
    const { data, width: w, height: h } = scale(PNG.sync.read(frame.png), width);
    const palette = quantize(data, 256);
    gif.writeFrame(applyPalette(data, palette), w, h, { palette, delay: frame.delay });
  }
  gif.finish();
  writeFileSync(join(OUT, file), gif.bytes());
  console.log(`  ${file} (${frames.length} frames)`);
}

/** Downscales RGBA pixels to the given width (box filter). */
function scale(png, width) {
  const f = png.width / width;
  if (f <= 1) return png;
  const w = Math.round(png.width / f);
  const h = Math.round(png.height / f);
  const out = new Uint8Array(w * h * 4);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const sum = [0, 0, 0, 0];
      let n = 0;
      for (let sy = Math.floor(y * f); sy < Math.min(png.height, Math.floor((y + 1) * f)); sy++) {
        for (let sx = Math.floor(x * f); sx < Math.min(png.width, Math.floor((x + 1) * f)); sx++) {
          const i = (sy * png.width + sx) * 4;
          for (let c = 0; c < 4; c++) sum[c] += png.data[i + c];
          n++;
        }
      }
      for (let c = 0; c < 4; c++) out[(y * w + x) * 4 + c] = Math.round(sum[c] / n);
    }
  }
  return { data: out, width: w, height: h };
}

async function demoGif(browser) {
  const page = await newPage(browser, { viewport: { width: 1200, height: 750 }, deviceScaleFactor: 1 });
  await open(page, '/today', 'Up next');

  await recordGif(page, 'demo.gif', async () => {
    await sleep(1200);
    // Quick capture from anywhere.
    await page.keyboard.press('Control+k');
    await sleep(500);
    await page.getByPlaceholder('What needs to get done?').pressSequentially('Prepare slides for Monday', { delay: 55 });
    await sleep(400);
    await page.keyboard.press('Enter');
    await sleep(1400);
    // Tick a task: it stays, crossed out.
    await page.getByRole('link', { name: 'Tasks', exact: true }).click();
    await sleep(1300);
    await page.getByRole('checkbox', { name: /Complete/ }).first().click();
    await sleep(1600);
    // Check off a habit: the streak grows.
    await page.getByRole('link', { name: 'Habits', exact: true }).click();
    await sleep(1300);
    await page.getByRole('checkbox', { name: /done today/ }).first().click();
    await sleep(2200);
    // Progress over time.
    await page.getByRole('link', { name: 'Analytics', exact: true }).click();
    await sleep(2600);
  });
  await page.context().close();
}

mkdirSync(OUT, { recursive: true });
await seed();
const browser = await chromium.launch();
try {
  console.log('Capturing:');
  await stills(browser);
  await demoGif(browser);
} finally {
  await browser.close();
}
