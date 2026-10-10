"""Document verified native fullscreen behavior and honest media limits."""
from patchlib import apply
apply('phase3b_docs', [
('README.md', 'Phase 3a development preview — find-in-page and per-tab zoom.', 'Phase 3b development preview — fullscreen and media lifecycle.'),
('README.md', '> isolated 25–500% tab zoom without reloading pages or interrupting started audio.', '> isolated 25–500% tab zoom without reloading pages or interrupting started audio.\n> F11 window fullscreen and top-frame page/video fullscreen now have controlled exit\n> behavior, with a trusted origin strip during page fullscreen.'),
('README.md', '- Find / Zoom panel (Ctrl+F):', '- F11 native window fullscreen and top-frame page fullscreen: persistent origin/Exit strip,\n  Escape, safe tab/navigation/close/crash handling and tested media continuity\n- Find / Zoom panel (Ctrl+F):'),
('README.md', '- Default-deny permissions (except fullscreen and gesture-gated clipboard write)', '- Default-deny permissions (except active top-frame web fullscreen and gesture-gated clipboard write)'),
('README.md', 'media/fullscreen verification, accessibility/DPI, measured performance and packaging.', 'further media/DRM/suspend verification, accessibility/DPI, measured performance and packaging.'),
('README.md', '| `npm test` | Build + unit + spike + shell + downloads + Strict + preferences + updates + library + restore + page tools + instance |', '| `npm run test:media` | Native fullscreen, local VP8/Opus and PCM playback, minimize/restore, ownership/refusal, popup/private/Stay/crash/destruction checks, after a build |\n| `npm test` | Build + unit + spike + shell + downloads + Strict + preferences + updates + library + restore + page tools + media + instance |'),
('README.md', '| Ctrl+F | Open Find / Zoom', '| F11 | Toggle native window fullscreen; browser toolbar stays available |\n| Ctrl+F | Open Find / Zoom'),
('README.md', '| Escape | Close Find / Zoom and clear highlights;', '| Escape | Exit page fullscreen first, or native window fullscreen; otherwise close Find / Zoom and clear highlights;'),
('README.md', '## Find and zoom', """## Fullscreen and media

**F11** toggles native window fullscreen from either the page or browser controls.
The normal browser toolbar stays visible. Find / Zoom also offers **Window fullscreen**.
Exiting restores the prior native bounds/maximized state; this mode is not saved.

A user-initiated top-frame website/video fullscreen request replaces the toolbar with
a permanent **40px trusted strip** showing the real web origin and **Exit fullscreen**.
Page content fills the remaining area. Press **Escape** or click Exit. If page fullscreen
started inside an existing F11 window, Escape returns to that window mode; F11 exits it.
No page title/path/query is used as the origin label. The fixed exit operation runs in
a separate unprivileged context, so website overrides of DOM exit/keyboard handlers
cannot trap the browser controls. No page gains access to app IPC, Node or local files.

Switching to another tab, navigating, closing the owner or a renderer crash clears
page fullscreen. Opening browser panels or focusing the address bar also exits page
fullscreen. No automatic reload, play, pause or seek is introduced by these actions.
Stay on an unsaved-page prompt keeps the playing document with normal controls.
Tests preserve started PCM audio and decoded **VP8/Opus** video through background
tabs, fullscreen, native minimization/restoration, find, zoom and panels; explicit page
Pause/Play and popup closure are checked separately. No sleeping tabs or forced media
resume are implemented. A video-only fixture paused when hidden while separate audio
continued; background silent-video behavior follows Chromium and is not promised.

**Limits:** fullscreen is granted only to the active, visible, nonminimized web tab's
top frame. Embedded players/frames and trusted UI fullscreen are denied; use F11 for
those pages. Automatic fullscreen, keyboard lock and pointer lock stay denied.
Electron can leave denied Fullscreen API promises pending rather than rejecting them
([upstream issue #37719](https://github.com/electron/electron/issues/37719), BUG-021).
Further fullscreen requests in that document may also stall; explicitly Reload if
needed. Protection/permissions are never relaxed, and no automatic reload repairs this.
DRM, H.264/HEVC and other codecs, external media sites, hardware acceleration variations,
actual suspend/resume, screen readers and manual Windows DPI/fullscreen appearance are
**NOT RUN**. This is a tested development slice, not a daily-driver recommendation.

## Find and zoom"""),
('README.md', 'Permissions remain default-deny except gesture-gated fullscreen/sanitized clipboard\nwrite;', 'Permissions remain default-deny except active top-frame web fullscreen and gesture-gated\nsanitized clipboard write;'),
('docs/ARCHITECTURE.md', 'Phase 3a native find and per-tab zoom implemented', 'Phase 3b fullscreen and media lifecycle implemented'),
('docs/ARCHITECTURE.md', """- **Permissions:** everything denied except `fullscreen` and
  `clipboard-sanitized-write`, which Chromium already gates by user gesture. Device and
  display-media requests are denied.""", """- **Permissions:** everything denied except active/visible/nonminimized owned HTTP(S)
  top-frame `fullscreen` and `clipboard-sanitized-write`; Chromium still requires the
  corresponding gesture. Embedded-frame fullscreen and trusted UI fullscreen are denied.
  `automatic-fullscreen`, keyboard/pointer lock, device and display-media remain denied.
  Request/check handlers are synchronous and coordinated through fullscreen ownership."""),
('docs/ARCHITECTURE.md', '- **Media:** fullscreen, suspend/resume, video, DRM: NOT RUN.', '- **Media:** Phase 3b verifies native/window and top-frame fullscreen, VP8/Opus decoding,\n  audio/background/minimize/restore/teardown. Other codecs, DRM, physical suspend/resume\n  and manual native fullscreen appearance remain NOT RUN.'),
('docs/ARCHITECTURE.md', '## Phase 3a native page tools (Codex)', """## Phase 3b fullscreen and media lifecycle (Codex)

`fullscreen.ts` owns window events, a per-controller page owner and weak permission
gates. `TabManager` registers each view before navigation, after its destruction-removal
listener (BUG-022), and disposes controller/window handlers on close. Activation,
navigation, close and renderer crash clear ownership without reloading or changing
media. Entry requires an active visible nonminimized HTTP(S) top-frame tab. Unknown
contents/UI/frames deny in both synchronous permission request and check handlers;
no asynchronous stored permission callbacks or extra webRequest hooks were introduced.
Embedded-origin attribution/permissions are a separate outstanding capability.

Website preferences set `disableHtmlFullscreenWindowResize: true`, as supported by
[Electron WebPreferences](https://www.electronjs.org/docs/latest/api/structures/web-preferences).
The controller handles `enter/leave-html-full-screen` and native `enter/leave-full-screen`
events, calls BaseWindow.setFullScreen and preserves pre-existing F11 state. Browser
F11 keeps 132px chrome; page fullscreen reserves a 40px trusted origin/exit strip.
UI view bounds clip to that strip; the website fills the remaining native content bounds.
Browser events supply state, not DOM polling. The native window restores bounds and
maximization. Trusted IPC accepts exact fullscreen-toggle/exit actions, with no remote
tab, origin or script payload. Escape prioritizes fullscreen before address editing.

Exit reclaims browser control synchronously and uses one fixed DOM exit script in
isolated world 1004, separate from page and preload (999). It carries no page input,
IPC/Node bridge, gesture or downloaded code. A weak operation token blocks re-entry
while exit is outstanding; native HTML-leave events clear it, and stale completions
cannot clear a newer operation. Page main-world overrides cannot replace the isolated
Document.prototype.exitFullscreen. No media DOM modifications or autoplay injection.

`test/media/run.ts` uses real clicks and native window APIs, the existing loopback
server and isolated `%TEMP%\\void-horizon-media-*` profiles. Fixture preparation captures
canvas frames and a synthetic oscillator to a **VP8/Opus WebM blob** with MediaRecorder;
tracks/context/timer stop after encoding. Play decodes the blob and a separate PCM WAV.
No microphone/camera/display access, real site, external binary or codec download.
Thirteen checks cover gestures, exact native bounds/maximization, page strip/exit,
nested F11, hostile overrides, tab ownership/refusal, find/zoom/panels/Stop, normal and
fullscreen minimize/restore, Pause/Play, navigation, protected popup closure, embedded
denial, private cleanup, beforeunload Stay, direct destruction, deliberate renderer crash
and ten tab teardown cycles. Beforeunload choice is stubbed; its native appearance is
not a manual pass. Renderer waits are bounded to 8s and predicates to 15s. DOM exit is
awaited in the harness before clicking newly revealed page controls.

Final verification on Windows 11 Pro 10.0.26300 / Electron 44.7.0: typecheck/lint/build
and full `npm test` PASS (95 unit, 87 spike / 0 INCONCLUSIVE, 26 shell, 13 downloads,
12 Strict, 5 preferences, 5 updates, 7 library, 9 restore, 8 page tools, 13 media,
6 production instance/restart). BUG-020 layout and BUG-022 destruction order are
Verified/Closed with real Electron regressions. Source replay
`python tools/patches/phase3b_media.py` no-ops on the final reviewed tree.

**Known limits.** BUG-021 is an upstream pending-promise bug matching
[Electron #37719](https://github.com/electron/electron/issues/37719). Denied requests do
not take native fullscreen, but may leave the page waiting or stall later requests.
Negative probes observe native/DOM state and permission gates, never await that promise;
they are isolated from the playing owner. No unsafe permission/API workaround is used.
An earlier video-only fixture paused while hidden with separate audio still playing;
combined audible VP8/Opus passes. No background-throttling flags/preferences changed
in production and no forced media resume. Separate strip/video captures were inspected,
not represented as a composed native screenshot. DRM/other codecs, physical suspend,
manual native fullscreen/DPI/high contrast/screen readers, HTTPS and packaging remain
NOT RUN. The Phase 2 missing controls and remaining Phase 3 gates remain outstanding.

## Phase 3a native page tools (Codex)"""),
])
