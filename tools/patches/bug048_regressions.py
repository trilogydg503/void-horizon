"""Add BUG-048 regressions before changing product code."""
from patchlib import apply

apply('BUG-048 regressions', [
    ('test/save-as/run.ts', "    stage = 'unusable answers';", """    stage = 'BUG-048 sanitized collision';
    const normalized = path.join(CHOSEN, 'normalized.txt');
    fs.writeFileSync(normalized, 'owner file must survive normalization');
    answers.push(save(path.join(CHOSEN, 'ｎｏｒｍａｌｉｚｅｄ.txt')));
    const safeCopy = await finished(browser, (await start(browser, `${origin}/file?name=normalized.txt&t=bug048`)).id);
    assert.equal(fs.readFileSync(normalized, 'utf8'), 'owner file must survive normalization');
    assert.equal(path.basename(safeCopy.path), 'normalized (1).txt');
    assert.equal(fs.readFileSync(safeCopy.path, 'utf8'), TEXT);
    assert.match(safeCopy.detail, /made safe for Windows/);
    assert.match(safeCopy.detail, /already exists/);
    assert.doesNotMatch(safeCopy.detail, /as you confirmed/);
    assert.match(zoneOf(safeCopy.path), /ZoneId=3/);
    pass('BUG-048: normalization cannot transfer replacement consent to a different file');

    stage = 'unusable answers';"""),
])
