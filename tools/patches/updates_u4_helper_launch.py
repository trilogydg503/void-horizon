"""U4 (docs/UPDATES.md): start the restart helper so it really runs and outlives the browser.

Found by test/e2e-update: a detached powershell.exe (Node's DETACHED_PROCESS) exits 0 without
running its script, while a non-detached child is in Node's job object and dies with the app.
A short synchronous trampoline Start-Process'es the helper, which breaks away from the job;
will-quit waits for it (under a second, windows already closed). Exported so the end-to-end
test starts the helper through this exact code.
"""
from patchlib import already_applied, apply

FILE = 'src/main/update/app-updater.ts'

# BUG-101 later changed the argument quoting inside launchHelper.
already_applied('Updates U4 helper launch', [
    (FILE, 'export function launchHelper(helper: string, args: readonly string[]): boolean {'),
    (FILE, '    (this.options.spawnHelper ?? launchHelper)('),
])

OLD = (
    "/** Absolute Windows PowerShell path: never whatever \"powershell\" PATH would find. */\n"
    "function defaultSpawnHelper(helper: string, args: string[]): void {\n"
    "  const powershell = path.join(process.env['SystemRoot'] ?? 'C:\\\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');\n"
    "  spawn(powershell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', helper, ...args],\n"
    "    { detached: true, stdio: 'ignore', windowsHide: true }).unref();\n"
    "}\n"
)
NEW = (
    "/**\n"
    " * Start the restart helper hidden so that it outlives this process. A detached\n"
    " * powershell.exe exits without running its script, and a plain child dies with the app\n"
    " * (Node's job object), so a short trampoline Start-Process'es the helper, which breaks away.\n"
    " * Synchronous: at will-quit the windows are closed; this takes well under a second.\n"
    " * Absolute Windows PowerShell path: never whatever \"powershell\" PATH would find.\n"
    " */\n"
    "export function launchHelper(helper: string, args: readonly string[]): boolean {\n"
    "  const powershell = path.join(process.env['SystemRoot'] ?? 'C:\\\\Windows', 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe');\n"
    "  const literal = (value: string): string => `'${value.replaceAll(\"'\", \"''\")}'`;\n"
    "  // Start-Process joins ArgumentList with spaces, so each element carries its own double quotes.\n"
    "  const list = ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-File', helper, ...args]\n"
    "    .map((value) => literal(`\"${value}\"`)).join(',');\n"
    "  const result = spawnSync(powershell, ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command',\n"
    "    `Start-Process -FilePath ${literal(powershell)} -WindowStyle Hidden -ArgumentList ${list}`], { stdio: 'ignore', windowsHide: true, timeout: 15_000 });\n"
    "  // False: the app simply finishes quitting on the current version; nothing was changed.\n"
    "  return result.status === 0;\n"
    "}\n"
)

apply('Updates U4 helper launch', [
    (FILE, "import { spawn } from 'node:child_process';\n", "import { spawnSync } from 'node:child_process';\n"),
    (FILE, OLD, NEW),
    (FILE, "    (this.options.spawnHelper ?? defaultSpawnHelper)(", "    (this.options.spawnHelper ?? launchHelper)("),
])
