type AddressCompletion = import('../shared/browser').AddressCompletion;

/** A selected inline suffix. Predictions never navigate, persist, or steal the caret. */
export class AddressCompleter {
  private generation = 0;
  private composing = false;
  private prediction: { prefix: string; completion: AddressCompletion } | undefined;

  constructor(private readonly field: HTMLInputElement,
    private readonly lookup: (input: string) => Promise<AddressCompletion | null>,
    private readonly changed: (draft: string) => void) {
    field.setAttribute('aria-autocomplete', 'inline');
    field.addEventListener('input', (event) => {
      this.reset(); this.changed(field.value);
      const input = event;
      if (input.inputType === 'insertText' && !input.isComposing && !this.composing) void this.suggest();
    });
    field.addEventListener('compositionstart', () => { this.dismiss(); this.composing = true; });
    field.addEventListener('compositionend', () => { this.composing = false; this.reset(); });
    field.addEventListener('blur', () => { ++this.generation; });
    field.addEventListener('pointerdown', () => { ++this.generation; });
    field.addEventListener('keydown', (event) => {
      ++this.generation;
      if (event.isComposing || this.composing) return;
      if (!event.ctrlKey && !event.altKey && !event.metaKey && !event.shiftKey
        && ['ArrowRight', 'End', 'Tab'].includes(event.key) && this.selected()) {
        // Tab retains normal focus traversal after accepting the suffix.
        if (event.key !== 'Tab') event.preventDefault();
        field.setSelectionRange(field.value.length, field.value.length); this.changed(this.navigationInput());
      }
    });
  }

  /** Invalidate in-flight replies on tab changes, submission and explicit draft cancellation. */
  reset(): void { ++this.generation; this.prediction = undefined; }

  private selected(): boolean {
    return this.prediction !== undefined && this.field.value === this.prediction.completion.text
      && this.field.selectionStart === this.prediction.prefix.length && this.field.selectionEnd === this.field.value.length;
  }

  /** First Escape dismisses just the suffix; the shell's next Escape cancels the whole edit. */
  dismiss(): boolean {
    ++this.generation;
    if (!this.selected()) return false;
    const prefix = this.prediction!.prefix;
    this.field.value = prefix; this.field.setSelectionRange(prefix.length, prefix.length);
    this.prediction = undefined; this.changed(prefix); return true;
  }

  navigationInput(): string {
    return this.prediction?.completion.text === this.field.value ? this.prediction.completion.url : this.field.value;
  }

  private async suggest(): Promise<void> {
    const field = this.field; const prefix = field.value; const generation = this.generation;
    if (document.activeElement !== field || !prefix || field.selectionStart !== prefix.length || field.selectionEnd !== prefix.length) return;
    let completion: AddressCompletion | null;
    try { completion = await this.lookup(prefix); } catch { return; }
    if (!completion || generation !== this.generation || this.composing || document.activeElement !== field
      || field.value !== prefix || field.selectionStart !== prefix.length || field.selectionEnd !== prefix.length) return;
    this.prediction = { prefix, completion };
    field.value = completion.text; field.setSelectionRange(prefix.length, completion.text.length);
  }
}
