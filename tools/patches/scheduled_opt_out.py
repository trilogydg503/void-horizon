"""Keep explicit opt-out available when automatic checks cannot currently run."""
from patchlib import apply
apply('Scheduled opt-out', [
('src/ui/index.html', '<label id="auto-update-row" hidden>', '<label id="auto-update-row" class="case-option" hidden>'),
('src/main/browser-shell.ts', "if (!this.windows.schedule?.state.available || this.profile.kind !== 'normal')", "if (!this.windows.schedule || this.profile.kind !== 'normal' || command.enabled && !this.windows.schedule.state.available)"),
('src/ui/browser.ts', "element<HTMLInputElement>('auto-update').disabled = !schedule?.available;", "element<HTMLInputElement>('auto-update').disabled = schedule === null || !schedule.available && !schedule.enabled;"),
])
