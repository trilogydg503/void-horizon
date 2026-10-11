"""BUG-030: keep raw benchmark sample rounding statically typed."""
from patchlib import apply

apply('BUG-030_perf_sample_types', [
    ('test/perf/run.ts',
     'Object.fromEntries(Object.entries(s).map(([key, value]) => [key, Number(value.toFixed(1))]))',
     "Object.fromEntries((['loadUrlMs', 'loadSignalMs', 'pageLoadEventMs', 'pageDomContentLoadedMs'] as const)\n        .map((key) => [key, Number(s[key].toFixed(1))]))"),
])
