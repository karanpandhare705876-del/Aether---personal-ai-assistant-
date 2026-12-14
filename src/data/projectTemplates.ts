import { ProjectCategory, WorkspaceFile } from "../types/aether";

export interface ProjectTemplate {
  id: string;
  name: string;
  category: ProjectCategory;
  description: string;
  files: WorkspaceFile[];
}

export const PROJECT_TEMPLATES: ProjectTemplate[] = [
  {
    id: "modern-website-starter",
    name: "Modern Website Starter",
    category: "website",
    description: "Responsive multi-section landing website with clean typography and contact form.",
    files: [
      {
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Helios Studio — Modern Website</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <header class="nav">
    <span class="brand">Helios Studio</span>
    <nav>
      <a href="#work">Work</a>
      <a href="#contact">Contact</a>
    </nav>
  </header>
  <main class="hero">
    <h1>Digital architecture engineered for clarity.</h1>
    <p>Fast, responsive web experiences designed from first principles.</p>
    <a class="cta" href="#contact">Start a Project</a>
  </main>
  <section id="work" class="grid">
    <article class="card"><h2>Design Systems</h2><p>Accessible component foundations built to scale cleanly.</p></article>
    <article class="card"><h2>Web Engineering</h2><p>High-performance interactive interfaces across desktop and mobile.</p></article>
  </section>
  <section id="contact" class="contact">
    <h2>Contact</h2>
    <form id="contact-form">
      <input id="email" type="email" placeholder="you@example.com" required />
      <button type="submit">Send Inquiry</button>
    </form>
    <p id="status" class="status"></p>
  </section>
  <script src="./script.js"></script>
</body>
</html>
`,
      },
      {
        path: "styles.css",
        content: `* { box-sizing: border-box; margin: 0; padding: 0; }
body { font-family: system-ui, sans-serif; background: #070b14; color: #f1f5f9; padding: 24px; line-height: 1.5; }
.nav { max-width: 920px; margin: 0 auto 48px; display: flex; justify-content: space-between; align-items: center; }
.brand { font-weight: 700; font-size: 1.1rem; }
.nav nav { display: flex; gap: 20px; }
.nav a { color: #94a3b8; text-decoration: none; font-size: 0.9rem; }
.hero { max-width: 920px; margin: 0 auto 48px; }
.hero h1 { font-size: clamp(1.8rem, 4vw, 3rem); margin-bottom: 12px; }
.hero p { color: #94a3b8; margin-bottom: 20px; }
.cta { display: inline-block; background: #0284c7; color: #fff; padding: 10px 18px; border-radius: 8px; text-decoration: none; font-weight: 600; }
.grid { max-width: 920px; margin: 0 auto 48px; display: grid; gap: 16px; grid-template-columns: repeat(auto-fit, minmax(240px, 1fr)); }
.card { background: #0f172a; border: 1px solid #1e293b; border-radius: 12px; padding: 20px; }
.card h2 { font-size: 1.05rem; margin-bottom: 8px; }
.card p { color: #94a3b8; font-size: 0.9rem; }
.contact { max-width: 920px; margin: 0 auto; background: #0f172a; border: 1px solid #1e293b; border-radius: 12px; padding: 24px; }
.contact form { display: flex; gap: 10px; margin-top: 12px; flex-wrap: wrap; }
.contact input { flex: 1; min-width: 200px; background: #060913; border: 1px solid #334155; color: #f8fafc; padding: 10px 12px; border-radius: 8px; }
.contact button { background: #0284c7; color: #fff; border: none; padding: 10px 18px; border-radius: 8px; font-weight: 600; cursor: pointer; }
.status { margin-top: 10px; font-size: 0.85rem; color: #38bdf8; }
`,
      },
      {
        path: "script.js",
        content: `document.getElementById("contact-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const email = document.getElementById("email")?.value?.trim();
  const status = document.getElementById("status");
  if (status && email) {
    status.textContent = "Inquiry recorded for " + email;
  }
});
`,
      },
    ],
  },
  {
    id: "orbital-web-app",
    name: "Interactive Web Dashboard",
    category: "web",
    description: "Responsive task & focus workspace with local persistence and tests.",
    files: [
      {
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Focus Grid — Workspace</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <main class="shell">
    <header class="topbar">
      <div>
        <h1>Focus Grid</h1>
        <p class="subtitle">Organize active sprint tasks and track daily completion.</p>
      </div>
      <div class="summary" id="summary">0 / 0 completed</div>
    </header>

    <form id="task-form" class="composer">
      <input id="task-input" type="text" placeholder="Add a new deliverable..." required />
      <select id="priority-select">
        <option value="high">High</option>
        <option value="normal" selected>Normal</option>
        <option value="low">Low</option>
      </select>
      <button type="submit">Add Task</button>
    </form>

    <ul id="task-list" class="task-list"></ul>
  </main>
  <script src="./app.js"></script>
</body>
</html>
`,
      },
      {
        path: "styles.css",
        content: `* {
  box-sizing: border-box;
  margin: 0;
  padding: 0;
}

body {
  font-family: system-ui, -apple-system, sans-serif;
  background: #090d16;
  color: #e2e8f0;
  min-height: 100vh;
  padding: 24px;
}

.shell {
  max-width: 720px;
  margin: 0 auto;
  background: #101726;
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 14px;
  padding: 24px;
}

.topbar {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
  gap: 16px;
  margin-bottom: 20px;
}

h1 {
  font-size: 1.4rem;
  font-weight: 700;
  color: #f8fafc;
}

.subtitle {
  color: #94a3b8;
  font-size: 0.875rem;
  margin-top: 4px;
}

.summary {
  font-variant-numeric: tabular-nums;
  font-size: 0.85rem;
  color: #38bdf8;
  font-weight: 600;
}

.composer {
  display: flex;
  gap: 8px;
  margin-bottom: 18px;
}

.composer input,
.composer select {
  background: #070b13;
  border: 1px solid rgba(148, 163, 184, 0.22);
  color: #f8fafc;
  padding: 10px 12px;
  border-radius: 8px;
  font-size: 0.9rem;
}

.composer input {
  flex: 1;
}

.composer button {
  background: #0284c7;
  color: #fff;
  border: none;
  padding: 10px 16px;
  border-radius: 8px;
  font-weight: 600;
  cursor: pointer;
}

.composer button:hover {
  background: #0ea5e9;
}

.task-list {
  list-style: none;
  display: flex;
  flex-direction: column;
  gap: 8px;
}

.task-item {
  display: flex;
  align-items: center;
  justify-content: space-between;
  gap: 12px;
  padding: 12px 14px;
  background: #0b111e;
  border: 1px solid rgba(148, 163, 184, 0.14);
  border-radius: 10px;
}

.task-left {
  display: flex;
  align-items: center;
  gap: 10px;
}

.task-item.done .task-title {
  text-decoration: line-through;
  color: #64748b;
}

.task-meta {
  font-size: 0.78rem;
  color: #94a3b8;
}

.remove-btn {
  background: transparent;
  border: 1px solid rgba(248, 113, 113, 0.35);
  color: #fca5a5;
  padding: 4px 10px;
  border-radius: 6px;
  font-size: 0.78rem;
  cursor: pointer;
}
`,
      },
      {
        path: "app.js",
        content: `const STORAGE_KEY = "focus-grid-tasks-v1";

function loadTasks() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  return [
    { id: 1, title: "Review Gemini API endpoints", priority: "high", done: true },
    { id: 2, title: "Test Live Preview runtime bridge", priority: "normal", done: false },
  ];
}

let tasks = loadTasks();

function saveTasks() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
  } catch {}
}

function render() {
  const list = document.getElementById("task-list");
  const summary = document.getElementById("summary");
  if (!list || !summary) return;

  const completed = tasks.filter((t) => t.done).length;
  summary.textContent = \`\${completed} / \${tasks.length} completed\`;

  list.innerHTML = "";
  for (const task of tasks) {
    const li = document.createElement("li");
    li.className = "task-item" + (task.done ? " done" : "");

    const left = document.createElement("label");
    left.className = "task-left";
    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.checked = task.done;
    checkbox.addEventListener("change", () => {
      task.done = checkbox.checked;
      saveTasks();
      render();
    });

    const title = document.createElement("span");
    title.className = "task-title";
    title.textContent = task.title;

    const meta = document.createElement("span");
    meta.className = "task-meta";
    meta.textContent = "· " + task.priority;

    left.append(checkbox, title, meta);

    const removeBtn = document.createElement("button");
    removeBtn.className = "remove-btn";
    removeBtn.textContent = "Remove";
    removeBtn.addEventListener("click", () => {
      tasks = tasks.filter((t) => t.id !== task.id);
      saveTasks();
      render();
    });

    li.append(left, removeBtn);
    list.append(li);
  }
}

document.getElementById("task-form")?.addEventListener("submit", (e) => {
  e.preventDefault();
  const input = document.getElementById("task-input");
  const select = document.getElementById("priority-select");
  if (!input || !input.value.trim()) return;
  tasks.unshift({
    id: Date.now(),
    title: input.value.trim(),
    priority: select ? select.value : "normal",
    done: false,
  });
  input.value = "";
  saveTasks();
  render();
});

render();
`,
      },
      {
        path: "package.json",
        content: `{
  "name": "focus-grid-app",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "test": "node --test tests/tasks.test.js"
  }
}
`,
      },
      {
        path: "tests/tasks.test.js",
        content: `import test from "node:test";
import assert from "node:assert/strict";

function countCompleted(items) {
  return items.filter((item) => Boolean(item.done)).length;
}

test("countCompleted accurately counts finished tasks", () => {
  const sample = [
    { id: 1, done: true },
    { id: 2, done: false },
    { id: 3, done: true },
  ];
  assert.equal(countCompleted(sample), 2);
});
`,
      },
    ],
  },
  {
    id: "starlight-arcade-game",
    name: "2D Canvas Arcade Game",
    category: "game",
    description: "Interactive 60fps Canvas starfighter defender game with keyboard & touch controls.",
    files: [
      {
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Aether Vector — Arcade</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <div class="game-wrap">
    <div class="hud">
      <span>Score: <strong id="score">0</strong></span>
      <span>Shields: <strong id="lives">3</strong></span>
      <button id="restart-btn" type="button">Restart</button>
    </div>
    <canvas id="arena" width="640" height="420"></canvas>
    <p class="controls">Move with Arrow Keys or A/D · Space to Fire · Tap canvas on touch</p>
  </div>
  <script src="./game.js"></script>
</body>
</html>
`,
      },
      {
        path: "styles.css",
        content: `body {
  margin: 0;
  background: #050811;
  color: #e2e8f0;
  font-family: system-ui, sans-serif;
  display: flex;
  justify-content: center;
  align-items: center;
  min-height: 100vh;
}
.game-wrap {
  width: 100%;
  max-width: 660px;
  padding: 16px;
}
.hud {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 10px;
  font-variant-numeric: tabular-nums;
}
.hud button {
  background: #0284c7;
  color: #fff;
  border: none;
  padding: 6px 14px;
  border-radius: 6px;
  font-weight: 600;
  cursor: pointer;
}
canvas {
  width: 100%;
  height: auto;
  border-radius: 10px;
  border: 1px solid rgba(56, 189, 248, 0.35);
  background: radial-gradient(circle at 50% 25%, #0e1a33 0%, #04070f 100%);
  display: block;
}
.controls {
  margin-top: 8px;
  font-size: 0.82rem;
  color: #94a3b8;
  text-align: center;
}
`,
      },
      {
        path: "game.js",
        content: `const canvas = document.getElementById("arena");
const ctx = canvas.getContext("2d");
const scoreEl = document.getElementById("score");
const livesEl = document.getElementById("lives");

const keys = new Set();
let player = { x: canvas.width / 2, y: canvas.height - 34, w: 34, speed: 5.5 };
let bullets = [];
let enemies = [];
let score = 0;
let lives = 3;
let frame = 0;
let gameOver = false;

function resetGame() {
  player.x = canvas.width / 2;
  bullets = [];
  enemies = [];
  score = 0;
  lives = 3;
  frame = 0;
  gameOver = false;
  scoreEl.textContent = "0";
  livesEl.textContent = "3";
}

function fire() {
  if (gameOver) return;
  bullets.push({ x: player.x, y: player.y - 14, vy: -8 });
}

window.addEventListener("keydown", (e) => {
  keys.add(e.code);
  if (e.code === "Space") {
    e.preventDefault();
    fire();
  }
});
window.addEventListener("keyup", (e) => keys.delete(e.code));

canvas.addEventListener("pointerdown", (e) => {
  const rect = canvas.getBoundingClientRect();
  const px = ((e.clientX - rect.left) / rect.width) * canvas.width;
  player.x = px;
  fire();
});

document.getElementById("restart-btn").addEventListener("click", resetGame);

function loop() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);

  if (!gameOver) {
    if (keys.has("ArrowLeft") || keys.has("KeyA")) player.x -= player.speed;
    if (keys.has("ArrowRight") || keys.has("KeyD")) player.x += player.speed;
    player.x = Math.max(24, Math.min(canvas.width - 24, player.x));

    frame++;
    if (frame % 42 === 0) {
      enemies.push({
        x: 28 + Math.random() * (canvas.width - 56),
        y: -16,
        r: 13,
        vy: 1.8 + Math.min(2.5, score * 0.02),
      });
    }

    bullets = bullets.filter((b) => {
      b.y += b.vy;
      return b.y > -10;
    });

    for (let i = enemies.length - 1; i >= 0; i--) {
      const en = enemies[i];
      en.y += en.vy;

      let hit = false;
      for (let j = bullets.length - 1; j >= 0; j--) {
        const b = bullets[j];
        if (Math.hypot(en.x - b.x, en.y - b.y) < en.r + 5) {
          bullets.splice(j, 1);
          enemies.splice(i, 1);
          score += 10;
          scoreEl.textContent = String(score);
          hit = true;
          break;
        }
      }
      if (hit) continue;

      if (en.y > canvas.height + 16) {
        enemies.splice(i, 1);
        lives -= 1;
        livesEl.textContent = String(Math.max(0, lives));
        if (lives <= 0) gameOver = true;
      }
    }
  }

  // Draw player ship
  ctx.fillStyle = "#38bdf8";
  ctx.beginPath();
  ctx.moveTo(player.x, player.y - 14);
  ctx.lineTo(player.x - 16, player.y + 12);
  ctx.lineTo(player.x + 16, player.y + 12);
  ctx.closePath();
  ctx.fill();

  // Draw bullets
  ctx.fillStyle = "#bae6fd";
  for (const b of bullets) {
    ctx.fillRect(b.x - 2, b.y - 8, 4, 12);
  }

  // Draw enemies
  ctx.strokeStyle = "#f97316";
  ctx.lineWidth = 2;
  for (const en of enemies) {
    ctx.beginPath();
    ctx.arc(en.x, en.y, en.r, 0, Math.PI * 2);
    ctx.stroke();
  }

  if (gameOver) {
    ctx.fillStyle = "rgba(5, 8, 17, 0.78)";
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    ctx.fillStyle = "#f8fafc";
    ctx.font = "bold 26px system-ui";
    ctx.textAlign = "center";
    ctx.fillText("Game Over — Final Score: " + score, canvas.width / 2, canvas.height / 2);
  }

  requestAnimationFrame(loop);
}

loop();
`,
      },
    ],
  },
  {
    id: "mobile-pulse-app",
    name: "Mobile Wellness App",
    category: "mobile",
    description: "Touch-first mobile hydration & habit tracker designed for Mobile Preview.",
    files: [
      {
        path: "index.html",
        content: `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>Hydra Mobile</title>
  <link rel="stylesheet" href="./styles.css" />
</head>
<body>
  <div class="app">
    <header class="header">
      <h1>Daily Hydration</h1>
      <p id="goal-label">1,250 / 2,500 ml</p>
    </header>
    <section class="ring-card">
      <div class="meter-bar"><div class="meter-fill" id="meter-fill"></div></div>
      <div class="pct" id="pct">50%</div>
      <div class="actions">
        <button data-ml="250">+250 ml</button>
        <button data-ml="500">+500 ml</button>
        <button id="reset-btn" class="secondary">Reset</button>
      </div>
    </section>
    <section class="log">
      <h2>Today's Entries</h2>
      <ul id="entries"></ul>
    </section>
  </div>
  <script src="./app.js"></script>
</body>
</html>
`,
      },
      {
        path: "styles.css",
        content: `body {
  margin: 0;
  font-family: system-ui, -apple-system, sans-serif;
  background: #070b14;
  color: #f1f5f9;
}
.app {
  max-width: 420px;
  margin: 0 auto;
  padding: 20px 16px;
}
.header h1 {
  font-size: 1.35rem;
  margin: 0 0 4px;
}
.header p {
  margin: 0;
  color: #38bdf8;
  font-weight: 600;
  font-variant-numeric: tabular-nums;
}
.ring-card {
  margin-top: 18px;
  background: #101829;
  border: 1px solid rgba(148, 163, 184, 0.16);
  border-radius: 14px;
  padding: 18px;
}
.meter-bar {
  height: 12px;
  background: #060912;
  border-radius: 6px;
  overflow: hidden;
}
.meter-fill {
  height: 100%;
  width: 50%;
  background: linear-gradient(90deg, #0284c7, #38bdf8);
  transition: width 200ms ease;
}
.pct {
  margin-top: 10px;
  font-size: 1.6rem;
  font-weight: 700;
  font-variant-numeric: tabular-nums;
}
.actions {
  display: flex;
  gap: 8px;
  margin-top: 14px;
}
.actions button {
  flex: 1;
  min-height: 44px;
  border-radius: 10px;
  border: none;
  background: #0284c7;
  color: #fff;
  font-weight: 600;
  cursor: pointer;
}
.actions button.secondary {
  background: #1e293b;
  color: #cbd5e1;
}
.log {
  margin-top: 20px;
}
.log h2 {
  font-size: 0.95rem;
  color: #94a3b8;
  margin-bottom: 10px;
}
.log ul {
  list-style: none;
  padding: 0;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.log li {
  display: flex;
  justify-content: space-between;
  padding: 10px 12px;
  background: #0d1422;
  border-radius: 10px;
  font-size: 0.88rem;
}
`,
      },
      {
        path: "app.js",
        content: `const GOAL = 2500;
let total = 1250;
let entries = [
  { amount: 500, time: "08:30 AM" },
  { amount: 750, time: "12:15 PM" },
];

function render() {
  const pct = Math.min(100, Math.round((total / GOAL) * 100));
  document.getElementById("goal-label").textContent = \`\${total.toLocaleString()} / \${GOAL.toLocaleString()} ml\`;
  document.getElementById("pct").textContent = \`\${pct}%\`;
  document.getElementById("meter-fill").style.width = \`\${pct}%\`;
  const list = document.getElementById("entries");
  list.innerHTML = entries
    .map((e) => \`<li><span>+\${e.amount} ml</span><span>\${e.time}</span></li>\`)
    .join("");
}

document.querySelectorAll("button[data-ml]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const ml = Number(btn.getAttribute("data-ml"));
    total += ml;
    entries.unshift({
      amount: ml,
      time: new Date().toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" }),
    });
    render();
  });
});

document.getElementById("reset-btn").addEventListener("click", () => {
  total = 0;
  entries = [];
  render();
});

render();
`,
      },
    ],
  },
  {
    id: "node-ts-engine",
    name: "Node / TypeScript CLI + Tests",
    category: "node",
    description: "Server-executed TypeScript module with built-in Node test suite.",
    files: [
      {
        path: "src/calculator.ts",
        content: `export interface InvoiceLine {
  item: string;
  qty: number;
  unitPrice: number;
}

export function calculateInvoiceTotal(
  lines: InvoiceLine[],
  taxRate = 0.08
): { subtotal: number; tax: number; total: number } {
  const subtotal = lines.reduce((sum, l) => sum + l.qty * l.unitPrice, 0);
  const tax = Number((subtotal * taxRate).toFixed(2));
  const total = Number((subtotal + tax).toFixed(2));
  return { subtotal, tax, total };
}
`,
      },
      {
        path: "src/main.ts",
        content: `import { calculateInvoiceTotal } from "./calculator.ts";

const sample = [
  { item: "Cloud Compute Node", qty: 2, unitPrice: 49.5 },
  { item: "Vector Storage (TB)", qty: 1, unitPrice: 24.0 },
];

const summary = calculateInvoiceTotal(sample, 0.08);
console.log("Invoice Summary:", JSON.stringify(summary, null, 2));
`,
      },
      {
        path: "tests/calculator.test.ts",
        content: `import test from "node:test";
import assert from "node:assert/strict";
import { calculateInvoiceTotal } from "../src/calculator.ts";

test("calculateInvoiceTotal computes subtotal, tax, and total", () => {
  const res = calculateInvoiceTotal([
    { item: "Widget", qty: 2, unitPrice: 50 },
  ], 0.1);
  assert.equal(res.subtotal, 100);
  assert.equal(res.tax, 10);
  assert.equal(res.total, 110);
});
`,
      },
      {
        path: "package.json",
        content: `{
  "name": "aether-ts-cli",
  "version": "1.0.0",
  "type": "module",
  "scripts": {
    "start": "npx tsx src/main.ts",
    "test": "npx tsx --test tests/calculator.test.ts"
  }
}
`,
      },
    ],
  },
];
