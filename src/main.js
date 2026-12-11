import { Arena } from './arena.js';
import { LEVELS } from './levels.js';
import { drawGuide } from './guide.js';

const $guide = document.getElementById('guide');
const $scheme = document.getElementById('scheme');
const $levels = document.getElementById('levels');

window.game = new Arena(document.getElementById('arena'));

// 攻略：场地下方展开当前关的机理图，默认收起
const redraw = () => { if (!$scheme.hidden) drawGuide($scheme, LEVELS[game.levelIdx]); };
$guide.onclick = () => {
  const on = $guide.getAttribute('aria-pressed') !== 'true';
  $guide.setAttribute('aria-pressed', on);
  $scheme.hidden = !on;
  redraw();
  $guide.blur(); // 免得之后按回车又触发按钮
};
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
game.onLevel = i => { btns.forEach((b, j) => b.setAttribute('aria-current', i === j)); redraw(); };
game.onLevel(game.levelIdx);
