/** Reviewed library-only runtime closure. Never change installed upstream modules. */
export const LIBRARY_ONLY = Object.freeze({
  mammoth: Object.freeze({ version: '1.13.0', cliDependency: 'argparse', cliFile: 'bin/mammoth' }),
});

export function productionDependencies(pkg, lock) {
  const needed = new Set();
  const resolveLocked = (name, from) => {
    for (let base = from; ; base = base.includes('/node_modules/') ? base.slice(0, base.lastIndexOf('/node_modules/')) : '') {
      const candidate = `${base ? `${base}/` : ''}node_modules/${name}`;
      if (lock.packages[candidate]) return candidate;
      if (!base) throw new Error(`Missing locked dependency: ${name} (from ${from || 'app'})`);
    }
  };
  function visit(name, from) {
    if (name === 'electron') return; // Electron is a runtime builtin, not the npm installer.
    const relative = resolveLocked(name, from);
    if (needed.has(relative)) return;
    const record = lock.packages[relative];
    const review = LIBRARY_ONLY[name];
    if (review && record.version !== review.version) throw new Error(`Review library-only packaging after ${name} version changes`);
    needed.add(relative);
    for (const dependency of Object.keys(record.dependencies ?? {})) {
      if (dependency !== review?.cliDependency) visit(dependency, relative);
    }
  }
  Object.keys(pkg.dependencies).forEach((name) => visit(name, ''));
  return needed;
}

/** Each package's nested dependencies are copied separately from the reviewed closure. */
export function includeDependencyFile(name, relative) {
  const normalized = relative.replaceAll('\\', '/');
  return normalized !== 'node_modules' && !normalized.startsWith('node_modules/')
    && normalized !== LIBRARY_ONLY[name]?.cliFile;
}

/** Remove only the omitted CLI's metadata in the staged copy; library code is unmodified. */
export function libraryMetadata(meta) {
  const review = LIBRARY_ONLY[meta.name];
  if (!review) return meta;
  if (meta.version !== review.version || meta.main !== './lib/index.js'
    || meta.bin?.mammoth !== review.cliFile || !meta.dependencies?.[review.cliDependency])
    throw new Error(`Review changed library/CLI metadata: ${meta.name}`);
  const library = { ...meta };
  delete library.bin;
  const dependencies = { ...meta.dependencies };
  delete dependencies[review.cliDependency];
  return { ...library, dependencies };
}
