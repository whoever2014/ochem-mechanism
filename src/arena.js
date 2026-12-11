// 俯视场地：玩家是鼠标。HBr 自由游荡，点一下就异裂成 H⁺ + Br⁻；
// 点选 H⁺、Br⁻ 或丙烯（含它变成的碳正离子），WASD 驾驶、Q/E 旋转。
// 碰撞按原子判定：哪两个原子先碰上，就由 react.js 决定发生什么；结构当场改变，没有过场。
import { spawn, newId } from './species.js';
import { LEVELS } from './levels.js';
import { drawEntity, rot, HAND } from './draw.js';
import { collide, split, backRate, deprotonate, canExpel, expel, REACT_SPEED } from './react.js';
import { charge } from './chem.js';

export const W = 960, H = 560;
const ACCEL = 900, MAX_SPEED = 320, FRICTION = 1.8, TURN = 2.8;
const AR = 15; // 原子碰撞半径
const EDGE = 30; // 原子离场地边缘的最小距离（留出孤对和隐式 H 的位置）
const BEST = lv => `ochem_best_${lv.id}`;

const hasC = e => e.atoms.some(a => a.el === 'C');
const hasPi = e => e.bonds.some(b => b.order === 2);
const cationC = e => e.atoms.find(a => a.el === 'C' && charge(e, a.id) > 0);
const isHBr = e => e.atoms.length === 2 && e.atoms.some(a => a.el === 'H') && e.atoms.some(a => a.el === 'Br');
// 这两个随关卡变，见 reset()
let isProduct = () => false;
let drivable = () => true;
const radius = e => Math.max(...e.atoms.map(a => Math.hypot(a.x, a.y))) + 22;

export class Arena {
  constructor(canvas, onStatus = () => {}) {
    this.cv = canvas;
    this.ctx = canvas.getContext('2d');
    // 按屏幕像素密度画，手机上字才不糊；逻辑坐标仍是 W×H
    this.dpr = Math.min(3, window.devicePixelRatio || 1);
    canvas.width = W * this.dpr;
    canvas.height = H * this.dpr;
    this.stick = { x: 0, y: 0 }; // 手机摇杆，-1..1
    this.onStatus = onStatus;
    this.touch = matchMedia('(pointer: coarse)').matches;
    this.keys = new Set();
    this.mouse = this.touch ? null : [W / 2, H / 2];
    this.levelIdx = 0;
    this.reset();
    // 准星只跟鼠标；手指点的时候不画
    canvas.addEventListener('pointermove', e => { this.mouse = e.pointerType === 'mouse' ? this.pt(e) : null; });
    canvas.addEventListener('pointerdown', e => {
      if (e.pointerType !== 'mouse') this.mouse = null;
      this.click(this.pt(e));
    });
    window.addEventListener('keydown', e => {
      const k = e.key.toLowerCase();
      if ('wasdqe'.includes(k) || k.startsWith('arrow')) { this.keys.add(k); e.preventDefault(); }
      if (k === 'tab') { this.cycle(); e.preventDefault(); }
      if (k === 'r') this.reset();
      if (LEVELS[k - 1]) this.select(k - 1);
      if (k === 'enter' && this.over) this.over.result === 'win' && LEVELS[this.levelIdx + 1] ? this.next() : this.reset();
    });
    window.addEventListener('keyup', e => this.keys.delete(e.key.toLowerCase()));
    window.addEventListener('blur', () => this.keys.clear());
    let last = performance.now();
    const loop = now => {
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      this.update(dt);
      this.draw();
      requestAnimationFrame(loop);
    };
    requestAnimationFrame(loop);
  }

