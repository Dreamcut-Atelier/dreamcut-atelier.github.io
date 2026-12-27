// 界面模式：'game'（新手默认）| 'pro'（完整打版工坊）。
// 只控制界面显隐、文案和引导；纸样、面料、3D 都在 store.state 里，切换时不碰，所以不会丢进度。
import { state } from './store.js';
import { store } from './persist.js';

const KEY = 'atelier.mode', TOUR = 'atelier.tourDone', subs = new Set();
export const lastMode = store.getItem(KEY);                 // 上次选的（第一次来是 null）
state.appMode = lastMode === 'pro' ? 'pro' : 'game';
document.documentElement.dataset.mode = state.appMode;

export const isGame = () => state.appMode === 'game';
export const onMode = fn => { subs.add(fn); };
export function setAppMode(m) {
  m = m === 'pro' ? 'pro' : 'game';
  const from = state.appMode;
  store.setItem(KEY, m);
  state.appMode = m; document.documentElement.dataset.mode = m;
  subs.forEach(fn => { try { fn(m, from); } catch (e) { console.error(e); } });
}
export const tourDone = () => store.getItem(TOUR) === '1';
export const setTourDone = v => store.setItem(TOUR, v ? '1' : '0');

// ---------- 大白话：游戏模式里还漏出来的术语，统一换掉（主要文案在 game/easycopy.js 单独写） ----------
const WORDS = [
  ['选择配件后，2D 窗口自动切换到「配件」工具，点击衣片即可放置，可拖动调整位置。', '先选一个，再点中间的布片放上去，拖动可以挪位置。'], ['点状配件', '小配饰'], ['沿边装饰', '花边'], ['自动沿衣片的下摆、袖口、领口或腰线生成。', '勾一下就会自动加在边上。'],
  ['腰线连衣裙', '收腰连衣裙'], ['公主线连衣裙', '修身连衣裙'], ['女裤基础版', '女式直筒裤'], ['女外套基础版', '女外套'], ['驳领西装（女）', '女式西装'], ['驳领大衣', '翻领大衣'],
  ['立裁工作台', '人台披布'], ['立裁', '人台披布'], ['工艺单（Tech Pack）', '制作说明'], ['Tech Pack', '制作说明'], ['工艺单', '制作说明'],
  ['女装上衣原型', '女装基础上衣'], ['胸围放松量', '胸口宽松度'], ['放松量', '宽松度'], ['下摆展开量', '裙摆大小'], ['下摆展开', '裙摆张开'], ['裙摆展开', '裙摆张开'],
  ['缝边长度匹配（误差 < 1.5 cm）', '前后片能对齐缝上'], ['缝边长度匹配', '前后片能对齐缝上'], ['成衣已缝合并自然垂坠', '衣服已经穿好、自然垂下来'], ['号型与顾客一致', '尺码和客人一样'],
  ['绱袖吃势', '上袖子'], ['袖山吃量', '袖子顶部的余量'], ['袖山吃势', '袖子顶部的余量'], ['吃势', '余量'], ['袖山', '袖子顶部'], ['绱袖', '上袖子'],
  ['熨烫分缝', '熨平缝线'], ['归拔', '熨出弧线'], ['归拢', '收拢'], ['拔开', '拉开'], ['手缝暗缲', '藏针手缝'], ['剪牙口', '剪小口'], ['对位刀眼', '对齐记号'], ['刀眼', '对齐记号'], ['剪口', '对齐记号'],
  ['袖窿', '袖洞'], ['对位点', '对齐点'], ['缝份', '缝边'], ['放码', '改尺码'], ['省道', '收褶'], ['胸省', '胸前收褶'], ['腰省', '腰上收褶'], ['肩省', '肩上收褶'], ['省尖', '褶尖'], ['收省', '收褶'], ['加省', '加收褶'], ['个省', '处收褶'],
  ['一键缝合成衣', '一键穿上身'], ['版型检查', '合身检查'], ['生成打版图', '导出纸样图'], ['打版图', '纸样图'], ['打版师', '裁缝师傅'], ['打版', '改版'], ['制版', '画样'],
  ['编辑点', '拉轮廓'], ['缝合线', '缝线'], ['缝合', '缝好'], ['衣片', '布片'], ['立裁试样用白坯布', '便宜的白棉布，适合先试一件'], ['白坯布', '白棉布'], ['坯布', '白棉布'], ['原型', '基础款'], ['号型', '尺码'], ['净版', '不留缝边'], ['净线', '轮廓线'],
  ['布纹线', '布的方向线'], ['布纹方向', '布的方向'], ['布纹', '布的方向'], ['克重', '重量'], ['自然垂坠', '自然垂下来'], ['还在垂坠', '还在往下垂'], ['重新垂坠', '重新穿好'], ['垂坠感', '垂感'], ['垂坠', '垂感'], ['对位标记', '对齐标记'], ['侧缝', '两侧的缝'], ['门襟', '前襟'], ['幅宽', '布的宽度'],
];
WORDS.sort((a, b) => b[0].length - a[0].length);   // 长词先换
const RX = new RegExp(WORDS.map(w => w[0].replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('|'), 'g'), MAP = new Map(WORDS);
export const plain = t => String(t ?? '').replace(RX, m => MAP.get(m));

/** 兜底：弹窗、提示等动态内容出现时，把里面的术语换成大白话（只在游戏模式；切回专业模式时这些内容会重新生成） */
export function watchPlain(roots) {
  const fix = n => {
    if (n.nodeType === 3) { const v = n.nodeValue, p = plain(v); if (p !== v) n.nodeValue = p; return; }
    if (n.nodeType !== 1 || /^(CANVAS|SCRIPT|STYLE|TEXTAREA|INPUT)$/.test(n.tagName)) return;
    const w = document.createTreeWalker(n, NodeFilter.SHOW_TEXT); let x; while ((x = w.nextNode())) fix(x);
    for (const e of [n, ...n.querySelectorAll('[title]')]) if (e.title) { const p = plain(e.title); if (p !== e.title) e.title = p; }
  };
  const mo = new MutationObserver(list => { if (!isGame()) return; for (const m of list) { if (m.type === 'characterData') fix(m.target); else m.addedNodes.forEach(fix); } });
  roots.forEach(r => r && mo.observe(r, { childList: true, subtree: true, characterData: true }));
}
