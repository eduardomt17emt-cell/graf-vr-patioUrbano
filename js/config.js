// config.js — parámetros de ajuste del juego (todo en un solo lugar)
export const CFG = {
  // Escenario
  ARENA_R: 52.0,            // radio del cilindro invisible que limita al jugador (m)
  WALL_R: 53.4,             // radio del muro visible del patio
  PLAYER_R: 0.32,
  EYE_H: 1.65,              // altura de ojos en modo PC
  START: [0, 8.0],          // (x, z) de inicio del jugador
  START_YAW: 0,             // mira hacia el norte (-Z)

  // Jugador
  HP_MAX: 100,
  SHIELD_MAX: 0,
  WALK: 3.7,                // m/s
  SPRINT: 6.0,
  DASH_DIST: 5.0,
  DASH_CD: 1.4,
  SNAP_DEG: 30,             // giro por pasos en VR
  SMOOTH_TURN_DEG: 120,     // grados/seg a tope de joystick (giro suave, el predeterminado en VR)

  // Armas
  BULLET_SPEED: 95,         // m/s: velocidad de las balas de plasma (se ven volar)
  FIRE_RATE: 0.13,          // s entre disparos de una misma pistola
  DMG: 18,
  RANGE: 90,
  HEAT_PER_SHOT: 7.5,
  HEAT_COOL: 24,            // unidades/s
  HEAT_LOCK: 1.15,          // s de bloqueo al sobrecalentar

  // VR: ajuste fino del agarre de la pistola respecto al rayo del control (m)
  VR_GUN_OFFSET: [0.0, -0.035, 0.085],
  VR_GUN_TILT: -0.12,       // rad (inclinación hacia abajo)

  // Rendimiento
  VR_SCALE: 1.0,            // framebufferScaleFactor en el Quest 3
  VR_FOVEATION: 1.0,
  MAX_ENEMIES: 26,
};

// Posición de las 6 puertas de aparición (ángulo desde el norte, radio)
export const GATES = [
  { a: 0,    r: 49.6 },
  { a: -68,  r: 49.6 },
  { a: 68,   r: 49.6 },
  { a: -138, r: 49.6 },
  { a: 138,  r: 49.6 },
  { a: 180,  r: 49.6 },
];
