// 纸样「画顺」（校正 / 修顺）：版师出样前的最后一步
//  1) 接缝两端对角：两片缝合后要连成一条顺线的地方（下摆、腰口、领口、袖窿、袖口、裆弯……），
//     每片在缝线端点处与缝线成 90°，拼起来就是一条顺线，不起尖、不凹口。
//  2) 中线处对角：对称整片（前中 / 后中连裁）的领口、下摆、腰口过中线时与中线垂直。
//  3) 线中间的折角（侧缝在腰节处折一下、公主线在胸点折一下、袖山顶两段曲线接不顺……）：
//     在拐点附近画一段圆顺的弧线，直线部分保持直线，不会因此鼓出去。
// 设计上本来就是角的地方（门襟下角、驳头、领尖、开衩、V 领尖……）不动。
import { uid } from '../core/geom.js';
import { edgePath, mirrorPartner } from './piece.js';

const DESIGN = /^(?:[PN]\.)?(FEB|FET|FEN|LP|NT|FT|FB|VB|VT|SLT|SLB)$/;
const MAX_FILLET = 32, MIN_TURN = 4;
const d2 = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const unit = v => { const L = Math.hypot(v.x, v.y) || 1; return { x: v.x / L, y: v.y / L }; };
const turnAt = (pts, i) => {
  const n = pts.length, a = pts[(i - 1 + n) % n], b = pts[i], c = pts[(i + 1) % n];
  let t = Math.abs(Math.atan2(c.y - b.y, c.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x)); if (t > Math.PI) t = 2 * Math.PI - t;
  return t * 180 / Math.PI;
};
const mirrorName = n => n && n.startsWith('N.') ? n.slice(2) : n && n.startsWith('P.') ? n.slice(2) : n;

/** 结构点：缝合端点、省道点、对位标记、设计角 */
function structInfo(out) {
  const S = new Map(out.pieces.map(p => [p.id, new Set()]));
  const ends = new Map(out.pieces.map(p => [p.id, new Map()]));   // 点 → 在这里结束的缝 [{seam, side}]
  for (const s of out.seams) for (const side of ['a', 'b']) {
    const e = s[side]; S.get(e.piece).add(e.from); S.get(e.piece).add(e.to);
    for (const id of [e.from, e.to]) { const m = ends.get(e.piece); if (!m.has(id)) m.set(id, []); m.get(id).push({ s, side }); }
  }
  for (const p of out.pieces) {
    const set = S.get(p.id);
    for (const d of p.darts) [d.a, d.apex, d.b].forEach(x => set.add(x));
    for (const t of p.tags || []) { set.add(t.from); set.add(t.to); }
    // 对称整片：结构点的镜像点也是结构点
    if (p.symmetric) {
      const named = new Map(); p.pts.forEach(q => { if (q.name) named.set(q.name, q.id); });
      for (const q of p.pts) if (q.name && /^[PN]\./.test(q.name)) {
        const other = named.get((q.name[0] === 'P' ? 'N.' : 'P.') + q.name.slice(2));
        if (set.has(q.id) && other) set.add(other); if (other && set.has(other)) set.add(q.id);
      }
    }
  }
  const T = new Map(out.pieces.map(p => [p.id, new Set((p.tags || []).flatMap(t => [t.from, t.to]))]));
  return { S, ends, T };
}

/** 把轮廓按「从 E 出发、朝 dir 方向」排成一列（整圈），处理完再写回 */
function withRun(pc, iE, dir, fn) {
  const n = pc.pts.length, arr = [];
  for (let k = 0; k < n; k++) arr.push(pc.pts[(iE + dir * k + n * 2) % n]);
  const res = fn(arr);
  if (!res) return false;
  // 写回：保持原来的绕向
  const back = dir > 0 ? arr : [arr[0], ...arr.slice(1).reverse()];
  pc.pts.splice(0, pc.pts.length, ...back);
  return true;
}

