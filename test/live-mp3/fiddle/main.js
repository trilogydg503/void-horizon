// Electron Fiddle repro: a live MP3 stream in <audio> starts only after ~60 s of audio on Chromium 161+.
// The test case filed upstream as electron/electron#56431 (Chromium: issues.chromium.org/issues/599011115).
// VOID HORIZON runs it as the BUG-159 standing check (`npm run test:live-mp3`); keep it a plain Fiddle.
// Self-contained: the main process serves a live, paced MP3 stream on 127.0.0.1 (random port) the way an
// Icecast/PHP radio relay does (HTTP 200, audio/mpeg, chunked, Accept-Ranges: none, no Content-Length).
// The audio is generated: valid MPEG-1 Layer III frames, 44.1 kHz stereo, 128 kbps, all-zero side info (silence).
// The page plays it muted; this process prints when loadedmetadata fired and how much audio had been sent.
// Good (Electron 46.0.0-beta.6): ~2 s. Bad (Electron 47 nightly, Chromium 161.0.8200.0+): ~61 s.
// Optional: `--hide` keeps the window hidden; `--user-data-dir=<dir>` puts the profile there (scripted runs).
const { app, BrowserWindow } = require('electron');
const http = require('node:http');
const path = require('node:path');

const userDataDir = process.argv.find(arg => arg.startsWith('--user-data-dir='))?.slice(16);
if (userDataDir) app.setPath('userData', userDataDir);
app.commandLine.appendSwitch('autoplay-policy', 'no-user-gesture-required');

const KBPS = 128;
const SAMPLE_RATE = 44100;
const FRAME_SECONDS = 1152 / SAMPLE_RATE;

function* silentFrames() {
  // Bresenham padding keeps the average frame size exact (417.96 bytes at 128 kbps).
  let acc = 0;
  for (;;) {
    acc += (144 * KBPS * 1000) % SAMPLE_RATE;
    const pad = acc >= SAMPLE_RATE ? 1 : 0;
    acc -= SAMPLE_RATE * pad;
    const frame = Buffer.alloc(Math.floor((144 * KBPS * 1000) / SAMPLE_RATE) + pad);
    frame.set([0xff, 0xfb, (9 << 4) | (0 << 2) | (pad << 1), 0x00]); // 128 kbps, 44.1 kHz, no CRC, stereo
    yield frame;
  }
}

let streamStart = null; // ms, when the stream request arrived
let audioSent = 0; // seconds of audio written so far
const t = () => (streamStart === null ? '   -' : ((Date.now() - streamStart) / 1000).toFixed(2));

const server = http.createServer((req, res) => {
  if (!req.url.startsWith('/stream.mp3')) { res.writeHead(404).end(); return; }
  streamStart = Date.now();
  audioSent = 0;
  console.log(`stream requested (Range: ${req.headers.range ?? 'none'})`);
  res.writeHead(200, {
    'Content-Type': 'audio/mpeg', 'Accept-Ranges': 'none', 'Cache-Control': 'no-store', Connection: 'close',
  }); // no Content-Length: Node sends Transfer-Encoding: chunked
  const frames = silentFrames();
  const timer = setInterval(() => {
    // Send audio in real time, about 100 ms ahead.
    const due = (Date.now() - streamStart) / 1000 + 0.1;
    const parts = [];
    while (audioSent < due) { parts.push(frames.next().value); audioSent += FRAME_SECONDS; }
    if (parts.length) res.write(Buffer.concat(parts));
  }, 50);
  res.on('close', () => clearInterval(timer));
});

app.whenReady().then(() => {
  server.listen(0, '127.0.0.1', () => {
    const { port } = server.address();
    console.log(`Electron ${process.versions.electron} / Chromium ${process.versions.chrome}`);
    const win = new BrowserWindow({
      width: 640, height: 360, show: !process.argv.includes('--hide'),
      webPreferences: { contextIsolation: true, sandbox: true, backgroundThrottling: false },
    });
    win.webContents.on('console-message', (event, ...legacy) => {
      const message = event.message ?? legacy[1]; // Electron 35+ moved the args onto the event
      if (!message.startsWith('MP3EVENT ')) return;
      const name = message.slice(9);
      console.log(`${t()} s  ${name}  (audio sent: ${audioSent.toFixed(1)} s)`);
      if (name === 'loadedmetadata') {
        const verdict = audioSent > 15 ? 'BAD: waited for ~60 s of audio' : 'GOOD';
        console.log(`RESULT loadedmetadata ${t()} s after the stream request, after ${audioSent.toFixed(1)} s ` +
          `of audio sent -> ${verdict}`);
      }
      if (name === 'playing for 3 s' || name === 'timeout') setTimeout(() => app.quit(), 500);
    });
    win.loadFile(path.join(__dirname, 'index.html'), { query: { port: String(port) } });
  });
});

app.on('window-all-closed', () => app.quit());
