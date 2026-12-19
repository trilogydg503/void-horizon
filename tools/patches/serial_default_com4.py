"""Serial suite: connect the owner's radio on COM4 by default (owner, 2026-12-18: "have the test check com 4 every time").

Without --port the hardware stage now uses COM4 when Windows lists it and is NOT RUN (with the listed ports named) when
it does not, so PCs without the radio still pass. --port=COMn still names a port that must be listed (FAIL otherwise);
--port=none skips the hardware stage. README and ARCHITECTURE describe the new default.

Run: python "tools\\patches\\serial_default_com4.py"  (idempotent)
"""
from patchlib import apply

RUN = 'test/serial/run.ts'

apply('serial_default_com4', [
    (RUN,
     " * Ports are whatever Windows reports. Without `--port=COMn` nothing is connected; with it, the\n"
     " * suite connects that port through the trusted chooser, opens it at 38400 baud, writes nothing\n"
     " * and closes it (the owner's programming cable on COM3 was used on 2026-11-24).\n",
     " * Ports are whatever Windows reports. The hardware stage connects a port through the trusted\n"
     " * chooser, opens it at 38400 baud, writes nothing and closes it. Without `--port` it uses the\n"
     " * owner's radio on COM4 (USB-C cable, 2026-12-18) when Windows lists it, and is NOT RUN when it\n"
     " * does not. `--port=COMn` names a port that must be listed; `--port=none` skips the stage.\n"),
    (RUN,
     "const PORT_NAME = process.argv.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);\n"
     "if (PORT_NAME !== undefined && !/^COM\\d{1,3}$/.test(PORT_NAME)) throw new Error('--port must look like COM3');\n",
     "const PORT_ARG = process.argv.find((arg) => arg.startsWith('--port='))?.slice('--port='.length);\n"
     "if (PORT_ARG !== undefined && PORT_ARG !== 'none' && !/^COM\\d{1,3}$/.test(PORT_ARG)) throw new Error('--port must look like COM4, or be none');\n"
     "/** The owner's radio (owner, 2026-12-18: check COM4 every time). Used when no --port is given and Windows lists it.\n"
     " *  VOID_SERIAL_DEFAULT_PORT replaces it (for example COM99 to check the not-listed path with the radio plugged in). */\n"
     "const DEFAULT_PORT = process.env.VOID_SERIAL_DEFAULT_PORT ?? 'COM4';\n"
     "if (!/^COM\\d{1,3}$/.test(DEFAULT_PORT)) throw new Error('VOID_SERIAL_DEFAULT_PORT must look like COM4');\n"
     "const PORT_NAME = PORT_ARG === 'none' ? undefined : PORT_ARG ?? DEFAULT_PORT;\n"
     "const PORT_REQUIRED = PORT_ARG !== undefined && PORT_ARG !== 'none';\n"),
    (RUN,
     "    if (PORT_NAME === undefined) {\n"
     "      notRun.push('connect a real port (run with --port=COM3 and the cable plugged in)');\n"
     "      console.log('NOT RUN [serial] connect a real port: pass --port=COMn with a device plugged in');\n"
     "    } else {\n"
     "      const listed = (await ask(tab.contents))!;\n"
     "      const port = listed.ports.find((p) => p.name.endsWith(`(${PORT_NAME})`) || p.name === PORT_NAME);\n"
     "      assert.ok(port, `${PORT_NAME} is listed (got: ${listed.ports.map((p) => p.name).join(', ') || 'none'})`);\n",
     "    const listed = PORT_NAME === undefined ? null : (await ask(tab.contents))!;\n"
     "    const port = listed?.ports.find((p) => p.name.endsWith(`(${PORT_NAME})`) || p.name === PORT_NAME);\n"
     "    const names = listed?.ports.map((p) => p.name).join(', ') || 'none';\n"
     "    if (PORT_NAME === undefined) {\n"
     "      notRun.push('connect a real port (skipped with --port=none)');\n"
     "      console.log('NOT RUN [serial] connect a real port: skipped with --port=none');\n"
     "    } else if (!port && !PORT_REQUIRED) {\n"
     "      await command({ action: 'serial-cancel', request: listed!.request });\n"
     "      assert.equal(await answer(tab.contents), 'NotFoundError');\n"
     "      await wait(() => shell.state().serialChooser === null && !raised(), 'chooser closed after the default port was missing');\n"
     "      notRun.push(`connect ${PORT_NAME} (Windows does not list it; listed: ${names})`);\n"
     "      console.log(`NOT RUN [serial] connect ${PORT_NAME}: Windows does not list it (radio unplugged?); listed: ${names}`);\n"
     "    } else {\n"
     "      assert.ok(port, `${PORT_NAME} is listed (got: ${names})`);\n"),
    ('README.md',
     "Lists real ports but connects none. Add a port to also connect it: `npx electron out/test/serial/run.js --port=COM3` opens and closes it at 38400 baud, writes nothing, then checks that Block all forgets it. After a build |",
     "Also connects the owner's radio on **COM4** whenever Windows lists it: opens and closes it at 38400 baud, writes nothing, then checks that Block all forgets it. NOT RUN (never FAIL) when COM4 is not listed. `npm run test:serial -- --port=COM3` names another port, which must be listed; `--port=none` skips the hardware stage. After a build |"),
    ('docs/ARCHITECTURE.md',
     "plus one hardware stage, NOT RUN without `--port`. With `--port=COM3` on the owner's cable: 8/8\n"
     "(connect, open/close, origin-scoped `getPorts`, private isolation, Block all → `NetworkError`).\n",
     "plus one hardware stage. With `--port=COM3` on the owner's cable: 8/8\n"
     "(connect, open/close, origin-scoped `getPorts`, private isolation, Block all → `NetworkError`).\n"
     "Since 2026-12-18 the hardware stage runs by default on **COM4** (the owner's radio, USB-C) when\n"
     "Windows lists it, so every `npm test` checks it; it is NOT RUN when COM4 is absent.\n"
     "`--port=COMn` must find that port; `--port=none` skips the stage.\n"),
])
