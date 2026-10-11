"""Deny ambiguous opaque frames and unsupported embedded notification attribution."""
from patchlib import apply

apply('Permission attribution', [
('src/main/permissions.ts', "    this.store.set(top, origin, kind, allowed); this.changed();", "    if (allowed && kind === 'notifications' && origin !== top) throw new Error('Embedded notifications are unsupported');\n    this.store.set(top, origin, kind, allowed); this.changed();"),
('src/main/permissions.ts', '''      // Electron reports Notification.permission without a document. Never infer
      // embedded or worker grants; only an open registered top-frame self grant.''', '''      // Electron reports notification checks without a document, including workers.
      // Admit only self grants with an open matching top frame; never embedded grants.'''),
('src/main/permissions.ts', '''    const origins = this.origins(contents); const top = permissionOrigin(contents.mainFrame.origin);
    return !!top && origins.includes(origin) && (!main || origin === top) && kinds.every((kind) => this.store.allows(top, origin, kind));''', '''    const origins = this.origins(contents); const top = this.top(contents);
    if (!top || !origins.includes(origin) || main && origin !== top) return false;
    try {
      // Request callbacks lack frame IDs. If an opaque frame has the same URL origin
      // as a live non-opaque one, fail closed instead of attributing its request to it.
      if (contents.mainFrame.framesInSubtree.some((frame) => !frame.detached && permissionOrigin(frame.url) === origin && permissionOrigin(frame.origin) !== origin)) return false;
    } catch { return false; }
    if (permission === 'notifications' && origin !== top) return false;
    return kinds.every((kind) => this.store.allows(top, origin, kind));'''),
('src/ui/permissions.ts', "    input.options[1]!.disabled = !p.canAllow;", "    input.options[1]!.disabled = !p.canAllow || kind === 'notifications' && selected !== p.top;"),
('src/ui/index.html', "USB, HID, serial, Bluetooth, MIDI and screen capture remain blocked.", "USB, HID, serial, Bluetooth, MIDI, embedded notifications and screen capture remain blocked."),
])
