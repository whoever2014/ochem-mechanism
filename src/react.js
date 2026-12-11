// 撞击规则：看两个分子各自是哪个原子先碰上，直接改结构。不含具体分子知识，只看电子：
//   有空轨道的正离子（H⁺）撞 C=C 上的碳 → H 加到被撞的碳，π 键另一端变 C⁺
//   带孤对的负离子撞有空轨道的正离子（C⁺ 或 H⁺）→ 成键，合并成一个分子
//   强碱（O⁻）撞 C–Br 邻位碳 → 拔走这个碳上的 H，留下碳负离子；之后由玩家点一下，碳负离子的孤对成 π 键、Br⁻ 离开（expel）
// 其余组合不反应，返回化学上的原因（弹开）。另有 split：HBr 异裂成 H⁺ + Br⁻。
import { charge, neighbors, bond } from './chem.js';
import { usedAngles, freeAngle, rot } from './draw.js';

export const REACT_SPEED = 200;
const BOND = 42;
const DEG = ['甲基', '伯', '仲', '叔'];

const find = (ent, id) => ent.atoms.find(a => a.id === id);
const carbonsOf = (ent, a) => neighbors(ent, a.id).filter(id => find(ent, id).el === 'C').length;
const piPartner = (ent, a) => ent.bonds.find(b => b.order === 2 && (b.a === a.id || b.b === a.id) && find(ent, b.a === a.id ? b.b : b.a).el === 'C');
const isAnion = (ent, a) => a.lp > 0 && charge(ent, a.id) < 0;
// 带正电且有空轨道：C⁺（6 电子）或 H⁺（0 电子）
const isAcceptor = (ent, a) => (a.el === 'C' || a.el === 'H') && charge(ent, a.id) > 0;
const isBase = (ent, a) => a.el === 'O' && isAnion(ent, a);
const leavingOn = (ent, c) => neighbors(ent, c.id).map(id => find(ent, id)).find(x => x.el === 'Br');
const inPi = (ent, a) => ent.bonds.some(b => b.order === 2 && (b.a === a.id || b.b === a.id));

function productName(ent, c) {
  const n = ent.atoms.filter(a => a.el === 'C').length;
  if (n === 2) return '溴乙烷';
  if (n === 3) return carbonsOf(ent, c) === 2 ? '2-溴丙烷' : '1-溴丙烷';
  return '加成产物';
}

// 返回 null（无事发生）、{ bounce, msg, tone } 或反应结果 { msg, tone, remove:[实体], focus }
export function collide(A, a, B, b, vn) {
  for (const [E, e, N, n] of [[A, a, B, b], [B, b, A, a]]) {
    if (isBase(E, e) && n.el !== 'H') {
      if (n.el === 'Br') return bounce('Br 上没有 H 可拔。强碱要找的是 Br 邻位碳上的 H。');
      if (n.el !== 'C') return null;
      if (leavingOn(N, n)) return bounce('叔丁氧负离子体积大，挤不到连 Br 的碳上（SN2 受阻），它只会拔 H。去拔 Br 邻位碳上的 H。');
      if (charge(N, n.id) < 0) return bounce('这个碳已经带负电，再拔一个 H 会成双负离子，叔丁氧负离子没这么强。');
      if (!n.h) return bounce('这个碳上没有 H 可拔。');
      const cx = neighbors(N, n.id).map(id => find(N, id)).find(c => c.el === 'C' && leavingOn(N, c));
      if (!cx) return bounce('这个碳不在 C–Br 的邻位。E2 要拔的 H 和离开的 Br 必须在相邻的两个碳上。');
      if (inPi(N, n)) return bounce('这个 H 在双键碳上。拔掉它会在六元环里形成累积双键（C=C=C），张力太大，不会发生。');
      if (vn < REACT_SPEED) return bounce('碰撞能量不足，没越过活化能垒。加速再撞。', 'slow');
      return deprotonate2(E, e, N, n);
    }
    if (e.el === 'H' && isAcceptor(E, e) && n.el === 'C') {
      if (isAcceptor(N, n)) return bounce('H⁺ 和碳正离子都缺电子，不会反应。');
      const pi = piPartner(N, n);
      if (!pi) return bounce('这个碳已经饱和（4 根 σ 键，没有 π 电子可给）。去撞 C=C 上的碳。');
      if (vn < REACT_SPEED) return bounce('碰撞能量不足，没越过活化能垒。加速再撞。', 'slow');
      return protonate(E, N, n, find(N, pi.a === n.id ? pi.b : pi.a));
    }
    if (isAnion(E, e)) {
      if (isAcceptor(N, n)) return combine(E, e, N, n);
      if (n.el === 'C' && piPartner(N, n)) return bounce(`${e.el}⁻ 和 π 键都富电子，互相排斥。`);
      if (n.el === 'C') return bounce('这个碳满八隅体，没有空轨道接受 Br⁻ 的电子对。');
    }
  }
  return null;
}

