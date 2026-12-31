// Pictures while riding. node shot.mjs [mood] [WxH]
import { createRequire } from 'node:module'; const { chromium } = createRequire('/opt/node-tools/node_modules/')('playwright');
const [mood = 'day', size = '844x390'] = process.argv.slice(2), [width, height] = size.split('x').map(Number);
const b = await chromium.launch({ args: ['--use-gl=angle', '--use-angle=swiftshader', '--enable-unsafe-swiftshader'] }), p = await b.newPage({ viewport: { width, height } }); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600))); p.on('console', m => m.type() === 'error' && console.log('C', m.text().slice(0, 500)));
await p.goto('file://' + process.cwd() + '/dist/index.html?test&noloop&touch'); await p.waitForFunction('window.__pp', null, { timeout: 40000 }); const shot = async n => { await p.evaluate('__pp.render(.016)'); await p.waitForTimeout(250); await p.evaluate('__pp.render(.016)'); await p.screenshot({ path: `/tmp/s-${n}.png` }); };
await p.evaluate(`__pp.set.mood='${mood}'`); await shot('menu'); await p.fill('#name', 'Shivam'); await p.click('#solo'); await shot('lobby'); await p.click('#start'); await p.evaluate('__pp.render(.016)');
const go = async s => p.evaluate(`(()=>{const P=__pp,me=P.players.get(P.me);P.bots.set(P.me,P.b0||={k:1,lane:0});for(let i=0;i<${s}*60;i++){P.skip(1/60);P.step(1/60);if(i%4==0)P.render?.call}})()`);
await p.evaluate('__pp.skip(3.5)'); await shot('start');
for (const [i, s] of [6, 8, 9, 10, 12].entries()) { await go(s); for (let k = 0; k < 8; k++) await p.evaluate('__pp.skip(1/30);__pp.step(1/30);__pp.render(1/30)'); await shot(i); console.log(i, await p.evaluate('JSON.stringify([__pp.phase,__pp.G?.st,__pp.G?.by,__pp.G?.num,__pp.mine&&[__pp.mine.x|0,__pp.mine.z|0,__pp.mine.v|0],__pp.renderer.info.render.calls,__pp.renderer.info.render.triangles])')); }
await b.close();
