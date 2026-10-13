"""BUG-060/061: retry confirmed history deletion and bound cache manifest reads."""
from patchlib import apply

apply('audit recovery', [
    ('src/main/history.ts', '  private dirty = false;',
     '  private dirty = false;\n  /** A confirmed Clear must retry every saved copy before later visits are written. */\n  private clearPending = false;'),
    ('src/main/history.ts', '''    if (this.readOnly) return;
    try {
      for (const name of [HISTORY_FILE, ...asideCopies(this.directory, 'history')]) fs.rmSync(path.join(this.directory, name), { force: true });
      this.writeError = '';
      this.notes.length = 0;
    } catch (error: unknown) {
      this.writeError = `History could not be fully deleted from disk (${errorCode(error)}).`;
    }
  }

  /** Write now if a save is pending''', '''    if (this.readOnly) return;
    this.clearPending = true;
    this.flush();
  }

  private clearSavedHistory(): boolean {
    try {
      for (const name of [HISTORY_FILE, ...asideCopies(this.directory, 'history')]) fs.rmSync(path.join(this.directory, name), { force: true });
      this.clearPending = false;
      this.writeError = '';
      this.notes.length = 0;
      return true;
    } catch (error: unknown) {
      this.writeError = `History could not be fully deleted from disk (${errorCode(error)}). Deletion will retry when history is saved or this window closes; old visits may return after restart if it still fails.`;
      return false;
    }
  }

  /** Write now if a save is pending'''),
    ('src/main/history.ts', '''    clearTimeout(this.timer); this.timer = undefined;
    if (this.dirty) this.save();''', '''    clearTimeout(this.timer); this.timer = undefined;
    if (this.readOnly || this.clearPending && !this.clearSavedHistory()) return;
    if (this.dirty) this.save();'''),
    ('src/main/history.ts', '''  private save(): void {
    if (this.readOnly) return;''', '''  private save(): void {
    if (this.readOnly || this.clearPending && !this.clearSavedHistory()) return;'''),
    ('src/main/shield/filter-cache.ts', "const SHA256 = /^[0-9a-f]{64}$/;", "// Eight approved entries need only a few KiB; corrupt metadata must not block startup.\nexport const MAX_MANIFEST_BYTES = 64 * 1024;\nconst SHA256 = /^[0-9a-f]{64}$/;"),
    ('src/main/shield/filter-cache.ts', "try { raw = fs.readFileSync(path.join(this.directory, name), 'utf8'); } catch (error: unknown) {", '''try {
      const file = path.join(this.directory, name);
      const stat = fs.lstatSync(file);
      if (!stat.isFile() || stat.size > MAX_MANIFEST_BYTES) throw new Error('manifest is not a regular file within the size limit');
      raw = new TextDecoder('utf-8', { fatal: true }).decode(fs.readFileSync(file));
    } catch (error: unknown) {'''),
])
