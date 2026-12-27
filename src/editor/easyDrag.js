// 游戏模式「拉轮廓」：每片只给几个大圆点。拖下摆 → 整圈一起变长 / 变宽；拖侧边 → 整圈一起变胖 / 变瘦。
// 同一部位的前后片（或左右袖、裤腿的前后片）用同一个变形，所以缝在一起的边始终对得上。
import { state } from '../core/store.js';

const smooth = t => { t = Math.max(0, Math.min(1, t)); return t * t * (3 - 2 * t); };
const range = pc => { let a = 1e9, b = -1e9; for (const p of pc.pts) { a = Math.min(a, p.y); b = Math.max(b, p.y); } return [a, b]; };
/** 高度 y 处轮廓最靠外的 x（右侧） */
function edgeX(pc, y) { let m = 0; const P = pc.pts, n = P.length; for (let i = 0; i < n; i++) { const a = P[i], b = P[(i + 1) % n]; if ((a.y - y) * (b.y - y) <= 0 && a.y !== b.y) m = Math.max(m, a.x + (b.x - a.x) * (y - a.y) / (b.y - a.y)); } return m; }
const maxX = (pc, s) => Math.max(...pc.pts.map(p => p.x * s));
const both = pc => pc.symmetric || pc.zone.type !== 'body' || maxX(pc, -1) > maxX(pc, 1) * 0.6;     // 左右两边都能拖的片（开襟前片、后中断开的片只拖侧边）
const flip = pc => ({ pts: pc.pts.map(p => ({ x: -p.x, y: p.y })) });
const underarm = pc => Math.min(...pc.pts.filter(p => p.name === 'FU' || p.name === 'BU').map(p => p.y), -8);
/** 下边是不是已经缝在别的片上（例如连衣裙上身的腰线） */
function sewnHem(pc, y0) { return state.seams.some(s => [s.a, s.b].some(e => { if (e.piece !== pc.id) return false; const a = pc.pts.find(p => p.id === e.from), b = pc.pts.find(p => p.id === e.to); return a && b && Math.abs(a.y - y0) < 4 && Math.abs(b.y - y0) < 4 && Math.abs(a.x - b.x) > 5; })); }

/** 这一片下摆从哪里开始变形 */
function pivot(pc, lm) {
  const z = pc.zone.type, [y0] = range(pc);
  if (z === 'arm') return underarm(pc);
  if (z === 'leg') return lm.yCrotch;
  return y0 < lm.yHip - 8 ? lm.yHip : Math.min(lm.yWaist, y0 + 20);
}
export function easyHandles(pc, lm) {
  const z = pc.zone && pc.zone.type; if (!['body', 'arm', 'leg'].includes(z)) return [];
  const [y0, y1] = range(pc), out = [], add = (kind, x, y, s) => out.push({ kind, x, y, s, y0 });
  const low = pc.pts.filter(p => p.y < y0 + 6);
  if (!sewnHem(pc, y0) && pivot(pc, lm) - y0 > 2) {
    const R = low.reduce((a, p) => p.x > a.x ? p : a), L = low.reduce((a, p) => p.x < a.x ? p : a), mx = both(pc) ? 0 : (R.x + Math.max(0, L.x)) / 2;
    const mid = low.reduce((a, p) => Math.abs(p.x - mx) < Math.abs(a.x - mx) ? p : a);
    add('hem', mid.x, mid.y, 0); add('hem', R.x, R.y, 1); if (both(pc)) add('hem', L.x, L.y, -1);
  }
  const lv = z === 'arm' ? [(underarm(pc) + y0) / 2] : z === 'leg' ? [lm.yKnee, (lm.yKnee + lm.yCrotch) / 2] : [lm.yWaist + (y0 > lm.yWaist - 4 ? 9 : 0), lm.yHip];
  for (const y of lv) {
    if (y < y0 + 6 || y > y1 - 3) continue;
    const x = edgeX(pc, y); if (x < 5) continue;
    add('side', x, y, 1); if (both(pc)) add('side', pc.symmetric ? -x : -edgeX(flip(pc), y), y, -1);
  }
  return out;
}

export function easyStart(pc, h, lm) {
  const z = pc.zone.type, group = state.pieces.filter(q => q.zone && q.zone.type === z && (h.kind === 'side' || (Math.abs(range(q)[0] - h.y0) < 4 && !sewnHem(q, range(q)[0]))));
  return { h, lm, z, list: group.map(q => ({ pc: q, both: both(q), y0: range(q)[0], top: pivot(q, lm), under: z === 'arm' ? underarm(q) : 0, w: [1, -1].map(s => { const P = s > 0 ? q : flip(q), a = range(q)[0]; return Math.max(3, h.kind === 'hem' ? Math.max(...P.pts.filter(p => p.y < a + 6).map(p => p.x)) : edgeX(P, Math.max(a + 0.5, Math.min(range(q)[1] - 0.5, h.y)))); }), orig: q.pts.map(p => ({ x: p.x, y: p.y })), trims: state.trims.filter(t => t.piece === q.id).map(t => [t, t.x, t.y]) })) };
}
export function easyMove(D, dx, dy) {
  const { h, lm, z } = D, dir = h.s || 1, base = Math.max(4, Math.abs(h.x));
  // 每片外移同样的厘米数（而不是同样的倍数），缝在一起的边才会一样长
  const amt = h.s ? Math.max(-base * (h.kind === 'hem' ? 0.55 : 0.3), Math.min(base * (h.kind === 'hem' ? 2 : 0.6), dir * dx)) : 0;
  const floor = z === 'arm' ? -(lm.SL + 8) : 4;
  for (const g of D.list) {
    let f;
    if (h.kind === 'hem') {
      // 短裤腿只移动裤脚，内侧两边才会等长
      const L = Math.max(1, g.top - g.y0), ddy = Math.max(floor - g.y0, Math.min(Math.max(0, L - 5), dy));
      f = p => { const t = z === 'leg' && L < 20 ? smooth((g.y0 + 6 - p.y) / 3) : Math.max(0, Math.min(1, (g.top - p.y) / L)); return { x: widen(g, p.x, amt * Math.pow(t, 1.4)), y: p.y + ddy * t }; };
    } else {
      const R = z === 'leg' ? 17 : z === 'arm' ? 13 : 14;
      const guard = z === 'arm' ? y => smooth((g.under - 1 - y) / 7) : z === 'leg' ? y => smooth((lm.yCrotch - 1 - y) / 9) : y => smooth((lm.yArmpit - 2 - y) / 10);
      f = p => ({ x: widen(g, p.x, amt * Math.exp(-(((p.y - h.y) / R) ** 2)) * guard(p.y)), y: p.y });
    }
    g.pc.pts.forEach((p, i) => { const q = f(g.orig[i]); p.x = q.x; p.y = q.y; });
    for (const [t, x, y] of g.trims) { const m = t.inst === 'mirror' ? -1 : 1, q = f({ x: x * m, y }); t.x = q.x * m; t.y = q.y; }
  }
}
const widen = (g, x, a) => (x > 0 || g.both ? x * (1 + a / g.w[x > 0 ? 0 : 1]) : x);   // 开襟前片的门襟边不动
