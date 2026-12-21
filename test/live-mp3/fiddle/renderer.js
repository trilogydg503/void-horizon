// Plays the live stream served by main.js and reports media events through console messages.
const port = new URLSearchParams(location.search).get('port');
const a = document.getElementById('a');
const log = document.getElementById('log');
const t0 = performance.now();

function report(name) {
  log.textContent += `${((performance.now() - t0) / 1000).toFixed(2)} s ${name} readyState=${a.readyState}\n`;
  console.log(`MP3EVENT ${name}`);
}

for (const ev of ['loadstart', 'loadedmetadata', 'canplay', 'playing', 'waiting', 'error']) {
  a.addEventListener(ev, () => report(ev));
}

a.muted = true;
a.src = `http://127.0.0.1:${port}/stream.mp3`;
a.play().catch(e => report(`play() rejected: ${e.name}`));

let sound = false;
const timer = setInterval(() => {
  if (!sound && a.currentTime > 0.5) { sound = true; report('currentTime > 0.5'); }
  if (a.currentTime > 3) { clearInterval(timer); report('playing for 3 s'); }
}, 100);
setTimeout(() => { clearInterval(timer); report('timeout'); }, 100000);
