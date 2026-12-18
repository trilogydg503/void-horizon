"""BUG-154: a download of unknown size kept its bar sliding back and forth after it had ended.

An internet radio station that sends its MP3 stream as a download has no length. The Downloads panel showed such a
row's bar as indeterminate (sliding) whenever the total was unknown, so after Cancel, a failure or a restart (saved
history) the bar kept moving forever next to "cancelled". Now only a running transfer of unknown size slides; an ended
row's bar stands still: empty when cancelled or failed, full when completed.

Run: python "tools\\patches\\BUG-154_static_bar_for_ended_downloads.py"  (idempotent)
RED first: python "tools\\patches\\BUG-154_static_bar_for_ended_downloads.py" --tests-only
"""
import sys

from patchlib import apply

NAME = 'BUG-154_static_bar_for_ended_downloads'

TESTS = [
    ('test/downloads/run.ts',
     "  let slowClosed = 0;\n",
     "  let slowClosed = 0;\n"
     "  let streamClosed = 0;\n"),
    ('test/downloads/run.ts',
     "    const payload = Buffer.from('VOID fixture download; never executable.');\n",
     "    if (url.pathname === '/stream' || url.pathname === '/unsized') {\n"
     "      // BUG-154: a radio station's MP3 stream sent as a download has no length; /unsized ends, /stream never does.\n"
     "      res.writeHead(200, { 'content-type': 'audio/mpeg', 'content-disposition': 'attachment; filename=station.mp3', 'cache-control': 'no-store' });\n"
     "      res.write(Buffer.alloc(65536, 77));\n"
     "      if (url.pathname === '/unsized') { res.end(); return; }\n"
     "      const timer = setInterval(() => { if (!res.destroyed) res.write(Buffer.alloc(16384, 77)); }, 100);\n"
     "      res.on('close', () => { clearInterval(timer); streamClosed++; });\n"
     "      return;\n"
     "    }\n"
     "    const payload = Buffer.from('VOID fixture download; never executable.');\n"),
    ('test/downloads/run.ts',
     "    pass('Retry makes a new Chromium request with a new collision-safe destination');\n",
     "    pass('Retry makes a new Chromium request with a new collision-safe destination');\n"
     "\n"
     "    stage = 'unknown-size bar';\n"
     "    // BUG-154: a running transfer of unknown size may slide; once its row has ended the bar must stand still.\n"
     "    const meter = (id: number): Promise<{ value: number | null; max: number }> => evaluate(ui,\n"
     "      `(() => { const m = document.querySelector('[data-id=\"${id}\"] progress'); return { value: m.hasAttribute('value') ? m.value : null, max: m.max }; })()`);\n"
     "    const shown = (id: number, text: RegExp): Promise<void> => wait(async () => text.test(await evaluate<string>(ui,\n"
     "      `document.querySelector('[data-id=\"${id}\"] [data-field=progress]')?.textContent ?? ''`)));\n"
     "    tab.contents.downloadURL(origin + '/stream');\n"
     "    await wait(() => latest().source === origin + '/stream' && latest().status === 'progressing' && latest().received > 0);\n"
     "    const stream = latest();\n"
     "    assert.equal(stream.total, 0, 'the stream fixture sends no length');\n"
     "    await shown(stream.id, /^progressing/);\n"
     "    assert.equal((await meter(stream.id)).value, null, 'a running stream of unknown size shows a sliding bar');\n"
     "    await command({ action: 'download-cancel', id: stream.id });\n"
     "    await wait(() => downloads().find((record) => record.id === stream.id)?.status === 'cancelled' && streamClosed > 0);\n"
     "    await shown(stream.id, /^cancelled/);\n"
     "    const cancelledBar = await meter(stream.id);\n"
     "    console.log('CHECK [cancelled stream bar]', JSON.stringify(cancelledBar));\n"
     "    assert.deepEqual(cancelledBar, { value: 0, max: 1 }, 'a cancelled stream bar stands still, empty');\n"
     "    tab.contents.downloadURL(origin + '/unsized');\n"
     "    await wait(() => latest().source === origin + '/unsized' && latest().status === 'completed');\n"
     "    const unsized = latest();\n"
     "    await shown(unsized.id, /^completed/);\n"
     "    const completedBar = await meter(unsized.id);\n"
     "    console.log('CHECK [completed unknown-size bar]', JSON.stringify(completedBar), unsized.total);\n"
     "    assert.notEqual(completedBar.value, null, 'a completed download of unknown size does not slide');\n"
     "    assert.equal(completedBar.value, completedBar.max, 'a completed bar is full');\n"
     "    pass('BUG-154: an unknown-size stream slides only while it runs; cancelled stands still empty, completed full');\n"),
]

FIX = [
    ('src/ui/browser.ts',
     "    if (download.total > 0) { meter.max = download.total; meter.value = download.received; } else meter.removeAttribute('value');\n",
     "    // BUG-154: only a running transfer of unknown size slides; an ended row's bar stands still.\n"
     "    if (download.total > 0) { meter.max = download.total; meter.value = download.received; }\n"
     "    else if (download.active && download.status === 'progressing') meter.removeAttribute('value');\n"
     "    else { meter.max = 1; meter.value = download.status === 'completed' ? 1 : 0; }\n"),
]


def main():
    tests_only = '--tests-only' in sys.argv[1:]
    apply(NAME, TESTS if tests_only else TESTS + FIX)
    return 0


if __name__ == '__main__':
    sys.exit(main())
