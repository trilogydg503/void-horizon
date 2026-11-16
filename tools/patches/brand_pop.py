"""Make the VOID HORIZON label in the top bar stand out: bigger letters and a soft emerald glow.

Dark theme: 12px -> 15px with a mint glow. Light theme: a deeper emerald with a
minty outer glow so the label stands out on the white top bar. Narrow windows
(800px and under): 10px -> 12px. Forced colours (accessibility.css) are unchanged;
Chromium drops text-shadow in forced-colours mode.
"""
from patchlib import apply

apply('Brand label pop', [
    ('src/ui/browser.css',
     '.brand{font-size:12px;font-weight:700;letter-spacing:2px;color:#65e5c6;white-space:nowrap}',
     '.brand{font-size:15px;font-weight:700;letter-spacing:2.5px;color:#65e5c6;'
     'text-shadow:0 0 10px rgba(101,229,198,.55),0 0 2px rgba(101,229,198,.35);white-space:nowrap}'),
    ('src/ui/browser.css',
     '.brand{font-size:10px;letter-spacing:1px}',
     '.brand{font-size:12px;letter-spacing:1.5px}'),
    ('src/ui/browser.css',
     '  .brand, .eyebrow, #bookmark[aria-pressed=true] { color: #0a7f6c; }\n',
     '  .brand, .eyebrow, #bookmark[aria-pressed=true] { color: #0a7f6c; }\n'
     '  .brand { color: #06705e; text-shadow: 0 0 9px rgba(18, 196, 160, .55), 0 0 2px rgba(18, 196, 160, .35); }\n'),
])
