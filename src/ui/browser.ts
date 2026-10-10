type BrowserCommand = import('../shared/browser').BrowserCommand;
type BrowserState = import('../shared/browser').BrowserState;
const horizon = (window as unknown as Window & { horizon: import('../shared/browser').BrowserBridge }).horizon;

// Type-only import expressions keep the compiled renderer a plain browser script.
function element<T extends HTMLElement>(id: string): T { return document.getElementById(id) as T; }
const address = element<HTMLInputElement>('address');
let current: BrowserState | undefined;
let editing = false;
let editTab: number | null = null;
const drafts = new Map<number, string>();

async function command(value: BrowserCommand): Promise<void> {
  try { render(await horizon.command(value)); }
  catch { element('message').textContent = 'Browser command failed.'; }
}

function render(state: BrowserState): void {
  current = state;
  const active = state.tabs.find((tab) => tab.id === state.activeId);
  if (editTab !== state.activeId) { editing = false; editTab = state.activeId; }
  if (!editing) address.value = (active && drafts.get(active.id)) ?? (active?.url === 'about:blank' ? '' : active?.url ?? '');
  const strip = element('tabs');
  // Keep focus on existing controls when events update titles or loading state.
  const wanted = new Set(state.tabs.map((tab) => String(tab.id)));
  for (const child of [...strip.children]) if (!wanted.has((child as HTMLElement).dataset['id'] ?? '')) child.remove();
  for (const tab of state.tabs) {
    let item = strip.querySelector<HTMLElement>(`[data-id="${tab.id}"]`);
    if (!item) {
      item = document.createElement('div'); item.className = 'tab'; item.dataset['id'] = String(tab.id); item.setAttribute('role', 'tab');
      const activate = document.createElement('button'); activate.onclick = () => { void command({ action: 'activate', id: tab.id }); };
      const close = document.createElement('button'); close.textContent = '×'; close.setAttribute('aria-label', 'Close tab'); close.onclick = () => { void command({ action: 'close', id: tab.id }); };
      item.append(activate, close); strip.append(item);
    }
    item.setAttribute('aria-selected', String(tab.id === state.activeId));
    const button = item.firstElementChild as HTMLButtonElement;
    // Chromium reports the URL as the title of untitled pages.
    const label = tab.title && tab.title !== tab.url ? tab.title : !tab.url || tab.url === 'about:blank' ? 'New tab' : tab.url;
    button.textContent = `${tab.audible ? '♪ ' : ''}${tab.loading ? '… ' : ''}${label}`;
    button.title = tab.url;
  }
  element<HTMLButtonElement>('back').disabled = !active?.canGoBack;
  element<HTMLButtonElement>('forward').disabled = !active?.canGoForward;
  element<HTMLButtonElement>('stop').disabled = !active?.loading;
  element('security').textContent = active?.url.startsWith('http:') ? 'HTTP · Not encrypted' : active?.url.startsWith('https:') ? 'HTTPS' : 'New tab';
  element('real-url').textContent = active?.url ?? '';
  element('real-url').title = active?.url ?? '';
  element('message').textContent = state.message;
  element<HTMLSelectElement>('provider').value = state.provider;
  renderShield(state, active);
  renderDownloads(state);
  for (const id of drafts.keys()) if (!state.tabs.some((tab) => tab.id === id)) drafts.delete(id);
}

type TabView = BrowserState['tabs'][number];
const dated = (version: string): string => /^\d{8}/.test(version) ? `${version.slice(0, 4)}-${version.slice(4, 6)}-${version.slice(6, 8)}` : version;
const stamped = (version: string): string => /^\d{12}$/.test(version) ? `${dated(version)} ${version.slice(8, 10)}:${version.slice(10, 12)} UTC` : dated(version);

