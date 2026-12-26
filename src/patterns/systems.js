import { completeM } from '../body/sizes.js';
// 制版体系：Armstrong（Patternmaking for Fashion Design）
// 这里只给出“数值”（领宽、袖窿深、背宽、肩斜、胸省角度、腰省分配…），几何构造统一在 build.js 里完成。
// 说明：公式按教材方法整理，具体数值请以你使用的教材为准；界面里会列出每一条公式和计算结果，方便核对。

export const SYSTEM = { id: 'armstrong', zh: 'Armstrong', short: 'Armstrong', note: 'Patternmaking for Fashion Design。按人体测量数据制版，前片肩省 + 腰省，后片肩省。改大小用美国尺码（女 US 6–12，男 36R–42R）或自定义尺寸。' };
/** 原型的默认放松量（胸围 / 腰围 / 臀围，全身合计 cm） */
export const BLOCK_EASE = { bust: 5, waist: 2.5, hip: 4 };

const r1 = v => Math.round(v * 10) / 10;
const deg = Math.PI / 180;

/** 制版用的全部尺寸：直接取尺码表（背长、腰长、股上、胸高、乳间距…）；旧存档缺的量按基准码补 */
export function measures(M, lm, gender) {
  const g = gender || (M.B >= 86 && M.H >= 165 && M.S > 42 ? 'male' : 'female');
  const o = completeM(M, g);
  o.AD = o.AD ?? r1(o.BL / 2 + 0.5);   // 净体袖窿深（后颈点→腋下水平）
  return o;
}

/**
 * 衣身数值
 * @returns F: { yCBN, bnw, bnr, bSlope, fSlope, bSPx, fSPx, bkw, chw, armD, fTopAbove, fnw, fnd,
 *   split(halfB)→{bW,fW}, bp:{x, dy(相对胸围线)|fromSNP}, theta(胸省角度), natural(胸省位置), bsDart:{w,len}|null,
 *   waist: [{side:'f'|'b', share, at(fW,bW,bp)→x, apex(yBL,bp)→y}] , sideShare, cbShare, formulas }
 */
