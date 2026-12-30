// Einstellungen und Bestzeiten im Browser (localStorage). Die Vorsilbe je Spiel nie ändern, sonst sind gespeicherte Daten weg.
export const speicher = vorsilbe => ({
  lies(k, sonst) { try { return JSON.parse(localStorage.getItem(vorsilbe + '.' + k)) ?? sonst; } catch { return sonst; } },
  merke(k, v) { try { localStorage.setItem(vorsilbe + '.' + k, JSON.stringify(v)); return true; } catch { return false; } }
});
