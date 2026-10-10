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
    button.textContent = `${tab.audible ? '♪ ' : ''}${tab.loading ? '… ' : ''}${tab.title || 'New tab'}`;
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
  for (const id of drafts.keys()) if (!state.tabs.some((tab) => tab.id === id)) drafts.delete(id);
}

address.addEventListener('input', () => { editing = true; if (current?.activeId) drafts.set(current.activeId, address.value); });
// Capture phase: Escape discards an address edit first; otherwise it stops a loading page.
document.addEventListener('keydown', (event) => {
  if (event.key !== 'Escape') return;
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
horizon.subscribe(render);
void command({ action: 'state' });