/** 在 arr（从 E 出发）前 L 长度内补点，使间距 ≤ step */
function densifyRun(arr, L, step = 0.45) {
  let acc = 0;
  for (let k = 0; k < arr.length - 1 && acc < L; k++) {
    const a = arr[k], b = arr[k + 1], seg = d2(a, b);
    if (seg > step) {
      const m = Math.ceil(seg / step), ins = [];
      for (let j = 1; j < m; j++) ins.push({ id: uid('p'), x: a.x + (b.x - a.x) * j / m, y: a.y + (b.y - a.y) * j / m });
      arr.splice(k + 1, 0, ...ins);
      acc += seg / m; continue;
    }
    acc += seg;
  }
}

/** 沿列表从 0 走 len 弧长的点位（插值） */
function pointAt(arr, len) {
  let acc = 0;
  for (let k = 0; k < arr.length - 1; k++) { const seg = d2(arr[k], arr[k + 1]); if (acc + seg >= len) { const t = (len - acc) / (seg || 1); return { x: arr[k].x + (arr[k + 1].x - arr[k].x) * t, y: arr[k].y + (arr[k + 1].y - arr[k].y) * t }; } acc += seg; }
  return arr[arr.length - 1];
}

/**
 * 对角：点 E 处，把 dir 方向那条线的起始方向改成与 sDir（缝线方向）垂直，
 * 位移 δ(t) = (c' − c)·t·(1 − t/L)²：E 不动、L 处不动且切线连续，中间平滑过渡。
 */