/** Shield state comes from the main process; OFF is never presented as protection. */
function renderShield(state: BrowserState, active: TabView | undefined): void {
  const shield = state.shield;
  const names = shield.lists.map((list) => list.title).join(' + ');
  const dates = [...new Set(shield.lists.map((list) => dated(list.version)))].join(', ');
  const protecting = shield.state === 'active';
  const site = active?.site ?? null;
  const siteOff = protecting && site !== null && active?.shieldOff === true;
  const label = element('shield');
  label.textContent = !protecting ? 'Horizon Shield · OFF · filter lists failed to load'
    : siteOff ? `Horizon Shield · Off for ${site}` : shield.mode === 'strict' ? 'Horizon Shield · Strict' : `Horizon Shield · On · ${names}`;
  label.classList.toggle('off', !protecting);
  label.classList.toggle('site-off', siteOff);
  label.setAttribute('aria-expanded', String(state.panelOpen));
  element('shield-notice').textContent = protecting
    ? `Development preview. Horizon Shield blocks ads and trackers with the bundled ${names} lists (dated ${dates}). Lists change only when you choose Check for list updates in the Shield panel. Use the Horizon Shield button to turn it off for one site.`
    : `Horizon Shield is OFF for this session: ${shield.detail} Ads and trackers are not blocked.`;
  element('prefs-notice').textContent = state.preferences.notice;
  element('prefs-notice').hidden = state.preferences.notice === '';

  document.documentElement.classList.toggle('overlay', state.panelOpen || state.downloadsPanelOpen);
  element('backdrop').hidden = !state.panelOpen && !state.downloadsPanelOpen;
  const panel = element('shield-panel');
  const opening = panel.hidden && state.panelOpen;
  panel.hidden = !state.panelOpen;
  if (!state.panelOpen) return;
  element('panel-state').textContent = !protecting ? `Off for this session: ${shield.detail}`
    : site === null ? 'On. This tab has no website.'
    : siteOff ? `Off for ${site}. You turned it off; other sites stay protected.` : `On for ${site}.`;
  const saving = state.preferences.saved ? 'Saved for this profile.' : 'Applies to this profile for this run; not saved.';
  const mode = element<HTMLSelectElement>('shield-mode');
  mode.value = shield.mode ?? 'balanced';
  mode.disabled = !protecting || shield.mode === undefined;
  (mode.querySelector('[value="strict"]') as HTMLOptionElement).disabled = !shield.strictAvailable;
  element('mode-note').textContent = shield.strictAvailable
    ? `Balanced blocks ads and trackers. Strict adds social widgets, popups and cookie-banner hiding. Hiding is not consent rejection; no consent buttons are clicked. ${saving}`
    : `Strict unavailable: ${shield.strictError || 'annoyance filters are not loaded'}.`;
  const toggle = element<HTMLButtonElement>('panel-toggle');
  toggle.hidden = !protecting || site === null;
  toggle.textContent = siteOff ? `Turn back on for ${site}` : `Turn off for ${site ?? ''}`;
  element<HTMLButtonElement>('panel-reload').hidden = site === null;
  element('panel-note').textContent = site === null ? '' : `Changes apply to new requests right away. Reload to apply them to what this page already loaded. ${state.preferences.saved ? 'Site choices are saved for this profile.' : 'Site choices last for this run only.'}`;
  element('count-page').textContent = String(active?.blocked ?? 0);
  element('count-total').textContent = String(state.blockedTotal);
  element('panel-lists').textContent = protecting
    ? `Lists: ${shield.lists.map((list) => `${list.title} ${stamped(list.version)} (${list.origin === 'downloaded' ? 'downloaded' : 'bundled'})`).join(', ')}`
    : 'No filter lists loaded.';
  element('prefs-note').textContent = state.preferences.notice;
  const lists = state.lists;
  const checking = lists?.status === 'checking';
  const check = element<HTMLButtonElement>('lists-check');
  check.hidden = lists === null;
  check.disabled = !lists?.available || checking;
  check.textContent = checking ? 'Checking…' : 'Check for list updates';
  const revert = element<HTMLButtonElement>('lists-revert');
  revert.hidden = !lists?.canRevert;
  revert.disabled = checking;
  element('lists-status').textContent = lists === null ? '' : [lists.detail,
    lists.checkedAt ? `Last checked ${new Date(lists.checkedAt).toLocaleString()}.` : '',
    'Checking downloads the approved lists from easylist.to over HTTPS. No browsing data is sent; the server sees an ordinary download request.',
  ].filter(Boolean).join(' ');
  if (opening) {
    const rect = label.getBoundingClientRect();
    panel.style.left = `${Math.max(8, Math.min(rect.left, window.innerWidth - panel.offsetWidth - 8))}px`;
    (toggle.hidden ? panel : toggle).focus();
  }
}

address.addEventListener('input', () => { editing = true; if (current?.activeId) drafts.set(current.activeId, address.value); });
// Capture phase: Escape discards an address edit first; otherwise it stops a loading page.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
  if (current?.panelOpen || current?.downloadsPanelOpen) { void command({ action: 'shield-panel', open: false }); return; }
  const id = current?.activeId;
  if (event.target === address && id && (editing || drafts.has(id))) {
    editing = false; drafts.delete(id); if (current) render(current); address.blur();
  } else if (current?.tabs.some((tab) => tab.id === id && tab.loading)) void command({ action: 'stop' });
}, true);
element('navigation').addEventListener('submit', (event) => {
  event.preventDefault(); editing = false;
  if (current?.activeId) drafts.delete(current.activeId);
  void command({ action: 'navigate', input: address.value });
});
for (const action of ['back', 'forward', 'reload', 'stop', 'new-tab'] as const)
  element(action).addEventListener('click', () => { void command({ action }); });
