"""Run the admission regression within the existing native Save As/media fixture."""
from patchlib import apply

apply('BUG-070 native queue regression', [
    ('test/save-as/run.ts',
     "import { holdFixtureFile } from '../fixtures/file-lock';",
     "import { holdFixtureFile } from '../fixtures/file-lock';\nimport { checkSaveQueue } from './queue';"),
    ('test/save-as/run.ts',
     "      bounded.window.destroy(); boundedGate.release(CANCEL); await unlockBounded();\n    }\n  } catch (error: unknown) {",
     """      bounded.window.destroy(); boundedGate.release(CANCEL); await unlockBounded();
    }
    stage = 'BUG-070 pending Save As admission';
    await checkSaveQueue(ROOT, profile, status, shield, origin, retryAudio.contents, CHOSEN);
    pass('BUG-070: eight unanswered saves bound admission and 100-row history; bytes, owned dialogs, recovery, private isolation and audio survive');
  } catch (error: unknown) {"""),
])
