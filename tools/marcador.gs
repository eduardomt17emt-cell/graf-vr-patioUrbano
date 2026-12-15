// marcador.gs — marcador en línea de Patio Urbano VR (idea 87), en una hoja de Google propia.
// Cómo instalarlo (5 minutos, gratis):
//   1. Crea una hoja de cálculo nueva en Google Drive.
//   2. Extensiones › Apps Script, borra lo que haya y pega este archivo completo. Guarda.
//   3. Implementar › Nueva implementación › tipo "Aplicación web":
//        Ejecutar como: Yo · Quién tiene acceso: Cualquier usuario. Copia la URL que termina en /exec.
//   4. En el juego: MÁS OPCIONES › Marcador en línea › pega esa URL.
// El juego manda { n: nombre, s: puntos, w: oleada, a: arena, r: rango, m: modo, v: versión } y pide el top 10 por arena.
// Filtro de nombres: solo letras, números y espacios (máx. 12) y se rechazan groserías comunes, igual que en el juego.

const BAD = /(put[oa]|pendej|verga|chinga|mierda|culer|cabr[oó]n|joto|naco|idiot|estupid|fuck|shit|bitch|nazi|ass)/i;
const sheet = () => { const s = SpreadsheetApp.getActive().getSheetByName('marcador') || SpreadsheetApp.getActive().insertSheet('marcador'); if (s.getLastRow() === 0) s.appendRow(['fecha', 'nombre', 'puntos', 'oleada', 'arena', 'rango', 'modo', 'version']); return s; };
const clean = (n) => { n = String(n || '').normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[^A-Za-z0-9 ]/g, '').trim().slice(0, 12).toUpperCase(); return !n || BAD.test(n) ? 'JUGADOR' : n; };
const out = (o) => ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);

function doPost(e) {
  try {
    const d = JSON.parse(e.postData.contents), s = Math.round(+d.s || 0);
    if (!(s > 0 && s < 5e7)) return out({ ok: false, error: 'puntos fuera de rango' });
    const lock = LockService.getScriptLock(); lock.waitLock(5000);
    try { sheet().appendRow([new Date(), clean(d.n), s, Math.round(+d.w || 0), String(d.a || '').slice(0, 20), String(d.r || '').slice(0, 4), String(d.m || '').slice(0, 20), String(d.v || '').slice(0, 10)]); } finally { lock.releaseLock(); }
    return out({ ok: true });
  } catch (err) { return out({ ok: false, error: String(err) }); }
}

function doGet(e) {
  const arena = String((e.parameter && e.parameter.arena) || ''), rows = sheet().getDataRange().getValues().slice(1);
  const top = rows.filter((r) => !arena || r[4] === arena).sort((a, b) => b[2] - a[2]).slice(0, 10).map((r) => ({ n: r[1], s: r[2], w: r[3], a: r[4], r: r[5] }));
  return out({ top });
}
