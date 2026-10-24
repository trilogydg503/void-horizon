"""Disclose the reproduced bootstrap gap; this is not its cryptographic fix."""
from patchlib import apply

apply('BUG-098 first-install trust disclosure', [
    ('scripts/install-from-share.ps1',
     """# Trust on first use: Windows PowerShell 5.1 cannot check Ed25519 signatures, so this
# script shows the release-key fingerprint for you to compare with the one printed on
# the build PC, then checks every copied file against latest.json. After install, the
# app itself verifies each update's signature with the key it was installed with.
""",
     """# First-install limitation (BUG-098): this script does not verify Ed25519 signatures.
# The displayed fingerprint and hashes come from latest.json and do not authenticate it.
# Use only an independently trusted complete first-install source, including this script.
# After install, the app verifies updates with the key bundled in the trusted installation.
"""),
    ('scripts/install-from-share.ps1',
     "Write-Host 'Compare it with the fingerprint release:keygen printed on the build PC before you continue.'",
     "Write-Host 'First-install limitation: this script does not verify release signatures. The displayed fingerprint alone does not authenticate these files. Use only a trusted complete install source (BUG-098).'"),
])