  reset() {
    const lv = LEVELS[this.levelIdx];
    isProduct = e => hasC(e) && lv.done(e);
    // clickOnly 的关只用鼠标点，不开分子；clickSplit 的关里 HBr 只能点开，不能开
    drivable = e => !lv.clickOnly && !(lv.clickSplit && isHBr(e));
    this.ents = lv.spawn.map(([k, x, y]) => spawn(k, x, y, Math.random() * 6.28));
    this.selected = null;
    this.timeLeft = lv.time;
    this.over = null;
    this.onLevel?.(this.levelIdx);
    this.lastMsg = {};
    this.say('', 'info');
  }

  next() { this.select(this.levelIdx + 1); }

  select(i) { this.levelIdx = i; this.reset(); }

  best() { try { return Number(localStorage.getItem(BEST(LEVELS[this.levelIdx]))) || 0; } catch { return 0; } }

  finish(result) {
    const score = result === 'win' ? Math.round(this.timeLeft * 10) / 10 : 0;
    const prev = this.best();
    if (score > prev) try { localStorage.setItem(BEST(LEVELS[this.levelIdx]), score); } catch { /* 隐私模式下存不了，不影响游戏 */ }
    this.over = { result, score, best: Math.max(score, prev), record: score > prev, at: performance.now() };
    this.keys.clear();
  }

  // 屏幕坐标 → 场地逻辑坐标。手机竖屏时界面被顺时针转了 90°（见 style.css），
  // 这时场地的 x 轴朝屏幕下方、y 轴朝屏幕左方，左上角在包围盒的右上角
  pt(e) {
    const r = this.cv.getBoundingClientRect();
    if (this.touch && matchMedia('(orientation: portrait)').matches)
      return [(e.clientY - r.top) * W / r.height, (r.right - e.clientX) * H / r.width];
    return [(e.clientX - r.left) * W / r.width, (e.clientY - r.top) * H / r.height];
  }

  say(msg, tone) { this.onStatus({ msg, tone }); }

  click([x, y]) {
    if (this.over) {
      // 手机上没有回车：通关后点一下直接进下一关
      if (performance.now() - this.over.at > 800) this.touch && this.over.result === 'win' && LEVELS[this.levelIdx + 1] ? this.next() : this.reset();
      return;
    }
    const hit = this.ents.filter(e => Math.hypot(e.x - x, e.y - y) < radius(e))
      .sort((a, b) => Math.hypot(a.x - x, a.y - y) - Math.hypot(b.x - x, b.y - y))[0];
    if (hit && isHBr(hit) && LEVELS[this.levelIdx].clickSplit) { this.splitHBr(hit); return; }
    if (hit && canExpel(hit)) { this.expelBr(hit); return; }
    if (hit && drivable(hit)) { this.selected = hit; return; }
  }

  splitHBr(e) {
    const h = split(e);
    const [hx, hy] = rot(e, h), [bx, by] = rot(e, e.atoms[0]);
    const ion = { x: e.x + hx, y: e.y + hy, th: 0, vx: 0, vy: 0, w: 0, turnAt: performance.now() + 700, atoms: [{ ...h, x: 0, y: 0 }], bonds: [] };
    e.x += bx; e.y += by; e.atoms[0].x = 0; e.atoms[0].y = 0;
    // 两个离子稍微分开，免得一出生就撞回去
    const dx = ion.x - e.x, dy = ion.y - e.y, d = Math.hypot(dx, dy) || 1;
    ion.vx = dx / d * 120; ion.vy = dy / d * 120; e.vx = -dx / d * 120; e.vy = -dy / d * 120;
    e.turnAt = performance.now() + 700;
    ion.partner = e;
    this.ents.push(ion);
    if (drivable(ion)) this.selected = ion;
    this.say('H–Br 异裂：电子对整对留给 Br，得到 H⁺（空 1s 轨道）和 Br⁻（4 对孤对）。', 'info');
    if (LEVELS[this.levelIdx].cleared(this.ents)) this.finish('win');
  }

