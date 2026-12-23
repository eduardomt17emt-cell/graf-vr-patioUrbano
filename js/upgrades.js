// upgrades.js — catálogo de mejoras que el jugador elige entre oleadas (4 cartas al azar con rareza). Duran toda la partida.
// Cada mejora tiene nivel máximo; las "perks" nuevas se guardan en G.perks y las ejecuta abilities.js.
export const RARITY = {
  1: { name: 'COMÚN', col: '#7fc4ff', w: 50, from: 1 },
  2: { name: 'RARA', col: '#6dff8d', w: 30, from: 1 },
  3: { name: 'ÉPICA', col: '#c77dff', w: 13, from: 2 },
  4: { name: 'LEGENDARIA', col: '#ffb23a', w: 4, from: 5 },
};

const P = (G, k, f) => { G.perks[k] = f(G.perks[k]); };

export const UPGRADES = [
  /* ── ARMAS ── */
  { id: 'dmg', tag: 'ARMAS', r: 1, title: 'Plasma densa', desc: '+25% de daño en tus dos pistolas.', max: 4, apply: (G) => { G.weapons.dmgMult *= 1.25; } },
  { id: 'cool', tag: 'ARMAS', r: 1, title: 'Disipadores', desc: 'Las pistolas se enfrían un 40% más rápido.', max: 3, apply: (G) => { G.weapons.coolMult *= 1.4; } },
  { id: 'rate', tag: 'ARMAS', r: 1, title: 'Cadencia', desc: '+18% de velocidad de disparo.', max: 3, apply: (G) => { G.weapons.rateMult *= 1.18; } },
  { id: 'chamber', tag: 'ARMAS', r: 1, title: 'Cámara de enfriamiento', desc: 'El bloqueo por sobrecalentamiento dura 40% menos.', max: 2, apply: (G) => P(G, 'lockMult', (v) => v * 0.6) },
  { id: 'crit', tag: 'ARMAS', r: 1, title: 'Ojo de águila', desc: '+35% de daño en críticos (cabeza y puntos débiles).', max: 3, apply: (G) => P(G, 'crit', (v) => v * 1.35) },
  { id: 'pierce', tag: 'ARMAS', r: 2, title: 'Rayo perforante', desc: 'Tus disparos atraviesan a un enemigo más.', max: 2, apply: (G) => { G.weapons.pierce++; } },
  { id: 'boom', tag: 'ARMAS', r: 2, title: 'Munición explosiva', desc: 'Cada impacto provoca una pequeña explosión.', max: 3, apply: (G) => { G.weapons.explosive++; } },
  { id: 'burn', tag: 'ARMAS', r: 2, title: 'Munición incendiaria', desc: 'Tus disparos prenden fuego: daño continuo durante 3 s.', max: 3, apply: (G) => P(G, 'burn', (v) => v + 1) },
  { id: 'arc', tag: 'ARMAS', r: 2, title: 'Arco voltaico', desc: 'Cada impacto lanza un rayo a otro enemigo cercano (40% del daño).', max: 3, apply: (G) => P(G, 'arc', (v) => v + 1) },
  { id: 'exec', tag: 'ARMAS', r: 2, title: 'Verdugo', desc: '+50% de daño contra enemigos con menos del 30% de vida.', max: 2, apply: (G) => P(G, 'execute', (v) => v + 0.5) },
  { id: 'multi', tag: 'ARMAS', r: 3, title: 'Cañón múltiple', desc: 'Cada disparo lanza una bala extra (60% del daño).', max: 2, apply: (G) => P(G, 'multishot', (v) => v + 1) },
  { id: 'nova', tag: 'ARMAS', r: 3, title: 'Sobrecarga térmica', desc: 'Al sobrecalentarte estalla una onda de calor que daña a los cercanos.', max: 2, apply: (G) => P(G, 'nova', (v) => v + 1) },
  /* ── DEFENSA ── */
  { id: 'shield', tag: 'DEFENSA', r: 1, title: 'Escudo de energía', desc: 'Ganas 60 de escudo ahora y +20 de capacidad.', max: 3, apply: (G) => { G.player.shieldMax += 20; G.player.addShield(60); } },
  { id: 'hp', tag: 'DEFENSA', r: 1, title: 'Blindaje reforzado', desc: '+25 de vida máxima y recuperas 40.', max: 3, apply: (G) => { G.player.hpMax += 25; G.player.heal(40); } },
  { id: 'regen', tag: 'DEFENSA', r: 2, title: 'Nanorreparación', desc: 'Recuperas vida poco a poco si llevas 4 s sin recibir daño.', max: 3, apply: (G) => P(G, 'regen', (v) => v + 1) },
  { id: 'sregen', tag: 'DEFENSA', r: 2, title: 'Escudo regenerativo', desc: 'El escudo se recarga solo tras 5 s sin recibir daño.', max: 2, apply: (G) => P(G, 'sregen', (v) => v + 1) },
  { id: 'tough', tag: 'DEFENSA', r: 2, title: 'Fortaleza', desc: 'Recibes 12% menos de daño.', max: 3, apply: (G) => P(G, 'taken', (v) => v * 0.88) },
  { id: 'vamp', tag: 'DEFENSA', r: 2, title: 'Vampirismo', desc: 'Cada baja te cura 2 de vida (el doble si es crítica).', max: 3, apply: (G) => P(G, 'vamp', (v) => v + 1) },
  { id: 'reactive', tag: 'DEFENSA', r: 3, title: 'Armadura reactiva', desc: 'Al recibir un golpe, una onda de choque daña y empuja a los enemigos (cada 6 s).', max: 2, apply: (G) => P(G, 'reactive', (v) => v + 1) },
  { id: 'revive', tag: 'DEFENSA', r: 4, title: 'Segundo aliento', desc: 'Una vez: si tu vida llega a 0, revives con la mitad y una onda destructora.', max: 1, apply: (G) => P(G, 'revive', (v) => v + 1) },
  /* ── MOVIMIENTO ── */
  // 5.3: tres mejoras nuevas contra las máquinas nuevas
  { id: 'soles', tag: 'MOVIMIENTO', r: 1, title: 'Suelas antiadherentes', desc: 'Las telarañas y los golpes de los élites GÉLIDOS ya no te frenan.', max: 1, apply: (G) => P(G, 'soles', () => 1) },
  { id: 'insul', tag: 'DEFENSA', r: 2, title: 'Aislante', desc: 'Pulsos EMP y descargas te hacen 60% menos daño, sin recalentar armas ni quitar escudo.', max: 1, apply: (G) => P(G, 'insul', () => 1) },
  { id: 'hunter', tag: 'EXTRA', r: 2, title: 'Cazador de élites', desc: '+35% de daño a élites y mini jefes por nivel.', max: 2, apply: (G) => P(G, 'hunter', (v) => v + 1) },
  // 5.4
  { id: 'crio', tag: 'ARMAS', r: 2, title: 'Balas criogénicas', desc: 'Tus balas congelan: la máquina que golpeas se mueve 35% más lento 2 s.', max: 1, apply: (G) => P(G, 'crio', () => 1) },
  { id: 'loot', tag: 'EXTRA', r: 1, title: 'Botín de élite', desc: 'Los élites siempre sueltan un NÚCLEO DE SOBRECARGA y un botiquín.', max: 1, apply: (G) => P(G, 'loot', () => 1) },
  { id: 'adren', tag: 'DEFENSA', r: 2, title: 'Adrenalina', desc: 'Con menos de 35% de vida haces +35% de daño y corres 15% más rápido.', max: 1, apply: (G) => P(G, 'adren', () => 1) },
  { id: 'counter', tag: 'MOVIMIENTO', r: 2, title: 'Contraataque', desc: 'Durante 1.5 s después de esquivar haces +50% de daño.', max: 1, apply: (G) => P(G, 'counter', () => 1) },
  { id: 'dash', tag: 'MOVIMIENTO', r: 1, title: 'Propulsores', desc: 'La esquiva se recarga un 30% más rápido.', max: 2, apply: (G) => { G.player.dashCdMult *= 0.7; } },
  { id: 'speed', tag: 'MOVIMIENTO', r: 1, title: 'Zancada', desc: '+12% de velocidad al caminar y correr.', max: 3, apply: (G) => P(G, 'speed', (v) => v * 1.12) },
  { id: 'ghost', tag: 'MOVIMIENTO', r: 1, title: 'Fantasma', desc: 'Eres invulnerable 0.3 s más al esquivar.', max: 2, apply: (G) => P(G, 'ghost', (v) => v + 0.3) },
  { id: 'dashnova', tag: 'MOVIMIENTO', r: 2, title: 'Esquiva eléctrica', desc: 'Al esquivar, una descarga daña y aturde a los enemigos cercanos.', max: 2, apply: (G) => P(G, 'dashnova', (v) => v + 1) },
  /* ── TIEMPO ── */
  { id: 'slow', tag: 'TIEMPO', r: 1, title: 'Reflejos', desc: 'El tiempo bala dura más y se recarga al doble.', max: 2, apply: (G) => { G.player.drainMult *= 0.7; G.player.regenMult *= 1.8; } },
  { id: 'dilat', tag: 'TIEMPO', r: 2, title: 'Dilatación', desc: 'Cada baja recarga un poco de energía de tiempo bala.', max: 2, apply: (G) => P(G, 'dilat', (v) => v + 1) },
  { id: 'focus', tag: 'TIEMPO', r: 2, title: 'Concentración', desc: '+40% de daño mientras el tiempo bala está activo.', max: 2, apply: (G) => P(G, 'focus', (v) => v + 0.4) },
  /* ── FÍSICA ── */
  { id: 'grab', tag: 'FÍSICA', r: 1, title: 'Telequinesis', desc: 'Lanzas objetos con +30% de fuerza y +40% de daño.', max: 3, apply: (G) => { G.physics.throwBoost *= 1.3; G.physics.propDmg *= 1.4; } },
  { id: 'barrel', tag: 'FÍSICA', r: 1, title: 'Barriles inestables', desc: 'Las explosiones de los barriles son más grandes y fuertes.', max: 2, apply: (G) => { G.physics.boomMult *= 1.4; } },
  { id: 'magnet', tag: 'FÍSICA', r: 1, title: 'Imán de premios', desc: 'Los premios te atraen desde mucho más lejos.', max: 2, apply: (G) => P(G, 'magnet', (v) => v * 1.6) },
  { id: 'grenade', tag: 'FÍSICA', r: 3, title: 'Granada improvisada', desc: 'Los objetos que lanzas explotan al golpear a un enemigo.', max: 2, apply: (G) => P(G, 'grenade', (v) => v + 1) },
  /* ── HABILIDADES AUTOMÁTICAS ── */
  { id: 'drone', tag: 'HABILIDAD', r: 3, title: 'Dron de combate', desc: 'Un dron te acompaña y dispara solo al enemigo más cercano.', max: 3, apply: (G) => P(G, 'drone', (v) => v + 1) },
  { id: 'aura', tag: 'HABILIDAD', r: 3, title: 'Campo de plasma', desc: 'Los enemigos a menos de 4 m reciben descargas continuas.', max: 3, apply: (G) => P(G, 'aura', (v) => v + 1) },
  { id: 'orbital', tag: 'HABILIDAD', r: 4, title: 'Rayo orbital', desc: 'Cada 14 s un rayo desde el cielo arrasa el grupo de enemigos más denso.', max: 2, apply: (G) => P(G, 'orbital', (v) => v + 1) },
  /* ── EXTRAS ── */
  { id: 'rage', tag: 'EXTRA', r: 2, title: 'Sed de sangre', desc: 'Cada baja da +4% de daño durante 6 s (se acumula hasta 10 veces).', max: 2, apply: (G) => P(G, 'rage', (v) => v + 1) },
  { id: 'chain', tag: 'EXTRA', r: 2, title: 'Detonación en cadena', desc: 'Los enemigos explotan al morir y dañan a los que están cerca.', max: 2, apply: (G) => P(G, 'chain', (v) => v + 1) },
  { id: 'luck', tag: 'EXTRA', r: 1, title: 'Suerte', desc: 'Los enemigos sueltan un 50% más de premios.', max: 3, apply: (G) => P(G, 'luck', (v) => v * 1.5) },
  { id: 'combo', tag: 'EXTRA', r: 1, title: 'Racha', desc: 'El combo dura 40% más y ganas 10% más de puntos.', max: 2, apply: (G) => { P(G, 'comboT', (v) => v * 1.4); P(G, 'scoreMult', (v) => v * 1.1); } },
  { id: 'repair', tag: 'REPARACIÓN', r: 1, title: 'Kit de emergencia', desc: 'Recuperas toda tu vida y 40 de escudo.', max: 99, apply: (G) => { G.player.heal(999); G.player.addShield(40); } },
];
export const BY_ID = Object.fromEntries(UPGRADES.map((u) => [u.id, u]));

