import { renderInspector } from './inspector.js';
import { AddressCompleter } from './address-completion.js';
import { renderPermissions, renderSerialChooser } from './permissions.js';
import { PanelFocus, installTabKeys, positionShield } from './accessibility.js';
import { TabDrag, arrangeTabs } from './tab-drag.js';

type BrowserCommand = import('../shared/browser').BrowserCommand;
type BrowserState = import('../shared/browser').BrowserState;
type ListCatalogEntry = import('../shared/browser').ListCatalogEntry;
type ViewerTabState = import('../shared/browser').ViewerTabState;
const horizon = (window as unknown as Window & { horizon: import('../shared/browser').BrowserBridge }).horizon;

// Type-only import expressions keep the compiled renderer a plain browser script.
function element<T extends HTMLElement>(id: string): T { return document.getElementById(id) as T; }
const address = element<HTMLInputElement>('address');
let current: BrowserState | undefined;
let editing = false;
let editTab: number | null = null;
/** BUG-093: the selected tab last scrolled into view, and the tab count at that time. */
let revealedTab: number | null = null; let revealedCount = 0; let revealedIndex = -1;
const drafts = new Map<number, string>();
const addressCompletion = new AddressCompleter(address, (input) => horizon.completeAddress(input), (draft) => {
  editing = true; if (current?.activeId) drafts.set(current.activeId, draft);
});
const panelFocus = new PanelFocus(() => { void command({ action: 'shield-panel', open: false }); });
installTabKeys();
// Owner request 2026-12-07: drag a tab along the strip to move it; the main process decides the order.
const tabDrag = new TabDrag(element('tabs'), {
  move: (id, index) => command({ action: 'move-tab', id, index }),
  refresh: () => { if (current) render(current); },
});

async function command(value: BrowserCommand): Promise<void> {
  try { render(await horizon.command(value)); }
  // A refused command changed nothing: restore every control from the last real state.
  catch { if (current) render(current); element('message').textContent = 'Browser command failed.'; }
}

/** Trusted label for a document view; byte counts are what Chromium reports as received. */
function viewerLabel(viewer: ViewerTabState): string {
  if (viewer.status === 'failed') return 'Document · transfer failed';
  if (viewer.status === 'receiving') return `Document · receiving ${viewer.received.toLocaleString()} bytes${viewer.total > 0 ? ` of ${viewer.total.toLocaleString()}` : ''}`;
  return `Document viewer · ${viewer.format} · local copy`;
}