  // 点碳负离子：孤对推出 Br⁻
  expelBr(e) {
    const { msg, focus, br, brWorld } = expel(e);
    const dx = brWorld[0] - e.x, dy = brWorld[1] - e.y, d = Math.hypot(dx, dy) || 1;
    this.ents.push({ x: brWorld[0], y: brWorld[1], th: 0, w: 0, vx: dx / d * 110, vy: dy / d * 110, turnAt: performance.now() + 700, atoms: [br], bonds: [] });
    this.flash = { atom: focus, until: performance.now() + 900 };
    this.say(msg, 'good');
    if (LEVELS[this.levelIdx].cleared(this.ents)) this.finish('win');
  }

  cycle() {
    const rs = this.ents.filter(drivable);
    if (rs.length) this.selected = rs[(rs.indexOf(this.selected) + 1) % rs.length];
  }

  update(dt) {
    if (this.over) return;
    this.timeLeft = Math.max(0, this.timeLeft - dt);
    if (!this.timeLeft) { this.finish('lose'); return; }
    const k = this.keys, s = this.selected, now = performance.now();
    if (s && this.ents.includes(s)) {
      // 键盘和摇杆叠加，合起来长度不超过 1（摇杆推一半就是半油门）
      const ax = (k.has('d') || k.has('arrowright')) - (k.has('a') || k.has('arrowleft')) + this.stick.x;
      const ay = (k.has('s') || k.has('arrowdown')) - (k.has('w') || k.has('arrowup')) + this.stick.y;
      const l = Math.max(1, Math.hypot(ax, ay));
      s.vx += ax / l * ACCEL * dt; s.vy += ay / l * ACCEL * dt;
      const sp = Math.hypot(s.vx, s.vy);
      if (sp > MAX_SPEED) { s.vx *= MAX_SPEED / sp; s.vy *= MAX_SPEED / sp; }
      const turn = k.has('e') - k.has('q');
      if (turn) s.w = turn * TURN;
    }
    for (const e of this.ents) {
      if (e !== s) {
        // 没被驾驶的分子和离子都在场上游荡、慢慢转；丙烯会躲开正在驾驶的离子
        const v = !hasC(e) ? 55 : hasPi(e) ? 45 : 25;
        if (now > e.turnAt) {
          const a = Math.random() * 6.28;
          e.vx = Math.cos(a) * v; e.vy = Math.sin(a) * v; e.w = (Math.random() - 0.5) * 0.8;
          e.turnAt = now + 1500 + Math.random() * 1500;
        }
        if (s && hasC(e) && !hasC(s) && !isProduct(e)) {
          const dx = e.x - s.x, dy = e.y - s.y, d = Math.hypot(dx, dy);
          if (d < 140) { e.vx += dx / d * 150 * dt; e.vy += dy / d * 150 * dt; }
        }
        const sp = Math.hypot(e.vx, e.vy);
        if (sp > 100) { e.vx *= 100 / sp; e.vy *= 100 / sp; }
      } else {
        const f = Math.exp(-FRICTION * dt);
        e.vx *= f; e.vy *= f;
        if (!(e === s && (k.has('q') || k.has('e')))) e.w *= Math.exp(-4 * dt);
      }
      e.x += e.vx * dt; e.y += e.vy * dt; e.th += e.w * dt;
      this.collideWalls(e);
    }
    this.collidePairs(now);
    // 碳正离子按自身稳定性随机退回丙烯，放出一个 H⁺
    for (const e of [...this.ents]) {
      const k = backRate(e);
      if (k && Math.random() < 1 - Math.exp(-k * dt)) this.revert(e);
    }
  }

  collideWalls(e) {
    for (const a of e.atoms) {
      const [rx, ry] = rot(e, a), x = e.x + rx, y = e.y + ry;
      if (x < EDGE) { e.x += EDGE - x; e.vx = Math.abs(e.vx); }
      if (x > W - EDGE) { e.x -= x - (W - EDGE); e.vx = -Math.abs(e.vx); }
      if (y < EDGE) { e.y += EDGE - y; e.vy = Math.abs(e.vy); }
      if (y > H - EDGE - 14) { e.y -= y - (H - EDGE - 14); e.vy = -Math.abs(e.vy); }
    }
  }

