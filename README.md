# PATIO URBANO VR · Asalto Nocturno

Juego de oleadas en **realidad virtual (WebXR)** para **Meta Quest 3** (también se juega en PC con teclado y ratón).
Actividad **3.7 – Desarrollo de escenarios VR con Meta Quest 3** · Graficación · Ingeniería en Sistemas Computacionales · Instituto Tecnológico de Pachuca (TecNM).
Docente: M.T.I. Luis Alejandro Santana Valadez.

## Equipo

| Integrante | No. de control |
|---|---|
| Martínez Trujillo Eduardo | 23200864 |
| Jiménez Oropeza Gamaliel | 23200855 |
| Chávez Tavera Avryl | 24200776 |

## ¿De qué trata?

La ciudad duerme bajo la luna y las máquinas entran al patio por seis compuertas. Con **dos pistolas de plasma** (una en cada mano) debes sobrevivir a **20 oleadas**, usar el entorno (agarrar y lanzar pelotas, cajas y barriles explosivos), esquivar, ralentizar el tiempo y derrotar a **4 jefes distintos**. Al ganar puedes seguir en **modo infinito**.

- **9 tipos de enemigos** que van apareciendo conforme avanzan las oleadas:

| Enemigo | Aparece | Qué hace / cómo vencerlo |
|---|---|---|
| **Medusa de plasma** | oleada 1 | Nada a impulsos con tentáculos de cinta y lanza un abanico de esferas; su núcleo cian es el punto débil |
| **Mina rodante** | 2 | Kamikaze: rueda hacia ti y explota; se la puede detonar a distancia |
| **Torreta** | 3 | Sale del suelo, gira hacia ti, marca un láser rojo y suelta ráfagas con sus cañones dobles; puntos débiles: lente y tambor de munición |
| **Coloso** | 4 | Robot pesado con armadura, embestida y golpe de puños; apunta a la cabeza o al núcleo azul |
| **Saltarín** | 6 | Depredador de cuatro patas: se agacha (brilla en rosa), salta sobre ti y genera una onda de choque |
| **Sanador** | 7 | Dron que cura a los demás con un rayo verde y huye de ti; derríbalo primero (cruz roja) |
| **Guardián** | 8 | Escudo frontal que bloquea balas; se abre para lanzar esferas: dispara entonces, por la espalda o con barriles |
| **Francotirador** | 9 | Modelo con visor y trípode; su láser en capas (halo, cuerpo y núcleo) más un pilar de luz y una flecha en pantalla te dicen desde dónde te apunta; cuando el láser se fija, ¡muévete! |
| **Mortero** | 11 | Artillería lejana: lanza granadas en arco que marcan círculos rojos en el suelo |

- **4 jefes**, cada 5 oleadas, con modelo, puntos débiles y un repertorio de ataques que **cambia según baja su vida** (3 fases; al repetir el ciclo suben de nivel): **Titán** (oleada 5: núcleo orbital con escudos y engranes; ondas de energía con huecos, muro de rayos, pozo de gravedad, supernova, lluvia de rayos), **Goliat** (10: mecha con ametralladora, cañón, lanzallamas, misiles teledirigidos, morteros, pisotón, embestida y láser giratorio), **Matriarca** (15: ácido que deja charcos, redes pegajosas, salto, se entierra y emerge bajo ti, crías y frenesí final) y **Leviatán** (20: serpiente mecánica de cabeza articulada con picadas, misiles buscadores, tormenta de rayos, pasada rasante con fuego y placas con cañones).
- **Balas que se ven volar:** cada disparo es un proyectil de plasma real (95 m/s) con cabeza brillante y estela; con el *tiempo bala* se ven avanzar despacio. En VR cada pistola proyecta una mira láser tenue. Hay ayuda de puntería que adelanta el disparo hacia donde estará el enemigo.
- **Arena enorme:** patio circular de **104 m de diámetro** con seis compuertas, cancha, edificios, coches, contenedores, árboles y charcos. El radar de la muñeca (y del HUD) cubre 48 m.
- **39 mejoras con rareza** (común, rara, épica y legendaria): tras cada oleada eliges **1 de 4 cartas** y tienes relanzamientos (+1 tras cada jefe). Hay mejoras de armas (perforante, explosiva, incendiaria, arco voltaico, cañón múltiple…), defensa (escudo, regeneración, vampirismo, armadura reactiva, *Segundo aliento* que te revive una vez), movimiento (esquiva eléctrica), tiempo (concentración), física (granada improvisada) y habilidades automáticas (**dron de combate**, **campo de plasma**, **rayo orbital**).
- **Continuar donde caíste:** si mueres en la oleada N puedes **retomar desde el inicio de la oleada N** (con tus mejoras y tu puntaje de ese momento) o **empezar desde cero**.
- **Efectos:** explosiones con onda de choque en el piso y escombros, columnas de luz cuando aparece un enemigo, rayos de los jefes y cámara lenta cuando cae un jefe.
- Puntaje con combos, rango final (D–S) y récord local guardado en el navegador.

## Controles

**Meta Quest 3**

| Control | Acción |
|---|---|
| Gatillo (cada mano) | Disparar esa pistola |
| Botón de agarre (grip) | Jalar, agarrar y lanzar objetos |
| Palanca izquierda | Moverse |
| Palanca derecha | Girar (por pasos o suave, ajustable en el menú) |
| A | Esquivar (impulso) |
| B | Tiempo bala |
| X | Ventilar pistolas (enfriar) |
| Y | Pausa / menú (se apunta con el láser y se elige con el gatillo) |

**PC**

