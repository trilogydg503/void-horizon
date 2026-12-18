"""BUG-153: no Save As dialog for a download that failed before its transfer started.

When Horizon Shield (or the network) refuses a download request, Chromium still hands the download manager a
transfer, already interrupted and not resumable. In Ask mode, and for Save link as, the manager queued a Save
As dialog for it: the owner was asked where to save a file that could never arrive. Such a transfer now just
fails in the panel (Retry where possible); its staging file is removed as before.

Run: python "tools\\patches\\BUG-153_no_save_as_for_refused_download.py"  (idempotent)
"""
import sys

from patchlib import apply

NAME = 'BUG-153_no_save_as_for_refused_download'

TESTS = [
    ('test/save-as/run.ts',
     "    pass('BUG-046: a page-generated file in Ask mode uses the owner-bound Save As with its suggested name and zone marking');\n",
     "    pass('BUG-046: a page-generated file in Ask mode uses the owner-bound Save As with its suggested name and zone marking');\n"
     "\n"
     "    stage = 'refused before the transfer in Ask mode';\n"
     "    // BUG-153: Shield refuses the request, so Chromium hands over a transfer that already failed: nothing to save.\n"
     "    const callsBeforeRefused = calls.length;\n"
     "    const refused = await finished(browser, (await start(browser, `${origin.replace('site.localhost', 'ads.localhost')}/file?name=refused.txt&t=refused`)).id);\n"
     "    await delay(300);\n"
     "    console.log('CHECK [refused in Ask mode]', refused.status, refused.detail, calls.length - callsBeforeRefused);\n"
     "    assert.equal(calls.length, callsBeforeRefused, 'no Save As dialog for a refused request');\n"
     "    assert.equal(refused.status, 'interrupted'); assert.equal(refused.retryable, true);\n"
     "    assert.equal(requests.some((request) => request.includes('t=refused')), false);\n"
     "    assert.deepEqual(staging(), []);\n"
     "    pass('BUG-153: a download Shield refuses in Ask mode fails in the panel without a Save As dialog; nothing reaches the server and no staging file is left');\n"),
    ('test/open-bugs/plan.ts',
     "/Save As summary: 22 PASS/",
     "/Save As summary: 23 PASS/"),
    ('test/text-editing/checks.ts',
     "      assert.deepEqual(linkedRequests, []); assert.ok(downloads().slice(count).every((record) => record.status !== 'completed'));\n",
     "      assert.deepEqual(linkedRequests, []); assert.equal(saveCalls.length, callsBefore, 'no Save As dialog for a refused request (BUG-153)');\n"
     "      assert.deepEqual(downloads().slice(count).map((record) => record.status), ['interrupted']);\n"),
    ('test/text-editing/checks.ts',
     "      pass('Horizon Shield blocks Save link as for a blocked address: nothing reaches the server and nothing is saved');\n",
     "      pass('Horizon Shield blocks Save link as for a blocked address: no Save As dialog, nothing reaches the server and nothing is saved');\n"),
]

# Probe 2026-12-17 (Electron 45.8.0): a Shield-refused request reaches will-download as 'progressing' with an
# empty MIME type and 0 bytes, then ends 'interrupted' about 2 ms later. A real response always has a MIME type.
FIX = [
    ('src/main/downloads.ts',
     "  /** Completed bytes retained after a destination refusal; never discarded on close. */\n"
     "  retainedId?: bigint;\n",
     "  /** Completed bytes retained after a destination refusal; never discarded on close. */\n"
     "  retainedId?: bigint;\n"
     "  /** BUG-153: raised before any server response; Save As waits until the transfer progresses or finishes. */\n"
     "  unanswered?: true;\n"),
    ('src/main/downloads.ts',
     "          item.setSavePath(entry.staging);\n",
     "          item.setSavePath(entry.staging);\n"
     "          // BUG-153: Shield or the network refused the request before any response, so it is about to fail.\n"
     "          if (!item.getMimeType()) entry.unanswered = true;\n"),
    ('src/main/downloads.ts',
     "          : this.pendingDetail(entry);\n"
     "        handlers.changed();\n"
     "      };\n",
     "          : this.pendingDetail(entry);\n"
     "        if (entry.unanswered && status !== 'interrupted') { entry.unanswered = undefined; this.pump(ownerId); }\n"
     "        handlers.changed();\n"
     "      };\n"),
    ('src/main/downloads.ts',
     "          entry.state.detail = status === 'interrupted' ? this.failed(entry) : '';\n"
     "        }\n"
     "        handlers.changed();\n"
     "      };\n",
     "          entry.state.detail = status === 'interrupted' ? this.failed(entry) : '';\n"
     "        }\n"
     "        // A refused transfer has ended without asking; a finished one now asks where to save it.\n"
     "        if (entry.unanswered) { entry.unanswered = undefined; this.pump(ownerId); }\n"
     "        handlers.changed();\n"
     "      };\n"),
    ('src/main/downloads.ts',
     "    const next = [...this.entries.values()].find((entry) => entry.owner === ownerId && entry.choice?.phase === 'waiting');\n",
     "    const next = [...this.entries.values()].find((entry) => entry.owner === ownerId && entry.choice?.phase === 'waiting' && !entry.unanswered);\n"),
]


def main():
    tests_only = '--tests-only' in sys.argv[1:]
    apply(NAME, TESTS if tests_only else TESTS + FIX)
    return 0


if __name__ == '__main__':
    sys.exit(main())