function render(state: BrowserState): void {
  if (current && state.revision < current.revision) return;
  const before = panelFocus.capture();
  const tabChanged = current !== undefined && current.activeId !== state.activeId;
  current = state;
  const privateWindow = state.profile === 'private';
  document.title = privateWindow ? 'VOID HORIZON — Private window' : 'VOID HORIZON';
  element('private-indicator').hidden = !privateWindow;
  element('private-note').hidden = !privateWindow;
  element('new-private-window').hidden = !state.privateWindowsAvailable;
  document.documentElement.classList.toggle('page-fullscreen', state.fullscreen.pageId !== null);
  element('fullscreen-origin').textContent = `${privateWindow ? 'Private · ' : ''}${state.fullscreen.origin} · Fullscreen · Esc to exit`;
  element('fullscreen-origin').title = state.fullscreen.origin;
  element('fullscreen-toggle').textContent = state.fullscreen.window ? 'Exit window fullscreen (F11)' : 'Window fullscreen (F11)';
  const active = state.tabs.find((tab) => tab.id === state.activeId);
  if (editTab !== state.activeId) { addressCompletion.reset(); editing = false; editTab = state.activeId; }
  if (!editing) address.value = (active && drafts.get(active.id)) ?? (active?.viewer ? (/^https?:/.test(active.viewer.source) ? active.viewer.source : '') : active?.fresh ? '' : active?.url ?? '');
  const strip = element('tabs');
  // Keep focus on existing controls when events update titles or loading state.
  const wanted = new Set(state.tabs.map((tab) => String(tab.id)));
  for (const child of [...strip.children]) if (!wanted.has((child as HTMLElement).dataset['id'] ?? '')) child.remove();
  for (const tab of state.tabs) {
    let item = strip.querySelector<HTMLElement>(`[data-id="${tab.id}"]`);
    if (!item) {
      item = document.createElement('div'); item.className = 'tab'; item.dataset['id'] = String(tab.id); item.setAttribute('role', 'presentation');
      const activate = document.createElement('button'); activate.onclick = () => { void command({ action: 'activate', id: tab.id }); };
      const close = document.createElement('button'); close.textContent = '×'; close.setAttribute('aria-label', 'Close tab'); close.onclick = () => { void command({ action: 'close', id: tab.id }); };
      // BUG-093: middle-click closes the tab under the pointer, anywhere on it.
      item.addEventListener('mousedown', (event) => { if (event.button === 1) event.preventDefault(); });
      item.addEventListener('auxclick', (event) => { if (event.button === 1) { event.preventDefault(); void command({ action: 'close', id: tab.id }); } });
      item.append(activate, close); strip.append(item);
    }
    item.setAttribute('aria-selected', String(tab.id === state.activeId));
    const button = item.firstElementChild as HTMLButtonElement;
    // Chromium reports the URL as the title of untitled pages.
    const label = tab.title && tab.title !== tab.url ? tab.title : tab.fresh || !tab.url ? 'New tab' : tab.url;
    button.textContent = `${tab.crashed ? 'Crashed · ' : ''}${tab.deferred ? 'Saved · ' : ''}${tab.audible ? '♪ ' : ''}${tab.loading ? '… ' : ''}${label}`;
    button.title = tab.url;
    button.setAttribute('role', 'tab');
    button.setAttribute('aria-selected', String(tab.id === state.activeId));
    button.tabIndex = document.activeElement === button || tab.id === state.activeId && !strip.querySelector('[role=tab]:focus') ? 0 : -1;
    const close = item.lastElementChild as HTMLButtonElement;
    close.setAttribute('aria-label', `Close tab: ${label}`);
    close.tabIndex = tab.id === state.activeId ? 0 : -1;
  }
  // The main process's order (rearranged tabs), with a dragged tab at its preview place.
  arrangeTabs(strip, tabDrag.order(state.tabs.map((tab) => tab.id)));
  tabDrag.follow();
  // BUG-093: a new, newly selected or moved selected tab (and its close button) is scrolled into the strip.
  // Not during a drag: the strip holds still under the pointer, and the reveal happens after the drop.
  const selected = strip.querySelector<HTMLElement>('.tab[aria-selected=true]');
  const selectedIndex = state.tabs.findIndex((tab) => tab.id === state.activeId);
  if (!tabDrag.active) {
    if (selected && (state.activeId !== revealedTab || state.tabs.length !== revealedCount || selectedIndex !== revealedIndex)) selected.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    revealedTab = state.activeId; revealedCount = state.tabs.length; revealedIndex = selectedIndex;
  }
  element<HTMLButtonElement>('back').disabled = !active?.canGoBack;
  element<HTMLButtonElement>('forward').disabled = !active?.canGoForward;
  element<HTMLButtonElement>('stop').disabled = !active?.loading;
  element('security').textContent = active?.crashed ? 'Page stopped working' : active?.viewer ? viewerLabel(active.viewer) : active?.deferred ? 'Saved tab · not loaded' : active?.url.startsWith('http:') ? 'HTTP · Not encrypted' : active?.url.startsWith('https:') ? 'HTTPS'
    // BUG-071: a page written into about:blank by its opener is not the browser's new tab.
    : active?.url.startsWith('blob:') ? 'Page-created document' : active?.fresh || !active?.url ? 'New tab' : 'Blank page · no web address';
  element('open-saved').hidden = !active?.deferred;
  element('saved-tab-note').hidden = !active?.deferred;
  element('welcome-title').textContent = active?.deferred ? 'Your tab is ready.' : privateWindow ? 'Your private horizon.' : 'Room to explore.';
  const shownUrl = active?.viewer ? `Local copy of ${active.viewer.source}` : active?.url ?? '';
  element('real-url').textContent = shownUrl;
  element('real-url').title = shownUrl;
  element('viewer-tools').hidden = !active?.viewer && !active?.hasPdf;
  element('page-print').hidden = !!active?.viewer || !!active?.hasPdf;
  element<HTMLButtonElement>('page-print').disabled = !active || active.fresh || active.deferred;
  element('viewer-open').hidden = !active?.viewer;
  element('viewer-download').textContent = active?.viewer ? 'Download' : 'Download PDF';
  element('viewer-print').textContent = active?.viewer ? 'Print' : 'Print PDF';
  element('viewer-download').title = active?.viewer ? 'Save a copy (follows Ask where to save each file)' : 'Save the first PDF in this tab using its built-in controls';
  element('viewer-print').title = 'Print the first PDF in this tab';
  for (const id of ['viewer-download', 'viewer-open', 'viewer-print', 'viewer-source', 'viewer-images'])
    element<HTMLButtonElement>(id).disabled = active?.viewer ? active.viewer.status !== 'ready' : !active?.hasPdf;
  const viewer = active?.viewer;
  element('viewer-source').hidden = !viewer || viewer.sourceView === null;
  element('viewer-source').textContent = viewer?.sourceView ? 'View rendered' : 'View source';
  element('viewer-images').hidden = !viewer || viewer.remoteImages === 0 || viewer.imagesLoaded;
  element('viewer-images').textContent = `Load images (${viewer?.remoteImages ?? 0})`;
  element('message').textContent = state.message;
  element('http-fallback').hidden = state.httpFallback === null;
  element('http-fallback').title = state.httpFallback ? `Open ${state.httpFallback} over HTTP. It is not encrypted: others on your network could read what you send.` : '';
  element('restore-notice').textContent = state.restore.notice;
  element('restore-notice').hidden = state.restore.notice === '';
  element<HTMLSelectElement>('provider').value = state.provider;
  renderShield(state, active);
  renderInspector(state.inspector);
  renderPermissions(state, command);
  renderSerialChooser(state, command);
  renderDownloads(state);
  renderLibrary(state);
  renderPageTools(state);
  renderShare(state);
  renderAbout(state);
  const panel = state.serialChooser ? 'serial' : state.panelOpen ? 'shield' : state.downloadsPanelOpen ? 'downloads' : state.bookmarksPanelOpen ? 'bookmarks' : state.historyPanelOpen ? 'history' : state.pageToolsPanelOpen ? 'page-tools' : state.share.open ? 'share' : state.aboutPanelOpen ? 'about' : undefined;
  const initial = panel === 'serial' ? 'serial-ports' : panel === 'shield' ? 'shield-close' : panel === 'history' ? 'history-search' : panel === 'page-tools' && state.pageTools.available ? 'page-find' : panel ? `${panel}-close` : undefined;
  panelFocus.update(panel, initial, before, tabChanged || state.fullscreen.pageId !== null);
  if (!panel && before.inTabs && before.element && !before.element.isConnected) strip.querySelector<HTMLButtonElement>('[role=tab][aria-selected=true]')?.focus();
  for (const id of drafts.keys()) if (!state.tabs.some((tab) => tab.id === id)) drafts.delete(id);
}

type TabView = BrowserState['tabs'][number];
const dated = (version: string): string => /^\d{8}/.test(version) ? `${version.slice(0, 4)}-${version.slice(4, 6)}-${version.slice(6, 8)}` : version;
const stamped = (version: string): string => /^\d{12}$/.test(version) ? `${dated(version)} ${version.slice(8, 10)}:${version.slice(10, 12)} UTC` : dated(version);

/** The saved choice and what this launch actually does are shown separately; nothing is implied. */
function renderYouTubeAds(youtube: BrowserState['youtubeAds']): void {
  const box = element<HTMLInputElement>('youtube-ads');
  box.checked = youtube.enabled;
  box.disabled = !youtube.available;
  const caution = 'If YouTube shows an ad-blocker warning, turn this off and reload the page.';
  element('youtube-ads-status').textContent = !youtube.available
    ? `${youtube.enabled ? 'On' : 'Off'} in this private window, as chosen in the normal window when it opened.`
    : youtube.enabled ? `On. Removes one kind of ad entry from YouTube's player data for videos loaded from now on; open pages are not reloaded. ${caution}`
    : 'Off. YouTube video ads may play. Your filter lists still block the ad requests and hide the sponsored slots they cover.';
}

function renderCookies(cookies: BrowserState['cookies']): void {
  const box = element<HTMLInputElement>('cookie-block');
  box.checked = cookies.available ? cookies.saved : cookies.active;
  box.disabled = !cookies.available;
  const effect = 'Embedded sites on other domains get no cookies, which can break embedded sign-ins, comments or payment frames. There are no per-site exceptions; turn it off and restart if a site breaks.';
  element('cookie-status').textContent = !cookies.available
    ? `${cookies.active ? 'On' : 'Off'} for this launch, as chosen in the normal window.`
    : cookies.active && cookies.saved ? `On in every window since this launch. ${effect}`
    : cookies.saved ? `Takes effect after you restart VOID HORIZON, in every window. ${effect}`
    : cookies.active ? 'Still on until you restart VOID HORIZON.'
    : 'Off. Embedded sites can use their cookies; their other site storage is already kept separate per site you visit.';
}

