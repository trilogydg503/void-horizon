from patchlib import apply

cleanup = """function cleanup(root: string): void {
  const temporary = path.resolve(os.tmpdir()), resolved = path.resolve(root);
  assert.ok(resolved.startsWith(`${temporary}${path.sep}void-horizon-package-freshness-`), 'Refuse cleanup outside the owned fixture directory');
  fs.rmSync(resolved, { recursive: true, force: true });
}

"""
apply('package_freshness_cleanup', [
    ('test/unit/package-freshness.test.ts',
     "function fixture(): { root: string; archive: Map<string, Buffer> } {",
     cleanup + "function fixture(): { root: string; archive: Map<string, Buffer> } {"),
    ('test/unit/package-freshness.test.ts',
     "  } finally { fs.rmSync(root, { recursive: true, force: true }); }\n});\n\ntest('freshness rejects stale",
     "  } finally { cleanup(root); }\n});\n\ntest('freshness rejects stale"),
    ('test/unit/package-freshness.test.ts',
     "  } finally { fs.rmSync(root, { recursive: true, force: true }); }\n});\n\ntest('freshness rejects missing",
     "  } finally { cleanup(root); }\n});\n\ntest('freshness rejects missing"),
    ('test/unit/package-freshness.test.ts',
     "  } finally { fs.rmSync(root, { recursive: true, force: true }); }\n});\n\ntest('freshness bounds",
     "  } finally { cleanup(root); }\n});\n\ntest('freshness bounds"),
    ('test/unit/package-freshness.test.ts',
     "  } finally { fs.rmSync(root, { recursive: true, force: true }); }\n});\n",
     "  } finally { cleanup(root); }\n});\n"),
])
