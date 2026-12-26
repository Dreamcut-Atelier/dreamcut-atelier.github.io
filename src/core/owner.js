// 沙盒模式只给作者自己的设备：在那台设备上打开一次「主人链接」（网址后面带 #owner=密钥），以后一直有效。
// 这里只存密钥的 SHA-256，不存密钥本身。
import { store } from './persist.js';
const HASH = '542feb4387d374b52ee3cc6cab3fd6ea8c8822483fb8340fecae8fc4f9d62bda';
const ok = async k => { try { const b = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(k)); return [...new Uint8Array(b)].map(x => x.toString(16).padStart(2, '0')).join('') === HASH; } catch (e) { return false; } };
const given = (/[#&]owner=([\w-]+)/.exec(location.hash) || [])[1];
/** 刚刚用主人链接激活 */
export let justActivated = false;
if (given) {
  if (await ok(given)) { justActivated = store.getItem('atelier.owner') !== given; store.setItem('atelier.owner', given); }
  history.replaceState(null, '', location.pathname + location.search);   // 从地址栏去掉密钥，免得复制网址时一起发出去
}
export const isOwner = await ok(store.getItem('atelier.owner') || '');
addEventListener('hashchange', () => { if (/[#&]owner=/.test(location.hash)) location.reload(); });   // 游戏已经开着时直接粘贴主人链接也有效