function squareAt(pc, iE, dir, sDir, prot, Lmax) {
  return withRun(pc, iE, dir, arr => {
    // 可以动的长度：到下一个结构点 / 设计角为止
    let A = 0, k = 1, turn = 0;
    for (; k < arr.length - 1; k++) {
      A += d2(arr[k - 1], arr[k]); if (prot(arr[k])) break; if (A > 60) break;
      const a = arr[k - 1], b = arr[k], c2 = arr[k + 1]; let t = Math.abs(Math.atan2(c2.y - b.y, c2.x - b.x) - Math.atan2(b.y - a.y, b.x - a.x)); if (t > Math.PI) t = 2 * Math.PI - t; if (A > 1.2) turn += t;   // 端头 1.2 cm 内的弯（正是要修的钩）不计
    }
    // 近乎直的线（下摆、腰口、很浅的后领口）：整条一起重画成一段顺弧，不会只在端头弯一下（起钩、波浪）
    const whole = turn * 180 / Math.PI < 35 && A <= 60 && prot(arr[k]);
    const L = whole ? A * 0.92 : Math.min(Lmax, A * 0.45);
    if (L < 0.8 || A < 1.6) return false;   // 太短的一小段（比如褶边到侧缝不到 1.6 cm）不硬掰，免得弯得太急
    densifyRun(arr, L + 0.5);
    const E = arr[0], c = unit({ x: arr[1].x - E.x, y: arr[1].y - E.y });   // 端点处现在的切线方向（第一小段）
    let cp = { x: -sDir.y, y: sDir.x }; if (cp.x * c.x + cp.y * c.y < 0) cp = { x: -cp.x, y: -cp.y };
    const ang = Math.acos(Math.max(-1, Math.min(1, cp.x * c.x + cp.y * c.y))) * 180 / Math.PI;
    if ((!whole && ang < 1) || ang > 72) return false;
    // E→Q（弧长 L 处）换成一段三次曲线：E 处沿新方向 c' 出发，Q 处与原线相切接上；中间的点按弧长比例落到新曲线上
    const orig = arr.map(q => ({ x: q.x, y: q.y }));
    const arc = [0]; for (let j = 1; j < orig.length; j++) arc.push(arc[j - 1] + d2(orig[j - 1], orig[j]));
    let jp = 1; while (jp < arr.length - 1 && !prot(arr[jp])) jp++;          // 下一个结构点（补点后重新找）
    let jq = arc.findIndex(a => a >= L); if (jq < 0 || jq > jp) jq = jp;
    if (jq >= jp && jp > 2) jq = jp - 1;                                          // Q 不能是结构点本身
    if (jq < 2) return false;
    // Q 处的切线：只用 Q 之前（不越过结构点，否则会把省边、下一条线的方向带进来）
    const jt = Math.max(0, jq - 2), Q = orig[jq], Lq = arc[jq], tq = unit({ x: orig[jq].x - orig[jt].x, y: orig[jq].y - orig[jt].y });
    // 控制柄长度：两条切线相交点 X 在两端之间时，柄长取到 X 距离的 0.6（曲线始终在 E-X-Q 三角形里，不会越过去再弯回来，比如很浅的后领口不会先往下凹）
    const EQ = d2(E, Q); let h1 = EQ / 3, h2 = EQ / 3;
    { const den = cp.x * (-tq.y) - cp.y * (-tq.x);
      if (Math.abs(den) > 0.05) { const rx = Q.x - E.x, ry = Q.y - E.y, sP = (rx * (-tq.y) - ry * (-tq.x)) / den, uP = (cp.x * ry - cp.y * rx) / den;
        if (sP > 0 && uP > 0) { h1 = Math.min(0.6 * sP, EQ / 2); h2 = Math.min(0.6 * uP, EQ / 2); } } }
    // 新曲线与原来这一段等长（领口、袖窿、腰口的缝合长度不变）：按比例调柄长，二分求解
    const bez = kk => { const P1 = { x: E.x + cp.x * h1 * kk, y: E.y + cp.y * h1 * kk }, P2 = { x: Q.x - tq.x * h2 * kk, y: Q.y - tq.y * h2 * kk }; const out = []; for (let k = 0; k <= 200; k++) { const t = k / 200, u = 1 - t; out.push({ x: u * u * u * E.x + 3 * u * u * t * P1.x + 3 * u * t * t * P2.x + t * t * t * Q.x, y: u * u * u * E.y + 3 * u * u * t * P1.y + 3 * u * t * t * P2.y + t * t * t * Q.y }); } return out; };
    const blen = pts => { let L2 = 0; for (let k = 1; k < pts.length; k++) L2 += d2(pts[k - 1], pts[k]); return L2; };
    let lo = 0.7, hi = 1.5, kk = 1, sam = bez(1);
    // 只对整条重画的线（领口、腰口）做；端头小段本来就只差零点几毫米
    if (whole && blen(bez(lo)) <= Lq && blen(bez(hi)) >= Lq) { for (let it = 0; it < 30; it++) { kk = (lo + hi) / 2; if (blen(bez(kk)) < Lq) lo = kk; else hi = kk; } sam = bez(kk); }
    const sl = [0]; for (let k = 1; k < sam.length; k++) sl.push(sl[k - 1] + d2(sam[k - 1], sam[k]));
    const at = f => { const target = f * sl[sl.length - 1]; let k = sl.findIndex(v => v >= target); if (k <= 0) return sam[0]; const t = (target - sl[k - 1]) / ((sl[k] - sl[k - 1]) || 1); return { x: sam[k - 1].x + (sam[k].x - sam[k - 1].x) * t, y: sam[k - 1].y + (sam[k].y - sam[k - 1].y) * t }; };
    for (let j = 1; j < jq; j++) { const p = at(arc[j] / Lq); arr[j].x = p.x; arr[j].y = p.y; }
    return true;
  });
}

