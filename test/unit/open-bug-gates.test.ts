import assert from 'node:assert/strict';
import { test } from 'node:test';
import { options, plan, remaining } from '../open-bugs/plan';

test('open-bug runner rejects ambiguous options, path traversal and unbounded repeats', () => {
  for (const args of [['--repeat=0'], ['--repeat=51'], ['--repeat=1.1'], ['--build-label=../owner'],
    ['--build-label=a=b'], ['--repeat=2', '--repeat=3'], ['--unknown=yes']]) assert.throws(() => options(args));
  assert.deepEqual(options([]), { repeat: 10, label: undefined });
  assert.deepEqual(options(['--repeat=50', '--build-label=personal-gates']), { repeat: 50, label: 'personal-gates' });
});
test('all unresolved bugs have explicit evidence limits; package checks cannot silently fall back to source', () => {
  const source = plan('C:\\Void Horizon', 10);
  const candidate = plan('C:\\Void Horizon', 10, 'personal-gates');
  assert.equal(source.filter(gate => gate.id.startsWith('lifecycle-')).length, 10);
  assert.equal(source.some(gate => gate.id === 'package'), false);
  assert.equal(candidate.at(-1)!.id, 'package');
  assert.ok(candidate.find(gate => gate.id === 'startup')!.args.some(arg => arg.includes('personal-gates') && arg.startsWith('--packaged-exe=')));
  assert.equal(new Set(candidate.map(gate => gate.id)).size, candidate.length);
  for (const bug of ['BUG-021', 'BUG-041', 'BUG-056', 'BUG-058', 'BUG-064', 'BUG-065', 'BUG-071', 'BUG-083', 'BUG-159']) {
    assert.ok(candidate.some(gate => gate.bugs.includes(bug)), `Missing gate for ${bug}`);
    assert.ok(remaining.some(item => item.bug === bug), `Missing acceptance limit for ${bug}`);
  }
});
