// Gamepad: das erste angeschlossene. Welche Taste was tut, entscheidet jedes Spiel selbst.
export const pad = () => [...(navigator.getGamepads?.() || [])].find(Boolean) || null;
export const TOT = 0.12;
// Stick mit toter Zone; dahinter beginnt der Ausschlag ohne Sprung bei 0
export const stick = (x, kurve = 1.4) => Math.abs(x) > TOT ? Math.sign(x) * ((Math.abs(x) - TOT) / (1 - TOT)) ** kurve : 0;