/** 折角画顺：在拐点前后 r 内换成以拐点为控制点的二次曲线（拐点本身挪到曲线中点，保留名字和编号） */
function filletAt(pc, i, prot, rMax) {
  const n = pc.pts.length;
  const walk = dir => { let j = i, acc = 0; for (let k = 0; k < n; k++) { const nj = (j + dir + n) % n; const seg = d2(pc.pts[j], pc.pts[nj]); if (prot(pc.pts[nj]) || acc + seg >= rMax) return { j, acc, nj, seg }; acc += seg; j = nj; } return { j, acc, nj: j, seg: 0 }; };
  const Wb = walk(-1), Wf = walk(1);
  const rb = Wb.acc + (prot(pc.pts[Wb.nj]) ? Wb.seg * 0.5 : Math.max(0, rMax - Wb.acc));
  const rf = Wf.acc + (prot(pc.pts[Wf.nj]) ? Wf.seg * 0.5 : Math.max(0, rMax - Wf.acc));
  const r = Math.min(rb, rf, rMax); if (r < 0.3) return false;
  // 端点 A（往回 r）、B（往前 r）
  const along = (dir) => { let j = i, acc = 0; for (let k = 0; k < n; k++) { const nj = (j + dir + n) % n, seg = d2(pc.pts[j], pc.pts[nj]); if (acc + seg >= r) { const t = (r - acc) / (seg || 1); return { j, nj, p: { x: pc.pts[j].x + (pc.pts[nj].x - pc.pts[j].x) * t, y: pc.pts[j].y + (pc.pts[nj].y - pc.pts[j].y) * t } }; } acc += seg; j = nj; } return { j, nj: j, p: pc.pts[j] }; };
  const A = along(-1), B = along(1), V = pc.pts[i];
  // 曲线一定穿过拐点本身（腰节点、胸点等尺寸不变），拐点处切线 = A→B 方向；A、B 处沿原来的线进出（切线连续）
  const tin = unit({ x: pc.pts[A.j].x - pc.pts[A.nj].x, y: pc.pts[A.j].y - pc.pts[A.nj].y });
  const tout = unit({ x: pc.pts[(B.j + 1) % n].x - pc.pts[B.j].x, y: pc.pts[(B.j + 1) % n].y - pc.pts[B.j].y });
  const tV = unit({ x: B.p.x - A.p.x, y: B.p.y - A.p.y });
  const herm = (P0, m0, P1, m1, L, t) => { const t2 = t * t, t3 = t2 * t, h00 = 2 * t3 - 3 * t2 + 1, h10 = t3 - 2 * t2 + t, h01 = -2 * t3 + 3 * t2, h11 = t3 - t2; return { x: h00 * P0.x + h10 * L * m0.x + h01 * P1.x + h11 * L * m1.x, y: h00 * P0.y + h10 * L * m0.y + h01 * P1.y + h11 * L * m1.y }; };
  const L1 = d2(A.p, V), L2 = d2(V, B.p), m1 = Math.max(3, Math.ceil(L1 / 0.4)), m2 = Math.max(3, Math.ceil(L2 / 0.4));
  const first = [], second = [];
  for (let k = 1; k < m1; k++) first.push({ id: uid('p'), ...herm(A.p, tin, V, tV, L1, k / m1) });
  for (let k = 1; k < m2; k++) second.push({ id: uid('p'), ...herm(V, tV, B.p, tout, L2, k / m2) });
  // 删掉 A.j(不含) 与 i 之间、i 与 B.j(不含) 之间原来的点
  const idxA = A.nj, idxB = B.j;   // A.p 在 pts[A.nj] 与 pts[A.j] 之间（A.j 靠拐点一侧），B.p 在 pts[B.j] 与 pts[B.j+1] 之间
  const seq = []; for (let k = 0; k < n; k++) seq.push(pc.pts[(idxB + 1 + k) % n]);   // 从 B.j+1 开始一圈
  // seq 末尾段是 …A.j, …, i, …, B.j；截到 A.j 为止
  const posA = seq.indexOf(pc.pts[idxA]);
  const keep = seq.slice(0, posA + 1);
  const nw = [...keep, { id: uid('p'), ...A.p }, ...first, V, ...second, { id: uid('p'), ...B.p }];
  pc.pts.splice(0, pc.pts.length, ...nw);
  return true;
}

