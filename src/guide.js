// 攻略：把这一关的正确机理画出来（结构式 + 弯箭头），不写文字。
// 每个阶段的结构都用游戏自己的反应规则从新分子推出来，保证和场上发生的一致。
import { spawn, newId } from './species.js';
import { drawEntity, worldPos, lonePairAt } from './draw.js';
import { collide, split, expel } from './react.js';

export const GUIDE_W = 780, GUIDE_H = 245;
const S = 1; // 机理图缩放；下面的坐标都是缩放前的
const INK = '#b03a2e';
const copy = e => JSON.parse(JSON.stringify(e));
const at = (e, id) => e.atoms.find(a => a.id.endsWith(':' + id) || a.id === id);
const mid = (p, q) => [(p[0] + q[0]) / 2, (p[1] + q[1]) / 2];
const toward = (p, q, d) => { const L = Math.hypot(q[0] - p[0], q[1] - p[1]) || 1; return [p[0] + (q[0] - p[0]) / L * d, p[1] + (q[1] - p[1]) / L * d]; };
const place = (e, x, y) => { e.x = x; e.y = y; return e; };

function anion() { const e = spawn('hbr', 0, 0); split(e); return e; } // HBr 拆完剩下的就是 Br⁻
function proton() { return { x: 0, y: 0, th: 0, atoms: [{ id: newId('H'), el: 'H', h: 0, lp: 0, x: 0, y: 0 }], bonds: [] }; }

// 弯箭头：从电子来源指向去处。bend 正负决定往哪边鼓
function curved(c, from, to, bend = 0.4) {
  const [x1, y1] = from, [x2, y2] = to, dx = x2 - x1, dy = y2 - y1;
  const cx = (x1 + x2) / 2 - dy * bend, cy = (y1 + y2) / 2 + dx * bend;
  const [ex, ey] = toward(to, [cx, cy], 6);
  c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 1.8;
  c.beginPath(); c.moveTo(x1, y1); c.quadraticCurveTo(cx, cy, ex, ey); c.stroke();
  const a = Math.atan2(ey - cy, ex - cx);
  c.beginPath(); c.moveTo(ex + Math.cos(a) * 4, ey + Math.sin(a) * 4);
  c.lineTo(ex - Math.cos(a - 0.4) * 11, ey - Math.sin(a - 0.4) * 11);
  c.lineTo(ex - Math.cos(a + 0.4) * 11, ey - Math.sin(a + 0.4) * 11);
  c.closePath(); c.fill();
}

function reactionArrow(c, x, y) {
  c.strokeStyle = '#111'; c.fillStyle = '#111'; c.lineWidth = 2;
  c.beginPath(); c.moveTo(x - 25, y); c.lineTo(x + 20, y); c.stroke();
  c.beginPath(); c.moveTo(x + 27, y); c.lineTo(x + 16, y - 6); c.lineTo(x + 16, y + 6); c.closePath(); c.fill();
}

const W = worldPos;

// 电离：H–Br 键的电子对整对留给电负性大的 Br。只有一个分子，放大画
function ionization(c) {
  c.save();
  c.scale(1.7, 1.7);
  const h = place(spawn('hbr', 0, 0), 130, 72);
  drawEntity(c, h);
  const H = W(h, at(h, 'H')), Br = W(h, at(h, 'Br'));
  // 键很短，箭头从键上方拱到 Br 头顶，才看得出来
  const m = mid(H, Br);
  curved(c, [m[0], m[1] - 8], [Br[0] + 4, Br[1] - 22], -1.1);
  reactionArrow(c, 222, 72);

  const br = copy(h);
  split(br);
  drawEntity(c, place(proton(), 300, 72)); drawEntity(c, place(br, 360, 72));
  c.restore();
}

// 第 2 关：π 键进攻 H⁺ 得仲碳正离子，Br⁻ 再进攻 C⁺
function addition(c) {
  const p = place(spawn('propene', 0, 0), 85, 140), h = place(proton(), 190, 70);
  drawEntity(c, p); drawEntity(c, h);
  curved(c, mid(W(p, at(p, 'C1')), W(p, at(p, 'C2'))), W(h, h.atoms[0]), 0.35);
  reactionArrow(c, 255, 130);

  const cat = copy(p), hb = copy(h);
  collide(hb, hb.atoms[0], cat, at(cat, 'C1'), Infinity);
  place(cat, 385, 150);
  const br = place(anion(), 470, 65);
  drawEntity(c, cat); drawEntity(c, br);
  curved(c, lonePairAt(br, br.atoms[0], 3), W(cat, at(cat, 'C2')), -0.3);
  reactionArrow(c, 535, 130);

  const prod = copy(cat), b2 = copy(br);
  collide(b2, b2.atoms[0], prod, at(prod, 'C2'), 0);
  drawEntity(c, place(prod, 670, 145));
}

// 第 3 关：tBuO⁻ 拔 C6 上的 H 得碳负离子，碳负离子的孤对成 C=C、推出 Br⁻ 得苯
function elimination(c) {
  const sub = place(spawn('bromocyclohexadiene', 0, 0), 175, 135), base = spawn('tbuo', 0, 0);
  // 被拔的那个 H 显式画出来，箭头才有地方指
  const show = copy(sub), c6 = at(show, 'C6');
  c6.h = 1;
  const hId = newId('Hx');
  show.atoms.push({ id: hId, el: 'H', h: 0, lp: 0, x: c6.x - 36, y: c6.y - 21 });
  show.bonds.push({ a: c6.id, b: hId, order: 1 });
  const hPos = W(show, at(show, hId)), oLocal = at(base, 'O');
  place(base, hPos[0] - 30 - oLocal.x, hPos[1] - 55);
  drawEntity(c, show); drawEntity(c, base);
  const oPos = W(base, at(base, 'O')), c6Pos = W(show, c6);
  curved(c, lonePairAt(base, at(base, 'O'), 2), hPos, -0.4);
  curved(c, mid(c6Pos, hPos), c6Pos, -0.9);
  reactionArrow(c, 300, 130);

  const carb = copy(sub), b = copy(base);
  collide(b, at(b, 'O'), carb, at(carb, 'C6'), Infinity);
  place(carb, 455, 135);
  drawEntity(c, carb); drawEntity(c, place(b, 545, 35));
  const C5 = W(carb, at(carb, 'C5')), C6 = W(carb, at(carb, 'C6')), Br = W(carb, at(carb, 'Br'));
  curved(c, lonePairAt(carb, at(carb, 'C6')), mid(C5, C6), 0.9);
  curved(c, mid(C5, Br), Br, 0.6);
  reactionArrow(c, 575, 130);

  const ben = copy(carb);
  const { br } = expel(ben);
  drawEntity(c, place(ben, 670, 120));
  drawEntity(c, { x: 712, y: 205, th: 0, atoms: [br], bonds: [] });
}

const SCHEMES = { ionization, addition, elimination };

export function drawGuide(canvas, level) {
  const c = canvas.getContext('2d'), dpr = Math.min(3, window.devicePixelRatio || 1);
  if (canvas.width !== GUIDE_W * dpr) { canvas.width = GUIDE_W * dpr; canvas.height = GUIDE_H * dpr; }
  c.setTransform(dpr, 0, 0, dpr, 0, 0);
  c.fillStyle = '#fff'; c.fillRect(0, 0, GUIDE_W, GUIDE_H);
  c.setTransform(S * dpr, 0, 0, S * dpr, 0, 0);
  SCHEMES[level.scheme]?.(c);
  c.setTransform(1, 0, 0, 1, 0, 0);
}
