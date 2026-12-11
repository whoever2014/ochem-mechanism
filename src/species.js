// 地图上的初始分子（教科书式缩写结构）。坐标是相对分子中心的像素，键长约 42。
// 原子 { id, el, h(隐式 H), lp(孤对), hSide(隐式 H 写在哪边), x, y }；键 [a, b, order]。
// 电荷不写，由 chem.js 从结构推出。新加试剂/烯烃在这里加一项即可，反应规则是通用的（react.js）。
export const SPECIES = {
  hbr: {
    name: 'HBr',
    atoms: [{ id: 'H', el: 'H', x: -21, y: 0 }, { id: 'Br', el: 'Br', lp: 3, x: 21, y: 0 }],
    bonds: [['H', 'Br', 1]],
  },
  propene: {
    name: '丙烯',
    atoms: [
      { id: 'C1', el: 'C', h: 2, hSide: 'left', x: -36, y: 12 },
      { id: 'C2', el: 'C', h: 1, hSide: 'up', x: 0, y: -9 },
      { id: 'C3', el: 'C', h: 3, hSide: 'right', x: 36, y: 12 },
    ],
    bonds: [['C1', 'C2', 2], ['C2', 'C3', 1]],
  },
  // 5-溴-1,3-环己二烯：C1=C2、C3=C4 共轭，C5 连 Br，C6 是 CH₂
  bromocyclohexadiene: {
    name: '5-溴-1,3-环己二烯',
    atoms: [
      { id: 'C1', el: 'C', h: 1, x: 0.0, y: -42.0 },
      { id: 'C2', el: 'C', h: 1, x: 36.4, y: -21.0 },
      { id: 'C3', el: 'C', h: 1, x: 36.4, y: 21.0 },
      { id: 'C4', el: 'C', h: 1, x: 0.0, y: 42.0 },
      { id: 'C5', el: 'C', h: 1, x: -36.4, y: 21.0 },
      { id: 'C6', el: 'C', h: 2, x: -36.4, y: -21.0 },
      { id: 'Br', el: 'Br', lp: 3, x: -72.7, y: 42.0 },
    ],
    bonds: [['C1', 'C2', 2], ['C2', 'C3', 1], ['C3', 'C4', 2], ['C4', 'C5', 1], ['C5', 'C6', 1], ['C6', 'C1', 1], ['C5', 'Br', 1]],
  },
  // 叔丁氧负离子（强碱、位阻大）。tBu 作为一个一价基团画成一个标签
  tbuo: {
    name: '叔丁氧负离子',
    atoms: [{ id: 'R', el: 'tBu', x: -24, y: 0 }, { id: 'O', el: 'O', lp: 3, x: 22, y: 0 }],
    bonds: [['R', 'O', 1]],
  },
};

// 按 SPECIES 生成一个场上实体。原子 id 加唯一前缀，同一种分子可以放很多个。
let serial = 0;
export const newId = id => `m${++serial}:${id}`;
export function spawn(key, x, y, th = 0) {
  const sp = SPECIES[key], pre = `m${++serial}:`;
  return {
    x, y, th, vx: 0, vy: 0, w: 0, turnAt: 0, name: sp.name,
    atoms: sp.atoms.map(a => ({ h: 0, lp: 0, ...a, id: pre + a.id })),
    bonds: sp.bonds.map(([a, b, order]) => ({ a: pre + a, b: pre + b, order })),
  };
}