| Tecla / ratón | Acción |
|---|---|
| `W A S D` + ratón | Moverse y mirar (`Shift` para correr) |
| Clic izquierdo | Disparar (alterna las dos pistolas) |
| Clic derecho o `E` | Agarrar / lanzar objetos |
| `Espacio` · `Q` · `R` | Esquivar · tiempo bala · ventilar |
| `1` `2` `3` `4` | Elegir una carta de mejora (también con el ratón) |
| `P` o `Esc` · `M` | Pausa · silenciar |

## Cómo ejecutarlo

Es una página estática: **no necesita instalar nada** (Three.js y cannon-es vienen en `assets/libs`).
Se debe abrir desde un servidor web (no con doble clic en el archivo):

- **VS Code:** extensión *Live Server* → clic derecho en `index.html` → *Open with Live Server*.
- **Terminal:** `python3 -m http.server 8080` dentro de esta carpeta y abrir `http://localhost:8080`.

**En el Meta Quest 3:** abrir en el navegador del visor la dirección pública (GitHub Pages, que usa HTTPS) y pulsar **ENTRAR EN VR**. WebXR exige HTTPS o `localhost`.

## Estructura (estructura `assets` del repositorio de ejemplo)

```
graf-vr-patioUrbano/
├── index.html        portada (título, instrucciones, integrantes) + HUD + menús
├── style.css         estilos de la portada, HUD y menús
├── main.js           arranque: renderer WebXR, mundo, juego y botones de la portada
├── js/               módulos del juego
│   ├── config.js     parámetros (arena, velocidades, daño, compuertas…)
│   ├── world.js      escenario: piso, edificios, farolas, mobiliario, límite invisible, aros
│   ├── sky.js        techo: cielo nocturno con estrellas y luna (esfera con shader)
│   ├── physics.js    física con cannon-es: objetos, plataformas móviles, agarrar/lanzar, explosiones
│   ├── player.js     jugador, movimiento, esquiva, tiempo bala
│   ├── input.js      teclado/ratón y los 2 controles de mando de VR (hápticos incluidos)
│   ├── weapons.js    dos pistolas con calor y ventilación (mira láser en VR)
│   ├── bolts.js      balas de plasma en vuelo: movimiento, choques, ayuda de puntería
│   ├── streaks.js    estelas luminosas (balas, rayos, tentáculos): una sola llamada de dibujo
│   ├── enemybase.js  base de los enemigos: geometría fusionada por paleta, esferas de impacto, movimiento con rodeo de obstáculos
│   ├── enemies.js    medusas, minas, colosos y torretas + administrador (aparición, daño, muertes)
│   ├── enemies2.js   saltarín, guardián, francotirador, sanador y mortero
│   ├── bosses.js     jefes Titán, Goliat, Matriarca y Leviatán
│   ├── waves.js      director de oleadas (presupuesto por tipo, jefes cada 5, modo infinito)
│   ├── upgrades.js   39 mejoras con rareza, elección de cartas y relanzamientos
│   ├── abilities.js  habilidades automáticas: dron, campo de plasma, rayo orbital, segundo aliento…
│   ├── score.js · pickups.js   puntaje con combos y premios
│   ├── audio.js      efectos de sonido sintetizados + música (crossfade calma/combate)
│   ├── ui.js · vrui.js · hudutil.js    HUD de escritorio y panel/láser/muñeca en VR
│   └── fx.js · billboards.js · textures.js · util.js   partículas, ondas de choque, escombros, relámpagos
└── assets/
    ├── audio/        musica_calma.mp3 · musica_combate.mp3
    ├── hdr/          hora_azul_1k.hdr (iluminación y reflejos)
    ├── textures/     sky/ (cielo 360°) · ground/ (piso: color, normal, rugosidad)
    └── libs/         three.module.min.js (r170) + addons · cannon-es.js
```

Peso total aproximado: **9 MB**.

## Reglas de la actividad 3.7 → dónde están

| Regla | Implementación |
|---|---|
| Límites invisibles | Cilindro invisible de radio 52 m (`limite_invisible_cilindro`, brilla al acercarse) + colisión en `world.resolve()` |
| Piso con textura | Asfalto PBR (color + normal + rugosidad) con pintura de cancha y charcos |
| Techo con textura | `techo_cielo`: cielo nocturno (foto 360° de hora azul), estrellas y luna |
| Objetos fijos / aleatorios / en movimiento | Fijos: edificios, farolas, árboles, contenedores. Aleatorios: enemigos, premios, torretas, cartas de mejora. En movimiento: plataformas, medusas, balas de plasma, escudos y proyectiles de los jefes, drones, compuertas |
| Música de fondo | `musica_calma.mp3` (menú y descansos) y `musica_combate.mp3` (oleadas) |
| Efectos de sonido | Disparos, impactos, explosiones, premios, alertas, menús (sintetizados con WebAudio, sonido 3D) |
| Visión y 2 controles de mando | Visión estéreo WebXR (`immersive-vr`, piso local), locomoción por palanca, giro por pasos, una pistola por mano, agarre y lanzamiento, vibración |
| Portada web | Título, instrucciones e integrantes en `index.html` |
| Estructura `assets` y peso | Ver árbol anterior (≈ 9 MB) |

## Créditos

- [Three.js](https://threejs.org) r170 (MIT) y [cannon-es](https://github.com/pmndrs/cannon-es) (MIT).
- Cielo e iluminación: HDRI *Blue Hour* (Poly Haven, CC0), reutilizado de la práctica 3D del equipo (3.4 + 3.5).
- Textura de piso y música (`musica.mp3`, `Snow-Informer.mp3`): recursos de la práctica 3D del equipo.
- Modelos de enemigos, armas, edificios y objetos: geometría 3D propia creada con código.
