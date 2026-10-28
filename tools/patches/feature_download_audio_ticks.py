from patchlib import apply
apply('feature_download_audio_ticks', [
    ('test/download-resume/run.ts', 'await music.contents.executeJavaScript("document.querySelector(\'audio\').play()", true);', 'await music.contents.executeJavaScript("window.mediaTicks=0;document.querySelector(\'audio\').addEventListener(\'timeupdate\',()=>window.mediaTicks++);document.querySelector(\'audio\').play()", true);'),
    ('test/download-resume/run.ts', 'const time = await js<number>(music.contents, "document.querySelector(\'audio\').currentTime");', 'const time = await js<number>(music.contents, "window.mediaTicks");'),
    ('test/download-resume/run.ts', 'assert.ok(await js<number>(music.contents, "document.querySelector(\'audio\').currentTime") > time);', 'assert.ok(await js<number>(music.contents, "window.mediaTicks") > time);'),
])
