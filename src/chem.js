// 分子图的基本查询。原子 { id, el, h(隐式 H 数), lp(孤对数), hSide }；键 { a, b, order }。
// 形式电荷不存，由结构推出：价电子 − 2·孤对 − 键级和 − 隐式 H。

// tBu 是画成一个标签的一价烷基，按一个价电子记
export const VALENCE = { H: 1, C: 4, N: 5, O: 6, Br: 7, Cl: 7, tBu: 1 };
export const EN = { H: 2.20, C: 2.55, N: 3.04, O: 3.44, Br: 2.96, Cl: 3.16 };

export const bondId = (a, b) => [a, b].sort().join('-');

export const atom = (g, id) => g.atoms.find(a => a.id === id);
export const bond = (g, a, b) => g.bonds.find(x => bondId(x.a, x.b) === bondId(a, b));
export const bondSum = (g, id) => g.bonds.reduce((s, b) => s + (b.a === id || b.b === id ? b.order : 0), 0);
export const charge = (g, id) => { const a = atom(g, id); return VALENCE[a.el] - 2 * a.lp - bondSum(g, id) - a.h; };
export const neighbors = (g, id) => g.bonds.filter(b => b.a === id || b.b === id).map(b => (b.a === id ? b.b : b.a));