/** Approved lists with provenance. Names and metadata stay plain text, never HTML. */
function renderListChoices(catalog: ListCatalogEntry[] | null, busy: boolean): void {
  element('filter-lists').hidden = !catalog?.length;
  if (!catalog) return;
  const balancedOn = catalog.filter((list) => !list.strictOnly && list.enabled).length;
  for (const list of catalog) {
    const id = `list-${list.name}`;
    let input = document.getElementById(id) as HTMLInputElement | null;
    if (!input) {
      const row = document.createElement('div'); row.className = 'list-choice';
      const label = document.createElement('label'); label.className = 'case-option';
      const box = document.createElement('input'); box.type = 'checkbox'; box.id = id;
      const meta = document.createElement('p'); meta.className = 'muted'; meta.id = `${id}-meta`;
      box.setAttribute('aria-describedby', meta.id);
      const name = list.name;
      box.addEventListener('change', () => { void command({ action: 'shield-list-enabled', name, enabled: box.checked }); });
      label.append(box, document.createElement('span')); row.append(label, meta); element('list-choices').append(row);
      input = box;
    }
    (input.nextElementSibling as HTMLElement).textContent = `${list.title} · ${list.purpose}${list.strictOnly ? ' · Strict mode only' : ''}`;
    input.checked = list.enabled;
    // The last ads/tracker list cannot be turned off; Off for this site is the scoped route.
    input.disabled = busy || list.enabled && !list.strictOnly && balancedOn <= 1;
    element(`${id}-meta`).textContent = `${list.enabled ? 'On' : 'Off'} · ${stamped(list.version)} (${list.origin}) · Source: ${list.source} · License: ${list.license} · ${list.attribution}`;
  }
}

/** Shield state comes from the main process; OFF is never presented as protection. */
function renderShield(state: BrowserState, active: TabView | undefined): void {
  const shield = state.shield;
  const names = shield.lists.map((list) => list.title).join(' + ');
  const protecting = shield.state === 'active';
  const site = active?.site ?? null;
  const siteOff = protecting && site !== null && active?.shieldOff === true;
  const label = element('shield');
  // The state never truncates; narrow windows drop only the list or site detail (BUG-045).
  const [stateLabel, detailLabel] = !protecting ? ['Horizon Shield · OFF', ' · filter lists failed to load']
    : siteOff ? ['Horizon Shield · Off', ` for ${site}`] : shield.mode === 'strict' ? ['Horizon Shield · Strict', ''] : ['Horizon Shield · On', ` · ${names}`];
  if (label.textContent !== stateLabel + detailLabel) {
    const stateText = document.createElement('span'); stateText.className = 'shield-state'; stateText.textContent = stateLabel;
    const detailText = document.createElement('span'); detailText.className = 'shield-detail'; detailText.textContent = detailLabel;
    label.replaceChildren(stateText, detailText);
  }
  label.title = label.textContent;
  label.classList.toggle('off', !protecting);
  label.classList.toggle('site-off', siteOff);
  label.setAttribute('aria-expanded', String(state.panelOpen));
  element('shield-notice').textContent = protecting
    ? `Development preview. Horizon Shield blocks ads and trackers with ${shield.lists.map((list) => `${list.title} ${dated(list.version)} (${list.origin === 'downloaded' ? 'downloaded' : 'bundled'})`).join(', ')}. ${state.lists
      ? 'Check lists manually or enable automatic daily checks in the Shield panel.'
      : 'This window keeps the lists that were active when it opened; list checks are in the normal window.'} Use the Horizon Shield button to turn it off for one site.`
    : `Horizon Shield is OFF for this session: ${shield.detail} Ads and trackers are not blocked.`;
  element('prefs-notice').textContent = state.preferences.notice;
  element('prefs-notice').hidden = state.preferences.notice === '';

  const anyPanel = state.serialChooser !== null || state.panelOpen || state.downloadsPanelOpen || state.bookmarksPanelOpen || state.historyPanelOpen || state.pageToolsPanelOpen || state.aboutPanelOpen;
  document.documentElement.classList.toggle('overlay', anyPanel);
  element('backdrop').hidden = !anyPanel;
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
  renderCookies(state.cookies);
  renderYouTubeAds(state.youtubeAds);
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
  const schedule = state.listSchedule;
  element('auto-update-row').hidden = schedule === null;
  element<HTMLInputElement>('auto-update').checked = schedule?.enabled ?? false;
  element<HTMLInputElement>('auto-update').disabled = schedule === null || !schedule.available && !schedule.enabled;
  element('schedule-status').textContent = schedule === null ? '' : [schedule.detail,
    schedule.lastSuccessAt ? `Last successful check ${new Date(schedule.lastSuccessAt).toLocaleString()}.` : 'No successful check recorded.',
    schedule.nextCheckAt ? `Next check ${new Date(schedule.nextCheckAt).toLocaleString()}.` : '',
  ].filter(Boolean).join(' ');
  const lists = state.lists;
  const checking = lists?.status === 'checking';
  const check = element<HTMLButtonElement>('lists-check');
  check.hidden = lists === null;
  check.disabled = !lists?.available || checking;
  check.textContent = checking ? (lists?.operation === 'select' ? 'Applying list choice…' : 'Checking…') : 'Check for list updates';
  const revert = element<HTMLButtonElement>('lists-revert');
  revert.hidden = !lists?.canRevert;
  revert.disabled = checking;
  element('lists-status').textContent = lists === null ? '' : [lists.detail,
    lists.checkedAt ? `Last checked ${new Date(lists.checkedAt).toLocaleString()}.` : '',
    'Checking downloads the approved lists that are on from easylist.to over HTTPS. No browsing data is sent; the server sees an ordinary download request.',
  ].filter(Boolean).join(' ');
  renderListChoices(state.listCatalog, checking || !lists?.available);
  if (opening) positionShield();
}