export function torsoFrame(Mraw, lm, gender = 'female') {
  const M = measures(Mraw, lm, gender), B = M.B, N = M.N, S = M.S;
  const F = { M, formulas: [] };
  const fx = (zh, expr, v) => F.formulas.push([zh, expr, r1(v)]);
  F.yCBN = lm.yWaist + M.BL;
  fx('背长', '尺码表（后颈点—腰围线）', M.BL);
  if (gender !== 'male') {
    // 前长（颈侧点经 BP 到腰）：胸高 + BP 到腰的体表长度；前片颈侧点比后片高出「前长 − 后长」
    const frontLen = M.BD + (lm.yBust - lm.yWaist) * 1.08;
    const lift = bnr => Math.max(0.5, Math.min(3.5, frontLen - (M.BL + bnr)));
  // Armstrong 在人台上量：侧缝长从袖窿板下 1″ 量到腰；背宽 / 胸宽在袖窿中部量
  F.armD = M.AD + 2.5; F.sideLen = M.BL - F.armD; F.bnw = N / 6 + 1.3; F.bnr = 1.6;
  F.bkw = B * 0.391 / 2 + 0.6; F.chw = B * 0.368 / 2 + 0.3;
  F.fnw = F.bnw - 0.3; F.fnd = N / 5 + 0.6;
  F.bSlope = 19; F.fSlope = 23;
  F.fSPx = S / 2 - 1.2;   // 前肩点（合上肩省时）；后肩 = 前肩 + 后肩省
  F.dartIntake = 6.4 * (B - M.W) / 19;                         // 肩省量：US 8 约 2½″，按胸腰差缩放
  F.theta = 2 * Math.asin(Math.min(0.45, F.dartIntake / 2 / M.BD)) / deg;
  F.fTopAbove = F.bnr + lift(F.bnr);
  F.bsDart = { w: 1.25, len: 7.6 };
  F.bp = { x: M.BS / 2, dy: null, fromSNP: M.BD };
  F.natural = 'shoulder';
  F.split = h => ({ bW: h / 2 - 0.6, fW: h / 2 + 0.6 });
  F.waist = [
    { side: 'f', share: 0.32, at: (fW, bW, bp) => bp.x, apex: (y, bp) => bp.y - 1.5, name: 'WD' },
    { side: 'b', share: 0.38, at: (fW, bW) => bW * 0.48, apex: y => y + 1.5, name: 'WD' },
  ];
  F.sideShare = 0.30; F.cbShare = 0;
  fx('袖窿深', '人台袖窿深 + 1″（腋下降 2.5）', F.armD); fx('侧缝长 Side length', '背长 − 袖窿深', F.sideLen);
  fx('后领宽', 'N/6 + 1.3', F.bnw); fx('后领深', '1.6（5/8″）', F.bnr);
  fx('背宽（半）Across back', '人台背宽/2 + ¼″', F.bkw); fx('胸宽（半）Across chest', '人台胸宽/2 + ⅛″', F.chw);
  fx('前领宽', '后领宽 − 0.3', F.fnw); fx('前领深', 'N/5 + 0.6', F.fnd);
  fx('胸高 Bust depth', '尺码表：颈侧点 → BP', M.BD); fx('乳间距/2 Bust span', '尺码表', M.BS / 2);
  fx('肩省量 Dart intake', '2½″ × (B − W)/19', F.dartIntake); fx('肩省角度（°）', '2·asin(省量/2 ÷ 胸高)', F.theta); fx('后肩省', '1.25（1/2″）', 1.25);
  fx('前长 Full length', '胸高 + BP→腰', frontLen); fx('前颈侧点高出后片', '前长 − (背长 + 后领深)', F.fTopAbove - F.bnr);
  fx('肩斜', '前 23° / 后 19°', 23);
  } else {
    // 男装：同一套量法（背宽、胸宽、领宽按同样的比例），没有胸省，前后片颈侧点等高
    F.armD = M.AD + 1; F.sideLen = M.BL - F.armD; F.bnw = N / 6 + 1.3; F.bnr = 2;
    F.bkw = B * 0.391 / 2 + 0.6; F.chw = B * 0.368 / 2 + 0.3;
    F.fnw = F.bnw - 0.3; F.fnd = N / 5 + 0.6;
    F.bSlope = 19; F.fSlope = 21;
    F.bSPx = S / 2 + 0.5; F.fSPx = S / 2;
    F.theta = 0; F.fTopAbove = F.bnr;
    F.bp = { x: M.BS / 2, dy: -2 };
    F.natural = null; F.bsDart = null;
    F.split = h => ({ bW: h / 2 + 0.5, fW: h / 2 - 0.5 });
    F.waist = [];
    F.sideShare = 1; F.cbShare = 0;
    fx('袖窿深', '背长/2 + 0.5 + 1', F.armD); fx('侧缝长 Side length', '背长 − 袖窿深', F.sideLen);
    fx('后领宽', 'N/6 + 1.3', F.bnw); fx('后领深', '2', F.bnr);
    fx('背宽（半）Across back', '人台背宽/2 + ¼″', F.bkw); fx('胸宽（半）Across chest', '人台胸宽/2 + ⅛″', F.chw);
    fx('前领宽', '后领宽 − 0.3', F.fnw); fx('前领深', 'N/5 + 0.6', F.fnd);
    fx('前后肩宽', '后 S/2 + 0.5 · 前 S/2', S / 2); fx('肩斜', '前 21° / 后 19°', 21);
  }
  return F;
}

/** 袖山高 */
export function sleeveCap({ fShoulderH, bShoulderH, A }) {   // fShoulderH/bShoulderH：前后肩点到胸围线的高度
  return { capH: (fShoulderH + bShoulderH) / 2 * 0.78, fAdd: 0.3, bAdd: 0.6, bicep: A + 5, f: '袖山高 ≈ 肩高平均 × 0.78；袖肥 = 上臂围 + 5' };
}

/** 半身裙数值 */
export function skirtFrame(Mraw, lm) {
  const M = measures(Mraw, lm, 'female');
  return { fShift: 0.6, bShift: -0.6, fDarts: 2, bDarts: 2, cbDrop: 0.6, sideRise: 0.6, M,
    formulas: [['前臀弧', 'Hip arc + 1/2″', r1(M.Hp / 4 + 1.25)], ['省', '前 2 / 后 2', 4]] };
}

/** 裤子数值（前小裆宽、后大裆宽、后翘、后中斜度） */
export function pantsFrame(Mraw, lm) {
  const M = measures(Mraw, lm), H = M.Hp, fExt = H / 16, bExt = fExt * 1.8;
  return { fExt, bExt, backRaise: 1.9, cbSlant: 0.25, M,
    formulas: [['前裆宽', '¼ front hip arc ≈ H/16', r1(fExt)], ['后裆宽', '前裆宽 × 1.8', r1(bExt)], ['股上（立裆）', '尺码表', r1(M.CR)], ['后翘', '', 1.9]] };
}