const bounce = (msg, tone = 'warn') => ({ msg, tone, bounce: true });


// H–X 异裂：电子对整对留给电负性大的 X。返回分出去的 H 原子（X 留在原实体里成为 X⁻）
export function split(ent) {
  const h = ent.atoms.find(a => a.el === 'H'), x = ent.atoms.find(a => a !== h);
  ent.bonds = [];
  x.lp++;
  ent.atoms = [x];
  return h;
}

function protonate(E, N, n, other) {
  // H⁺ 并入被撞碳的隐式 H；π 键的电子对成了新的 C–H 键，π 键另一端只剩 6 个电子
  n.h++;
  bond(N, n.id, other.id).order = 1;
  const here = carbonsOf(N, other), alt = carbonsOf(N, n);
  N.anti = here < alt;
  let msg = `生成${DEG[here]}碳正离子。`, tone = 'good';
  if (here > alt) msg += 'H 加到了取代少的碳上，正电荷落在取代多的碳：相邻 C–H 更多，超共轭分散正电荷，更稳定。这就是马氏规则。';
  else if (here < alt) {
    tone = 'bad';
    msg += `H 加到了取代多的碳上，正电荷落在端位，这个${DEG[here]}碳正离子很不稳定。另一端加 H 会得到${DEG[alt]}碳正离子，活化能低得多，真实反应几乎只走那条（马氏规则）；伯碳正离子即使生成也倾向重排。`;
  } else if (here === 1) msg += '伯碳正离子很不稳定。';
  return { msg, tone, remove: [E], focus: other };
}

function combine(E, x, N, c) {
  // 负离子放到空轨道一侧（只避开键；隐式 H 画的时候会自己让位），并入同一个分子
  const ang = freeAngle(usedAngles(N, c, false)) * Math.PI / 180;
  const ox = c.x + Math.cos(ang) * BOND, oy = c.y + Math.sin(ang) * BOND, x0 = x.x, y0 = x.y;
  for (const a of E.atoms) { a.x = ox + a.x - x0; a.y = oy + a.y - y0; }
  x.lp--;
  N.atoms.push(...E.atoms);
  N.bonds.push(...E.bonds, { a: x.id, b: c.id, order: 1 });
  recenter(N);
  if (c.el === 'H') return { msg: `${x.el}⁻ 的孤对电子和 H⁺ 成键，又变回 H${x.el}。`, tone: 'info', remove: [E], focus: c };
  N.productName = productName(N, c);
  let msg = `${x.el}⁻ 的孤对电子填进 C⁺ 的空 p 轨道，得到${N.productName}。`, tone = 'good';
  if (N.anti) { tone = 'bad'; msg += '这是反马氏产物：HBr 的离子机理下实际几乎得不到（有过氧化物时走自由基机理才会得到它）。'; }
  else if (N.productName === '2-溴丙烷') msg += '马氏产物。';
  return { msg, tone, remove: [E], focus: c };
}

// 第一步：碱的孤对拔走 hc 上的 H，C–H 键的电子对留在碳上 → 碳负离子。
// 真实体系（tBuO⁻ + 溴代物）主要走 E2，一步协同；拆成两步是 E1cB 式的游戏简化，攻略里会说明。
function deprotonate2(B, o, N, hc) {
  hc.h--;
  hc.lp++;
  const ang = freeAngle(usedAngles(B, o, false)) * Math.PI / 180;
  o.lp--;
  const h = { id: o.id + 'H', el: 'H', h: 0, lp: 0, x: o.x + Math.cos(ang) * BOND, y: o.y + Math.sin(ang) * BOND };
  B.atoms.push(h);
  B.bonds.push({ a: o.id, b: h.id, order: 1 });
  recenter(B);
  const msg = '叔丁氧负离子拔走 H，C–H 键的电子对留在碳上，形成碳负离子。它挨着双键（烯丙位），负电荷能沿共轭体系分散一部分。点一下它，让这对电子推出 Br⁻。\n注：真实的 tBuO⁻ + 溴代物主要走 E2（拔 H 和 Br 离开同时发生）；拆成先成碳负离子再离去是 E1cB 机理，这里是游戏简化。';
  return { msg, tone: 'good', focus: hc };
}