// Capture phase: Escape discards an address edit first; otherwise it stops a loading page.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape' || event.isComposing) return;
  if (event.target === address && addressCompletion.dismiss()) { event.preventDefault(); event.stopPropagation(); return; }
  addressCompletion.reset();
  if (current?.serialChooser) { event.preventDefault(); void command({ action: 'serial-cancel', request: current.serialChooser.request }); return; }
  if (current?.pageToolsPanelOpen) { event.preventDefault(); void command({ action: 'page-tools-panel', open: false }); return; }
  if (current?.panelOpen || current?.downloadsPanelOpen || current?.bookmarksPanelOpen || current?.historyPanelOpen || current?.share.open || current?.aboutPanelOpen) { void command({ action: 'shield-panel', open: false }); return; }
  const id = current?.activeId;
  if (event.target === address && id && (editing || drafts.has(id))) {
    editing = false; drafts.delete(id); if (current) render(current); address.blur();
  } else if (current?.tabs.some((tab) => tab.id === id && tab.loading)) void command({ action: 'stop' });
}, true);
element('youtube-ads').addEventListener('change', (event) => {
  void command({ action: 'youtube-video-ads', enabled: (event.target as HTMLInputElement).checked });
});
element('cookie-block').addEventListener('change', (event) => {
  void command({ action: 'block-third-party-cookies', enabled: (event.target as HTMLInputElement).checked });
});
element('auto-update').addEventListener('change', (event) => {
  void command({ action: 'shield-auto-update', enabled: (event.target as HTMLInputElement).checked });
});
/** Enter and Paste and go submit the same way; the tab's typed draft is dropped. */
function go(input: string): void {
  addressCompletion.reset(); editing = false;
  if (current?.activeId) drafts.delete(current.activeId);
  void command({ action: 'navigate', input });
}
element('navigation').addEventListener('submit', (event) => {
  event.preventDefault();
  go(addressCompletion.navigationInput());
});
for (const action of ['back', 'forward', 'reload', 'stop', 'new-tab', 'new-private-window'] as const)
  element(action).addEventListener('click', () => { void command({ action }); });
element<HTMLSelectElement>('provider').addEventListener('change', (event) => {
  const provider = (event.target as HTMLSelectElement).value;
  if (provider === 'bing' || provider === 'duckduckgo') void command({ action: 'search-provider', provider });
});
const activeTab = (): TabView | undefined => current?.tabs.find((tab) => tab.id === current?.activeId);
element('shield').addEventListener('click', () => { void command({ action: 'shield-panel', open: !current?.panelOpen }); });
element('backdrop').addEventListener('click', () => { void command({ action: current?.pageToolsPanelOpen ? 'page-tools-panel' : 'shield-panel', open: false }); });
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
element('open-saved').addEventListener('click', () => {
  const tab = activeTab(); if (tab) void command({ action: 'activate', id: tab.id });
});
element('downloads').addEventListener('click', () => { void command({ action: 'downloads-panel', open: !current?.downloadsPanelOpen }); });
element('downloads-close').addEventListener('click', () => { void command({ action: 'downloads-panel', open: false }); });
for (const action of ['viewer-download', 'viewer-open', 'viewer-print', 'viewer-source', 'viewer-images', 'page-print', 'http-fallback'] as const) element(action).addEventListener('click', () => {
  const id = current?.activeId;
  if (typeof id === 'number') void command({ action, id });
});
// BUG-093: with more tabs than fit, the mouse wheel scrolls the tab strip sideways.
element('tabs').addEventListener('wheel', (event) => {
  const strip = element('tabs');
  const delta = event.deltaX || event.deltaY;
  if (delta === 0 || strip.scrollWidth <= strip.clientWidth) return;
  strip.scrollLeft += delta; event.preventDefault();
}, { passive: false });
// A document action group too wide for the window scrolls sideways; the mouse wheel scrolls it (BUG-081).
element('viewer-tools').addEventListener('wheel', (event) => {
  const tools = element('viewer-tools');
  if (event.deltaY === 0 || tools.scrollWidth <= tools.clientWidth) return;
  tools.scrollLeft += event.deltaY; event.preventDefault();
}, { passive: false });
element('download-folder-change').addEventListener('click', () => { void command({ action: 'download-folder-choose' }); });
element('download-folder-reset').addEventListener('click', () => { void command({ action: 'download-folder-reset' }); });
element('download-clear-finished').addEventListener('click', () => { void command({ action: 'download-clear-finished' }); });
element('inspector-toggle').addEventListener('click', () => { void command({ action: 'inspector-open', open: !current?.inspector.open }); });
element('inspector-pause').addEventListener('click', () => { void command({ action: 'inspector-pause', paused: !current?.inspector.paused }); });
element('inspector-clear').addEventListener('click', () => { void command({ action: 'inspector-clear' }); });
element('shield-close').addEventListener('click', () => { void command({ action: 'shield-panel', open: false }); });
element<HTMLInputElement>('download-ask').addEventListener('change', (event) => {
  void command({ action: 'download-ask', enabled: (event.target as HTMLInputElement).checked });
});

