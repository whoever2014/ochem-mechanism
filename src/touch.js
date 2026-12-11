// 手机操作：左下摇杆代替 WASD，右下两个按钮代替 Q/E。点分子仍然直接点场地。
// 抓住指针，手指滑出按钮也能收到抬起；拿不到就算了
const capture = (el, e) => { try { el.setPointerCapture(e.pointerId); } catch { /* 合成事件没有真实指针 */ } };

export function setupTouch(game) {
  const stick = document.getElementById('stick'), knob = document.getElementById('knob');
  let id = null;
  const move = e => {
    const r = stick.getBoundingClientRect(), R = r.width / 2;
    let dx = e.clientX - (r.left + R), dy = e.clientY - (r.top + R);
    // 竖屏时界面顺时针转了 90°：屏幕上的向下是界面里的向右，屏幕上的向左是界面里的向下
    if (matchMedia('(orientation: portrait)').matches) [dx, dy] = [dy, -dx];
    const d = Math.hypot(dx, dy);
    if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px, ${dy}px)`;
    game.stick = { x: dx / R, y: dy / R };
  };
  const release = () => { id = null; knob.style.transform = ''; game.stick = { x: 0, y: 0 }; };
  stick.addEventListener('pointerdown', e => { id = e.pointerId; move(e); capture(stick, e); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === id) move(e); });
  stick.addEventListener('pointerup', release);
  stick.addEventListener('pointercancel', release);

  for (const [btnId, key] of [['rotL', 'q'], ['rotR', 'e']]) {
    const b = document.getElementById(btnId);
    const up = () => game.keys.delete(key);
    b.addEventListener('pointerdown', e => { e.preventDefault(); game.keys.add(key); capture(b, e); });
    b.addEventListener('pointerup', up);
    b.addEventListener('pointercancel', up);
  }
}
