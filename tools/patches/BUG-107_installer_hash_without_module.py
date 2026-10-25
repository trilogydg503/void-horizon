r"""BUG-107: install.ps1 cannot hash files when Get-FileHash is shadowed.

PowerShell 7 puts its own Microsoft.PowerShell.Utility module first on
PSModulePath. A Windows PowerShell 5.1 child started by another program from
that environment (Node does this for npm test) inherits the path; 5.1 finds the
Core-only manifest advertising Get-FileHash, cannot load it, and the command is
missing. PowerShell 7 cleans the path only when it starts powershell.exe itself,
so an interactive Windows PowerShell window still finds the command.

- install.ps1 (scripts/install-from-share.ps1) hashes with .NET SHA256, which
  needs no module;
- test/install/run.ts starts every Windows PowerShell child with a Core-only
  Utility manifest first on PSModulePath, and proves it hides Get-FileHash.

Run with --test-only to add just the regression (RED reproduction).
"""
import sys
from patchlib import apply

hunks = [
    ('test/install/run.ts',
     "const quote = (value: string): string => `'${value.replaceAll(\"'\", \"''\")}'`;\n"
     "function powershell(command: string, cwd?: string): { status: number | null; output: string } {\n"
     "  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { encoding: 'utf8', timeout: 180_000, cwd });\n",
     "// BUG-107: PowerShell 7 puts its Core-only Utility module first on PSModulePath, and a Windows PowerShell\n"
     "// child started from that environment inherits it: Get-FileHash then cannot load. Every child here does.\n"
     "const SHADOW = path.join(TEMP, 'ps7-modules');\n"
     "fs.mkdirSync(path.join(SHADOW, 'Microsoft.PowerShell.Utility'), { recursive: true });\n"
     "fs.writeFileSync(path.join(SHADOW, 'Microsoft.PowerShell.Utility', 'Microsoft.PowerShell.Utility.psd1'), ['@{',\n"
     "  \"  GUID = '1da87e53-152b-403e-98dc-74d7b4d63d59'\", \"  ModuleVersion = '7.0.0.0'\", \"  CompatiblePSEditions = @('Core')\",\n"
     "  \"  PowerShellVersion = '7.0'\", \"  CmdletsToExport = @('Get-FileHash')\", '}'].join('\\r\\n'));\n"
     "const CHILD_ENV = { ...process.env, PSModulePath: [SHADOW, process.env['PSModulePath']].filter(Boolean).join(';') };\n"
     "\n"
     "const quote = (value: string): string => `'${value.replaceAll(\"'\", \"''\")}'`;\n"
     "function powershell(command: string, cwd?: string): { status: number | null; output: string } {\n"
     "  const result = spawnSync('powershell.exe', ['-NoProfile', '-NonInteractive', '-ExecutionPolicy', 'Bypass', '-Command', command], { encoding: 'utf8', timeout: 180_000, cwd, env: CHILD_ENV });\n"),
    ('test/install/run.ts',
     "  const hook = path.join(TEMP, 'ambient-hook.cjs'); const hookMarker = path.join(TEMP, 'hook-ran.txt');\n",
     "  // The regression below is only meaningful while the shadow really hides the command.\n"
     "  assert.match(powershell(\"if (Get-Command Get-FileHash -ErrorAction SilentlyContinue) { 'visible' } else { 'hidden' }\").output, /hidden/);\n"
     "  const hook = path.join(TEMP, 'ambient-hook.cjs'); const hookMarker = path.join(TEMP, 'hook-ran.txt');\n"),
    ('test/install/run.ts',
     "  pass('installs 0.1.0: every file hash-checked, current junction, install.json, Desktop and Start shortcuts');\n",
     "  pass('installs 0.1.0: every file hash-checked, current junction, install.json, Desktop and Start shortcuts');\n"
     "  pass('BUG-107: hashes every file although an inherited PowerShell 7 module path hides Get-FileHash');\n"),
]

if '--test-only' not in sys.argv:
    hunks += [
        ('scripts/install-from-share.ps1',
         "function Get-Sha256([string]$path) { return (Get-FileHash -LiteralPath $path -Algorithm SHA256).Hash.ToLowerInvariant() }\n",
         "# BUG-107: .NET hashing, not Get-FileHash. A Windows PowerShell started from PowerShell 7's\n"
         "# environment (for example by Node) can inherit a module path in which Get-FileHash fails to load.\n"
         "function Get-Sha256([string]$path) {\n"
         "    $stream = [IO.File]::Open($path, 'Open', 'Read', 'Read'); $hasher = [Security.Cryptography.SHA256]::Create()\n"
         "    try { return ([BitConverter]::ToString($hasher.ComputeHash($stream)) -replace '-', '').ToLowerInvariant() }\n"
         "    finally { $hasher.Dispose(); $stream.Dispose() }\n"
         "}\n"),
    ]

apply('BUG-107 installer hash without module', hunks)