function renderDownloads(state: BrowserState): void {
  element('downloads').setAttribute('aria-expanded', String(state.downloadsPanelOpen));
  const running = state.downloads.filter((download) => download.active).length;
  element('downloads').textContent = running ? `Downloads · ${running}` : 'Downloads';
  const panel = element('downloads-panel');
  panel.hidden = !state.downloadsPanelOpen;
  element('download-folder').textContent = `Default folder: ${state.downloadFolder}`;
  element<HTMLButtonElement>('download-folder-change').disabled = state.downloadFolderState.busy;
  element<HTMLButtonElement>('download-folder-reset').disabled = state.downloadFolderState.busy || !state.downloadFolderState.custom;
  element('download-folder-note').textContent = [state.downloadFolderState.notice,
    state.profile === 'private' ? 'Folder choices last for this private window only; saved files remain.'
      : state.preferences.saved ? 'Folder choice is saved for this profile.' : 'Folder choice applies for this run; not saved.',
    state.preferences.notice].filter(Boolean).join(' ');
  element<HTMLInputElement>('download-ask').checked = state.downloadAsk;
  element('download-ask-note').textContent = state.downloadAsk
    ? `Windows asks where to save each new download and before replacing a file. The transfer continues meanwhile; cancelling keeps nothing. ${state.preferences.saved ? 'Saved for this profile.' : 'Applies for this run; not saved.'}`
    : 'New downloads go to this folder. An existing name gets a number; nothing is replaced.';
  element('downloads-empty').hidden = state.downloads.length !== 0;
  element('download-history-note').textContent = state.profile === 'private' ? 'Private download records are never saved. Files you save stay on disk.' : [state.downloadHistory.saved ? 'Download history is saved locally (last 100, up to 90 days). Active transfers do not resume after restart.' : 'Download history is not saved for this run.', state.downloadHistory.notice].filter(Boolean).join(' ');
  const list = element('download-list');
  const wanted = new Set(state.downloads.map((download) => String(download.id)));
  for (const child of [...list.children]) if (!wanted.has((child as HTMLElement).dataset['id'] ?? '')) child.remove();
  for (const download of state.downloads) {
    let row = list.querySelector<HTMLElement>(`[data-id="${download.id}"]`);
    if (!row) {
      row = document.createElement('article'); row.dataset['id'] = String(download.id);
      for (const name of ['name', 'source', 'initiator', 'time', 'progress', 'detail']) {
        const label = document.createElement('p'); label.dataset['field'] = name; row.append(label);
      }
      const meter = document.createElement('progress'); meter.setAttribute('aria-label', 'Downloaded bytes'); row.append(meter);
      const actions = document.createElement('div'); actions.className = 'panel-row';
      for (const [action, label] of [['download-pause', 'Pause'], ['download-resume', 'Resume'], ['download-cancel', 'Cancel'], ['download-retry', 'Retry'], ['download-save-again', 'Save again…'], ['download-open', 'Open'], ['download-reveal', 'Show in folder']] as const) {
        const button = document.createElement('button'); button.dataset['action'] = action; button.textContent = label;
        button.onclick = () => { void command({ action, id: download.id }); }; actions.append(button);
      }
      row.append(actions); list.prepend(row);
    }
    const label = (name: string, value: string): void => { row.querySelector<HTMLElement>(`[data-field="${name}"]`)!.textContent = value; };
    label('name', download.name); label('source', `Source: ${download.source}`);
    label('initiator', `Started by: ${download.initiator}`);
    label('time', download.startedAt ? `Started ${new Date(download.startedAt).toLocaleString()}` : '');
    label('progress', `${download.choosing ? `${download.active ? 'progressing' : 'transfer finished'} · destination not chosen` : download.status === 'save-failed' ? 'Save failed' : download.status} · ${download.received.toLocaleString()} bytes${download.total > 0 ? ` / ${download.total.toLocaleString()}` : ' (total unknown)'}`);
    label('detail', download.detail);
    const meter = row.querySelector('progress')!;
    // BUG-154: only a running transfer of unknown size slides; an ended row's bar stands still.
    if (download.total > 0) { meter.max = download.total; meter.value = download.received; }
    else if (download.active && download.status === 'progressing') meter.removeAttribute('value');
    else { meter.max = 1; meter.value = download.status === 'completed' ? 1 : 0; }
    row.querySelector<HTMLButtonElement>('[data-action="download-pause"]')!.hidden = !download.active || download.status !== 'progressing';
    row.querySelector<HTMLButtonElement>('[data-action="download-resume"]')!.hidden = !download.active || !download.canResume || download.status !== 'paused' && download.status !== 'interrupted';
    row.querySelector<HTMLButtonElement>('[data-action="download-cancel"]')!.hidden = !download.active;
    const retry = row.querySelector<HTMLButtonElement>('[data-action="download-retry"]')!;
    retry.hidden = !!download.active || download.status === 'completed' || download.status === 'save-failed' || !download.retryable; retry.disabled = download.retryPending;
    const saveAgain = row.querySelector<HTMLButtonElement>('[data-action="download-save-again"]')!;
    saveAgain.hidden = download.status !== 'save-failed'; saveAgain.disabled = download.choosing;
    row.querySelector<HTMLButtonElement>('[data-action="download-open"]')!.hidden = download.status !== 'completed' || download.choosing || !download.path;
    const reveal = row.querySelector<HTMLButtonElement>('[data-action="download-reveal"]')!;
    reveal.hidden = download.status !== 'completed' && download.status !== 'save-failed' || download.choosing || !download.path;
    reveal.textContent = download.status === 'save-failed' ? 'Show retained file' : 'Show in folder';
  }

}

type LibraryEntryView = BrowserState['library']['bookmarks'][number];
let confirmingClear = false;
let bookmarkFolder = -1;
let searchTimer: number | undefined;

/** Bookmark and history rows: titles and URLs are hostile text, rendered with textContent only. */
function folderOptions(select: HTMLSelectElement, folders: BrowserState['library']['folders'], all = false): void {
  const signature = JSON.stringify(folders);
  if (select.dataset['folders'] === signature) return;
  select.dataset['folders'] = signature; select.replaceChildren();
  for (const folder of [...(all ? [{ id: -1, name: 'All bookmarks' }] : []), { id: 0, name: 'Unfiled' }, ...folders]) {
    const option = document.createElement('option'); option.value = String(folder.id); option.textContent = folder.name; select.append(option);
  }
}
function renderEntries(listId: string, entries: readonly LibraryEntryView[], kind: 'bookmark' | 'history', folders: BrowserState['library']['folders'] = []): void {
  const list = element(listId);
  const wanted = new Set(entries.map((entry) => String(entry.id)));
  for (const child of [...list.children]) if (!wanted.has((child as HTMLElement).dataset['id'] ?? '')) child.remove();
  let previous: Element | null = null;
  for (const entry of entries) {
    let row = list.querySelector<HTMLElement>(`[data-id="${entry.id}"]`);
    if (!row) {
      row = document.createElement('article'); row.dataset['id'] = String(entry.id);
      for (const name of ['name', 'url', 'time']) { const field = document.createElement('p'); field.dataset['field'] = name; row.append(field); }
      const actions = document.createElement('div'); actions.className = 'panel-row';
      for (const [suffix, label] of [['open', 'Open'], ['remove', 'Remove']] as const) {
        const button = document.createElement('button'); button.type = 'button'; button.textContent = label;
        button.dataset['action'] = `${kind}-${suffix}`;
        button.onclick = () => { void command({ action: `${kind}-${suffix}`, id: entry.id }); };
        actions.append(button);
      }
      row.append(actions);
    }
    if (kind === 'bookmark') {
      let select = row.querySelector<HTMLSelectElement>('[data-folder]');
      if (!select) {
        select = document.createElement('select'); select.dataset['folder'] = '';
        select.onchange = () => { void command({ action: 'bookmark-move', id: entry.id, folderId: Number(select!.value) }); };
        row.append(select);
      }
      folderOptions(select, folders); select.value = String(entry.folderId ?? 0);
      select.setAttribute('aria-label', `Folder for ${entry.title}`);
    }
    // Keep server order (newest first) without rebuilding rows.
    if (row.previousElementSibling !== previous || row.parentElement !== list) {
      if (previous) previous.after(row); else list.prepend(row);
    }
    previous = row;
    row.querySelector<HTMLElement>('[data-field="name"]')!.textContent = entry.title;
    row.querySelector<HTMLElement>('[data-field="url"]')!.textContent = entry.url;
    row.querySelector<HTMLElement>('[data-field="time"]')!.textContent = `${kind === 'bookmark' ? 'Added' : 'Visited'} ${new Date(entry.time).toLocaleString()}`;
  }
}

