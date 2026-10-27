/** Test-only, locally encoded VP8/Opus video and PCM audio. No devices or external media. */
export function mediaLifecyclePage(cdn: string, ads: string, site: string, token: string): string {
  return `<!doctype html><meta charset="utf-8"><title>Media lifecycle fixture</title>
<style>body{background:#16282b;color:white;font:16px sans-serif;margin:16px}button{height:48px;width:160px;margin-right:12px}video{display:block;width:320px;height:180px;margin-top:16px;background:black}video:fullscreen{width:100%;height:100%;margin:0;object-fit:contain}</style>
<button id="prepare">Prepare local clip</button><button id="play">Play audio/video</button><button id="pause">Pause audio/video</button><button id="full">Fullscreen video</button><button id="popup">Open media popup</button>
<p>horizon media fixture</p><video id="v" loop controls playsinline></video>
<audio id="a" src="${cdn}/tone.wav?t=${token}" loop preload="auto"></audio>
<div id="ad-banner">Ad banner</div><script src="${ads}/media-ad.js?t=${token}"></script>
<script>
window.pageMarker = Math.random(); window.videoReady = false; window.mediaError = ''; window.prepareStage = 'not clicked';
const video = document.getElementById('v'), audio = document.getElementById('a');
document.getElementById('play').onclick = () => Promise.all([audio.play(), video.play()]).catch(e => window.mediaError = String(e));
document.getElementById('pause').onclick = () => { audio.pause(); video.pause(); };
document.getElementById('full').onclick = () => video.requestFullscreen().catch(e => window.mediaError = String(e));
document.getElementById('popup').onclick = () => window.open('${site}/media-lifecycle.html?t=${token}-popup');
document.getElementById('prepare').onclick = async () => { try {
  window.prepareStage = 'clicked';
  const context = new AudioContext(); await context.resume(); window.prepareStage = 'audio resumed';
  const oscillator = context.createOscillator(), destination = context.createMediaStreamDestination();
  oscillator.frequency.value = 440; oscillator.connect(destination); oscillator.start();
  const canvas = document.createElement('canvas'); canvas.width = 160; canvas.height = 90;
  const ctx = canvas.getContext('2d'), stream = canvas.captureStream(15);
  stream.addTrack(destination.stream.getAudioTracks()[0]);
  const recorder = new MediaRecorder(stream, { mimeType: 'video/webm;codecs=vp8,opus' });
  const chunks = []; recorder.ondataavailable = event => { if (event.data.size) chunks.push(event.data); };
  const stopped = new Promise(resolve => recorder.onstop = resolve);
  let frame = 0; const draw = () => {
    ctx.fillStyle = frame++ % 2 ? '#20aa88' : '#155570'; ctx.fillRect(0, 0, 160, 90);
    ctx.fillStyle = 'white'; ctx.font = '12px sans-serif'; ctx.fillText('VOID local VP8', 25, 48);
  };
  draw(); const timer = setInterval(draw, 65); recorder.start(); window.prepareStage = 'recording';
  await new Promise(resolve => setTimeout(resolve, 1400)); recorder.stop(); await stopped;
  clearInterval(timer); stream.getTracks().forEach(track => track.stop()); oscillator.stop(); await context.close();
  const source = URL.createObjectURL(new Blob(chunks, { type: recorder.mimeType }));
  window.prepareStage = 'loading clip'; video.src = source; await new Promise((resolve, reject) => { video.onloadeddata = resolve; video.onerror = reject; });
  window.videoReady = true; window.prepareStage = 'ready';
} catch(e) { window.mediaError = String(e); } };
</script>`;
}