// 碳负离子旁边的碳连着 Br 时可以脱 Br
function expelPair(ent) {
  for (const c of ent.atoms) {
    if (c.el !== 'C' || !c.lp || charge(ent, c.id) >= 0) continue;
    const cx = neighbors(ent, c.id).map(id => find(ent, id)).find(x => x.el === 'C' && leavingOn(ent, x));
    if (cx) return [c, cx];
  }
  return null;
}
export const canExpel = ent => !!expelPair(ent);

// 第二步：碳负离子的孤对变成 C=C 的 π 键，C–Br 键的电子对随 Br⁻ 离开。返回 { msg, focus, brWorld, br }
export function expel(ent) {
  const [c, cx] = expelPair(ent);
  const br = leavingOn(ent, cx);
  const [bx, by] = rot(ent, br);
  const brWorld = [ent.x + bx, ent.y + by];
  c.lp--;
  bond(ent, c.id, cx.id).order = 2;
  ent.atoms = ent.atoms.filter(a => a !== br);
  ent.bonds = ent.bonds.filter(b => b.a !== br.id && b.b !== br.id);
  br.lp++;
  recenter(ent);
  const aromatic = !ent.atoms.some(a => a.el === 'C' && !inPi(ent, a));
  let msg = '碳负离子的孤对电子变成新的 C=C，Br 带着 C–Br 键的电子对离开成 Br⁻。';
  if (aromatic) msg += '六元环里三个双键连成一圈，得到苯。芳香 π 体系额外稳定，这是这步特别容易的原因。';
  return { msg, focus: cx, br: { ...br, x: 0, y: 0 }, brWorld };
}

// 让原子局部坐标重新以几何中心为原点，世界坐标和朝向都不变
export function recenter(ent) {
  const rel = ent.atoms.map(a => rot(ent, a));
  const mx = rel.reduce((s, p) => s + p[0], 0) / rel.length, my = rel.reduce((s, p) => s + p[1], 0) / rel.length;
  ent.x += mx; ent.y += my;
  const c = Math.cos(ent.th || 0), sn = Math.sin(ent.th || 0);
  ent.atoms.forEach((a, i) => {
    const dx = rel[i][0] - mx, dy = rel[i][1] - my;
    a.x = dx * c + dy * sn; a.y = -dx * sn + dy * c;
  });
}

// 逆反应：碳正离子把相邻碳上的一个 H 作为 H⁺ 吐回去，C–H 键的电子对回到 C=C 成 π 键。
// 速率（每秒）只保证方向：越不稳定的碳正离子，退回去的能垒越低、越快。数值是游戏化的，不是实测。
const BACK_RATE = [3, 1.5, 0.12, 0.02];
export function backRate(ent) {
  const c = ent.atoms.find(a => a.el === 'C' && charge(ent, a.id) > 0);
  return c ? BACK_RATE[carbonsOf(ent, c)] : 0;
}
// 返回 { from: 失去 H 的碳, msg }
export function deprotonate(ent) {
  const c = ent.atoms.find(a => a.el === 'C' && charge(ent, a.id) > 0);
  const deg = carbonsOf(ent, c);
  const betas = neighbors(ent, c.id).map(id => find(ent, id)).filter(a => a.el === 'C' && a.h > 0);
  const from = betas[Math.floor(Math.random() * betas.length)];
  from.h--;
  bond(ent, c.id, from.id).order = 2;
  ent.anti = false;
  const msg = deg <= 1
    ? `${DEG[deg]}碳正离子太不稳定，几乎立刻把相邻碳上的 H 作为 H⁺ 吐回去，退回丙烯（质子化的逆反应）。这就是为什么这条路走不通。`
    : `${DEG[deg]}碳正离子撑了一会儿，没等到 Br⁻，还是吐回 H⁺ 退回了丙烯。质子化是可逆的。`;
  return { from, msg };
}