// Elige n cartas distintas, con peso por rareza (las raras aparecen conforme avanzan las oleadas) y, si la vida está baja, más probabilidad de reparación
export function pickUpgrades(G, counts, n = 4, avoid = null) {
  const pool = UPGRADES.filter((u) => (counts[u.id] || 0) < u.max && RARITY[u.r].from <= Math.max(1, G.wave)).map((u) => {
    let w = RARITY[u.r].w * (u.r >= 2 ? 1 + Math.min(1.6, G.wave * 0.06) : 1);
    if (u.id === 'repair') w = G.player.hp < G.player.hpMax * 0.55 ? 55 : G.player.hp < G.player.hpMax * 0.85 ? 18 : 3;
    if (counts[u.id]) w *= 0.8;                                                      // un poco menos probable repetir la que ya tienes
    if (avoid && avoid.has(u.id)) w *= 0.15;                                         // al relanzar, evita repetir las mismas cartas
    return { u, w };
  });
  const out = [];
  while (out.length < n && pool.length) {
    const tot = pool.reduce((a, b) => a + b.w, 0); let r = Math.random() * tot, k = 0;
    for (; k < pool.length - 1; k++) { r -= pool[k].w; if (r <= 0) break; }
    out.push(pool.splice(k, 1)[0].u);
  }
  // a partir de la oleada 2 siempre hay al menos una carta rara o mejor (más emoción en cada elección)
  if (G.wave >= 2 && out.length === n && !out.some((u) => u.r >= 2 && u.id !== 'repair')) {
    const up = pool.filter((p) => p.u.r >= 2); if (up.length) { const tot = up.reduce((a, b) => a + b.w, 0); let r = Math.random() * tot, k = 0; for (; k < up.length - 1; k++) { r -= up[k].w; if (r <= 0) break; } out[n - 1] = up[k].u; }
  }
  return out;
}

// Datos para dibujar una carta (PC y VR)
export function cardOf(G, u, onClick) {
  const lv = G.upgrades[u.id] || 0, R = RARITY[u.r];
  return { id: u.id, tag: u.tag, rname: R.name, col: R.col, rank: u.r, title: u.title, desc: u.desc, lv: lv + 1, max: u.max, onClick };
}
