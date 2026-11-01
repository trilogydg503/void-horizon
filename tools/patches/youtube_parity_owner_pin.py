"""Pin renderer research to the Brave build visible in the owner's screenshots."""
from patchlib import apply

apply('YT-1 owner Brave renderer pin', [
    ('test/youtube/parity-upstream.ts',
     "  { id: 'renderer', repository: 'brave/brave-core', revision: '5281b2736873bb16f0aee09778e5019c3faa4db9',\n"
     "    file: 'components/cosmetic_filters/renderer/cosmetic_filters_js_render_frame_observer.cc',\n"
     "    sha256: '0e137f5563fb82df212ac88a889fba8b63ad1fc90b662a48469a35c1912726aa', kind: 'integration', license: 'MPL-2.0' },",
     "  { id: 'owner-renderer', repository: 'brave/brave-core', revision: 'cc92146ef17860a4511f7de658b078128dbaad53',\n"
     "    file: 'components/cosmetic_filters/renderer/cosmetic_filters_js_render_frame_observer.cc',\n"
     "    sha256: 'a1951e8e48633f952358be0878da3088349a234a3a766aeb1c33cf82a05cfef7', kind: 'integration', license: 'MPL-2.0' },"),
])
