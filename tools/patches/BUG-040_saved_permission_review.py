"""BUG-040: review and revoke saved permission Allows without the embedding page.

Site permissions lists every saved Allow (bounded by the store's 500-choice cap) as
plain text, each with a Block button. Revoking needs no live frame: it can only remove an
existing exact Allow. Granting still requires the live, active page.
"""
from patchlib import already_applied, apply

already_applied('BUG-040 saved permission review', [
    ('src/main/permissions.ts', 'revoke(top: string, origin: string, kind: PermissionKind): void {'),
    ('test/accessibility/run.ts', '// BUG-040: the saved-Allow list revokes by keyboard'),
])

apply('BUG-040 saved permission review', [
# --- IPC ---------------------------------------------------------------------
('src/shared/browser.ts',
 "  | { action: 'permission-set'; id: number; top: string; origin: string; kind: PermissionKind; allowed: boolean };",
 "  | { action: 'permission-set'; id: number; top: string; origin: string; kind: PermissionKind; allowed: boolean }\n"
 "  | { action: 'permission-revoke'; top: string; origin: string; kind: PermissionKind };"),
('src/shared/browser.ts', "    case 'permissions-clear':\n      if (keys === 'action') return { action: 'permissions-clear' };\n      break;\n",
 """    case 'permissions-clear':
      if (keys === 'action') return { action: 'permissions-clear' };
      break;
    case 'permission-revoke':
      if (keys === 'action,kind,origin,top' && isPermissionOrigin(record['top']) && isPermissionOrigin(record['origin']) && isPermissionKind(record['kind']))
        return { action: 'permission-revoke', top: record['top'], origin: record['origin'], kind: record['kind'] };
      break;
"""),
# --- main --------------------------------------------------------------------
('src/main/permissions.ts', "  clear(): void { this.store.clear(); this.changed(); }\n",
 """  /** Block one saved Allow. Needs no live page: it can only remove an existing exact choice. */
  revoke(top: string, origin: string, kind: PermissionKind): void {
    if (this.disposed || !this.store.allows(top, origin, kind)) throw new Error('No such permission choice');
    this.store.set(top, origin, kind, false); this.changed();
  }
  clear(): void { this.store.clear(); this.changed(); }
"""),
('src/main/browser-shell.ts', "      case 'permissions-clear':\n",
 """      case 'permission-revoke':
        if (this.openPanel() !== 'shield') throw new Error('Open Horizon Shield first');
        this.profile.permissions.revoke(command.top, command.origin, command.kind); break;
      case 'permissions-clear':
"""),
# --- trusted UI -----------------------------------------------------------------
('src/ui/index.html', '      <p id="permission-status" class="muted" role="status"></p>\n',
 '''      <h3 id="permission-grants-title">Allowed in this profile</h3>
      <p id="permission-grants-empty" class="muted">No site has an Allow choice.</p>
      <ul id="permission-grants" aria-labelledby="permission-grants-title"></ul>
      <p id="permission-status" class="muted" role="status"></p>
'''),
('src/ui/permissions.ts', "let selected = '';\n",
 "let selected = '';\nlet listed = '';\nconst NAMES = new Map(KINDS);\n"),
('src/ui/permissions.ts', "  node<HTMLButtonElement>('permissions-clear').disabled = !p.grants.length;",
 """  // Every saved Allow, also for pages that are not open. Origins stay plain text.
  const grants = [...p.grants].sort((a, b) => a.top.localeCompare(b.top) || a.origin.localeCompare(b.origin) || a.kind.localeCompare(b.kind));
  const key = JSON.stringify(grants);
  if (listed !== key) {
    listed = key;
    node('permission-grants').replaceChildren(...grants.map((g) => {
      const item = document.createElement('li'); const text = document.createElement('span'); const block = document.createElement('button');
      const name = NAMES.get(g.kind) ?? g.kind;
      text.textContent = g.origin === g.top ? `${g.top} · ${name}` : `${g.origin} embedded on ${g.top} · ${name}`;
      block.type = 'button'; block.textContent = 'Block'; block.setAttribute('aria-label', `Block ${name} for ${g.origin} on ${g.top}`);
      block.onclick = () => { void command({ action: 'permission-revoke', top: g.top, origin: g.origin, kind: g.kind }); };
      item.append(text, block); return item;
    }));
  }
  node('permission-grants-empty').hidden = grants.length > 0;
  node<HTMLButtonElement>('permissions-clear').disabled = !p.grants.length;"""),
('src/ui/permissions.css', ".list-choice p { margin: 2px 0 10px 26px; }",
 ".list-choice p { margin: 2px 0 10px 26px; }\n"
 "#site-permissions h3 { font-size: 12px; font-weight: 600; margin: 12px 0 4px; }\n"
 "#permission-grants { list-style: none; margin: 0; padding: 0; }\n"
 "#permission-grants li { display: flex; gap: 8px; align-items: center; justify-content: space-between; padding: 4px 0; border-top: 1px solid #24383c; }\n"
 "#permission-grants span { min-width: 0; overflow-wrap: anywhere; font-size: 12px; }\n"
 "#permission-grants button { flex: none; }"),
# --- accessibility: saved-list Block by keyboard at every scale -------------------
('test/accessibility/run.ts', """      await key(ui, 'Home'); await key(ui, 'Enter');
      await wait(() => !shell.state().permissions.grants.some((g) => g.kind === 'camera'));
""", """      await key(ui, 'Home'); await key(ui, 'Enter');
      await wait(() => !shell.state().permissions.grants.some((g) => g.kind === 'camera'));
      // BUG-040: the saved-Allow list revokes by keyboard and keeps a visible focus in the panel.
      await evaluate(ui, "document.getElementById('permission-camera').focus()"); await key(ui, 'End'); await key(ui, 'Enter');
      await wait(() => shell.state().permissions.grants.some((g) => g.kind === 'camera'));
      await wait(async () => evaluate(ui, "!!document.querySelector('#permission-grants button')"));
      await evaluate(ui, "document.querySelector('#permission-grants button').focus()"); await key(ui, 'Enter');
      await wait(() => !shell.state().permissions.grants.some((g) => g.kind === 'camera'));
      await wait(async () => evaluate(ui, "document.getElementById('shield-panel').contains(document.activeElement) && document.activeElement !== document.getElementById('shield-panel')"));
      assert.equal(await evaluate(ui, "(() => {const r=document.activeElement.getBoundingClientRect();return r.top>=126&&r.bottom<=innerHeight&&getComputedStyle(document.activeElement).outlineStyle!=='none'})()"), true, 'focus after Block is visible');
"""),
# --- unit regression: exact revoke shape ------------------------------------------
('test/unit/permissions.test.ts', "  assert.throws(() => parseCommand({ action: 'permissions-clear', profile: 'normal' }));\n});\n",
 """  assert.throws(() => parseCommand({ action: 'permissions-clear', profile: 'normal' }));
  // BUG-040: revoke names one exact saved choice; no tab, partition or page payload.
  const revoke = { action: 'permission-revoke', top: TOP, origin: FRAME, kind: 'camera' };
  assert.deepEqual(parseCommand(revoke), revoke);
  for (const patch of [{ id: 1 }, { allowed: false }, { top: 'javascript:alert(1)' }, { origin: FRAME + '/' }, { kind: 'usb' }, { partition: 'persist:horizon' }]) assert.throws(() => parseCommand({ ...revoke, ...patch }));
});
"""),
])