function renderLibrary(state: BrowserState): void {
  const library = state.library;
  const active = state.tabs.find((tab) => tab.id === state.activeId);
  const star = element<HTMLButtonElement>('bookmark');
  star.hidden = !library.available;
  star.disabled = !active || active.deferred || !/^https?:/.test(active.url);
  star.textContent = library.bookmarked ? '★' : '☆';
  star.setAttribute('aria-pressed', String(library.bookmarked));
  star.title = library.bookmarked ? 'Remove bookmark (Ctrl+D)' : 'Bookmark this page (Ctrl+D)';
  star.setAttribute('aria-label', star.title);
  for (const id of ['bookmarks', 'history']) element(id).hidden = !library.available;
  element('bookmarks').setAttribute('aria-expanded', String(state.bookmarksPanelOpen));
  element('history').setAttribute('aria-expanded', String(state.historyPanelOpen));
  element('library-notice').textContent = library.notice;
  element('library-notice').hidden = library.notice === '';
  const saving = (saved: boolean): string => saved ? 'Saved for this profile.' : 'Not saved: changes last for this run only.';

  const bookmarks = element('bookmarks-panel');
  bookmarks.hidden = !state.bookmarksPanelOpen;
  if (bookmarkFolder > 0 && !library.folders.some(f => f.id === bookmarkFolder)) bookmarkFolder = -1;
  const folderSelect = element<HTMLSelectElement>('bookmark-folder-filter');
  folderOptions(folderSelect, library.folders, true); folderSelect.value = String(bookmarkFolder);
  for (const action of ['rename', 'remove']) element<HTMLButtonElement>(`bookmark-folder-${action}`).disabled = bookmarkFolder <= 0;
  element<HTMLButtonElement>('bookmark-export').disabled = !library.bookmarkExport || library.bookmarkExport.busy;
  element('bookmark-export-note').textContent = library.bookmarkExport?.detail ?? '';
  element('bookmark-folder-note').textContent = library.folderNotice;
  renderEntries('bookmark-list', library.bookmarks.filter(b => bookmarkFolder === -1 || (b.folderId ?? 0) === bookmarkFolder), 'bookmark', library.folders);
  element('bookmarks-empty').hidden = library.bookmarkCount !== 0;
  element('bookmarks-note').textContent = [saving(library.bookmarksSaved), library.notice].filter(Boolean).join(' ');
  renderBookmarkImport(state);


  const history = element('history-panel');
  history.hidden = !state.historyPanelOpen;
  if (!state.historyPanelOpen) confirmingClear = false;
  const search = element<HTMLInputElement>('history-search');
  if (document.activeElement !== search) search.value = library.historyQuery;
  renderEntries('history-list', library.history, 'history');
  element('history-summary').textContent = library.historyTotal === 0 ? 'No history saved.'
    : `Showing ${library.history.length} of ${library.historyTotal} visits (newest first). History keeps up to 5000 visits for 90 days.`;
  element<HTMLButtonElement>('history-clear').hidden = confirmingClear || library.historyTotal === 0;
  element('history-confirm').hidden = !confirmingClear;
  element('history-note').textContent = [saving(library.historySaved), library.notice].filter(Boolean).join(' ');

}

function renderBookmarkImport(state: BrowserState): void {
  const preview = state.bookmarkImport;
  const preparing = preview?.phase === 'choosing' || preview?.phase === 'reading';
  element<HTMLButtonElement>('bookmark-import-choose').disabled = preparing || !preview?.canChoose;
  element('bookmark-import-preview').hidden = !preview || preview.phase === 'idle';
  element('bookmark-import-filename').textContent = preview?.filename ?? '';
  element('bookmark-import-detail').textContent = preview?.detail ?? '';
  element('bookmark-import-summary').textContent = preview?.phase === 'ready'
    ? `${preview.total} links found · ${preview.additions} to import · ${preview.duplicates} duplicates · ${preview.invalid} skipped (invalid, unsupported or separate-network URLs). Showing up to 100 new bookmarks.` : '';
  const confirm = element<HTMLButtonElement>('bookmark-import-confirm');
  confirm.disabled = !preview?.canConfirm; confirm.hidden = preview?.phase !== 'ready';
  confirm.textContent = `Import and save ${preview?.additions ?? 0} bookmarks`;
  element('bookmark-import-cancel').hidden = !preview || preview.phase === 'done' || preview.phase === 'failed';
  const sample = element('bookmark-import-sample');
  const signature = JSON.stringify(preview?.sample ?? []);
  if (sample.dataset['signature'] === signature) return;
  sample.dataset['signature'] = signature; sample.replaceChildren();
  for (const entry of preview?.sample ?? []) {
    const row = document.createElement('article');
    const title = document.createElement('p'); title.textContent = entry.title;
    const url = document.createElement('p'); url.textContent = entry.url;
    row.append(title, url); sample.append(row);
  }
}
element('bookmark-folder-filter').addEventListener('change', () => {
  bookmarkFolder = Number(element<HTMLSelectElement>('bookmark-folder-filter').value); if (current) renderLibrary(current);
});
/** A refused name stays for correction; the field clears only when the folders actually changed. */
async function folderCommand(payload: BrowserCommand): Promise<void> {
  const before = JSON.stringify(current?.library.folders ?? []);
  await command(payload);
  if (current && !current.library.folderNotice && JSON.stringify(current.library.folders) !== before) element<HTMLInputElement>('bookmark-folder-name').value = '';
}
element('bookmark-folder-create').addEventListener('click', () => { void folderCommand({ action: 'bookmark-folder-create', name: element<HTMLInputElement>('bookmark-folder-name').value }); });
element('bookmark-folder-rename').addEventListener('click', () => { if (bookmarkFolder > 0) void folderCommand({ action: 'bookmark-folder-rename', id: bookmarkFolder, name: element<HTMLInputElement>('bookmark-folder-name').value }); });
element('bookmark-folder-remove').addEventListener('click', () => { if (bookmarkFolder > 0) void command({ action: 'bookmark-folder-remove', id: bookmarkFolder }); });
element('bookmark-export').addEventListener('click', () => { void command({ action: 'bookmark-export' }); });
element('bookmark-import-choose').addEventListener('click', () => { void command({ action: 'bookmark-import-choose' }); });
element('bookmark-import-cancel').addEventListener('click', () => { void command({ action: 'bookmark-import-cancel' }); });
element('bookmark-import-confirm').addEventListener('click', () => {
  const token = current?.bookmarkImport?.token;
  if (token) void command({ action: 'bookmark-import-confirm', token });
});

