/** Bounded fixture-process output; truncation must never imply error absence. */
export class StartupOutput {
  static readonly limit = 64 * 1024;
  private readonly chunks: Buffer[] = [];
  private kept = 0;
  private dropped = 0;

  append(chunk: Buffer): void {
    const take = Math.min(chunk.length, StartupOutput.limit - this.kept);
    if (take > 0) this.chunks.push(Buffer.from(chunk.subarray(0, take)));
    this.kept += take;
    this.dropped += chunk.length - take;
  }

  snapshot(): { text: string; retainedBytes: number; discardedBytes: number; cacheErrors: string[]; detection: string } {
    const text = Buffer.concat(this.chunks, this.kept).toString('utf8');
    const cacheErrors = text.split(/\r?\n/).filter((line) =>
      /Unable to (?:move|create) (?:the )?cache|Gpu Cache Creation failed|disk_cache.*(?:error|failed)|Failed to open persistent cache files/i.test(line));
    return { text, retainedBytes: this.kept, discardedBytes: this.dropped,
      cacheErrors: cacheErrors.slice(0, 20),
      detection: cacheErrors.length ? 'observed' : this.dropped ? 'inconclusive: output truncated' : 'not observed' };
  }
}
