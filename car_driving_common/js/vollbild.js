// Vollbild, auch mit der älteren Safari-Schreibweise
const D = document;
export const istVoll = () => !!(D.fullscreenElement || D.webkitFullscreenElement);
export const kannVoll = !!(D.fullscreenEnabled || D.webkitFullscreenEnabled);
// quer: auf dem Handy ins Querformat drehen, wo der Browser es erlaubt. Wirft einen Fehler, wenn Vollbild gesperrt ist.
export async function setzeVoll(an, quer = false) {
  if (!an) { await (D.exitFullscreen ? D.exitFullscreen() : D.webkitExitFullscreen()); return; }
  if (!kannVoll) throw Error('Vollbild ist hier gesperrt'); const r = D.documentElement; await (r.requestFullscreen ? r.requestFullscreen({ navigationUI: 'hide' }) : r.webkitRequestFullscreen());
  if (quer) screen.orientation?.lock?.('landscape').catch(() => { });
}
