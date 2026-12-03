/* Content script: grabs the current frame of the YouTube <video> element. */
(() => {
  if (window.__lessonShotsLoaded) return;
  window.__lessonShotsLoaded = true;
  const api = globalThis.browser ?? chrome;

  function findVideo() {
    const vids = [...document.querySelectorAll('video')].filter((v) => v.videoWidth > 0 && v.videoHeight > 0);
    if (!vids.length) return null;
    const main = vids.find((v) => v.classList.contains('html5-main-video'));
    if (main) return main;
    return vids.sort((a, b) => b.videoWidth * b.videoHeight - a.videoWidth * a.videoHeight)[0];
  }

  function videoTitle() {
    const h1 = document.querySelector('h1.ytd-watch-metadata yt-formatted-string, h1.title');
    const t = (h1 && h1.textContent.trim()) || document.title;
    return t.replace(/^\(\d+\)\s*/, '').replace(/\s*-\s*YouTube$/, '').trim();
  }

  function capture() {
    const video = findVideo();
    if (!video) return { error: 'No playable video found on this page.' };
    const canvas = document.createElement('canvas');
    canvas.width = video.videoWidth;
    canvas.height = video.videoHeight;
    canvas.getContext('2d').drawImage(video, 0, 0, canvas.width, canvas.height);
    let dataUrl;
    try {
      dataUrl = canvas.toDataURL('image/jpeg', 0.95);
    } catch (e) {
      return { error: 'Could not read the video frame (protected content?).' };
    }
    const params = new URLSearchParams(location.search);
    let videoId = params.get('v');
    if (!videoId) {
      const m = location.pathname.match(/^\/(?:shorts|embed|live)\/([\w-]{6,})/);
      if (m) videoId = m[1];
    }
    return {
      dataUrl,
      w: canvas.width,
      h: canvas.height,
      time: video.currentTime,
      videoId: videoId || '',
      title: videoTitle(),
      url: location.href,
    };
  }

  api.runtime.onMessage.addListener((msg, _sender, sendResponse) => {
    if (!msg || msg.type !== 'ls-capture') return;
    try { sendResponse(capture()); } catch (e) { sendResponse({ error: String((e && e.message) || e) }); }
  });
})();