element('bookmark').addEventListener('click', () => { const tab = activeTab(); if (tab) void command({ action: 'bookmark-toggle', id: tab.id }); });
element('bookmarks').addEventListener('click', () => { void command({ action: 'bookmarks-panel', open: !current?.bookmarksPanelOpen }); });
element('history').addEventListener('click', () => { void command({ action: 'history-panel', open: !current?.historyPanelOpen }); });
element('bookmarks-close').addEventListener('click', () => { void command({ action: 'bookmarks-panel', open: false }); });
element('history-close').addEventListener('click', () => { void command({ action: 'history-panel', open: false }); });
element('history-search').addEventListener('input', (event) => {
  const query = (event.target as HTMLInputElement).value.slice(0, 200);
  clearTimeout(searchTimer);
  searchTimer = window.setTimeout(() => { void command({ action: 'history-search', query }); }, 150);
});
element('history-clear').addEventListener('click', () => { confirmingClear = true; if (current) render(current); element('history-clear-confirm').focus(); });
element('history-clear-cancel').addEventListener('click', () => { confirmingClear = false; if (current) render(current); });
element('history-clear-confirm').addEventListener('click', () => { confirmingClear = false; void command({ action: 'history-clear' }); });

let shareTab: number | null = null;
function renderShare(state: BrowserState): void {
  const share = state.share;
  element('share-panel').hidden = !share.open;
  element('share').setAttribute('aria-expanded', String(share.open));
  element<HTMLButtonElement>('share').disabled = !state.tabs.some((tab) => tab.id === state.activeId);
  if (!share.open) { shareTab = null; return; }
  const changed = shareTab !== state.activeId; shareTab = state.activeId;
  element('share-page-title').textContent = share.available ? share.title || 'Untitled page' : 'Nothing to share';
  element('share-url').textContent = share.available ? share.url : 'This tab has no web address. Open a website to share its link.';
  element('share-clean').hidden = !share.cleanUrl;
  element('share-clean-url').textContent = share.cleanUrl ?? '';
  element('share-clean-url').hidden = !share.cleanUrl;
  for (const id of ['share-copy', 'share-copy-title', 'share-email']) element<HTMLButtonElement>(id).disabled = !share.available;
  element('share-private').hidden = !share.privateWindow;
  element('share-notice').textContent = share.notice;
  const svg = element('share-qr');
  if (changed || svg.dataset['path'] !== (share.qr?.path ?? '')) {
    svg.replaceChildren();
    svg.dataset['path'] = share.qr?.path ?? '';
    if (share.qr) {
      svg.setAttribute('viewBox', `0 0 ${share.qr.size} ${share.qr.size}`);
      const ns = 'http://www.w3.org/2000/svg';
      const background = document.createElementNS(ns, 'rect');
      background.setAttribute('width', String(share.qr.size)); background.setAttribute('height', String(share.qr.size)); background.setAttribute('fill', '#ffffff');
      const modules = document.createElementNS(ns, 'path');
      modules.setAttribute('d', share.qr.path); modules.setAttribute('fill', '#000000');
      svg.append(background, modules);
    }
  }
  svg.toggleAttribute('hidden', !share.qr);
  element('share-qr-note').textContent = !share.available ? '' : share.qr ? 'Scan with a phone camera to open this page.' : 'This link is too long for a QR code.';
}
element('share').addEventListener('click', () => { void command({ action: 'share-panel', open: !current?.share.open }); });
element('share-close').addEventListener('click', () => { void command({ action: 'share-panel', open: false }); });
for (const [button, variant] of [['share-copy', 'link'], ['share-clean', 'clean'], ['share-copy-title', 'title'], ['share-email', 'email']] as const)
  element(button).addEventListener('click', () => { const id = current?.activeId; if (typeof id === 'number') void command({ action: 'share-copy', id, variant }); });

/** Electron's atom mark (three orbits and a nucleus), drawn here so the UI needs no image file. Decorative:
 *  the word "Electron" follows it, so screen readers skip it. Colored by CSS through currentColor. */
function electronMark(): SVGSVGElement {
  const ns = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(ns, 'svg');
  svg.setAttribute('class', 'electron-mark'); svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true'); svg.setAttribute('focusable', 'false');
  for (const angle of [30, 90, 150]) {
    const orbit = document.createElementNS(ns, 'ellipse');
    orbit.setAttribute('cx', '12'); orbit.setAttribute('cy', '12'); orbit.setAttribute('rx', '10.5'); orbit.setAttribute('ry', '4');
    orbit.setAttribute('transform', `rotate(${angle} 12 12)`);
    orbit.setAttribute('fill', 'none'); orbit.setAttribute('stroke', 'currentColor'); orbit.setAttribute('stroke-width', '1.4');
    svg.append(orbit);
  }
  const nucleus = document.createElementNS(ns, 'circle');
  nucleus.setAttribute('cx', '12'); nucleus.setAttribute('cy', '12'); nucleus.setAttribute('r', '1.9'); nucleus.setAttribute('fill', 'currentColor');
  svg.append(nucleus);
  return svg;
}

/** Theme and dark pages apply live in every window; the normal window saves them. */
function renderAppearance(appearance: BrowserState['appearance']): void {
  const theme = element<HTMLSelectElement>('appearance-theme');
  theme.value = appearance.theme;
  theme.disabled = !appearance.available;
  const box = element<HTMLInputElement>('force-dark');
  box.checked = appearance.forceDarkPages;
  box.disabled = !appearance.available;
  element('appearance-note').textContent = (appearance.available ? '' : 'Chosen in the normal window; this window follows it. ')
    + 'Sets VOID HORIZON\'s colours and tells websites which design you prefer. Sites that offer both switch without reloading.'
    + (appearance.theme === 'system' ? ' Match Windows follows Settings → Personalization → Colors → app mode.' : '');
  element('force-dark-status').textContent = appearance.error
    ? `Could not apply to every tab (${appearance.error}). A tab that still looks light changes at its next page.`
    : appearance.forceDarkPages
      ? 'On. Websites without a dark design are shown dark by Chromium\'s automatic dark mode; sites with their own dark design keep it. Open tabs change without reloading. Some images and colours may look different; turn it off if a site is hard to read.'
      : 'Off. Websites show their own colours.';
}