  collidePairs(now) {
    const es = this.ents;
    for (let i = 0; i < es.length; i++) for (let j = i + 1; j < es.length; j++) {
      const A = es[i], B = es[j];
      if (Math.hypot(A.x - B.x, A.y - B.y) > radius(A) + radius(B)) continue;
      // 找重叠最深的原子对：这就是「撞到的位点」
      let best = null;
      for (const a of A.atoms) for (const b of B.atoms) {
        const pa = rot(A, a), pb = rot(B, b);
        const dx = B.x + pb[0] - A.x - pa[0], dy = B.y + pb[1] - A.y - pa[1], d = Math.hypot(dx, dy);
        if (d < 2 * AR && (!best || d < best.d)) best = { a, b, d, dx, dy, pa, pb };
      }
      if (!best) continue;
      const d = best.d || 1, nx = best.dx / d, ny = best.dy / d;
      const vn = (A.vx - B.vx) * nx + (A.vy - B.vy) * ny;
      const push = (2 * AR - best.d) / 2;
      A.x -= nx * push; A.y -= ny * push; B.x += nx * push; B.y += ny * push;
      if (vn <= 0) continue;
      const wx = A.x + best.pa[0] + nx * AR, wy = A.y + best.pa[1] + ny * AR;
      // clickOnly 的关只靠点击：离子漂着撞上不反应（不然 H⁺、Br⁻ 又结合回 HBr）
      const r = LEVELS[this.levelIdx].clickOnly ? null : collide(A, best.a, B, best.b, vn);
      if (r && !r.bounce) { this.reacted(A, B, r, wx, wy); return; }
      A.vx -= vn * nx; A.vy -= vn * ny; B.vx += vn * nx; B.vy += vn * ny;
      // 偏心碰撞带来自转：力臂 × 冲量
      A.w -= (best.pa[0] * ny - best.pa[1] * nx) * vn * 0.0004;
      B.w += (best.pb[0] * ny - best.pb[1] * nx) * vn * 0.0004;
      if (r && (A === this.selected || B === this.selected)) {
        const key = A.atoms[0].id + B.atoms[0].id + r.msg;
        if (!this.lastMsg[key] || now - this.lastMsg[key] > 1500) {
          this.lastMsg[key] = now;
          this.say(r.msg, r.tone);
        }
      }
    }
  }

  revert(e) {
    const { from, msg } = deprotonate(e);
    const [fx, fy] = rot(e, from), d = Math.hypot(fx, fy) || 1;
    const ion = {
      x: e.x + fx + fx / d * 40, y: e.y + fy + fy / d * 40, th: 0, vx: fx / d * 110, vy: fy / d * 110, w: 0, turnAt: performance.now() + 700,
      atoms: [{ id: newId('H'), el: 'H', h: 0, lp: 0, x: 0, y: 0 }], bonds: [],
    };
    this.ents.push(ion);
    this.flash = { atom: from, until: performance.now() + 900 };
    this.say(msg, 'warn');
  }

  reacted(A, B, r, wx, wy) {
    for (const e of r.remove || []) this.ents.splice(this.ents.indexOf(e), 1);
    // 反应中离开的碎片（比如 E2 的 Br⁻）作为新实体放回场上，顺着原方向弹开
    for (const f of r.spawn || []) {
      const dx = f.x - wx, dy = f.y - wy, d = Math.hypot(dx, dy) || 1;
      this.ents.push({ th: 0, w: 0, vx: dx / d * 110, vy: dy / d * 110, turnAt: performance.now() + 700, ...f });
    }
    // 中间体和产物原地停下；分出去的负离子被弹开一点并自动接管
    const gone = r.remove || [];
    for (const e of [A, B]) if (this.ents.includes(e)) { e.vx = 0; e.vy = 0; e.w = 0; e.turnAt = performance.now() + 1500; }
    // H⁺ 用掉之后，自动接管和它一起拆出来的 Br⁻
    const used = gone.find(e => e.partner);
    if (!this.ents.includes(this.selected)) this.selected = null;
    if (used && this.ents.includes(used.partner) && cationC(A === used ? B : A)) this.selected = used.partner;
    this.flash = { atom: r.focus, until: performance.now() + 900 };
    let msg = r.msg;
    if (LEVELS[this.levelIdx].cleared(this.ents)) this.finish('win');
    this.say(msg, r.tone);
  }