element<HTMLSelectElement>('provider').addEventListener('change', (event) => {
  const provider = (event.target as HTMLSelectElement).value;
  if (provider === 'bing' || provider === 'duckduckgo') void command({ action: 'search-provider', provider });
});
const activeTab = (): TabView | undefined => current?.tabs.find((tab) => tab.id === current?.activeId);
element('shield').addEventListener('click', () => { void command({ action: 'shield-panel', open: !current?.panelOpen }); });
element('backdrop').addEventListener('click', () => { void command({ action: 'shield-panel', open: false }); });
element('panel-toggle').addEventListener('click', () => {
  const tab = activeTab();
  if (tab) void command({ action: 'shield-site', id: tab.id, enabled: tab.shieldOff });
});
element<HTMLSelectElement>('shield-mode').addEventListener('change', (event) => {
  const mode = (event.target as HTMLSelectElement).value;
  if (mode === 'balanced' || mode === 'strict') void command({ action: 'shield-mode', mode });
});
element('panel-reload').addEventListener('click', () => { void command({ action: 'reload' }); });
element('lists-check').addEventListener('click', () => { void command({ action: 'shield-lists-check' }); });
element('lists-revert').addEventListener('click', () => { void command({ action: 'shield-lists-revert' }); });
element('downloads').addEventListener('click', () => { void command({ action: 'downloads-panel', open: !current?.downloadsPanelOpen }); });
element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });

function renderDownloads(state: BrowserState): void {
  element('downloads').setAttribute('aria-expanded', String(state.downloadsPanelOpen));
  const running = state.downloads.filter((download) => download.active).length;
  element('downloads').textContent = running ? `Downloads · ${running}` : 'Downloads';
  const panel = element('downloads-panel');
  const opening = panel.hidden && state.downloadsPanelOpen;
  panel.hidden = !state.downloadsPanelOpen;
  element('download-folder').textContent = `Saved to: ${state.downloadFolder}`;
  element('downloads-empty').hidden = state.downloads.length !== 0;
  const list = element('download-list');
  const wanted = new Set(state.downloads.map((download) => String(download.id)));
  for (const child of [...list.children]) if (!wanted.has((child as HTMLElement).dataset['id'] ?? '')) child.remove();
  for (const download of state.downloads) {
    let row = list.querySelector<HTMLElement>(`[data-id="${download.id}"]`);
    if (!row) {
      row = document.createElement('article'); row.dataset['id'] = String(download.id);
      for (const name of ['name', 'source', 'initiator', 'progress', 'detail']) {
        const label = document.createElement('p'); label.dataset['field'] = name; row.append(label);
      }
      const meter = document.createElement('progress'); meter.setAttribute('aria-label', 'Downloaded bytes'); row.append(meter);
      const actions = document.createElement('div'); actions.className = 'panel-row';
      for (const [action, label] of [['download-cancel', 'Cancel'], ['download-retry', 'Retry'], ['download-reveal', 'Show in folder']] as const) {
        const button = document.createElement('button'); button.dataset['action'] = action; button.textContent = label;
        button.onclick = () => { void command({ action, id: download.id }); }; actions.append(button);
      }
      row.append(actions); list.prepend(row);
    }
    const label = (name: string, value: string): void => { row.querySelector<HTMLElement>(`[data-field="${name}"]`)!.textContent = value; };
    label('name', download.name); label('source', `Source: ${download.source}`);
    label('initiator', `Started by: ${download.initiator}`);
    label('progress', `${download.status} · ${download.received.toLocaleString()} bytes${download.total > 0 ? ` / ${download.total.toLocaleString()}` : ' (total unknown)'}`);
    label('detail', download.detail);
    const meter = row.querySelector('progress')!;
    if (download.total > 0) { meter.max = download.total; meter.value = download.received; } else meter.removeAttribute('value');
    row.querySelector<HTMLButtonElement>('[data-action="download-cancel"]')!.hidden = !download.active;
    const retry = row.querySelector<HTMLButtonElement>('[data-action="download-retry"]')!;
    retry.hidden = !!download.active || download.status === 'completed'; retry.disabled = download.retryPending;
    row.querySelector<HTMLButtonElement>('[data-action="download-reveal"]')!.hidden = download.status !== 'completed';
  }
  if (opening) element('downloads-close').focus();
}

horizon.subscribe(render);
void command({ action: 'state' });