/** 对称整片：用右半边重建左半边（画顺时左右分别处理，可能差零点几毫米，这里保证完全对称） */
function mirrorRebuild(pc) {
  // 只处理 symFull 生成的整片（右半边点名 P.xxx、左半边 N.xxx、中线点有名字）；扇形裙片等其他对称片不动
  const names = pc.pts.filter(q => q.name).map(q => q.name);
  if (!names.some(n => n.startsWith('P.')) || names.some(n => !/^[PN]\./.test(n) && false)) return;
  const nset = new Set(names);
  if (names.some(n => n.startsWith('N.') && !nset.has('P.' + n.slice(2))) || names.some(n => n.startsWith('P.') && !nset.has('N.' + n.slice(2)))) return;
  const n = pc.pts.length, isCL = q => Math.abs(q.x) < 1e-6 && q.name && !/^[PN]\./.test(q.name);
  const cl = []; pc.pts.forEach((q, i) => { if (isCL(q)) cl.push(i); });
  if (cl.length !== 2) return;
  let [i0, i1] = cl;
  const fwd = []; for (let i = i0; ; i = (i + 1) % n) { fwd.push(pc.pts[i]); if (i === i1) break; }
  const right = fwd.slice(1, -1).filter(q => q.x > 0).length >= fwd.length / 2 ? fwd : (() => { const b = []; for (let i = i1; ; i = (i + 1) % n) { b.push(pc.pts[i]); if (i === i0) break; } return b; })();
  const byName = new Map(pc.pts.filter(q => q.name).map(q => [q.name, q]));
  const mid = right.slice(1, -1).reverse().map(q => {
    const nm = q.name && q.name.startsWith('P.') ? 'N.' + q.name.slice(2) : undefined;
    const old = nm && byName.get(nm);
    const o = { id: old ? old.id : uid('p'), x: -q.x, y: q.y }; if (nm) o.name = nm; return o;
  });
  // 顺序：右半边（含两端中线点）+ 左半边（反向）——与 symFull 的绕向一致
  pc.pts.splice(0, pc.pts.length, ...right, ...mid);
}

