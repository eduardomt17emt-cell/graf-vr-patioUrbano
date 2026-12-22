// legacy.js — MEJORAS PERMANENTES (duran entre partidas)
//   Al terminar cada partida, la chatarra que juntaste (la que recogiste, aunque la hayas gastado en el taller) se guarda
//   en tu "reserva". Con ella compras ventajas pequeñas de 3 niveles que se aplican al empezar cada partida.
//   No cuentan en el reto semanal ni en los retos con código (para que la comparación sea pareja), ni en la demostración.
//   Todo se guarda solo en este navegador.
const LKEY = 'patioUrbano.legado';

export const LEGACY = [
  { id: 'vida', name: 'VIDA EXTRA', desc: (n) => '+' + 8 * n + ' de vida máxima al empezar', cost: [150, 350, 700] },
  { id: 'escudo', name: 'ESCUDO INICIAL', desc: (n) => 'Empiezas con ' + 15 * n + ' de escudo', cost: [120, 300, 600] },
  { id: 'calibre', name: 'CALIBRE', desc: (n) => '+' + 4 * n + '% de daño con todas las armas', cost: [200, 450, 900] },
  { id: 'recolector', name: 'RECOLECTOR', desc: (n) => '+' + 10 * n + '% de chatarra de cada máquina', cost: [150, 350, 700] },
  { id: 'pulso', name: 'PULSO RÁPIDO', desc: (n) => 'El PULSO se carga ' + 10 * n + '% más rápido', cost: [150, 350, 700] },
  { id: 'relanzar', name: 'RELANZAMIENTOS', desc: (n) => '+' + n + ' relanzamiento' + (n > 1 ? 's' : '') + ' de cartas al empezar', cost: [250, 600] },
];
export const LEGACY_BY = Object.fromEntries(LEGACY.map((p) => [p.id, p]));
const maxOf = (p) => p.cost.length;

export class Legacy {
  constructor(G) {
    this.G = G; this.bank = 0; this.lv = {}; this.on = true; this.earnedTotal = 0;
    try { const s = JSON.parse(localStorage.getItem(LKEY) || 'null'); if (s) { this.bank = Math.max(0, +s.bank || 0); this.lv = s.lv && typeof s.lv === 'object' ? s.lv : {}; this.on = s.on !== false; this.earnedTotal = +s.tot || 0; } } catch (e) { /* sin almacenamiento */ }
    for (const p of LEGACY) this.lv[p.id] = Math.max(0, Math.min(maxOf(p), Math.floor(+this.lv[p.id] || 0)));
  }
  save() { try { localStorage.setItem(LKEY, JSON.stringify({ bank: this.bank, lv: this.lv, on: this.on, tot: this.earnedTotal })); } catch (e) { /* sin almacenamiento */ } }
  level(id) { return this.lv[id] || 0; }
  cost(id) { const p = LEGACY_BY[id], l = this.level(id); return l >= maxOf(p) ? Infinity : p.cost[l]; }
  owned() { return LEGACY.reduce((n, p) => n + this.level(p.id), 0); }
  total() { return LEGACY.reduce((n, p) => n + maxOf(p), 0); }
  buy(id) { const c = this.cost(id); if (!(this.bank >= c)) return false; this.bank -= c; this.lv[id]++; this.save(); return true; }
  // ¿se aplican en esta partida? (no en el reto semanal, retos con código, demostración ni tutorial)
  activeFor(o) { return this.on && !o.demo && !o.weekly && !o.chal; }
  // al empezar (o continuar) una partida; devuelve true si se aplicó algo
  apply(o) {
    const G = this.G; G.scrapMult = 1; G.pulseMult = 1; G.legacyOn = false;
    if (!this.activeFor(o) || !this.owned()) return false;
    const L = (id) => this.level(id), P = G.player;
    if (L('vida')) { P.hpMax += 8 * L('vida'); P.hp = P.hpMax; }
    if (L('escudo')) P.addShield(15 * L('escudo'));
    if (L('calibre')) G.weapons.dmgMult *= 1 + 0.04 * L('calibre');
    G.scrapMult = 1 + 0.1 * L('recolector'); G.pulseMult = 1 + 0.1 * L('pulso');
    if (L('relanzar') && !o.cp) G.rerolls += L('relanzar');
    G.legacyOn = true; return true;
  }
  // al terminar: la chatarra recogida en la partida pasa a la reserva
  earn(n) { n = Math.max(0, Math.round(n || 0)); if (!n) return 0; this.bank += n; this.earnedTotal += n; this.save(); return n; }

  menu(back, refresh) {
    const G = this.G; let msg = '';
    const cards = () => LEGACY.map((p) => {
      const l = this.level(p.id), mx = maxOf(p), c = this.cost(p.id), can = c <= this.bank;
      return { tag: 'PERMANENTE', rname: 'NIVEL ' + l + '/' + mx, col: l >= mx ? '#ffb23a' : can ? '#6dff8d' : '#7e90b0', title: p.name, desc: l >= mx ? p.desc(l) : (l ? 'Ahora: ' + p.desc(l).toLowerCase() + '. Siguiente: ' : '') + p.desc(l + 1),
        foot: l >= mx ? 'NIVEL MÁXIMO' : 'COSTO ' + c + ' DE RESERVA' + (can ? '' : ' · te falta ' + (c - this.bank)), off: l >= mx || !can,
        onClick: () => { if (this.buy(p.id)) { G.audio.play('equip'); G.input.hapticBoth(0.4, 60); msg = p.name + ' nivel ' + this.level(p.id); } else { G.audio.play('lock'); msg = l >= mx ? p.name + ' ya está al máximo' : 'Te falta reserva para ' + p.name; } def.cards = cards(); (refresh || (() => G.ui.refresh()))(); } };
    });
    const def = { title: () => 'MEJORAS PERMANENTES · ' + this.bank + ' DE RESERVA', cardH: 380, cards: cards(),
      lines: [{ t: 'Al terminar cada partida, la chatarra que juntaste se guarda en tu reserva (aunque la hayas gastado en el taller). Estas ventajas son pequeñas y se aplican al empezar cada partida. No cuentan en el reto semanal ni en los retos con código.', cls: 'small' },
        { t: () => msg || 'Tienes ' + this.owned() + ' de ' + this.total() + ' niveles · reserva juntada en total: ' + this.earnedTotal, cls: 'small' }],
      items: [{ label: () => 'Usar mejoras permanentes  ' + (this.on ? 'SÍ' : 'NO'), onClick: () => { this.on = !this.on; this.save(); } }, back], foot: () => (this.G.renderer.xr.isPresenting ? 'Apunta con el láser y aprieta el gatillo para comprar' : 'Clic en una mejora para comprarla') };
    return def;
  }
}
