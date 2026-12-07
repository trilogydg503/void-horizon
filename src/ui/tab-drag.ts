/**
 * Tab rearrangement in the trusted tab strip (owner request 2026-12-07).
 *
 * Pointer events only, no HTML drag and drop: no DataTransfer, drag image or drop from a website or another
 * app ever reaches the trusted UI, and a hostile title never becomes drag data. Dragging never selects a tab,
 * so a saved tab stays unloaded. The main process owns the order; this only previews it while the pointer moves.
 * Mouse and pen only: a touch press on the strip keeps scrolling it.
 */

/** Pointer travel (CSS px, sideways) before a press on a tab becomes a drag; shorter presses stay clicks. */
const DRAG_THRESHOLD = 6;
/** Near either end of an overflowing strip, a drag scrolls it by EDGE_STEP px per frame. */
const EDGE = 28;
const EDGE_STEP = 10;

interface Press { readonly id: number; readonly pointer: number; readonly startX: number; readonly grab: number }
interface Drag {
  readonly id: number; readonly pointer: number; readonly grab: number;
  /** Place in the main process's order when the drag began, and the previewed place now. */
  readonly from: number; index: number;
  /** Latest pointer x (client px). */
  x: number;
  /** Released: the move was sent and the preview holds until the answer arrives. */
  committed: boolean;
}

/** Put the strip's tabs in `ids` order, moving as few as needed. A focused tab control keeps focus. */
export function arrangeTabs(strip: HTMLElement, ids: readonly number[]): void {
  const focused = document.activeElement instanceof HTMLElement && strip.contains(document.activeElement) ? document.activeElement : null;
  let previous: Element | null = null;
  for (const id of ids) {
    const item = strip.querySelector<HTMLElement>(`:scope > .tab[data-id="${id}"]`);
    if (!item) continue;
    if (item.previousElementSibling !== previous) { if (previous) previous.after(item); else strip.prepend(item); }
    previous = item;
  }
  // Moving a node drops its focus; put it back without scrolling the strip.
  if (focused?.isConnected && document.activeElement !== focused) focused.focus({ preventScroll: true });
}

export class TabDrag {
  private press: Press | undefined;
  private drag: Drag | undefined;
  /** The main process's latest order (tab ids). */
  private shown: number[] = [];
  private suppressClick = false;
  /** A drag Escape cancelled while the button is still down: its release clicks nothing. */
  private cancelledPointer: number | undefined;
  private frame = 0;

  constructor(private readonly strip: HTMLElement, private readonly hooks: {
    /** Ask the main process to move tab `id` to `index`; settles after the answer is rendered. */
    move(id: number, index: number): Promise<void>;
    /** Render the latest state again. */
    refresh(): void;
  }) {
    strip.addEventListener('pointerdown', (event) => this.down(event));
    strip.addEventListener('pointermove', (event) => this.pointerMove(event));
    strip.addEventListener('pointerup', (event) => this.up(event));
    strip.addEventListener('pointercancel', () => this.cancel());
    strip.addEventListener('lostpointercapture', () => { if (this.drag && !this.drag.committed) this.cancel(); });
    // The click that ends a drag neither selects nor closes a tab.
    strip.addEventListener('click', (event) => {
      if (!this.suppressClick) return;
      this.suppressClick = false; event.preventDefault(); event.stopPropagation();
    }, true);
    // Escape puts the dragged tab back. It never reaches the address bar or stops a page while dragging.
    window.addEventListener('keydown', (event) => {
      if (event.key !== 'Escape' || !this.drag || this.drag.committed) return;
      event.preventDefault(); event.stopImmediatePropagation();
      this.cancelledPointer = this.drag.pointer; this.cancel();
    }, true);
    window.addEventListener('blur', () => this.cancel());
  }

  /** True while a tab is being dragged or its move is being answered. */
  get active(): boolean { return this.drag !== undefined; }

  /** The order to show: the main process's `ids`, with a dragged tab at its previewed place. */
  order(ids: readonly number[]): number[] {
    this.shown = [...ids];
    const drag = this.drag;
    if (!drag) return this.shown;
    // The dragged tab closed meanwhile: nothing left to move.
    if (!ids.includes(drag.id)) { this.release(drag); this.drag = undefined; return this.shown; }
    const others = this.shown.filter((id) => id !== drag.id);
    others.splice(Math.min(drag.index, others.length), 0, drag.id);
    return others;
  }

  /** Keep the dragged tab under the pointer after the strip changed around it. */
  follow(): void {
    const drag = this.drag;
    const item = drag && !drag.committed ? this.item(drag.id) : undefined;
    if (!drag || !item) return;
    item.style.removeProperty('transform');
    const natural = item.getBoundingClientRect();
    const box = this.strip.getBoundingClientRect();
    const left = Math.min(Math.max(drag.x - drag.grab, box.left), box.right - natural.width);
    item.style.transform = `translateX(${Math.round(left - natural.left)}px)`;
  }

