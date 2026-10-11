/** Trusted-UI focus only. No website injection, IPC bridge or persisted state. */
export function visibleControls(root: HTMLElement): HTMLElement[] {
  return [...root.querySelectorAll<HTMLElement>('button, input, select, summary, [tabindex="0"]')]
    .filter((control) => !control.matches(':disabled') && control.getClientRects().length > 0 && !control.closest('[hidden]'));
}

export class PanelFocus {
  private panel: HTMLElement | undefined;
  private trigger: HTMLElement | undefined;

  constructor(private readonly close: () => void) {
    document.addEventListener('keydown', (event) => {
      if (!this.panel || event.key !== 'Tab' || event.ctrlKey || event.altKey || event.metaKey) return;
      const controls = visibleControls(this.panel);
      const index = controls.indexOf(document.activeElement as HTMLElement);
      if (!controls.length) { event.preventDefault(); this.panel.focus(); return; }
      if (index < 0 || event.shiftKey && index === 0 || !event.shiftKey && index === controls.length - 1) {
        event.preventDefault(); controls[event.shiftKey ? controls.length - 1 : 0]!.focus();
      }
    }, true);
    document.addEventListener('keydown', (event) => {
      if (!this.panel || event.key !== 'Escape') return;
      event.preventDefault(); event.stopImmediatePropagation(); this.close();
    }, true);
  }

  /** Capture before a state render can remove/hide a focused row. */
  capture(): { element: HTMLElement | null; index: number; inPanel: boolean; inTabs: boolean } {
    const element = document.activeElement as HTMLElement | null;
    return { element, index: this.panel ? visibleControls(this.panel).indexOf(element!) : -1,
      inPanel: this.panel?.contains(element) ?? false, inTabs: !!element?.closest('#tabs') };
  }

  update(triggerId: string | undefined, initialId: string | undefined,
    before: ReturnType<PanelFocus['capture']>, preserveOtherFocus: boolean): void {
    const next = triggerId ? document.getElementById(`${triggerId}-panel`)! : undefined;
    const previous = this.panel;
    if (next !== previous) {
      this.panel = next;
      if (next) {
        this.trigger = document.getElementById(triggerId!)!;
        next.scrollTop = 0;
        const initial = initialId ? document.getElementById(initialId) : null;
        (initial && !initial.matches(':disabled') ? initial : visibleControls(next)[0] ?? next).focus();
      } else if (!preserveOtherFocus && before.inPanel && this.trigger?.getClientRects().length) {
        this.trigger.focus();
      }
    } else if (next && (before.element && next.contains(before.element) || before.index >= 0)) {
      // Completion, cancellation, clear or row removal can hide/destroy the focused control.
      if (!before.element?.isConnected || !before.element.getClientRects().length || before.element.matches(':disabled')) {
        const controls = visibleControls(next);
        (controls[Math.min(Math.max(before.index, 0), controls.length - 1)] ?? next).focus();
      }
    }
  }
}

export function installTabKeys(): void {
  const strip = document.getElementById('tabs')!;
  strip.addEventListener('keydown', (event) => {
    if (event.ctrlKey || event.altKey || event.metaKey || !['ArrowLeft', 'ArrowRight', 'Home', 'End'].includes(event.key)) return;
    const buttons = [...strip.querySelectorAll<HTMLButtonElement>('button[role="tab"]')];
    const index = buttons.indexOf(event.target as HTMLButtonElement);
    if (index < 0) return;
    event.preventDefault();
    const destination = event.key === 'Home' ? 0 : event.key === 'End' ? buttons.length - 1
      : (index + (event.key === 'ArrowLeft' ? -1 : 1) + buttons.length) % buttons.length;
    for (const button of buttons) button.tabIndex = -1;
    buttons[destination]!.tabIndex = 0;
    buttons[destination]!.focus();
    buttons[destination]!.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    // Enter/Space retain native button activation. Arrow focus never opens dormant websites.
  });
}

export function positionShield(): void {
  const panel = document.getElementById('shield-panel')!;
  if (panel.hidden) return;
  const rect = document.getElementById('shield')!.getBoundingClientRect();
  panel.style.left = `${Math.max(8, Math.min(rect.left, innerWidth - panel.offsetWidth - 8))}px`;
}

window.addEventListener('resize', positionShield);
