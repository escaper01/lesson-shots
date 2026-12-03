/* Background: opens the side panel, handles capture requests and the keyboard shortcut. */
if (typeof importScripts === 'function') importScripts('db.js');

const api = globalThis.browser ?? chrome;
const channel = new BroadcastChannel('lesson-shots');

/* ---------- opening the panel ---------- */
if (api.sidePanel && api.sidePanel.setPanelBehavior) {
  // Chrome / Brave / Edge / recent Opera
  api.sidePanel.setPanelBehavior({ openPanelOnActionClick: true }).catch(() => {});
} else {
  api.action.onClicked.addListener(async () => {
    if (api.sidebarAction && api.sidebarAction.toggle) {
      api.sidebarAction.toggle(); // Firefox
    } else {
      // Fallback: floating window
      api.windows.create({ url: api.runtime.getURL('sidepanel.html'), type: 'popup', width: 440, height: 760 });
    }
  });
}

/* ---------- capture ---------- */
async function findVideoTab() {
  const tabs = await api.tabs.query({ active: true, windowType: 'normal' });
  const yt = tabs.filter((t) => t.url && /^https?:\/\/([\w-]+\.)?youtube\.com\//.test(t.url));
  if (!yt.length) return null;
  yt.sort((a, b) => (b.lastAccessed || 0) - (a.lastAccessed || 0));
  return yt[0];
}

async function askTab(tabId, message) {
  const send = () => api.tabs.sendMessage(tabId, message);
  try {
    return await send();
  } catch (e) {
    // Content script missing (tab was open before install): inject and retry.
    await api.scripting.executeScript({ target: { tabId }, files: ['content.js'] });
    return await send();
  }
}

async function ensureActiveSeries() {
  const { activeSeries } = await api.storage.local.get('activeSeries');
  const all = await DB.listSeries();
  if (activeSeries && all.some((s) => s.id === activeSeries)) return activeSeries;
  const id = all.length ? all[0].id : (await DB.addSeries('Series 1')).id;
  await api.storage.local.set({ activeSeries: id });
  return id;
}

async function doCapture() {
  const tab = await findVideoTab();
  if (!tab) return { error: 'Open a YouTube video tab first (it must be the active tab).' };
  let res;
  try { res = await askTab(tab.id, { type: 'ls-capture' }); } catch (e) { return { error: 'Cannot reach the YouTube page. Try reloading it.' }; }
  if (!res || res.error) return { error: (res && res.error) || 'Capture failed.' };

  const blob = await (await fetch(res.dataUrl)).blob();
  const seriesId = await ensureActiveSeries();
  const shot = await DB.addShot({
    seriesId, blob, w: res.w, h: res.h, time: res.time,
    videoId: res.videoId, title: res.title, url: res.url,
  });
  channel.postMessage({ type: 'changed' });
  return { ok: true, id: shot.id };
}

async function doSeek(seconds) {
  const tab = await findVideoTab();
  if (!tab) return { error: 'Open a YouTube video tab first (it must be the active tab).' };
  try { return (await askTab(tab.id, { type: 'ls-seek', seconds })) || { error: 'Could not move the video.' }; }
  catch (e) { return { error: 'Cannot reach the YouTube page. Try reloading it.' }; }
}

api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
  const job = msg && msg.type === 'capture' ? doCapture() : msg && msg.type === 'seek' ? doSeek(msg.seconds) : null;
  if (!job) return;
  job.then(sendResponse, (e) => sendResponse({ error: String(e && e.message || e) }));
  return true;
});

api.commands.onCommand.addListener(async (command) => {
  if (command !== 'capture-screenshot') return;
  const r = await doCapture();
  const text = r.ok ? 'OK' : '!';
  api.action.setBadgeBackgroundColor({ color: r.ok ? '#16a34a' : '#dc2626' });
  api.action.setBadgeText({ text });
  setTimeout(() => api.action.setBadgeText({ text: '' }), 1500);
});
