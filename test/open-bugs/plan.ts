import path from 'node:path';

export interface Gate {
  id: string;
  bugs: string[];
  executable: 'node' | 'electron';
  entry: string;
  args: string[];
  evidence: RegExp;
  timeout: number;
}
export function options(args: string[]): { repeat: number; label?: string } {
  let repeat = 10; let label: string | undefined;
  const seen = new Set<string>();
  for (const arg of args) {
    const [key, value, extra] = arg.split('=');
    if (extra !== undefined || seen.has(key!) || value === undefined) throw new Error(`Invalid or duplicate option: ${arg}`);
    seen.add(key!);
    if (key === '--repeat' && /^(?:[1-9]|[1-4][0-9]|50)$/.test(value)) repeat = Number(value);
    else if (key === '--build-label' && /^[a-z][a-z0-9-]{0,47}$/.test(value)) label = value;
    else throw new Error(`Invalid option: ${arg}`);
  }
  return { repeat, label };
}
export function plan(root: string, repeat: number, label?: string): Gate[] {
  const executable = label === undefined ? [] : [`--packaged-exe=${path.join(root, 'release', label, 'VOID HORIZON-win32-x64/VOID HORIZON.exe')}`];
  const gate = (id: string, bugs: string[], runtime: 'node' | 'electron', entry: string, args: string[], evidence: RegExp, timeout = 180000): Gate =>
    ({ id, bugs, executable: runtime, entry, args, evidence, timeout });
  return [
    gate('startup', ['BUG-056'], 'node', 'startup-cache/run', ['--expect-clean', ...executable], /Startup cache probe: 7 PASS; 0 captured cache-error lines/),
    gate('listeners', ['BUG-058'], 'node', 'sockets/run', ['--expect-clean', ...executable], /Socket probe: 2 PASS/),
    gate('native-save', ['BUG-064'], 'electron', 'open-bugs/native', [], /Open-bugs native summary: 4 PASS/),
    gate('save-recovery', ['BUG-064'], 'electron', 'save-as/run', [], /Save As summary: 23 PASS/),
    gate('blank-popup', ['BUG-071'], 'electron', 'shell/run', [], /Shell summary: 33 PASS/),
    gate('focus-control', ['BUG-041'], 'electron', 'open-bugs/focus', [], /Focus attribution summary: 1 PASS/),
    gate('focus', ['BUG-041'], 'electron', 'accessibility/run', ['--test-scale=1'], /Accessibility 1: 18 PASS, 0 FAIL/),
    gate('permissions', [], 'electron', 'permissions/run', [], /Permission summary: \d+ PASS/),
    ...Array.from({ length: repeat }, (_, index) => gate(`lifecycle-${index + 1}`, ['BUG-065'], 'electron', 'beforeunload/run', [], /Beforeunload summary: 5 PASS/, 90000)),
    gate('fullscreen-denial', ['BUG-021'], 'electron', 'media/run', [], /Media summary: 13 PASS/),
    gate('live-mp3', ['BUG-159'], 'node', 'live-mp3/run', [], /Live MP3 summary: 3 PASS/, 90000),
    ...(label === undefined ? [] : [gate('package', ['BUG-056', 'BUG-058', 'BUG-064', 'BUG-071', 'BUG-083'], 'node', 'packaged/run', [`--build-label=${label}`], /Packaged summary: \d+ PASS/, 600000)]),
  ];
}

/** Automated success is separate from unresolved original-site/owner/upstream evidence. */
export const remaining = [
  { bug: 'BUG-021', status: 'BLOCKED', reason: 'Upstream denied Fullscreen API promises may remain pending; denial itself is tested.' },
  { bug: 'BUG-041', status: 'CLOSED', reason: 'Owner accepted the controlled harness attribution on October 23. Exact historical activation was not captured; production focus behavior is unchanged.' },
  { bug: 'BUG-056', status: 'CLOSED', reason: 'Owner normal-profile launch, launch-while-running and reopen on October 23 logged zero stderr bytes; a pre-fix positive control proves the capture method.' },
  { bug: 'BUG-058', status: 'CLOSED', reason: 'Owner first launch on October 23 showed no prompt; no firewall rule exists for any build after the loopback fix.' },
  { bug: 'BUG-064', status: 'CLOSED', reason: 'Owner-approved fixture acceptance: real native overwrite and locked-file recovery. Does not identify the historical owner file lock/ACL state.' },
  { bug: 'BUG-065', status: 'CLOSED', reason: 'Owner accepted on October 26 without a proven cause. The single failure matches an external close (tab close input or window close); no product route closes a tab unprompted. The lifecycle gate and close-source tracing remain.' },
  { bug: 'BUG-071', status: 'CLOSED', reason: 'Owner approved a fixture in place of the forgotten site; genuine scripted blank popup labeling is guarded by the shell suite.' },
  { bug: 'BUG-083', status: 'CLOSED', reason: 'GHSA-hp3w-g68c-fv3c withdrawn upstream October 22, verified October 23; packaged exclusion remains guarded. Advisory status must be refreshed during maintenance.' },
  { bug: 'BUG-159', status: 'BLOCKED', reason: 'Upstream Chromium 161 live-MP3 start delay (electron/electron#56431, crbug 599011115). The gate passes on the pinned runtime and fails a runtime that carries it, which blocks that Electron upgrade.' },
] as const;
