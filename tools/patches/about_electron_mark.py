"""Show Electron's atom mark beside the runtime version in About VOID HORIZON (owner request
2026-11-10). The mark is drawn in the UI script (no image file, no CSP change), is decorative
(aria-hidden; the word "Electron" follows it), and appears only when the version line names
Electron. The line's text stays "Version X · Electron Y".

Run: python "tools\\patches\\about_electron_mark.py"  (idempotent)
"""
from patchlib import apply

UI_OLD = (
    "  element('about-version').textContent = update ? `Version ${update.version} · Electron ${update.electron}`\n"
    "    : state.profile === 'private' ? 'Own your horizon. App updates are managed in the normal window.' : 'Own your horizon. App updates are not available in this window.';\n"
)
UI_NEW = (
    "  const versionLine = element('about-version');\n"
    "  if (update) {\n"
    "    // Rebuilt only when the text changes or the mark is missing; the mark adds no text, so the line still reads\n"
    "    // \"Version X · Electron Y\".\n"
    "    if (versionLine.textContent !== `Version ${update.version} · Electron ${update.electron}` || !versionLine.querySelector('svg.electron-mark'))\n"
    "      versionLine.replaceChildren(`Version ${update.version} · `, electronMark(), `Electron ${update.electron}`);\n"
    "  } else versionLine.textContent = state.profile === 'private' ? 'Own your horizon. App updates are managed in the normal window.'\n"
    "    : 'Own your horizon. App updates are not available in this window.';\n"
)

MARK_OLD = (
    "/** App updates: the main process decides and words every state; this shows it and offers its actions. */\n"
    "function renderAbout(state: BrowserState): void {\n"
)
MARK_NEW = (
    "/** Electron's atom mark (three orbits and a nucleus), drawn here so the UI needs no image file. Decorative:\n"
    " *  the word \"Electron\" follows it, so screen readers skip it. Colored by CSS through currentColor. */\n"
    "function electronMark(): SVGSVGElement {\n"
    "  const ns = 'http://www.w3.org/2000/svg';\n"
    "  const svg = document.createElementNS(ns, 'svg');\n"
    "  svg.setAttribute('class', 'electron-mark'); svg.setAttribute('viewBox', '0 0 24 24');\n"
    "  svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');\n"
    "  for (const angle of [30, 90, 150]) {\n"
    "    const orbit = document.createElementNS(ns, 'ellipse');\n"
    "    orbit.setAttribute('cx', '12'); orbit.setAttribute('cy', '12'); orbit.setAttribute('rx', '10.5'); orbit.setAttribute('ry', '4');\n"
    "    orbit.setAttribute('transform', `rotate(${angle} 12 12)`);\n"
    "    orbit.setAttribute('fill', 'none'); orbit.setAttribute('stroke', 'currentColor'); orbit.setAttribute('stroke-width', '1.4');\n"
    "    svg.append(orbit);\n"
    "  }\n"
    "  const nucleus = document.createElementNS(ns, 'circle');\n"
    "  nucleus.setAttribute('cx', '12'); nucleus.setAttribute('cy', '12'); nucleus.setAttribute('r', '1.9'); nucleus.setAttribute('fill', 'currentColor');\n"
    "  svg.append(nucleus);\n"
    "  return svg;\n"
    "}\n"
    "\n"
    "/** App updates: the main process decides and words every state; this shows it and offers its actions. */\n"
    "function renderAbout(state: BrowserState): void {\n"
)

CSS_OLD = '.status #http-fallback{font-size:11px;padding:3px 8px;white-space:nowrap;color:#e6bd78;background:#2a2212;border-color:#5a4a22}'
CSS_NEW = CSS_OLD + '.electron-mark{width:14px;height:14px;vertical-align:-2px;margin-right:4px;color:#9feaf9}'

A11Y_OLD = '  .brand, .eyebrow, h2, #bookmark[aria-pressed="true"] { color: CanvasText; }\n'
A11Y_NEW = '  .brand, .eyebrow, h2, #bookmark[aria-pressed="true"], .electron-mark { color: CanvasText; }\n'

TEST_OLD = "    assert.equal(await text('about-version'), `Version 0.1.0 · Electron ${process.versions.electron}`);\n"
TEST_NEW = TEST_OLD + (
    "    assert.equal(await evaluate<string>(ui, \"document.querySelector('#about-version > svg.electron-mark')?.getAttribute('aria-hidden') ?? 'missing'\"), 'true');\n"
)

PRIVATE_OLD = "    assert.match(await evaluate<string>(privateWindow.ui.webContents, \"document.getElementById('about-version').textContent\"), /managed in the normal window/);\n"
PRIVATE_NEW = PRIVATE_OLD + (
    "    assert.equal(await evaluate<boolean>(privateWindow.ui.webContents, \"document.querySelector('#about-version svg') === null\"), true);\n"
)

apply('about_electron_mark', [
    ('src/ui/browser.ts', MARK_OLD, MARK_NEW),
    ('src/ui/browser.ts', UI_OLD, UI_NEW),
    ('src/ui/browser.css', CSS_OLD, CSS_NEW),
    ('src/ui/accessibility.css', A11Y_OLD, A11Y_NEW),
    ('test/app-update/run.ts', TEST_OLD, TEST_NEW),
    ('test/app-update/run.ts', PRIVATE_OLD, PRIVATE_NEW),
])
