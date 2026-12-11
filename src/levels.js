// 关卡：限时（秒）、初始摆放、通关条件。分数 = 通关时剩余的秒数。
// id 用来存最佳成绩；cleared(场上所有实体) 为真即通关；done(含碳分子) 为真表示它已是终产物（不再游荡躲人）。
// clickSplit：点 HBr 异裂成 H⁺ + Br⁻。clickOnly：只用鼠标点，不开分子，离子相撞也不反应（第 1 关）。scheme 是攻略里画哪张机理图（guide.js）。
// 试剂和底物一一对应，保证每个底物都一定能反应完。
import { charge } from './chem.js';

const hasPi = e => e.bonds.some(b => b.order === 2);
const hasCation = e => e.atoms.some(a => a.el === 'C' && charge(e, a.id) > 0);
const hasC = e => e.atoms.some(a => a.el === 'C');
const isHBr = e => e.atoms.length === 2 && e.atoms.some(a => a.el === 'H') && e.atoms.some(a => a.el === 'Br');
const allDone = done => ents => ents.filter(hasC).every(done);

export const LEVELS = [
  {
    id: 'ionize',
    name: 'HBr 电离',
    clickSplit: true,
    clickOnly: true,
    time: 30,
    scheme: 'ionization',
    done: () => true,
    cleared: ents => !ents.some(isHBr),
    spawn: [
      ['hbr', 180, 130], ['hbr', 480, 110], ['hbr', 780, 140],
      ['hbr', 200, 420], ['hbr', 500, 440], ['hbr', 790, 410],
    ],
  },
  {
    id: 'addition',
    name: '丙烯 + HBr（亲电加成）',
    clickSplit: true,
    time: 120,
    scheme: 'addition',
    done: e => !hasPi(e) && !hasCation(e),
    get cleared() { return allDone(this.done); },
    spawn: [
      ['propene', 420, 140], ['propene', 700, 160], ['propene', 460, 400], ['propene', 760, 410],
      ['hbr', 110, 110], ['hbr', 230, 270], ['hbr', 110, 430], ['hbr', 620, 290],
    ],
  },
  {
    id: 'elimination',
    name: '5-溴-1,3-环己二烯 + 叔丁氧负离子（E2 消除得到苯）',
    time: 90,
    scheme: 'elimination',
    done: e => !e.atoms.some(a => a.el === 'Br'),
    get cleared() { return allDone(this.done); },
    spawn: [
      ['bromocyclohexadiene', 430, 150], ['bromocyclohexadiene', 730, 150], ['bromocyclohexadiene', 460, 410], ['bromocyclohexadiene', 760, 410],
      ['tbuo', 110, 110], ['tbuo', 120, 280], ['tbuo', 110, 450], ['tbuo', 600, 285],
    ],
  },
];
