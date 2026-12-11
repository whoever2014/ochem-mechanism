import { Arena } from './arena.js';
import { LEVELS } from './levels.js';
import { drawGuide } from './guide.js';
import { setupTouch } from './touch.js';

const $guide = document.getElementById('guide');
const $scheme = document.getElementById('scheme');
const $levels = document.getElementById('levels');

window.game = new Arena(document.getElementById('arena'));
const mobile = document.documentElement.classList.contains('mobile');
if (mobile) setupTouch(game);

// 攻略：电脑上在场地下方展开当前关的机理图，手机上浮在场地上；默认收起
const redraw = () => { if (!$scheme.hidden) drawGuide($scheme, LEVELS[game.levelIdx]); };
const showGuide = on => {
  $guide.setAttribute('aria-pressed', on);
  $scheme.hidden = !on;
  redraw();
};
$guide.onclick = () => {
  showGuide($guide.getAttribute('aria-pressed') !== 'true');
  $guide.blur(); // 免得之后按回车又触发按钮
};
$scheme.onclick = () => { if (mobile) showGuide(false); };
document.fonts.ready.then(redraw); // 手写字体到了再画一次

// 右上角选关：按钮由 LEVELS 生成，当前关高亮
const btns = LEVELS.map((lv, i) => {
  const b = document.createElement('button');
  b.textContent = `第 ${i + 1} 关`;
  b.title = lv.name;
  b.onclick = () => { game.select(i); b.blur(); };
  $levels.appendChild(b);
  return b;
});
game.onLevel = i => {
  btns.forEach((b, j) => b.setAttribute('aria-current', i === j));
  // 只用点的关（第 1 关）不显示摇杆和旋转键
  document.documentElement.classList.toggle('no-drive', !!LEVELS[i].clickOnly);
  redraw();
};
game.onLevel(game.levelIdx);
