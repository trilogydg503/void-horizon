type InspectorState = import('../shared/inspector').InspectorState;
const element = <T extends HTMLElement>(id: string): T => document.getElementById(id) as T;
let renderedRevision = -1;

export function renderInspector(state: InspectorState): void {
  element('inspector-toggle').textContent = state.open ? 'Close request inspector' : 'Open request inspector';
  element('inspector-toggle').setAttribute('aria-expanded', String(state.open));
  element('inspector-content').hidden = !state.open;
  element('inspector-pause').textContent = state.paused ? 'Resume capture' : 'Pause capture';
  element('inspector-pause').setAttribute('aria-pressed', String(state.paused));
  element('inspector-status').textContent = `${state.paused ? 'Paused' : 'Capturing'} · ${state.entries.length}/${state.capacity} retained · ${state.dropped} older decisions discarded. ${state.private ? 'Private window: ' : ''}Memory only; closing clears everything.`;
  if (renderedRevision === state.revision) return;
  renderedRevision = state.revision;
  const rows = state.entries.map((entry) => {
    const row = document.createElement('li');
    const summary = document.createElement('p');
    summary.textContent = `${new Date(entry.time).toLocaleTimeString()} · Tab ${entry.tabId} · ${entry.action} · ${entry.type}`;
    const target = document.createElement('p'); target.textContent = entry.target;
    const rule = document.createElement('p'); rule.className = 'muted';
    rule.textContent = entry.ruleStatus === 'available' ? `Engine rule: ${entry.rule}`
      : entry.ruleStatus === 'withheld' ? 'Engine rule withheld: URL details or an optimized representation.'
      : entry.ruleStatus === 'unavailable' ? 'Engine rule: unavailable.' : 'Matching rule: not supplied for this decision.';
    row.append(summary, target, rule); return row;
  });
  element('inspector-entries').replaceChildren(...rows);
}
