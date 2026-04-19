// ── 1. Constants & State ──
const COLS  = 21;
const ROWS  = 21;
const CELL  = 420 / COLS;

const canvas = document.getElementById('c');
const ctx    = canvas.getContext('2d');

const scoreEl  = document.getElementById('score');
const hiEl     = document.getElementById('hi');
const levelEl  = document.getElementById('level');
const overlay  = document.getElementById('overlay');
const ovTitle  = document.getElementById('ov-title');
const ovSub    = document.getElementById('ov-sub');
const ovScore  = document.getElementById('ov-score');
const startBtn = document.getElementById('start-btn');

const COLORS = {
  bg:        '#0d1117',
  grid:      '#161b22',
  head:      '#58a6ff',
  body1:     '#1f6feb',
  body2:     '#388bfd',
  food:      '#f85149',
  foodGlow:  'rgba(248,81,73,0.3)',
  bonus:     '#ffa657',
  bonusGlow: 'rgba(255,166,87,0.3)',
  dead:      '#6e7681',
};

let snake, dir, next, food, bonus;
let score, hi = 0, level;
let ticks, speed, running;
let animId, bonusTimer;


// ── 2. Helper Functions ──
function rand(min, max) {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function freeCell(snake, food) {
  while (true) {
    const p = { x: rand(1, COLS - 2), y: rand(1, ROWS - 2) };
    const onSnake = snake.some(s => s.x === p.x && s.y === p.y);
    const onFood  = food && food.x === p.x && food.y === p.y;
    if (!onSnake && !onFood) return p;
  }
}


// ── 3. Init ──
function init() {
  snake = [
    { x: 10, y: 10 },
    { x:  9, y: 10 },
    { x:  8, y: 10 },
  ];
  dir  = { x: 1, y: 0 };
  next = { x: 1, y: 0 };
  food       = freeCell(snake, null);
  bonus      = null;
  bonusTimer = 0;
  score = 0;
  level = 1;
  ticks = 0;
  speed = 150;
  scoreEl.textContent = '0';
  levelEl.textContent = '1';
}


// ── 4. STEP 6 — Drawing ──
function drawGrid() {
  ctx.fillStyle = COLORS.bg;
  ctx.fillRect(0, 0, 420, 420);
  ctx.strokeStyle = COLORS.grid;
  ctx.lineWidth = 0.5;
  for (let x = 0; x <= COLS; x++) {
    ctx.beginPath();
    ctx.moveTo(x * CELL, 0);
    ctx.lineTo(x * CELL, 420);
    ctx.stroke();
  }
  for (let y = 0; y <= ROWS; y++) {
    ctx.beginPath();
    ctx.moveTo(0, y * CELL);
    ctx.lineTo(420, y * CELL);
    ctx.stroke();
  }
}

function drawCell(x, y, color, radius = 3) {
  const px = x * CELL + 1;
  const py = y * CELL + 1;
  const s  = CELL - 2;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.roundRect(px, py, s, s, radius);
  ctx.fill();
}

function drawGlow(x, y, color, radius = 18) {
  const cx = x * CELL + CELL / 2;
  const cy = y * CELL + CELL / 2;
  const gradient = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
  gradient.addColorStop(0, color);
  gradient.addColorStop(1, 'transparent');
  ctx.fillStyle = gradient;
  ctx.fillRect(cx - radius, cy - radius, radius * 2, radius * 2);
}

function drawFood(f, color, glowColor) {
  drawGlow(f.x, f.y, glowColor);
  drawCell(f.x, f.y, color, 6);
  const cx = f.x * CELL + CELL / 2;
  const cy = f.y * CELL + CELL / 2;
  ctx.fillStyle = 'rgba(255,255,255,0.35)';
  ctx.beginPath();
  ctx.arc(cx - 2, cy - 3, 2.5, 0, Math.PI * 2);
  ctx.fill();
}

function draw(dead = false) {
  drawGrid();
  if (food)  drawFood(food,  dead ? COLORS.dead : COLORS.food,  COLORS.foodGlow);
  if (bonus) drawFood(bonus, dead ? COLORS.dead : COLORS.bonus, COLORS.bonusGlow);
  snake.forEach((seg, i) => {
    let color;
    if (dead)       color = COLORS.dead;
    else if (i === 0) color = COLORS.head;
    else            color = i % 2 === 0 ? COLORS.body1 : COLORS.body2;
    drawCell(seg.x, seg.y, color, i === 0 ? 5 : 3);
    if (i === 0 && !dead) {
      const ex = seg.x * CELL + CELL / 2;
      const ey = seg.y * CELL + CELL / 2;
      const eyeOffsets = [
        { x:  dir.y * 3, y: -dir.x * 3 },
        { x: -dir.y * 3, y:  dir.x * 3 },
      ];
      eyeOffsets.forEach(offset => {
        ctx.fillStyle = '#0d1117';
        ctx.beginPath();
        ctx.arc(ex + offset.x + dir.x * 3, ey + offset.y + dir.y * 3, 2.2, 0, Math.PI * 2);
        ctx.fill();
      });
    }
  });
  if (bonus && bonusTimer > 0) {
    const percentage = bonusTimer / 120;
    ctx.fillStyle = 'rgba(255,166,87,0.8)';
    ctx.fillRect(bonus.x * CELL + 1, bonus.y * CELL + CELL - 4, (CELL - 2) * percentage, 3);
  }
}


// ── 5. STEP 7 — Game Loop ──
let lastTime = 0;

function loop(ts) {
  if (!running) return;
  animId = requestAnimationFrame(loop);
  if (ts - lastTime < speed) return;
  lastTime = ts;
  ticks++;
  dir = { ...next };
  const head = { x: snake[0].x + dir.x, y: snake[0].y + dir.y };
  const hitWall = head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS;
  const hitSelf = snake.some(seg => seg.x === head.x && seg.y === head.y);
  if (hitWall || hitSelf) { gameOver(); return; }
  snake.unshift(head);
  let ate = false;
  if (food && head.x === food.x && head.y === food.y) {
    score += level;
    food   = freeCell(snake, bonus);
    ate    = true;
    if (score % 5 === 0) {
      level++;
      speed = Math.max(60, speed - 12);
      levelEl.textContent = level;
    }
    if (!bonus && Math.random() < 0.3) {
      bonus      = freeCell(snake, food);
      bonusTimer = 120;
    }
  } else if (bonus && head.x === bonus.x && head.y === bonus.y) {
    score += level * 3;
    bonus  = null;
    ate    = true;
  } else {
    snake.pop();
  }
  if (ate) {
    scoreEl.textContent = score;
    if (score > hi) { hi = score; hiEl.textContent = hi; }
  }
  if (bonus) {
    bonusTimer--;
    if (bonusTimer <= 0) bonus = null;
  }
  draw();
}

function gameOver() {
  running = false;
  cancelAnimationFrame(animId);
  draw(true);
  setTimeout(() => {
    ovTitle.textContent   = 'Game Over';
    ovSub.textContent     = 'Better luck next time!';
    ovScore.style.display = 'block';
    ovScore.textContent   = score;
    startBtn.textContent  = 'Play Again';
    overlay.style.display = 'flex';
  }, 350);
}


// ── 6. STEP 8 — Input & Start ──
document.addEventListener('keydown', e => {
  if (!running) return;
  const map = {
    ArrowUp:    { x:  0, y: -1 },
    ArrowDown:  { x:  0, y:  1 },
    ArrowLeft:  { x: -1, y:  0 },
    ArrowRight: { x:  1, y:  0 },
  };
  const d = map[e.key];
  if (d && !(d.x === -dir.x && d.y === -dir.y)) {
    next = d;
    e.preventDefault();
  }
});

document.querySelectorAll('.ctrl-btn').forEach(btn => {
  const handle = e => {
    if (!running) return;
    const map = {
      UP:    { x:  0, y: -1 },
      DOWN:  { x:  0, y:  1 },
      LEFT:  { x: -1, y:  0 },
      RIGHT: { x:  1, y:  0 },
    };
    const d = map[btn.dataset.dir];
    if (d && !(d.x === -dir.x && d.y === -dir.y)) next = d;
    e.preventDefault();
  };
  btn.addEventListener('touchstart', handle, { passive: false });
  btn.addEventListener('mousedown',  handle);
});

startBtn.addEventListener('click', () => {
  overlay.style.display = 'none';
  ovScore.style.display = 'none';
  init();
  running  = true;
  lastTime = 0;
  animId   = requestAnimationFrame(loop);
});

// Draw static board on first load
draw();