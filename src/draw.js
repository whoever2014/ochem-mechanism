// 在 canvas 上画教科书式结构：元素符号、隐式 H、单/双键、孤对电子、带圈电荷。
// 分子可以转：原子位置随 th 旋转，文字保持正向；隐式 H 每帧挑最空的一侧写。
import { charge, neighbors } from './chem.js';

const SIDES = [[0, 'right'], [180, 'left'], [-90, 'up'], [90, 'down']];
const H_ANGLE = { right: 0, down: 90, left: 180, up: -90 };
export const HAND = '"Caveat", "Long Cang", cursive';
const FONT = `700 27px ${HAND}`;
const SUB = `700 18px ${HAND}`;
const INK = '#111';
const GAP = 13; // 键线离原子中心留空
const gap = a => (a.el.length > 2 ? 24 : GAP); // tBu 这类长标签多留一点

const angDiff = (a, b) => Math.abs(((a - b) % 360 + 540) % 360 - 180);

// 原子相对分子中心的旋转后偏移
export function rot(ent, a) {
  const c = Math.cos(ent.th || 0), s = Math.sin(ent.th || 0);
  return [a.x * c - a.y * s, a.x * s + a.y * c];
}
export const worldPos = (ent, a) => { const [x, y] = rot(ent, a); return [ent.x + x, ent.y + y]; };

// 被键占用的方向（度）；withH 时也算上隐式 H
export function usedAngles(ent, a, withH = true) {
  const used = neighbors(ent, a.id).map(id => {
    const o = ent.atoms.find(t => t.id === id);
    return Math.atan2(o.y - a.y, o.x - a.x) * 180 / Math.PI;
  });
  if (withH && a.h) used.push(H_ANGLE[a.hSide]);
  return used;
}

// 在候选方向里挑离已占方向最远的一个
export function freeAngle(used, cands = [90, -90, 0, 180, 45, 135, -45, -135]) {
  let best = cands[0], bs = -1;
  for (const c of cands) {
    const s = used.length ? Math.min(...used.map(u => angDiff(c, u))) : 360;
    if (s > bs) { bs = s; best = c; }
  }
  return best;
}

// 旋转后的「画面坐标」副本：原子坐标已旋转，隐式 H 重新选边
function view(ent) {
  const v = { bonds: ent.bonds, atoms: ent.atoms.map(a => { const [x, y] = rot(ent, a); return { ...a, x, y, ref: a }; }) };
  for (const a of v.atoms) {
    if (!a.h) continue;
    // 教科书习惯写成横向的 CH₃ / H₂C；只有左右都被键挡住时才竖着写
    const used = usedAngles(v, a, false);
    const room = ang => used.length ? Math.min(...used.map(u => angDiff(ang, u))) : 360;
    const hz = room(0) >= room(180) ? 0 : 180;
    const side = room(hz) >= 70 ? hz : freeAngle(used, SIDES.map(s => s[0]));
    a.hSide = SIDES.find(s => s[0] === side)[1];
  }
  return v;
}

// 孤对电子画在哪些方向（弧度）；会把占用的方向追加进 used
function pairAngles(a, used) {
  const out = [];
  for (let i = 0; i < (a.lp || 0); i++) {
    const ang = freeAngle(used, [-90, 0, 90, 180, -45, 45, 135, -135]);
    used.push(ang);
    out.push(ang * Math.PI / 180);
  }
  return out;
}

// 某个原子第 i 对孤对电子在画面上的位置（攻略里弯箭头的起点）
export function lonePairAt(ent, atom, i = 0) {
  const v = view(ent), a = v.atoms.find(t => t.ref === atom);
  const r = pairAngles(a, usedAngles(v, a))[i];
  return [ent.x + a.x + Math.cos(r) * 18, ent.y + a.y + Math.sin(r) * 18];
}

export function drawEntity(c, ent, hot) {
  const v = view(ent), X = ent.x, Y = ent.y;
  const at = id => v.atoms.find(t => t.id === id);
  c.strokeStyle = INK; c.fillStyle = INK; c.lineWidth = 2; c.lineCap = 'round';
  for (const b of v.bonds) {
    const A = at(b.a), B = at(b.b);
    const L = Math.hypot(B.x - A.x, B.y - A.y), ux = (B.x - A.x) / L, uy = (B.y - A.y) / L;
    for (const o of b.order === 2 ? [-3, 3] : [0]) {
      c.beginPath();
      c.moveTo(X + A.x + ux * gap(A) - uy * o, Y + A.y + uy * gap(A) + ux * o);
      c.lineTo(X + B.x - ux * gap(B) - uy * o, Y + B.y - uy * gap(B) + ux * o);
      c.stroke();
    }
  }
  for (const a of v.atoms) {
    const x = X + a.x, y = Y + a.y;
    if (hot === a.ref) { c.fillStyle = 'rgba(230,140,40,0.25)'; c.beginPath(); c.arc(x, y, 16, 0, Math.PI * 2); c.fill(); }
    c.fillStyle = INK; c.font = FONT; c.textAlign = 'center'; c.textBaseline = 'alphabetic';
    c.fillText(a.el, x, y + 8);
    if (a.h) drawH(c, a, x, y);
    const used = usedAngles(v, a);
    for (const r of pairAngles(a, used)) {
      const cx = x + Math.cos(r) * (a.el === 'Br' ? 19 : 16), cy = y + Math.sin(r) * 17;
      const px = -Math.sin(r) * 3.5, py = Math.cos(r) * 3.5;
      c.beginPath(); c.arc(cx + px, cy + py, 2, 0, Math.PI * 2); c.arc(cx - px, cy - py, 2, 0, Math.PI * 2); c.fill();
    }
    const q = charge(v, a.id);
    if (q) {
      if (a.h) used.push(H_ANGLE[a.hSide] - 25, H_ANGLE[a.hSide] + 25);
      const ang = freeAngle(used, [-45, -135, 45, 135, -90, 90]) * Math.PI / 180;
      const R = a.lp ? 27 : 20, cx = x + Math.cos(ang) * R, cy = y + Math.sin(ang) * R;
      c.lineWidth = 1.3; c.strokeStyle = q > 0 ? '#c0392b' : '#2c6fbf';
      c.fillStyle = '#fff'; c.beginPath(); c.arc(cx, cy, 7.5, 0, Math.PI * 2); c.fill(); c.stroke();
      c.fillStyle = c.strokeStyle; c.font = `700 17px ${HAND}`;
      c.fillText(q > 0 ? '+' : '−', cx, cy + 4.5);
      c.lineWidth = 2; c.strokeStyle = INK;
    }
  }
}

function drawH(c, a, x, y) {
  c.font = FONT; const wH = c.measureText('H').width;
  c.font = SUB; const wS = a.h > 1 ? c.measureText(String(a.h)).width : 0;
  const w = wH + wS;
  let sx, base;
  if (a.hSide === 'right') { sx = x + 8; base = y + 8; }
  else if (a.hSide === 'left') { sx = x - 8 - w; base = y + 8; }
  else { sx = x - w / 2; base = a.hSide === 'up' ? y - 15 : y + 29; }
  c.textAlign = 'left';
  c.font = FONT; c.fillText('H', sx, base);
  if (a.h > 1) { c.font = SUB; c.fillText(String(a.h), sx + wH, base + 5); }
  c.textAlign = 'center';
}