  private items(): HTMLElement[] { return [...this.strip.querySelectorAll<HTMLElement>(':scope > .tab')]; }
  private item(id: number): HTMLElement | undefined { return this.items().find((item) => item.dataset['id'] === String(id)); }

  private down(event: PointerEvent): void {
    this.suppressClick = false; this.cancelledPointer = undefined;
    if (event.button !== 0 || !event.isPrimary || event.pointerType === 'touch' || this.drag) return;
    const target = event.target instanceof Element ? event.target : null;
    const item = target?.closest<HTMLElement>('.tab');
    // The close button is not a handle: a press there that moves away closes nothing and moves nothing.
    if (!item || item.parentElement !== this.strip || target?.closest('button') === item.lastElementChild) return;
    const id = Number(item.dataset['id']);
    if (!Number.isSafeInteger(id)) return;
    this.press = { id, pointer: event.pointerId, startX: event.clientX, grab: event.clientX - item.getBoundingClientRect().left };
  }

  private pointerMove(event: PointerEvent): void {
    const drag = this.drag;
    if (drag) {
      if (event.pointerId === drag.pointer && !drag.committed) { drag.x = event.clientX; this.update(); }
      return;
    }
    const press = this.press;
    if (!press || event.pointerId !== press.pointer) return;
    // The button came up where the strip could not see it (outside the window): that press is over.
    if ((event.buttons & 1) === 0) { this.press = undefined; return; }
    if (Math.abs(event.clientX - press.startX) < DRAG_THRESHOLD) return;
    this.press = undefined;
    const item = this.item(press.id);
    const from = this.shown.indexOf(press.id);
    if (!item || from < 0) return;
    this.drag = { id: press.id, pointer: press.pointer, grab: press.grab, from, index: from, x: event.clientX, committed: false };
    // Capture on the strip, which never moves: the dragged tab's node moves as the preview changes.
    this.strip.setPointerCapture(press.pointer);
    item.classList.add('dragging');
    document.documentElement.classList.add('tab-dragging');
    this.update();
  }

  private up(event: PointerEvent): void {
    if (this.press?.pointer === event.pointerId) this.press = undefined;
    if (this.cancelledPointer === event.pointerId) { this.cancelledPointer = undefined; this.swallowClick(); return; }
    const drag = this.drag;
    if (!drag || drag.committed || event.pointerId !== drag.pointer) return;
    drag.x = event.clientX; this.update();
    this.swallowClick();
    drag.committed = true;
    this.release(drag);
    if (drag.index === drag.from) { this.finish(drag); return; }
    void this.hooks.move(drag.id, drag.index).finally(() => this.finish(drag));
  }

  /** Chromium dispatches the click in the same task as pointerup, so nothing later (Enter on a tab) is swallowed. */
  private swallowClick(): void {
    this.suppressClick = true;
    setTimeout(() => { this.suppressClick = false; }, 0);
  }

  /** Put the dragged tab back where the main process has it. */
  private cancel(): void {
    this.press = undefined;
    const drag = this.drag;
    if (!drag || drag.committed) return;
    this.release(drag);
    this.drag = undefined;
    arrangeTabs(this.strip, this.shown);
  }

  private finish(drag: Drag): void {
    if (this.drag !== drag) return;
    this.drag = undefined;
    this.hooks.refresh();
  }

  private release(drag: Drag): void {
    cancelAnimationFrame(this.frame); this.frame = 0;
    const item = this.item(drag.id);
    item?.classList.remove('dragging');
    item?.style.removeProperty('transform');
    document.documentElement.classList.remove('tab-dragging');
    if (this.strip.hasPointerCapture(drag.pointer)) this.strip.releasePointerCapture(drag.pointer);
  }

  /** Preview the place the dragged tab's centre has reached, then keep it under the pointer. */
  private update(): void {
    const drag = this.drag;
    const item = drag ? this.item(drag.id) : undefined;
    if (!drag || drag.committed) return;
    if (!item) { this.cancel(); return; }
    const width = item.getBoundingClientRect().width;
    const centre = drag.x - drag.grab + width / 2;
    let index = 0;
    for (const other of this.items()) {
      if (other === item) continue;
      const box = other.getBoundingClientRect();
      if (centre > box.left + box.width / 2) index++;
    }
    if (index !== drag.index) { drag.index = index; arrangeTabs(this.strip, this.order(this.shown)); }
    this.follow();
    this.edgeScroll();
  }

  /** While the pointer rests near an end of an overflowing strip, keep scrolling it. */
  private edgeScroll(): void {
    const drag = this.drag;
    if (this.frame !== 0 || !drag || drag.committed || this.strip.scrollWidth <= this.strip.clientWidth) return;
    const box = this.strip.getBoundingClientRect();
    const step = drag.x < box.left + EDGE ? -EDGE_STEP : drag.x > box.right - EDGE ? EDGE_STEP : 0;
    if (step === 0) return;
    this.frame = requestAnimationFrame(() => {
      this.frame = 0;
      const before = this.strip.scrollLeft;
      this.strip.scrollLeft += step;
      if (this.strip.scrollLeft !== before) this.update();
    });
  }
}