export function trueGarment(out, steps = globalThis.__TRUE_STEPS || [1, 2, 3]) {
  const { S, ends, T } = structInfo(out);
  const map = Object.fromEntries(out.pieces.map(p => [p.id, p]));
  const isDesign = q => q.name && DESIGN.test(q.name);
  const SKIP = /collar|hood|band|cuff|placket|pocket|facing|armhole|crotch/;
  const done = new Set();
  // 2) 对称整片：中线处对角
  if (steps.includes(2)) for (const pc of out.pieces) {
    if (!pc.symmetric) continue;
    const prot = q => S.get(pc.id).has(q.id) || isDesign(q) || Math.abs(q.x) < 1e-6;
    const cls = pc.pts.filter(q => Math.abs(q.x) < 1e-6 && !(q.name && /^[PN]\./.test(q.name)));
    for (const V of cls) {
      const i = pc.pts.indexOf(V); if (turnAt(pc.pts, i) > 30) continue;   // V 领等设计角不动
      for (const dir of [1, -1]) squareAt(pc, pc.pts.indexOf(V), dir, { x: 0, y: 1 }, prot, 3.5);
    }
  }
  // 1) 接缝两端对角
  if (steps.includes(1)) for (const s of out.seams) {
    if (SKIP.test(s.kind)) continue;
    for (const side of ['a', 'b']) {
      const e = s[side], pc = map[e.piece];
      for (const id of [e.from, e.to]) {
        const key = pc.id + ':' + id; if (done.has(key)) continue;
        const i = pc.pts.findIndex(q => q.id === id); if (i < 0) continue;
        const V = pc.pts[i]; if (isDesign(V)) continue;
        const path = edgePath(pc, e.from, e.to); if (!path || path.length < 2) continue;
        // 缝线在 E 处的方向（沿缝走 1 cm 的弦）
        const seamPts = (path[0] === i ? path : path.slice().reverse()).map(k => pc.pts[k]);
        const sp = pointAt(seamPts, 1.0), sDir = unit({ x: sp.x - V.x, y: sp.y - V.y });
        const n = pc.pts.length, nextAlong = seamPts[1];
        const dir = pc.pts[(i + 1) % n] === nextAlong ? -1 : 1;   // 横过来的那条线的方向
        // 这一端如果另一条线也是同类缝的延续（两段缝首尾相接在一条线上），不是交角，不对角
        const others = (ends.get(pc.id).get(id) || []).filter(o => o.s !== s && o.s.kind === s.kind);
        const crossNext = pc.pts[(i + dir + n) % n];
        if (others.some(o => { const p2 = edgePath(pc, o.s[o.side].from, o.s[o.side].to); return p2 && p2.includes(pc.pts.indexOf(crossNext)); })) continue;
        const interior = 180 - turnAt(pc.pts, i);
        if (interior > 165) continue;
        const prot = q => S.get(pc.id).has(q.id) || isDesign(q) || (pc.symmetric && Math.abs(q.x) < 1e-6);
        const Lmax = /sleeve/.test(s.kind) ? 5.5 : /hem|side|inseam|princess/.test(s.kind) ? 4.5 : 3.5;
        squareAt(pc, i, dir, sDir, prot, Lmax);
        done.add(key);
        // 对称整片：左半边的镜像点同样处理（缝合定义只写了右半边）
        if (pc.symmetric) {
          const mid = mirrorPartner(pc, id);
          if (mid && mid !== id && !done.has(pc.id + ':' + mid)) {
            const im = pc.pts.findIndex(q => q.id === mid);
            if (im >= 0) squareAt(pc, im, -dir, { x: -sDir.x, y: sDir.y }, prot, Lmax);
            done.add(pc.id + ':' + mid);
          }
        }
      }
    }
  }
  // 3) 线中间的折角画顺（含两段同类缝首尾相接处，如袖山顶点）
  if (steps.includes(3)) for (const pc of out.pieces) {
    const st = S.get(pc.id);
    const sameKindJoint = id => { const e = ends.get(pc.id).get(id) || []; return e.length >= 2 && e.every(o => o.s.kind === e[0].s.kind) && /armhole|collar|hood|waist|hem/.test(e[0].s.kind); };
    for (let pass = 0; pass < 2; pass++) {
      const ids = pc.pts.map(q => q.id);
      for (const id of ids) {
        const i = pc.pts.findIndex(q => q.id === id); if (i < 0) continue;
        const V = pc.pts[i];
        if (isDesign(V)) continue;
        const tagOnly = T.get(pc.id).has(V.id) && !ends.get(pc.id).has(V.id) && !pc.darts.some(d => [d.a, d.apex, d.b].includes(V.id));   // 只是腰节 / 下摆的对位标记
        if (st.has(V.id) && !sameKindJoint(V.id) && !tagOnly) continue;
        if (pc.symmetric && Math.abs(V.x) < 1e-6) continue;
        const t = turnAt(pc.pts, i); if (t < MIN_TURN || t > MAX_FILLET) continue;
        // 只修「孤立的折角」：比两边相邻点的转角大得多（均匀取点的曲线本来每点都有一点转角，不算）
        const nn = pc.pts.length, nb = [-2, -1, 1, 2].map(k => pc.pts[(i + k + nn) % nn]).filter(q => !st.has(q.id) && !isDesign(q)).map(q => turnAt(pc.pts, pc.pts.indexOf(q))).filter(x => x <= MAX_FILLET);
        const segAvg = (d2(pc.pts[(i - 1 + nn) % nn], V) + d2(V, pc.pts[(i + 1) % nn])) / 2;
        if (segAvg < 0.8 && nb.length && t < 2.2 * (nb.reduce((a, b) => a + b, 0) / nb.length) + 1.5) continue;   // 稀疏折线（段长 ≥ 0.8）上的每个拐点都要修
        const prot = q => q !== V && (st.has(q.id) || isDesign(q) || (pc.symmetric && Math.abs(q.x) < 1e-6) || turnAt(pc.pts, pc.pts.indexOf(q)) > MAX_FILLET);
        filletAt(pc, i, prot, t > 12 ? 4 : 2.5);
      }
    }
  }
  for (const pc of out.pieces) if (pc.symmetric) mirrorRebuild(pc);
  return out;
}
