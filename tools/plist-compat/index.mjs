/**
 * BUG-161: `@electron/packager` 20.3 and its macOS helpers ask for plist ^3.x and use its default export
 * (`import plist from 'plist'`). The first version outside GHSA-rwwr-mcmf-whxp is 5.0.1, and plist 5 has
 * named exports only. This adapter gives the packaging tool the patched code in the shape it expects.
 *
 * Development and release tooling only: nothing here ships in the browser. Remove it, the `plist` entries
 * in package.json and this folder once @electron/packager itself depends on a patched plist.
 */
import { build, parse } from 'plist-patched';

export { build, parse };
export default { build, parse };
