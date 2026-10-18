"""Remove reviewed tracking keys instead of allowlisting all YouTube queries."""
from patchlib import apply

apply('BUG-085 conservative YouTube cleaning', [
    ('src/main/page-share.ts',
     "/** YouTube watch links keep only these; `si`, `pp`, `feature` etc. are share/ranking identifiers. */\nconst YOUTUBE_KEEP = new Set(['v', 't', 'list', 'index']);",
     "/** Reviewed YouTube share/ranking keys; all unknown functional parameters are preserved. */\nconst YOUTUBE_TRACKING = new Set(['si', 'pp', 'feature']);"),
    ('src/main/page-share.ts',
     " * pages become their canonical `/dp/<ASIN>` link; YouTube links keep the video, time and playlist.\n",
     " * pages become their canonical `/dp/<ASIN>` link; YouTube removes only reviewed tracking keys.\n"),
    ('src/main/page-share.ts',
     "  else if (isYouTube(host) || host === 'youtu.be') {\n    const keep = host === 'youtu.be' ? new Set(['t']) : YOUTUBE_KEEP;\n    for (const key of [...url.searchParams.keys()]) if (!keep.has(key)) url.searchParams.delete(key);\n  } else {\n    for (const key of [...url.searchParams.keys()]) if (/^utm_/i.test(key) || TRACKING_PARAMETERS.has(key.toLowerCase())) url.searchParams.delete(key);\n  }",
     "  else {\n    const youtube = isYouTube(host) || host === 'youtu.be';\n    for (const key of [...url.searchParams.keys()]) {\n      const lower = key.toLowerCase();\n      if (/^utm_/i.test(key) || TRACKING_PARAMETERS.has(lower) || (youtube && YOUTUBE_TRACKING.has(lower)))\n        url.searchParams.delete(key);\n    }\n  }"),
])
