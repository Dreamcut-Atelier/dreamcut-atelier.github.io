// 游戏模式文案：结果导向的大白话，不出现专业术语。顺序与 customers.js / career.js 里的检查项一一对应。
import { careerIsGame } from './career.js';
const cm = v => Math.round(v || 0);
const len = c => cm(c.params.length), swing = c => cm(c.params.flare);

export const ORDER_EASY = {
  bridesmaid: { task: '帮客人把连衣裙换成软软滑滑的面料，再染成粉色或紫色', checks: ['做一件连衣裙', '面料选软滑的：缎面、双绉、雪纺或塔夫绸', '颜色选粉色或紫色', c => `裙子长 60 cm 以上（现在 ${len(c)}）`, '加分：缀上珍珠或水钻'] },
  interview: { task: '帮客人做一件干净清爽的浅色衬衫', checks: ['做一件男衬衫', '面料选棉府绸或亚麻', '颜色选浅一点的', '不要花纹，或者只要细条纹', c => `加分：袖子长 58 cm 以上（现在 ${cm(c.params.sleeve)}）`] },
  picnic: { task: '帮客人把裙子换成格子或小碎花，长度刚好过膝', checks: ['做一条 A 字裙', '面料选亚麻、棉府绸或双绉', '花纹选格子或小碎花', c => `裙子长 50–70 cm（现在 ${len(c)}）`, '加分：加一个口袋'] },
  autumn: { task: '帮客人把外套换成厚实的毛料，长度盖住臀部', checks: ['做一件女外套', '面料选羊毛呢、粗花呢或灯芯绒', c => `腰以下再长 18 cm 以上（现在 ${len(c)}）`, '至少钉 1 粒纽扣', '加分：别一枚胸针'] },
  dance: { task: '帮客人把卫衣换成抢眼的颜色，加上口袋', checks: ['做一件连帽卫衣', '面料选卫衣绒布、针织或牛仔', '颜色选鲜艳的', '前面要有口袋', '加分：加铆钉或拉链'] },
  gala: { task: '帮客人把连衣裙换成会闪光的面料，裙摆拉大一点', checks: ['做一件连衣裙', '面料选丝绒、亮片、缎面或提花', c => `裙摆往外拉大（现在 ${swing(c)}，要到 20）`, '加上水钻、珍珠或胸针', c => `加分：裙子长 80 cm 以上（现在 ${len(c)}）`] },
  groom: { task: '帮客人把西装换成深色毛料，钉上两粒纽扣', checks: ['做一件男西装', '面料选羊毛呢或粗花呢', '颜色选深色', '钉两粒纽扣', '加分：别一枚胸针'] },
  workwear: { task: '帮客人把裤子换成耐磨的面料，裤腿放宽一点', checks: ['做一条裤子', '面料选牛仔、灯芯绒或亚麻', c => `膝盖那里一圈 42 cm 以上（现在 ${cm(c.params.knee)}）`, '加分：加铆钉或拉链'] },
  toile: { task: '用白棉布做一件基础上衣', say: '帮我用白棉布先做一件上衣，我想看看合不合身。', checks: ['做一件基础上衣', '面料选白棉布', '保留衣服上的收褶', '胸口松紧合适', '加分：改过领口'] },
  stage: { task: '帮客人把裙子换成亮闪闪的面料，裙摆拉大，多加点装饰', checks: ['做连衣裙或半裙', '面料选亮片、欧根纱、网纱或塔夫绸', '加上 3 样以上的装饰', c => `裙摆往外拉大（现在 ${swing(c)}，要到 15）`, '加分：加流苏或水钻'] },
};
/** 只在专业模式出现的订单（需要看收省等专业操作） */
export const PRO_ORDERS = ['toile'];
export function easyCheck(type, i, c, fallback) { const x = ORDER_EASY[type]?.checks[i]; if (x === undefined) return fallback; try { return typeof x === 'function' ? x(c) : x; } catch (e) { return fallback; } }

export const CAREER_EASY = {
  c1: { title: '第一次试穿', lesson: '先用便宜的白棉布试一件。在左边「面料颜色」里选「白棉布」，再点 3D 里的「一键穿上身」。', steps: ['选女装基础上衣', '面料选白棉布', '一键穿上身，等它垂好'] },
  c2: { title: '裙子长一点、大一点', lesson: '点「拉轮廓」，拖裙子下边的圆点：往下拉变长，往外拉裙摆变大。', steps: ['选 A 字裙', c => `裙子长 70 cm 以上（现在 ${len(c)}）`, c => `裙摆拉大到 14（现在 ${swing(c)}）`] },
  c5: { title: '换块布，感觉就不一样', lesson: '同一条裙子，换成缎面会像水一样滑，换成皮革会立起来。把连衣裙做成大裙摆的缎面裙。', steps: ['选连衣裙', '面料选缎面', c => `裙摆拉大到 22（现在 ${swing(c)}）`, '等衣服垂好'] },
  c6: { title: '加点装饰', lesson: '在左边「配饰」里挑一个，再点中间的布片放上去。最后加一条花边。', steps: ['放 2 个以上小配饰', '加 1 种花边'] },
};
export const easyCareer = (lv, c) => { const e = CAREER_EASY[lv.id]; return e ? { title: e.title, lesson: e.lesson, steps: e.steps.map(s => typeof s === 'function' ? s(c) : s) } : null; };
export { careerIsGame };

export const TIPS_EASY = [
  '想让裙子更飘：选雪纺、双绉这类轻的面料，再把裙摆拉大一点。',
  '硬挺的面料（毛呢、皮革）适合外套；软滑的面料（缎面）适合裙子。',
  '同一件衣服换个颜色，感觉完全不同。先换颜色，再改形状。',
  '花纹大的面料配简单的款式，更好看。',
  '装饰放 1–3 个最精致，太多会乱。',
  '接单前看一眼本周流行，颜色对上了，报酬会更高。',
];

export const DESC_EASY = {
  bodice: '最简单的上衣，拿来练手', dress: '上身合身、裙摆张开，无袖', princess: '从肩到腰很显身形', shirtdress: '衬衫领 + 短袖 + 裙子', slip: '细肩带，轻飘飘的长裙', qipao: '小立领，两侧开衩',
  skirt: '最百搭的裙子', pencil: '包身、往下收窄', pleated: '一圈褶子，走路会动', mermaid: '膝盖以下像鱼尾张开', circle: '转起来是一个大圆',
  pants: '直直的长裤', wideleg: '裤腿又宽又飘', tapered: '上宽下窄，九分长', shorts: '到大腿中间', jeans: '修身牛仔裤',
  blouse: '可以换领子和袖子', jacket: '没有领子，一粒扣', blazer: '翻领，两粒扣', trench: '双排扣，长到膝下', coat: '宽松长款，一粒扣',
  shirt: '干净的长袖衬衫', suit: '两粒扣，经典款', trousers: '直筒西裤', hoodie: '宽松，带帽子和口袋',
};
export const TOWN_EASY = {
  studio: '改款式、换面料、加配饰、看 3D 试穿', mall: '买面料、新款式、配饰和染料', academy: '几个小关卡，边玩边学', cafe: '每日奖励与搭配小贴士', school: '做衣服小游戏 · 计时挑战 · 每日一题',
};