  drawOver(c) {
    const o = this.over, win = o.result === 'win';
    c.fillStyle = 'rgba(255,255,255,0.88)'; c.fillRect(0, 0, W, H);
    c.textAlign = 'center'; c.fillStyle = '#111';
    c.font = `700 64px ${HAND}`;
    c.fillText(win ? '通关' : '时间到', W / 2, H / 2 - 40);
    c.font = `40px ${HAND}`;
    if (win) c.fillText(`剩余 ${o.score.toFixed(1)} 秒${o.record ? '  新纪录' : ''}`, W / 2, H / 2 + 20);
    c.fillStyle = '#888'; c.font = `28px ${HAND}`;
    if (o.best) c.fillText(`最佳 ${o.best.toFixed(1)} 秒`, W / 2, H / 2 + 64);
    const next = win && LEVELS[this.levelIdx + 1];
    c.fillText(this.touch ? (next ? '点一下进入下一关' : '点一下再来一次') : (next ? '回车进入下一关，点击重玩' : '点击或回车再来一次'), W / 2, H / 2 + 104);
  }

  draw() {
    const c = this.ctx, now = performance.now();
    c.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);
    c.fillStyle = '#fff'; c.fillRect(0, 0, W, H);

    const hot = this.flash && now < this.flash.until ? this.flash.atom : null;
    for (const e of this.ents) {
      const r = radius(e);
      if (e === this.selected) {
        c.strokeStyle = '#888'; c.lineWidth = 1; c.setLineDash([4, 4]);
        c.beginPath(); c.arc(e.x, e.y, r, 0, Math.PI * 2); c.stroke(); c.setLineDash([]);
        const sp = Math.hypot(e.vx, e.vy), by = e.y + r + 8;
        c.fillStyle = '#eee'; c.fillRect(e.x - 26, by, 52, 4);
        c.fillStyle = sp > REACT_SPEED ? '#2e9e5b' : '#d9822b';
        c.fillRect(e.x - 26, by, 52 * Math.min(1, sp / MAX_SPEED), 4);
        c.fillStyle = '#c0392b'; c.fillRect(e.x - 26 + 52 * REACT_SPEED / MAX_SPEED, by - 2, 1.5, 8);
      }
      drawEntity(c, e, hot && e.atoms.includes(hot) ? hot : null);
    }
    // 倒计时：最后 15 秒变红
    c.textAlign = 'right'; c.font = `700 34px ${HAND}`;
    c.fillStyle = this.timeLeft < 15 ? '#c0392b' : '#111';
    c.fillText(this.timeLeft.toFixed(1), W - 18, 42);
    if (this.over) this.drawOver(c);
    if (!this.mouse) return;
    const [mx, my] = this.mouse;
    c.strokeStyle = '#333'; c.lineWidth = 1;
    c.beginPath(); c.arc(mx, my, 7, 0, Math.PI * 2);
    c.moveTo(mx - 12, my); c.lineTo(mx - 4, my); c.moveTo(mx + 4, my); c.lineTo(mx + 12, my);
    c.moveTo(mx, my - 12); c.lineTo(mx, my - 4); c.moveTo(mx, my + 4); c.lineTo(mx, my + 12); c.stroke();
  }
}
