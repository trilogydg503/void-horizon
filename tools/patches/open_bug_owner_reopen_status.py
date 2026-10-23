"""Record the owner's October 23 BUG-056/058 normal-profile reopen acceptance in gate metadata."""
from patchlib import apply

apply('BUG-056/058 owner reopen acceptance', [
    ('test/open-bugs/plan.ts',
     "  { bug: 'BUG-056', status: 'PARTIAL', reason: 'Isolated production reopen tested; owner profile and its original cache/ACL state are not accessed.' },",
     "  { bug: 'BUG-056', status: 'CLOSED', reason: 'Owner normal-profile launch, launch-while-running and reopen on October 23 logged zero stderr bytes; a pre-fix positive control proves the capture method.' },"),
    ('test/open-bugs/plan.ts',
     "  { bug: 'BUG-058', status: 'PARTIAL', reason: 'Listener exposure tested; Windows prompt appearance on the owner\\'s first launch remains observational.' },",
     "  { bug: 'BUG-058', status: 'CLOSED', reason: 'Owner first launch on October 23 showed no prompt; no firewall rule exists for any build after the loopback fix.' },"),
])
