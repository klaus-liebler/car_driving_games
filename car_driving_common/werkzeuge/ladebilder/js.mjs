// node js.mjs cdp datei.js  : datei exportiert async (p, hilfe)
import { createRequire } from 'module'; const { chromium } = createRequire('/root/w/cdg/car_driving_common/werkzeuge/x.mjs')('playwright'); import path from 'path';
const b = await chromium.connectOverCDP('http://127.0.0.1:' + process.argv[2]), p = b.contexts()[0].pages()[0]; p.on('console', m => console.log('>', m.text().slice(0, 800))); p.on('pageerror', e => console.log('ERR', e.stack.slice(0, 600)));
const t = Date.now(); try { await (await import(path.resolve(process.argv[3]))).default(p, process.argv.slice(4)); } catch (e) { console.log(e.stack.slice(0, 900)); } console.log('ms', Date.now() - t); process.exit();
