from patchlib import apply

apply('youtube_xhr_getter_lint', [
    ('src/main/shield/youtube-preload.ts',
     "      define(prototype, 'response', { ...response, get: new Proxy(response.get, {",
     "      // eslint-disable-next-line @typescript-eslint/unbound-method -- Proxy.apply supplies the original native getter receiver.\n      define(prototype, 'response', { ...response, get: new Proxy(response.get, {"),
])
