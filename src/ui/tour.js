// 游戏模式新手引导：3 步高亮气泡，边玩边学，随时可以跳过。页面其他地方照样能点。
import { setTourDone, isGame } from '../core/mode.js';
import * as sfx from './sfx.js';

let T = null;   // 当前引导
const $ = s => document.querySelector(s);
const vis = r => r && r.width > 4 && r.height > 4;

const STEPS = [
  { text: '第一步：选一块你喜欢的面料或颜色', sub: '点任意一块，衣服马上换上',
    enter: X => { X.openTab('fabric'); T.fab = fabKey(X); }, rect: () => box([$('#side')]), done: X => fabKey(X) !== T.fab },
  { text: '第二步：拖动边缘圆点，随意拉长或收窄', sub: '抓住裙边的红色圆点，往下拉试试',
    enter: X => { X.closeDrawer(); X.pane('2d'); X.setTool('point'); T.edits = X.state.editCount || 0; setTimeout(() => T && X.editor.fit(), 80); },
    rect: () => { const g = [...document.querySelectorAll('#c2d [data-eh]')].map(e => e.getBoundingClientRect()); if (!g.length) return null; const y = Math.max(...g.map(r => r.y)); return union(g.filter(r => r.y > y - 46), 12); },
    done: X => (X.state.editCount || 0) > T.edits },
  { text: '第三步：点这里，看看 3D 穿在身上的效果！', sub: '',
    enter: X => { X.closeDrawer(); X.pane('3d'); T.worn = 0; T.onWear = () => { T && (T.worn = Date.now()); }; $('#bWear').addEventListener('click', T.onWear, { once: true }); },
    rect: () => T.worn ? null : box([$('#bWear')], 8), done: X => T.worn && ((Date.now() - T.worn > 1200 && X.sewDone()) || Date.now() - T.worn > 6000) },
];
const fabKey = X => { const f = X.state.fabric; return [f.id, f.color, f.print, f.accent].join('|'); };
function union(rs, pad = 0) { rs = rs.filter(vis); if (!rs.length) return null; const x = Math.min(...rs.map(r => r.left)) - pad, y = Math.min(...rs.map(r => r.top)) - pad; return { x, y, w: Math.max(...rs.map(r => r.right)) + pad - x, h: Math.max(...rs.map(r => r.bottom)) + pad - y }; }
const box = (els, pad = 0) => union(els.filter(Boolean).map(e => e.getBoundingClientRect()), pad);

export function startTour(X) {
  stopTour();
  const el = document.createElement('div'); el.className = 'tour'; el.id = 'tour';
  el.innerHTML = '<div class="tspot"></div><div class="tbub" role="dialog" aria-live="polite"><p class="tt"></p><p class="ts"></p><div class="ta"><span class="td"></span><button class="tskip">跳过</button><button class="tnext pri">下一步</button></div></div>';
  document.body.appendChild(el);
  X.toggleQuest(false);   // 先收起任务卡，别挡住衣服；做完再展开
  T = { X, el, i: -1, t: setInterval(tick, 120) };
  el.querySelector('.tskip').onclick = () => { setTourDone(true); stopTour(); };
  go(0);
}
export function stopTour() { if (!T) return; clearInterval(T.t); if (T.onWear) $('#bWear').removeEventListener('click', T.onWear); T.el.remove(); T = null; }

