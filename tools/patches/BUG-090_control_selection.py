"""Keep browser controls out of page selections without disabling input editing."""
from patchlib import apply

apply('BUG-090 browser control selection', [
    ('src/ui/browser.css', '#fullscreen-strip{display:none;',
     '/* Trusted browser controls are not document text. Inputs retain native selection. */\n'
     'header, #fullscreen-strip, button, select { user-select: none; }\n'
     'input, textarea, [contenteditable] { user-select: text; }\n'
     '#fullscreen-strip{display:none;'),
])
