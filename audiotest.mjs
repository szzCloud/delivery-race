import { chromium } from 'playwright';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';
const b = await chromium.launch({
  executablePath: process.env.CHROMIUM_PATH,
  args: [
    '--use-gl=angle',
    '--use-angle=swiftshader',
    '--enable-unsafe-swiftshader',
    '--disable-dev-shm-usage',
  ],
});
const p = await b.newPage({ viewport: { width: 390, height: 844 }, hasTouch: true });
const errors = [];
p.on('pageerror', (e) => {
  console.error(e);
  errors.push(String(e));
});
p.setDefaultTimeout(10000);
await p.addInitScript(() => {
  window.played = [];
  const start = AudioBufferSourceNode.prototype.start;
  AudioBufferSourceNode.prototype.start = function (...args) {
    if (args.length === 3 && this.context instanceof AudioContext) {
      const label = Object.values(__pp.defaults)
        .flat()
        .find((c) => c.buf === this.buffer)?.name;
      played.push({ label, duration: args[2], state: this.context.state });
    }
    return start.apply(this, args);
  };
});
try {
  await p.goto(
    (process.env.GAME_URL || pathToFileURL(process.cwd() + '/index.html').href) + '?test&touch&noloop',
  );
  await p.waitForFunction(() => window.__pp);
  const stats = () =>
    p.evaluate(() => [
      Object.keys(__pp.defaults).length,
      Object.values(__pp.defaults).flat().length,
      Object.keys(__pp.MEMES).filter((x) => !__pp.defaults[x]),
    ]);
  await p.click('#sndBtn');
  await p.waitForFunction(() => document.getElementById('sndSum').textContent.startsWith('61 '));
  console.log('decoded', await stats());
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForFunction(() => Object.values(__pp.defaults).flat().length === 61);
  assert.deepEqual(await stats(), [47, 61, []]);
  assert.ok(
    await p.evaluate(() =>
      Object.values(__pp.defaults)
        .flat()
        .every(
          ({ buf }) =>
            buf.duration > 0.1 && buf.duration <= 5 && buf.getChannelData(0).some((x) => Math.abs(x) > 0.05),
        ),
    ),
  );
  assert.equal(await p.locator('#sndMain li').count(), 47);
  const cue = (k) => '[data-cue="' + k + '"] button';
  await p.locator(cue('go')).first().click();
  await p.locator(cue('go')).first().click();
  const clips = await p.evaluate(() => played);
  console.log('previews', clips);
  assert.equal(clips.length, 2);
  assert.notEqual(clips[0].label, clips[1].label);
  await p.click('#powersTab');
  await p.locator(cue('shoe')).first().click();
  await p.locator(cue('shoe')).last().click();
  await p.setInputFiles('#clipIn', 'src/reactions/hole1.mp3');
  await p.click('#edSave');
  await p.waitForFunction(() => __pp.clips.shoe);
  await p.click('#packToggle');
  await p.fill('#packVol', '65');
  await p.reload();
  await p.waitForFunction(() => window.__pp?.clips.shoe && __pp.defaults.win);
  await p.click('#sndBtn');
  await p.click('#powersTab');
  assert.equal(await p.textContent('#packToggle'), 'Memes off');
  assert.equal(await p.inputValue('#packVol'), '65');
  await p.locator(cue('shoe')).first().click();
  assert.equal(await p.evaluate(() => played.at(-1).label), undefined);
  await p.locator(cue('shoe')).last().click();
  await p.click('#edDrop');
  await p.locator(cue('shoe')).first().click();
  assert.match(await p.evaluate(() => played.at(-1).label), /80 hazaar/);
  console.log('PASS replace, remember, restore, preferences');
  await p.click('#packToggle');
  await p.click('#sndBack');
  await p.click('#solo');
  await p.click('#start');
  await p.evaluate(() => {
    played.length = 0;
    __pp.skip(3.6);
    __pp.render(0.02);
  });
  console.log('go', await p.evaluate(() => [__pp.phase, __pp.T(), played]));
  assert.equal(await p.evaluate(() => played.length), 1);
  await p.evaluate(() => {
    __pp.meme('wall');
    __pp.meme('pass');
    __pp.meme('police');
    __pp.meme('police');
  });
  assert.equal(await p.evaluate(() => played.length), 2);
  assert.match(await p.evaluate(() => played.at(-1).label), /Pols/);
  await p.evaluate(() => __pp.meme('win'));
  assert.equal(await p.evaluate(() => played.length), 3);
  assert.ok(await p.evaluate(() => __pp.defaults.win.some((c) => c.name === played.at(-1).label)));
  await p.click('#snd');
  await p.evaluate(() => __pp.A.clip(__pp.defaults.last[0].buf));
  assert.equal(await p.evaluate(() => played.length), 3);
  console.log('PASS race start, priority, cooldown, mute');
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
