// 尺码数据：只用 Armstrong 制版法配的美国尺码（单位 cm，全部是「净体」尺寸）
//   H 身高 · B 胸围 · W 腰围 · Hp 臀围 · S 肩宽（总肩宽）· N 颈围（颈根围）· A 上臂围
//   BL 背长（第七颈椎点→腰围线）· WL 腰长（腰围线→臀围线）· CR 股上（立裆）· SL 袖长（肩点→手腕）
//   BD 胸高（颈侧点→BP，沿体表）· BS 乳间距 · WH 腰围高（腰围线→地面）
// vs：背长是沿后背曲线量的（英美量法），竖直落差比背长短 vs
// 说明：数值按公开数据整理，界面「人台」面板里每个数都可以改成你们课上用的数据。

// ---------- 女装：美国 Misses 尺码（接近 ASTM D5585，身高约 5′6″）----------
// Armstrong 的方法是在人台上量：胸高、乳间距、侧缝长、背宽、胸宽等都从人台取
const US_F = [
  { id: 'US6', label: 'US 6', B: 87.6, W: 68.6, Hp: 94, S: 38.7, N: 34.9, A: 27, BL: 40.3, WL: 20.6, CR: 26.4, SL: 57.8, BD: 25.1, BS: 18.1, WH: 104 },
  { id: 'US8', label: 'US 8', B: 90.2, W: 71.1, Hp: 96.5, S: 39.4, N: 35.6, A: 28, BL: 40.6, WL: 20.6, CR: 26.7, SL: 58.4, BD: 25.4, BS: 18.4, WH: 104 },
  { id: 'US10', label: 'US 10', B: 92.7, W: 73.7, Hp: 99.1, S: 40, N: 36.2, A: 29, BL: 41, WL: 20.6, CR: 27, SL: 58.7, BD: 25.7, BS: 19, WH: 104 },
  { id: 'US12', label: 'US 12', B: 96.5, W: 77.5, Hp: 102.9, S: 41, N: 37.1, A: 30.5, BL: 41.3, WL: 21, CR: 27.6, SL: 59.1, BD: 26.4, BS: 19.7, WH: 104 },
].map(s => ({ H: 168, vs: 1.2, ...s }));

// ---------- 男装：美国 Regular 尺码（胸围英寸数，身高约 5′10″）----------
const US_M = [
  { id: '36R', B: 91.4, W: 76.2, Hp: 94, S: 44.5, N: 36.8, A: 30, BL: 43.8, WL: 19.7, CR: 26.4, SL: 60.3, BD: 26.7, BS: 19.7 },
  { id: '38R', B: 96.5, W: 81.3, Hp: 99.1, S: 45.7, N: 38.1, A: 31.5, BL: 44.5, WL: 20, CR: 27, SL: 61, BD: 27.3, BS: 20.3 },
  { id: '40R', B: 101.6, W: 86.4, Hp: 104.1, S: 47, N: 39.4, A: 33, BL: 45.1, WL: 20.3, CR: 27.6, SL: 61.6, BD: 27.9, BS: 21 },
  { id: '42R', B: 106.7, W: 91.4, Hp: 109.2, S: 48.3, N: 40.6, A: 34.5, BL: 45.7, WL: 20.6, CR: 28.3, SL: 62.2, BD: 28.6, BS: 21.6 },
].map(s => ({ label: 'US ' + s.id, H: 178, vs: 1.2, WH: 107, ...s }));

export const SIZES = { female: US_F, male: US_M };
export const DEFAULT_SIZE = { female: 'US8', male: '38R' };
export const CHART_ZH = { female: 'Armstrong · 美国 Misses 尺码', male: '美国男装 Regular 尺码（36R–42R）' };

export const sizesFor = gender => SIZES[gender] || SIZES.female;
export const defaultSizeFor = gender => DEFAULT_SIZE[gender] || DEFAULT_SIZE.female;
export const isSize = (gender, id) => sizesFor(gender).some(s => s.id === id);

// 旧存档里的尺码（以前其他体系的表）→ 胸围最接近的美国尺码
const OLD_BUST = { '7AR': 80, '9AR': 83, '11AR': 86, '13AR': 89, UK8: 80, UK10: 84, UK12: 88, UK14: 92 };
const oldBust = id => OLD_BUST[id] ?? (/^\d+\/(\d+)A$/.exec(id || '') || [])[1];
export const isOldSize = id => !!oldBust(id);
/** 任意尺码 id → 现在尺码表里的 id（本来就在表里的原样返回） */
export function toSize(gender, id, bust) {
  if (isSize(gender, id)) return id;
  const b = +(bust || oldBust(id) || 0); if (!b) return defaultSizeFor(gender);
  return sizesFor(gender).reduce((a, s) => Math.abs(s.B - b) < Math.abs(a.B - b) ? s : a).id;
}

export const MEASURE_FIELDS = [
  { key: 'H', zh: '身高' }, { key: 'B', zh: '胸围' }, { key: 'W', zh: '腰围' }, { key: 'Hp', zh: '臀围' },
  { key: 'S', zh: '肩宽' }, { key: 'N', zh: '颈围' }, { key: 'A', zh: '上臂围' },
  { key: 'BL', zh: '背长' }, { key: 'WL', zh: '腰长' }, { key: 'CR', zh: '股上（立裆）' }, { key: 'SL', zh: '袖长' },
  { key: 'BD', zh: '胸高（颈侧点→BP）' }, { key: 'BS', zh: '乳间距' }, { key: 'WH', zh: '腰围高' },
];

/** 补全旧存档 / 自定义尺寸里缺的量（以 US 8 / 38R 为基准估，界面里可改） */
export function completeM(M, gender = 'female') {
  const fem = gender !== 'male', R = SIZES[fem ? 'female' : 'male'].find(s => s.id === DEFAULT_SIZE[fem ? 'female' : 'male']);
  const o = { ...M }; o.H = o.H || R.H;
  const dH = o.H - R.H, dB = (o.B || R.B) - R.B, dHp = (o.Hp || R.Hp) - R.Hp, r = v => +v.toFixed(1);
  if (!o.BL) o.BL = r(R.BL + dH * 0.2);
  if (!o.WL) o.WL = r(R.WL + dH * 0.1);
  if (!o.CR) o.CR = r(R.CR + dHp * 0.1);
  if (!o.SL) o.SL = r(R.SL + dH * 0.3);
  if (!o.BD) o.BD = r(R.BD + dB * 0.13);
  if (!o.BS) o.BS = r(R.BS + dB * 0.12);
  if (!o.WH) o.WH = r(R.WH + dH * 0.61);
  if (!o.A) o.A = R.A;
  return o;
}

export function getSize(gender, id) {
  return completeM({ ...sizesFor(gender).find(s => s.id === toSize(gender, id)) }, gender);
}