function go(i) {
  if (!T) return;
  T.i = i; T.okAt = 0;
  if (i >= STEPS.length) return finish();
  const s = STEPS[i], b = T.el.querySelector('.tbub');
  s.enter(T.X);
  b.querySelector('.tt').textContent = s.text; b.querySelector('.ts').textContent = s.sub;
  b.querySelector('.td').innerHTML = STEPS.map((_, k) => `<i class="${k === i ? 'on' : k < i ? 'ok' : ''}"></i>`).join('');
  const n = b.querySelector('.tnext'); n.hidden = i === STEPS.length - 1; n.onclick = () => go(i + 1);
  setTimeout(tick, 30);
}
function finish() {
  setTourDone(true);
  const X = T.X, b = T.el.querySelector('.tbub'); T.end = true;
  X.toggleQuest(true); sfx.thunk();
  b.classList.add('win');
  b.querySelector('.tt').textContent = '🎉 你的第一件设计完成了！去接第一个客人订单吧';
  b.querySelector('.ts').textContent = '客人的要求会显示在「当前任务」里，做到就能赚金币。';
  b.querySelector('.td').innerHTML = '';
  const sk = b.querySelector('.tskip'), nx = b.querySelector('.tnext');
  sk.textContent = '先自己玩玩'; nx.hidden = false; nx.textContent = '去接单';
  nx.onclick = () => { stopTour(); X.openBoard(); };
  const c = document.createElement('div'); c.className = 'tconf'; c.innerHTML = Array.from({ length: 26 }, (_, k) => `<i style="left:${(k * 37) % 100}%;background:${['#b2322e', '#e7c36a', '#7fa88f', '#efb8c6', '#26324a'][k % 5]};animation-delay:${(k % 9) * 0.09}s"></i>`).join('');
  T.el.appendChild(c); setTimeout(() => c.remove(), 3200);
}
function tick() {
  if (!T) return;
  if (!isGame()) return stopTour();
  const s = T.end ? null : STEPS[T.i];
  // 打开了商店、小镇等弹窗时先让开，关掉再接着引导
  const busy = [...document.querySelectorAll('.dlg:not([hidden]),#map:not([hidden]),.photo:not([hidden])')].length > 0;
  T.el.classList.toggle('off', busy); if (busy) return;
  if (s) {
    if (!T.okAt && s.done(T.X)) { T.okAt = Date.now(); if (T.i < 2) sfx.pin(); }
    if (T.okAt && Date.now() - T.okAt > (T.i < 2 ? 1300 : 0)) return go(T.i + 1);
  }
  const r = T.end ? box([$('#quest')], 6) : s.rect(), sp = T.el.querySelector('.tspot'), b = T.el.querySelector('.tbub');
  sp.style.display = r ? '' : 'none'; b.style.visibility = r ? '' : 'hidden';
  if (!r) return;
  Object.assign(sp.style, { left: r.x + 'px', top: r.y + 'px', width: r.w + 'px', height: r.h + 'px' });
  const W = innerWidth, H = innerHeight, w = b.offsetWidth, h = b.offsetHeight, g = 16, cl = (v, a, z) => Math.max(a, Math.min(z, v));
  let x, y, side;
  if (W - r.x - r.w > w + g * 2) { side = 'l'; x = r.x + r.w + g; y = cl(r.y + Math.min(r.h / 2, 160) - h / 2, 8, H - h - 8); }
  else if (r.y > h + g * 2) { side = 'b'; x = cl(r.x + r.w / 2 - w / 2, 8, W - w - 8); y = r.y - h - g; }
  else if (H - r.y - r.h > h + g * 2) { side = 't'; x = cl(r.x + r.w / 2 - w / 2, 8, W - w - 8); y = r.y + r.h + g; }
  else if (r.x > w + g * 2) { side = 'r'; x = r.x - w - g; y = cl(r.y + r.h / 2 - h / 2, 8, H - h - 8); }
  else { side = ''; x = cl(W - w - 8, 8, W); y = H - h - 8; }
  if (T.i === 2 && !T.end && r.y > h + g * 2) { side = 'b'; x = cl(r.x + r.w / 2 - w / 2, 8, W - w - 8); y = r.y - h - g; }
  b.dataset.side = side; b.style.left = x + 'px'; b.style.top = y + 'px';
}
document.addEventListener('keydown', e => { if (e.key === 'Escape' && T && !T.el.classList.contains('off')) { setTourDone(true); stopTour(); } });
