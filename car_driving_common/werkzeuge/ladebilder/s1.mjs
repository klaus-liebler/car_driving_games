export default async (p) => { await p.setViewportSize({ width: 800, height: 450 });
 await p.evaluate(() => { for (const i of ['menue','hud','laden']) document.getElementById(i).style.display='none'; window.sicht = (cx, cy, cz, tx, ty, tz, fov) => { const w = pp.welt, k = w.kam; k.position.set(cx, cy, cz); k.fov = fov; k.updateProjectionMatrix(); k.lookAt(tx, ty, tz); w.wo = null; for (let i = 0; i < 12; i++) w.bild(0.03, null); }; });
 console.log(await p.evaluate(() => pp.welt.bild.toString().slice(0, 1800)));
 console.log(await p.evaluate(() => JSON.stringify({sun: pp.berg.sun, auto: pp.auto.p, gams: pp.berg.leben.tiere?.filter?.(t => t.art === 'gams').length, lk: Object.keys(pp.berg.leben)})));
};