/** App updates: the main process decides and words every state; this shows it and offers its actions. */
function renderAbout(state: BrowserState): void {
  const update = state.appUpdate;
  const ready = update?.status === 'ready';
  const brand = element('about');
  const label = ready ? 'VOID HORIZON · Update ready' : 'VOID HORIZON';
  if (brand.textContent !== label) brand.textContent = label;
  brand.setAttribute('aria-expanded', String(state.aboutPanelOpen));
  element('about-panel').hidden = !state.aboutPanelOpen;
  element<HTMLButtonElement>('reopen-closed-tab').disabled = !state.canReopenClosed;
  if (!state.aboutPanelOpen) return;
  renderAppearance(state.appearance);
  const versionLine = element('about-version');
  if (update) {
    // Rebuilt only when the text changes or the mark is missing; the mark adds no text, so the line still reads
    // "Version X · Electron Y".
    if (versionLine.textContent !== `Version ${update.version} · Electron ${update.electron}` || !versionLine.querySelector('svg.electron-mark'))
      versionLine.replaceChildren(`Version ${update.version} · `, electronMark(), `Electron ${update.electron}`);
  } else versionLine.textContent = state.profile === 'private' ? 'Own your horizon. App updates are managed in the normal window.'
    : 'Own your horizon. App updates are not available in this window.';
  element('about-share').textContent = update?.installed ? `Update share: ${update.share}` : '';
  element('about-checks-row').hidden = !update?.installed;
  const busy = update?.status === 'checking' || update?.status === 'downloading' || update?.status === 'restarting';
  const checks = element<HTMLInputElement>('about-checks');
  checks.checked = update?.checks ?? false;
  checks.disabled = !update || update.status === 'unavailable' || update.status === 'restarting';
  const check = element<HTMLButtonElement>('about-check');
  check.hidden = !update || update.status === 'unavailable';
  check.disabled = busy || ready;
  check.textContent = update?.status === 'checking' ? 'Checking…' : update?.status === 'downloading' ? 'Downloading…' : 'Check now';
  const restart = element<HTMLButtonElement>('about-restart');
  restart.hidden = !ready && update?.status !== 'restarting';
  restart.disabled = !ready;
  restart.textContent = update?.pending ? `Restart to update to ${update.pending}` : 'Restart to update';
  const rollback = element<HTMLButtonElement>('about-rollback');
  rollback.hidden = !update?.previous;
  rollback.disabled = busy;
  rollback.textContent = `Use previous version (${update?.previous ?? ''})`;
  const back = element<HTMLButtonElement>('about-return');
  back.hidden = !update?.returnTo || ready || update?.status === 'restarting';
  back.disabled = busy;
  back.textContent = `Return to ${update?.returnTo ?? ''}`;
  const progress = element<HTMLProgressElement>('about-progress');
  progress.hidden = update?.status !== 'downloading';
  progress.value = update?.progress ?? 0;
  element('about-status').textContent = !update ? '' : [update.detail,
    update.checkedAt ? `Last checked ${new Date(update.checkedAt).toLocaleString()}.` : '',
    update.checks && update.nextCheckAt ? `Next check ${new Date(update.nextCheckAt).toLocaleString()}.` : '',
  ].filter(Boolean).join(' ');
  element('about-result').textContent = update?.lastResult ?? '';
}
element('about').addEventListener('click', () => { void command({ action: 'about-panel', open: !current?.aboutPanelOpen }); });
element('about-close').addEventListener('click', () => { void command({ action: 'about-panel', open: false }); });
element('reopen-closed-tab').addEventListener('click', () => { void command({ action: 'reopen-closed-tab' }); });
element('about-check').addEventListener('click', () => { void command({ action: 'app-update-check' }); });
element('about-restart').addEventListener('click', () => { void command({ action: 'app-update-restart' }); });
element('about-rollback').addEventListener('click', () => { void command({ action: 'app-update-rollback' }); });
element('about-return').addEventListener('click', () => { void command({ action: 'app-update-return' }); });
element('about-checks').addEventListener('change', (event) => {
  void command({ action: 'app-update-checks', enabled: (event.target as HTMLInputElement).checked });
});
element('appearance-theme').addEventListener('change', (event) => {
  const theme = (event.target as HTMLSelectElement).value;
  if (theme === 'dark' || theme === 'light' || theme === 'system') void command({ action: 'appearance-theme', theme });
});
element('force-dark').addEventListener('change', (event) => {
  void command({ action: 'force-dark-pages', enabled: (event.target as HTMLInputElement).checked });
});

let findTab: number | null = null;
function renderPageTools(state: BrowserState): void {
  const panel = element('page-tools-panel');
  panel.hidden = !state.pageToolsPanelOpen;
  element('page-tools').setAttribute('aria-expanded', String(state.pageToolsPanelOpen));
  const tools = state.pageTools;
  const field = element<HTMLInputElement>('page-find');
  if (findTab !== state.activeId || document.activeElement !== field || field.value === tools.query) field.value = tools.query;
  findTab = state.activeId;
  field.disabled = !tools.available;
  element<HTMLInputElement>('page-match-case').checked = tools.matchCase;
  element<HTMLInputElement>('page-match-case').disabled = !tools.available;
  element('page-results').textContent = !tools.available ? 'Open a page to find text or change its zoom.'
    : tools.searching ? 'Searching…' : !tools.query ? 'Find text on this page.' : tools.matches === 0 ? 'No matches.' : `${tools.activeMatch} of ${tools.matches} matches`;
  for (const id of ['page-next', 'page-previous']) element<HTMLButtonElement>(id).disabled = !tools.available || !tools.query || tools.searching || tools.matches === 0;
  element('page-zoom-percent').textContent = `${tools.zoomPercent}%`;
  element<HTMLButtonElement>('page-zoom-in').disabled = !tools.available || tools.zoomPercent >= 500;
  element<HTMLButtonElement>('page-zoom-out').disabled = !tools.available || tools.zoomPercent <= 25;
  element<HTMLButtonElement>('page-zoom-reset').disabled = !tools.available || tools.zoomPercent === 100;

}
element('page-tools').addEventListener('click', () => { void command({ action: 'page-tools-panel', open: !current?.pageToolsPanelOpen }); });
element('fullscreen-toggle').addEventListener('click', () => { void command({ action: 'fullscreen-toggle' }); });
element('fullscreen-exit').addEventListener('click', () => { void command({ action: 'fullscreen-exit' }); });
element('page-tools-close').addEventListener('click', () => { void command({ action: 'page-tools-panel', open: false }); });
const submitFind = (): void => {
  const tab = activeTab();
  if (tab) void command({ action: 'page-find', id: tab.id, query: element<HTMLInputElement>('page-find').value, matchCase: element<HTMLInputElement>('page-match-case').checked });
};
element('page-find').addEventListener('input', submitFind);
element('page-match-case').addEventListener('change', submitFind);
const nextMatch = (forward: boolean): void => {
  const tab = activeTab();
  if (tab) void command({ action: 'page-find-next', id: tab.id, forward });
};
element('page-find').addEventListener('keydown', (event) => {
  if (event.key === 'Enter') { event.preventDefault(); nextMatch(!event.shiftKey); }
});
element('page-next').addEventListener('click', () => nextMatch(true));
element('page-previous').addEventListener('click', () => nextMatch(false));
for (const direction of ['in', 'out', 'reset'] as const) element(`page-zoom-${direction}`).addEventListener('click', () => {
  const tab = activeTab(); if (tab) void command({ action: 'page-zoom', id: tab.id, direction });
});

horizon.subscribe(render);
horizon.onPasteAndGo((text) => { address.value = text; go(text); });
void command({ action: 'state' });
