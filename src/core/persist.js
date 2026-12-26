// 游客存档：不用登录，每台设备（每个浏览器）一份自己的记录，关掉再开还在。
// 每条记录写两份：localStorage（同步，关页面的一瞬间也来得及写）+ IndexedDB（容量大）。
// 每份都记写入时间，启动时用较新的那份；localStorage 写满或被清时用 IndexedDB 的，不会悄悄丢进度。
// 用法和 localStorage 一样：store.getItem / store.setItem；本模块加载完（顶层 await）时记录已经读好。
const PRE = 'atelier.', mem = new Map();
const LS = { get(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }, set(k, v) { try { localStorage.setItem(k, v); return true; } catch (e) { return false; } }, del(k) { try { localStorage.removeItem(k); localStorage.removeItem(k + '~t'); } catch (e) { /* 忽略 */ } } };

let dbP = null;
const db = () => dbP || (dbP = new Promise((res, rej) => {
  const r = indexedDB.open('couture-atelier-guest', 1);
  r.onupgradeneeded = () => r.result.createObjectStore('kv');
  r.onsuccess = () => res(r.result); r.onerror = () => rej(r.error);
}));
let idbOK = typeof indexedDB !== 'undefined';
async function put(k, v) { if (!idbOK) return false; try { const d = await db(); await new Promise((res, rej) => { const t = d.transaction('kv', 'readwrite'); t.objectStore('kv').put(v, k); t.oncomplete = res; t.onerror = t.onabort = () => rej(t.error); }); return true; } catch (e) { return false; } }
async function readAll() {
  const d = await db();
  return new Promise((res, rej) => { const o = new Map(), q = d.transaction('kv').objectStore('kv').openCursor(); q.onsuccess = () => { const c = q.result; if (!c) return res(o); o.set(c.key, c.value); c.continue(); }; q.onerror = () => rej(q.error); });
}

let warned = false, onFail = null;
/** 两份都写不进去时（无痕模式、空间满）通知一次 */
export const onSaveFail = fn => { onFail = fn; };
export const store = {
  getItem(k) { return mem.has(k) ? mem.get(k) : LS.get(k); },
  setItem(k, v) {
    v = String(v); mem.set(k, v);
    const t = Date.now(), a = LS.set(k, v) && LS.set(k + '~t', String(t));
    if (!a) LS.del(k);   // 两个键要么都在、要么都不在
    put(k, { v, t }).then(b => { if (!a && !b && !warned) { warned = true; onFail && onFail(); } });
  },
};

// 启动：两份都读出来（IndexedDB 最多等 2 秒），每条用较新的那份；老玩家只有 localStorage 的记录补抄过去
const own = new Map();
try { for (let i = 0; i < localStorage.length; i++) { const k = localStorage.key(i); if (k.startsWith(PRE) && !k.endsWith('~t')) own.set(k, { v: localStorage.getItem(k), t: +(LS.get(k + '~t') || 0) }); } } catch (e) { /* 忽略 */ }
let kept = new Map();
if (idbOK) { try { kept = await Promise.race([readAll(), new Promise((_, rej) => setTimeout(() => rej(new Error('timeout')), 2000))]); } catch (e) { console.warn('存档数据库打不开', e); } }
for (const [k, o] of kept) mem.set(k, o.v);
for (const [k, o] of own) { const b = kept.get(k); if (!b || o.t >= b.t) { mem.set(k, o.v); if (!b || o.v !== b.v) put(k, o); } }

/** 本机游客：第一次来时发一个编号，以后一直是同一个 */
export const guest = (() => {
  let g = null; try { g = JSON.parse(store.getItem('atelier.guest') || 'null'); } catch (e) { /* 忽略 */ }
  if (!g || !g.id) { g = { id: String(1000 + Math.floor(Math.random() * 9000)), since: Date.now() }; store.setItem('atelier.guest', JSON.stringify(g)); }
  return g;
})();

/** 请浏览器别在空间紧张时清掉存档（Firefox 会弹窗询问，跳过） */
export function keepForever() { try { if (navigator.storage && navigator.storage.persist && !/Firefox/.test(navigator.userAgent)) navigator.storage.persist().catch(() => {}); } catch (e) { /* 忽略 */ } }
