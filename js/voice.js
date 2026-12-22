// voice.js — avisos por voz en español con la síntesis de voz del navegador (sin archivos de audio).
// "Oleada 7", "Jefe entrante: Titán", "Fase dos", "Nueva arma: escopeta", "Vida baja"…
// Solo habla si el sistema tiene una voz en español (prefiere la de México); si no la hay, no dice nada.
import { clamp } from './util.js';

export class Voice {
  constructor(G) {
    this.G = G; this.last = {}; this.voice = null; this.holdUntil = 0;
    this.ok = typeof window !== 'undefined' && 'speechSynthesis' in window && typeof SpeechSynthesisUtterance !== 'undefined';
    if (!this.ok) return;
    const pick = () => {
      const vs = speechSynthesis.getVoices() || [];
      this.voice = vs.find((v) => /^es[-_]MX/i.test(v.lang)) || vs.find((v) => /^es[-_](US|419)/i.test(v.lang)) || vs.find((v) => /^es/i.test(v.lang)) || null;
    };
    pick(); try { speechSynthesis.addEventListener('voiceschanged', pick); } catch (e) { speechSynthesis.onvoiceschanged = pick; }
  }
  get available() { return this.ok && !!this.voice; }
  // key + cool: no repetir el mismo aviso antes de "cool" segundos · urgent: corta lo que esté diciendo (si no, se forma en la fila)
  // hold: durante esos segundos ni un aviso urgente corta este; se dice después ("Tutorial completo" y luego "Oleada uno")
  say(text, o = {}) { return this.speak(text, o); }
  // speak: lo mismo que say, sin subtítulos (el modo historia muestra su propio texto) y con tono y velocidad por personaje
  speak(text, { key = null, cool = 0, urgent = false, hold = 0, pitch = 0.92, rate = 1.06 } = {}) {
    if (this.G && this.G.story && this.G.story.active) return false;                       // 5.2: el modo historia va sin voz (ni personajes ni locutor)
    const G = this.G; if (!this.available || !G.settings.voice || G.audio.muted) return false;
    const now = G.rtime || 0; if (key) { if (this.last[key] !== undefined && now - this.last[key] < cool) return false; this.last[key] = now; }
    try {
      if (urgent && now >= this.holdUntil) speechSynthesis.cancel();
      if (hold) this.holdUntil = now + hold;
      const u = new SpeechSynthesisUtterance(text); u.voice = this.voice; u.lang = this.voice.lang; u.rate = rate; u.pitch = pitch;
      const V = G.audio.vol || {}; u.volume = clamp((V.master ?? 1) * (V.sfx ?? 1), 0, 1); speechSynthesis.speak(u); this.lastText = text; return true;
    } catch (e) { return false; }
  }
  stop() { if (this.ok) try { speechSynthesis.cancel(); } catch (e) { /* nada */ } }
}

// números en palabras para que la voz los lea bien ("Oleada veintiuno")
const U = ['cero', 'uno', 'dos', 'tres', 'cuatro', 'cinco', 'seis', 'siete', 'ocho', 'nueve', 'diez', 'once', 'doce', 'trece', 'catorce', 'quince', 'dieciséis', 'diecisiete', 'dieciocho', 'diecinueve', 'veinte',
  'veintiuno', 'veintidós', 'veintitrés', 'veinticuatro', 'veinticinco', 'veintiséis', 'veintisiete', 'veintiocho', 'veintinueve'];
const D = { 3: 'treinta', 4: 'cuarenta', 5: 'cincuenta', 6: 'sesenta', 7: 'setenta', 8: 'ochenta', 9: 'noventa' };
export function words(n) {
  n = Math.round(n); if (n < 0) return 'menos ' + words(-n); if (n < 30) return U[n]; if (n < 100) { const d = Math.floor(n / 10), u = n % 10; return D[d] + (u ? ' y ' + U[u] : ''); }
  if (n === 100) return 'cien'; return String(n);
}
