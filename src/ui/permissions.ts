/** Trusted local UI. Hostile origins remain text, never HTML or selectors. */
type State = import('../shared/browser').BrowserState;
type Command = import('../shared/browser').BrowserCommand;
const KINDS: readonly [import('../shared/permissions').PermissionKind, string][] = [
  ['camera', 'Camera'], ['microphone', 'Microphone'], ['location', 'Location'],
  ['notifications', 'Notifications'], ['clipboard-read', 'Read clipboard'],
];
let page = '';
let selected = '';
let listed = '';
const NAMES = new Map(KINDS);
const node = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
export function renderPermissions(state: State, command: (value: Command) => Promise<void>): void {
  const p = state.permissions; const select = node<HTMLSelectElement>('permission-origin');
  const identity = `${state.activeId}:${p.top}`;
  if (page !== identity) { page = identity; selected = p.top; }
  if (!p.origins.includes(selected)) selected = p.origins[0] ?? '';
  node('permission-top').textContent = p.top ? `On page: ${p.top}` : 'Permissions require a loaded HTTPS page or loopback origin.';
  if ([...select.options].map((o) => o.value).join('\n') !== p.origins.join('\n')) {
    select.replaceChildren(...p.origins.map((origin) => { const option = document.createElement('option'); option.value = origin; option.textContent = origin; return option; }));
  }
  select.value = selected; select.disabled = !p.origins.length;
  select.onchange = () => { selected = select.value; renderPermissions(state, command); };
  const choices = node('permission-choices');
  for (const [kind, name] of KINDS) {
    let input = document.getElementById(`permission-${kind}`) as HTMLSelectElement | null;
    if (!input) {
      const label = document.createElement('label'); label.htmlFor = `permission-${kind}`; label.textContent = name;
      input = document.createElement('select'); input.id = label.htmlFor;
      for (const [value, text] of [['block', 'Block (default)'], ['allow', 'Allow']]) { const o = document.createElement('option'); o.value = value!; o.textContent = text!; input.append(o); }
      choices.append(label, input);
    }
    input.value = p.grants.some((g) => g.top === p.top && g.origin === selected && g.kind === kind) ? 'allow' : 'block';
    input.disabled = !selected;
    input.options[1]!.disabled = !p.canAllow || kind === 'notifications' && selected !== p.top;
    input.onchange = () => { if (state.activeId) void command({ action: 'permission-set', id: state.activeId, top: p.top, origin: selected, kind, allowed: input.value === 'allow' }); };
  }
  node('permission-status').textContent = [state.profile === 'private' ? 'Choices are private and disappear when this window closes.' : p.saved ? 'Choices are saved for this normal profile.' : 'Choices apply only to this run.',
    `${p.grants.length} allowed choice(s) in this profile.`,
    p.serialPorts ? `${p.serialPorts} serial port choice(s) this run.` : '', p.notice].filter(Boolean).join(' ');
  // Every saved Allow, also for pages that are not open. Origins stay plain text.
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
  node<HTMLButtonElement>('permissions-clear').disabled = !p.grants.length && !p.serialPorts;
  node('permissions-clear').onclick = () => { void command({ action: 'permissions-clear' }); };
}

let serialShown = 0;
/** BUG-139: Web Serial port chooser. Port names are device text: plain text only, never HTML. */
export function renderSerialChooser(state: State, command: (value: Command) => Promise<void>): void {
  const chooser = state.serialChooser;
  node('serial-panel').hidden = !chooser;
  if (!chooser) { serialShown = 0; return; }
  const list = node<HTMLSelectElement>('serial-ports');
  if (serialShown !== chooser.request) { serialShown = chooser.request; list.replaceChildren(); list.dataset['ports'] = ''; }
  node('serial-origin').textContent = `${chooser.origin} wants to connect to a serial port.`;
  const listed = JSON.stringify(chooser.ports);
  if (list.dataset['ports'] !== listed) {
    const previous = list.value;
    list.dataset['ports'] = listed;
    list.replaceChildren(...chooser.ports.map((port) => {
      const option = document.createElement('option'); option.value = port.id;
      option.textContent = port.detail ? `${port.name} · ${port.detail}` : port.name; return option;
    }));
    list.value = chooser.ports.some((port) => port.id === previous) ? previous : '';
  }
  list.disabled = !chooser.ports.length;
  node('serial-empty').textContent = chooser.ports.length ? '' : 'No serial ports found. Plug in the cable or device; this list updates when Windows sees it.';
  const connect = node<HTMLButtonElement>('serial-connect');
  connect.disabled = !list.value;
  const request = chooser.request;
  const choose = (): void => { if (list.value) void command({ action: 'serial-choose', request, port: list.value }); };
  list.onchange = () => { connect.disabled = !list.value; };
  list.onkeydown = (event) => { if (event.key === 'Enter') { event.preventDefault(); choose(); } };
  connect.onclick = choose;
  for (const id of ['serial-cancel', 'serial-close']) node(id).onclick = () => { void command({ action: 'serial-cancel', request }); };
}
