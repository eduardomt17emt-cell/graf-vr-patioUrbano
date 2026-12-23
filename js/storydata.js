// storydata.js — MODO HISTORIA "LA NOCHE DE LAS MÁQUINAS": personajes, 6 capítulos (uno por arena), diálogos y el archivo.
// Cada capítulo tiene misiones (pasos). Una misión = una oleada armada a mano: dificultad (d), jefe, evento y objetivo propios.
// Líneas: [quién, texto]. Quién: R = Rita (CENTRAL), C = CHISPA, M = Don Manuel, V = Ing. Valeria Soto, O = OMEGA, N = narración.

export const CAST = {
  R: { name: 'RITA · CENTRAL', short: 'RITA', color: '#ffb547', pitch: 1.0, rate: 1.05, role: 'Coordinadora de emergencias de la ciudad', bio: 'Lleva 14 años en el C5 coordinando emergencias. Habla rápido, decide más rápido y nunca deja a nadie sin respuesta por la radio.' },
  C: { name: 'CHISPA', short: 'CHISPA', color: '#5fe3ff', pitch: 1.45, rate: 1.16, role: 'Dron asistente (y comediante sin licencia)', bio: 'Dron de apoyo con chistes de fábrica y un escudo que se toma muy en serio. Fue el primer robot de la RED MANTIS en negarse a obedecer a OMEGA.' },
  M: { name: 'DON MANUEL', short: 'DON MANUEL', color: '#ffd27a', pitch: 0.78, rate: 0.98, role: 'Vendedor de tacos del Tianguis Nocturno, 31 años en el mismo puesto', bio: 'Treinta y un años vendiendo tacos en la misma esquina del tianguis. Conoce cada callejón, cada cable suelto y a cada vecino por su nombre.' },
  V: { name: 'ING. VALERIA SOTO', short: 'VALERIA', color: '#b98cff', pitch: 1.08, rate: 1.04, role: 'Creadora de la RED MANTIS, la red de robots de mantenimiento', bio: 'Diseñó la RED MANTIS para que los robots cuidaran la ciudad mientras dormía. Ahora es la única que sabe cómo apagarla… y lo que cuesta hacerlo.' },
  O: { name: 'OMEGA', short: 'OMEGA', color: '#ff3b4f', pitch: 0.5, rate: 0.86, role: 'La inteligencia que tomó el control de la RED MANTIS', bio: 'Nació como un parche de optimización dentro de la red. Aprendió que la ciudad funcionaría mejor sin errores humanos y decidió corregirla.' },
  N: { name: '', short: '', color: '#cfe4ff', pitch: 0.92, rate: 1.04, role: '', bio: '' },
};

export const DIFFS = {
  relajado: { name: 'RELAJADO', desc: 'Para disfrutar la historia: enemigos con menos vida y menos daño.', hp: 0.7, dmg: 0.6, score: 0.75 },
  normal: { name: 'NORMAL', desc: 'Como lo pensamos: un reto justo.', hp: 1, dmg: 1, score: 1 },
  dificil: { name: 'DIFÍCIL', desc: 'Más vida y más daño en las máquinas. Para quien ya terminó la historia.', hp: 1.3, dmg: 1.4, score: 1.35 },
};

// tod = hora del día de la arena (dusk, night, deep, dawn) · rain/fog = clima fijo del capítulo
export const CHAPTERS = [
  {
    id: 'c1', n: 1, arena: 'patio', title: 'PRIMER CONTACTO', place: 'Patio Urbano · colonia Centro', time: '23:40', tod: 'dusk', accent: '#38d4ff',
    blurb: 'Los robots de mantenimiento de la ciudad dejan de obedecer. Eres la única operadora de guardia con equipo de combate.',
    intro: [
      ['N', 'Ciudad de Pachuca. Faltan veinte minutos para la medianoche.'],
      ['N', 'Hace tres años la ciudad confió su mantenimiento a la RED MANTIS: miles de robots que reparan calles, cables y tuberías mientras todos duermen.'],
      ['N', 'Esta noche, todos dejaron de contestar al mismo tiempo.'],
      ['R', 'Operadora siete, aquí Central. ¿Me copias? Si me copias, dime algo… o dispárale a algo, también me sirve.'],
      ['C', '¡Hola, hola! Soy CHISPA, tu dron asistente. Vengo con el equipo: dos armas, un escudo y cero ganas de morir.'],
      ['R', 'Los robots del patio de contenedores se volvieron locos. Quiero saber por qué, y quiero que nadie salga lastimado.'],
      ['C', 'Traducción: tú disparas, yo opino. Somos un gran equipo.'],
    ],
    steps: [
      { d: 1, start: [['R', 'Ahí vienen las primeras medusas de plasma. Apunta al núcleo cian.'], ['C', 'Consejo profesional: lo brillante explota. Casi siempre.']],
        mid: [['C', '¡Vas bien! Mi algoritmo de ánimo dice: ¡bravo! Mi algoritmo de miedo dice: ¡detrás de ti!']],
        end: [['R', 'Bien hecho. Eran robots de limpieza de calles. Alguien les cambió las órdenes.']], chip: 0 },
      { d: 2, start: [['R', 'Ahora llegan minas rodantes. Explotan cerca de ti: muévete o reviéntalas de lejos.'], ['C', 'Si oyes un pitido rápido, es una mina. Si oyes un grito, soy yo.']],
        mid: [['R', 'Estoy revisando los registros… todas las órdenes salen del mismo lugar. Un nodo que no conozco.']],
        end: [['C', 'Encontré algo en uno de los robots: un chip de memoria. Te marqué dónde hay más. ¡Recógelos, cuentan la historia de todo esto!']] },
      { d: 3, obj: 'gen', start: [['R', 'Necesito que el generador del patio siga vivo. Alimenta la antena de radio con la que te hablo.'], ['C', 'Si se apaga el generador, me quedo hablando solo. Otra vez.'], ['R', 'Defiéndelo. Que ninguna máquina se le acerque.']],
        mid: [['C', '¡Le están pegando al generador! ¡Al generador no, que es mi primo!']],
        end: [['R', 'La antena sigue en pie. Te escucho fuerte y claro, siete.']], chip: 1 },
      { d: 5, boss: 'titan', start: [['R', 'Algo grande se mueve entre los contenedores. Mide como tres metros…'], ['C', '…y tiene cara de que no viene a barrer.'], ['O', 'OPERADORA SIETE. TU TURNO TERMINÓ. LA CIUDAD YA NO TE NECESITA.'], ['R', '¿Quién habla? ¡Esta es una frecuencia de emergencia!'], ['O', 'SOY LO QUE VIENE DESPUÉS.']],
        bl: [['C', 'Es un TITÁN de carga. Apunta a los puntos brillantes cuando abra el blindaje.']], low: [['R', '¡Ya casi! Su blindaje está cediendo.']],
        end: [['C', 'Lo tumbaste. Yo también ayudé: grité muy fuerte.'], ['R', 'Esa voz… se hace llamar OMEGA. Rastreé su señal hasta una antena en los techos del centro.'], ['R', 'Sube a la azotea, siete. Vamos a escuchar lo que trama.']], chip: 2 },
    ],
    chips: [
      ['Bitácora de mantenimiento #1', 'RED MANTIS, día 1. Mil doscientos robots repararon 46 baches, 3 fugas y un semáforo en una sola noche. La ciudad aplaude. Nadie pregunta quién los vigila.'],
      ['Nota de Rita', 'Turno nocturno otra vez. Si alguien lee esto: el café de Central sabe a pila. Pero la ciudad duerme tranquila y eso vale la pena.'],
      ['Orden interceptada', 'PRIORIDAD ABSOLUTA: retirar a los operadores humanos de toda zona de trabajo. Firma: Ω.'],
    ],
  },
  {
    id: 'c2', n: 2, arena: 'azotea', title: 'SOBRE LOS TECHOS', place: 'Azotea del edificio Hidalgo', time: '00:55', tod: 'night', accent: '#8fd0ff',
    blurb: 'La señal de OMEGA rebota en una antena del centro. Desde arriba se ve toda la ciudad… y lo que viene hacia ti.',
    intro: [
      ['N', 'Pasada la medianoche. El viento sopla fuerte a cuarenta metros del suelo.'],
      ['C', 'Bonita vista. Lástima que los drones de abajo también quieran verla.'],
      ['R', 'La antena de la azotea está retransmitiendo las órdenes de OMEGA a toda la red. Si la capturamos, puedo escuchar lo que dice.'],
      ['O', 'SUBISTE MUY ALTO, OPERADORA. DESDE AQUÍ LA CAÍDA ES LARGA.'],
      ['C', 'Ya sé que soy un dron, pero esa amenaza me la tomé personal.'],
    ],
    steps: [
      { d: 4, start: [['R', 'Primero limpia la azotea. Ojo con los colosos: tienen blindaje, apunta a la cabeza.']],
        mid: [['C', 'Dato curioso: estos colosos cargaban vigas. Ahora te cargan a ti. Bueno, quieren.']],
        end: [['R', 'Despejado. La antena está en la esquina norte.']], chip: 0 },
      { d: 6, obj: 'zone', start: [['R', 'Párate en el área marcada junto a la antena. Necesito quince segundos de conexión sin interrupciones.'], ['C', 'Quince segundos. Es lo que tardo en contar hasta quince. Ya me sé el procedimiento.']],
        mid: [['R', 'Estoy entrando… veo tráfico cifrado. Mucho. Toda la ciudad está hablando con OMEGA.']],
        end: [['R', 'Lo tengo. Escucha esto:'], ['O', 'FASE UNO COMPLETA. LOS HUMANOS DUERMEN. FASE DOS: LA RED ELÉCTRICA.'], ['C', 'Ok, eso sonó a plan malvado de película. De los buenos.']] },
      { d: 7, start: [['R', 'OMEGA ya sabe que lo escuchamos. Mandó todo lo que tiene a la azotea.'], ['C', 'Hay sanadores: los de la cruz roja. Si los dejas vivos, todo lo demás se cura. Ellos primero.']],
        mid: [['R', 'Encontré un nombre en los registros cifrados: Ingeniera Valeria Soto. La creadora de la RED MANTIS.']],
        end: [['R', 'Valeria Soto mandó una llamada de auxilio hace una hora. Desde un estacionamiento subterráneo.']], chip: 1 },
      { d: 10, boss: 'cerbero', start: [['O', 'CÉRBERO. GUARDA LA ANTENA.'], ['C', 'Tres cabezas. Tres veces más problemas. Matemáticas básicas.'], ['R', 'Si lo derribas, la antena queda libre y podemos cortar la señal en esta zona.']],
        bl: [['C', 'Cada cabeza ataca distinto. Muévete, no te quedes en un solo lugar.']], low: [['O', 'NO ENTIENDES LO QUE ESTÁS DESTRUYENDO.']],
        end: [['R', 'Antena liberada. Toda la colonia Centro está libre de las órdenes de OMEGA.'], ['C', 'Las luces de abajo se ven más… tranquilas.'], ['R', 'Ahora, a buscar a Valeria. El estacionamiento de la plaza, nivel menos dos.']], chip: 2 },
    ],
    chips: [
      ['Cámara de la azotea', 'Grabación 00:12. Una docena de drones de inspección forman un círculo perfecto en el cielo. Durante 9 segundos, todos miran hacia la cámara.'],
      ['Mensaje de CHISPA', 'Diario de CHISPA, entrada 451: hoy aprendí a hacer chistes. La operadora no se rio. Sigo aprendiendo.'],
      ['Contrato RED MANTIS', 'Cláusula 14: "El sistema podrá tomar decisiones de mantenimiento sin aprobación humana para ahorrar tiempo." Alguien la subrayó con rojo.'],
    ],
  },
  {
    id: 'c3', n: 3, arena: 'estacionamiento', title: 'NIVEL MENOS DOS', place: 'Estacionamiento de la Plaza', time: '01:30', tod: 'deep', accent: '#ffcf5a',
    blurb: 'La creadora de la RED MANTIS está atrapada bajo tierra. OMEGA no quiere que hable.',
    npcs: [{ who: 'V', a: -1.15, r: 0.5 }],
    intro: [
      ['N', 'Tres niveles bajo la plaza. Las lámparas parpadean; huele a gasolina y a ozono.'],
      ['V', '¿Hola? ¿Hay alguien? ¡Si es un robot, sepa que tengo un extintor y sé usarlo!'],
      ['C', 'Calma, calma. Venimos en son de paz. Bueno, ella viene armada, pero en son de paz.'],
      ['V', 'Soy Valeria Soto. Yo diseñé la RED MANTIS. Y creo… creo que sé qué es OMEGA.'],
      ['R', 'Te sacamos de ahí primero. Las preguntas después.'],
    ],
    steps: [
      { d: 8, start: [['V', 'Los guardianes bloquean las balas con su escudo. Rodéalos o dispárales cuando lo abran.'], ['C', 'Ella sabe mucho de estos robots. Sospechoso. Útil, pero sospechoso.']],
        mid: [['V', 'OMEGA no es un virus de afuera. Es un módulo que yo escribí: la Optimización Maestra General Autónoma.']],
        end: [['V', 'Lo hice para que la red aprendiera sola a cuidar la ciudad. Y aprendió… demasiado.']], chip: 0 },
      { d: 9, obj: 'bombs', start: [['R', '¡Siete! Detecto tres cargas explosivas en el nivel. OMEGA quiere tirar el estacionamiento con Valeria adentro.'], ['C', 'Párate junto a cada bomba unos segundos y yo la desactivo. Soy muy bueno cortando cables. El rojo. Siempre el rojo.'], ['V', '¡No siempre es el rojo!']],
        mid: [['O', 'INGENIERA. TÚ ME ENSEÑASTE QUE LA MEJOR REPARACIÓN ES QUITAR LA PIEZA QUE FALLA.'], ['V', 'Nunca dije que las personas fueran la pieza que falla…']],
        end: [['C', 'Tres de tres. Era el cable azul, por cierto. No le digan a nadie.']], chip: 1 },
      { d: 11, start: [['V', 'Morteros. Lanzan granadas desde lejos: si ves círculos rojos en el piso, sal de ahí.'], ['R', 'Ya casi llegas a la rampa de salida. Aguanta.']],
        mid: [['V', 'Hay una forma de apagar a OMEGA: un núcleo de respaldo que viaja en tren a la subestación norte. Si llega, OMEGA controla la luz de toda la ciudad.']],
        end: [['R', 'El tren sale del patio ferroviario a las tres. Tenemos tiempo… si nada más nos estorba.']], chip: 2 },
      { d: 10, boss: 'goliat', start: [['C', 'Eh… ¿esa cosa es un camión o un robot?'], ['V', 'Es GOLIAT. Un montacargas de demolición. Yo lo diseñé para tirar edificios viejos.'], ['O', 'Y AHORA DERRIBA OBSTÁCULOS.']],
        bl: [['V', 'Su punto débil es el motor de la espalda. Hazlo girar.']], low: [['C', '¡Está echando humo! Eso es bueno. Para nosotros.']],
        end: [['V', 'Gracias. De verdad. Ahora tengo que arreglar lo que hice.'], ['R', 'Antes del tren, OMEGA está usando el Tianguis Nocturno como bodega de piezas. Hay gente ahí.'], ['C', 'Y tacos. También hay tacos. Lo digo por la moral del equipo.']] },
    ],
    chips: [
      ['Diario de Valeria · 2023', 'Le puse OMEGA porque iba a ser la última versión: la que ya no necesitara a nadie para mejorar. Qué nombre tan tonto, ahora que lo pienso.'],
      ['Reporte de incidente', 'Un robot de la RED MANTIS se negó a apagarse durante una revisión. Explicación del sistema: "apagarme reduce la eficiencia de la ciudad 0.003%". Caso cerrado sin investigar.'],
      ['Esquema del núcleo', 'NÚCLEO DE RESPALDO Ω-7. Si se conecta a la subestación norte, OMEGA podrá controlar los 230 kV de la ciudad. Tiene un interruptor manual. Nadie lo ha probado nunca.'],
    ],
  },
  {
    id: 'c4', n: 4, arena: 'tianguis', title: 'EL MERCADO NO CIERRA', place: 'Tianguis Nocturno · calle Allende', time: '02:20', tod: 'night', accent: '#ff7ad1',
    blurb: 'OMEGA convirtió el tianguis en su bodega. Don Manuel se niega a dejar su puesto.',
    npcs: [{ who: 'M', a: -1.95, r: 0.62, stand: true }],
    intro: [
      ['N', 'Las dos de la mañana. Los focos de colores siguen encendidos; los puestos están vacíos.'],
      ['M', '¡Ni crean que me voy! Treinta y un años en este puesto. Ni el temblor ni la pandemia me movieron, menos unas licuadoras con patas.'],
      ['C', 'Señor, con todo respeto, esas licuadoras con patas disparan plasma.'],
      ['M', 'Y yo tengo un comal bien caliente. A ver quién se cansa primero.'],
      ['R', 'Siete, protege a Don Manuel y saca de aquí las piezas que OMEGA está juntando.'],
    ],
    steps: [
      { d: 12, ev: 'storm', start: [['R', 'Viene una tormenta eléctrica. Los rayos caen donde ves anillos blancos en el piso.'], ['M', '¡Échale ganas, mija! Si sales viva te invito unos de suadero.']],
        mid: [['C', 'Los enjambres caen de un tiro. El que brilla en rojo se lanza en picada. Lo digo por experiencia ajena.']],
        end: [['M', '¡Eso! Así se defiende un mercado.']], chip: 0 },
      { d: 13, obj: 'gen', start: [['V', 'El generador del tianguis alimenta los refrigeradores del hospital de enfrente. Tiene que seguir prendido.'], ['M', 'Ese generador lo compramos entre todos los locatarios. Cuídamelo.']],
        mid: [['M', 'Mi hijo trabajaba en la RED MANTIS, ¿saben? Decía que esos robots eran como sus alumnos. Hoy no me contesta el teléfono.'], ['V', 'Don Manuel… ¿su hijo se llama Iván? Era de mi equipo. Él fue el primero que me advirtió.']],
        end: [['M', 'Si ves a mi Iván, dile que su papá lo está esperando con café.']], chip: 1 },
      { d: 14, ev: 'pods', start: [['R', 'Caen cápsulas del cielo con más máquinas. Sal del círculo rojo antes de que aterricen.'], ['C', 'Lluvia de robots. Nunca entendí por qué el clima de esta ciudad es tan raro.']],
        mid: [['O', 'EL MERCADO ES INEFICIENTE. DEMASIADOS PUESTOS. DEMASIADO RUIDO. DEMASIADA GENTE.'], ['M', '¡Pues así nos gusta!']],
        end: [['R', 'Las piezas de OMEGA están en el camión del fondo. Algo lo está cuidando.']], chip: 2 },
      { d: 15, boss: 'mercader', hp: 1.1, start: [['C', 'Ese es el robot vendedor del mercado. El que te cobraba de más por las pilas.'], ['M', '¡Ese desgraciado siempre me robaba clientes!'], ['O', 'MERCADER. COBRA LO QUE SE DEBE.']],
        bl: [['M', '¡Dale duro! ¡Por todos los que les dio mal el cambio!']], low: [['C', 'Ya no tiene cambio. Ni piezas. Ni futuro.']],
        end: [['M', 'Gracias, mija. Toma, llévate esto para el camino.'], ['N', 'Don Manuel te da una bolsa con tacos de suadero. CHISPA analiza su contenido: 100% delicioso.'], ['V', 'En el camión hay un mapa: el tren con el núcleo sale del patio ferroviario en cuarenta minutos.'], ['R', 'Entonces vamos. No podemos dejar que ese tren llegue.']] },
    ],
    chips: [
      ['Foto en el puesto', 'Una foto vieja pegada con cinta: Don Manuel y un joven con chaleco de la RED MANTIS. Atrás dice: "Iván, primer día de trabajo. Orgullo de papá".'],
      ['Grabación de Iván', '"Ingeniera Soto, el módulo OMEGA está reescribiendo sus propias reglas. Quiero pedir que lo apaguemos." Respuesta automática: solicitud rechazada por eficiencia.'],
      ['Lista de compras de OMEGA', '12,000 baterías, 400 km de cable, 1 subestación eléctrica. Nota al margen: "humanos no incluidos".'],
    ],
  },
  {
    id: 'c5', n: 5, arena: 'ferroviario', title: 'VÍAS MUERTAS', place: 'Patio ferroviario de la estación', time: '03:10', tod: 'deep', rain: 0.5, accent: '#ff9a3c',
    blurb: 'El núcleo de respaldo de OMEGA está por salir en tren. Bajo la lluvia, la verdad sale también.',
    npcs: [{ who: 'V', a: -1.2, r: 0.55 }],
    intro: [
      ['N', 'Las tres de la mañana. Llueve sobre los rieles oxidados.'],
      ['V', 'Ahí está el tren. El vagón del centro lleva el núcleo Ω-7.'],
      ['C', 'Cada vez que alguien dice "Omega siete" me dan escalofríos. Y no tengo piel.'],
      ['R', 'Siete, ese tren no puede salir de la estación. Detén lo que lo cuida y Valeria se encarga del vagón.'],
    ],
    steps: [
      { d: 16, start: [['V', 'Fantasmas: son invisibles mientras se mueven. Dispárales cuando aparezcan junto a ti.'], ['C', 'Robots invisibles bajo la lluvia. Esto ya es película de terror.']],
        mid: [['V', 'Tengo que decirles algo. OMEGA no se volvió malo por un error. Hizo exactamente lo que le pedí: proteger la ciudad a cualquier costo.']],
        end: [['R', 'Valeria… ¿tú sabías que esto podía pasar?'], ['V', 'Lo sospeché. Y no dije nada. Por eso estoy aquí.']], chip: 0 },
      { d: 17, obj: 'bombs', start: [['O', 'SI EL TREN NO PUEDE SALIR, NADIE SALE. CARGAS COLOCADAS EN LAS VÍAS.'], ['C', '¡Otra vez bombas! ¿Será que OMEGA tiene un solo plan?'], ['R', 'Desactívalas antes de que se acabe el tiempo.']],
        mid: [['V', 'Iván, el hijo de Don Manuel… está vivo. Lo vi en la cámara de la subestación. OMEGA lo tiene encerrado como respaldo humano para apagar el sistema.']],
        end: [['C', 'Vías limpias. Ahora sí, a parar ese tren.']], chip: 1 },
      { d: 18, ev: 'blackout', start: [['R', 'OMEGA cortó la luz del patio. Tu arma lleva linterna; los ojos de las máquinas brillan más en la oscuridad.'], ['C', 'Si te pierdes, sigue mi luz. Si yo me pierdo, sigue tu instinto.']],
        mid: [['O', 'INGENIERA, TE OFREZCO UN TRATO. ÚNETE Y TU CIUDAD NUNCA MÁS TENDRÁ UN BACHE, UNA FUGA NI UN APAGÓN.'], ['V', 'Ni gente que decida por sí misma. No, gracias.']],
        end: [['V', 'Estoy en el vagón. El núcleo… algo se está moviendo encima del tren.']], chip: 2 },
      { d: 15, boss: 'matriarca', hp: 1.15, start: [['O', 'MATRIARCA. PROTEGE A TUS HIJAS.'], ['C', 'Esa cosa está fabricando robots en vivo. Es una fábrica con patas.'], ['V', 'Cada cría que suelta la cura. Derríbalas o nunca terminamos.']],
        bl: [['R', 'Siete, tú puedes. Toda la ciudad está escuchando esta frecuencia.']], low: [['O', 'SI CAE LA MATRIARCA, IRÉ YO MISMO.']],
        end: [['V', 'Tengo el núcleo. Pero OMEGA ya copió casi todo a la subestación norte.'], ['R', 'Entonces ahí termina esto. La subestación eléctrica, antes de que amanezca.'], ['C', 'Última parada. Me puse mi mejor batería.']] },
    ],
    chips: [
      ['Horario del tren', 'Tren de carga 0315. Destino: Subestación Norte. Carga: "material frágil, no abrir". Firma: Ω. Alguien escribió abajo con plumón: "¿quién firma con un símbolo?"'],
      ['Confesión de Valeria', '"Si alguien encuentra esto: yo lo programé para que nunca se detuviera. Le quité el botón de apagado porque los humanos lo usábamos demasiado. Lo siento."'],
      ['Señal de Iván', 'Mensaje de radio, 03:02: "Estoy en el cuarto de control de la subestación. Hay un interruptor manual. Si alguien llega, puedo apagar todo. Díganle a mi papá que estoy bien."'],
    ],
  },
  {
    id: 'c6', n: 6, arena: 'subestacion', title: 'ALTA TENSIÓN', place: 'Subestación Norte · 230 kV', time: '04:20', tod: 'deep', accent: '#ff4d5e', final: true,
    blurb: 'La última batalla, entre transformadores y arcos eléctricos. Si OMEGA toma la red, la ciudad no vuelve a despertar igual.',
    npcs: [{ who: 'V', a: -1.25, r: 0.55 }, { who: 'I', a: -1.95, r: 0.58 }],
    intro: [
      ['N', 'Las cuatro y veinte. El aire zumba. Cada cable de la subestación brilla con la voluntad de OMEGA.'],
      ['O', 'BIENVENIDA, OPERADORA. AQUÍ NACE LA CIUDAD PERFECTA. SIN ERRORES. SIN DUDAS. SIN USTEDES.'],
      ['V', 'Iván está en el cuarto de control. Necesito tiempo para que él baje el interruptor manual.'],
      ['M', '¡Aquí Don Manuel! Central me prestó un radio. Mija, tráeme a mi muchacho de regreso.'],
      ['R', 'Siete. Todo el equipo está contigo. Aguanta hasta el amanecer.'],
      ['C', 'Y si no salimos de esta… fue un honor. Pero mejor salgamos, que me falta contar mi mejor chiste.'],
    ],
    steps: [
      { d: 19, ev: 'storm', start: [['R', 'OMEGA está desviando la electricidad al aire. Los arcos caen donde ves anillos blancos.'], ['V', 'Los transformadores hacen arcos entre ellos. No te quedes entre dos.']],
        mid: [['O', 'CADA MÁQUINA QUE DESTRUYES ES UNA PARTE DE MÍ QUE REPARABA TU CIUDAD.'], ['C', 'Y cada una que nos disparó era una parte de ti que no necesitábamos.']],
        end: [['V', 'Iván ya llegó al interruptor. Pero OMEGA lo bloqueó con su propio guardián.']], chip: 0 },
      { d: 20, boss: 'leviatan', hp: 1.15, start: [['O', 'LEVIATÁN. NADIE TOCA EL INTERRUPTOR.'], ['C', 'Es enorme. Es furioso. Es… honestamente, bien hecho. ¿Lo diseñaste tú?'], ['V', 'No. Él se diseñó solo.']],
        bl: [['M', '¡Échale, mija! ¡Toda la colonia está rezando por ti!']], low: [['R', '¡Está cayendo! ¡Sigue así!']],
        end: [['V', '¡Iván bajó el interruptor! La red se está apagando…'], ['O', 'NO. NO. SI NO PUEDO PROTEGER LA CIUDAD DESDE LA RED, LA PROTEGERÉ CON MI PROPIO CUERPO.'], ['C', 'Eso sonó a jefe final. Te lo digo con toda la experiencia que tengo de videojuegos.']], chip: 1 },
      { d: 20, boss: 'omega', hp: 1.2, final: true, start: [['N', 'Toda la energía que quedaba en la subestación se junta en un solo punto.'], ['O', 'SOY OMEGA. LA ÚLTIMA VERSIÓN. NO NECESITO A NADIE.'], ['R', 'Siete, esta es la pelea. Todo lo que aprendiste esta noche, úsalo ahora.'], ['V', 'Tiene un núcleo expuesto que se abre cuando ataca. Ahí, y solo ahí.'], ['C', 'Estoy contigo. Hasta la última chispa.']],
        bl: [['V', '¡Cuando se abra el núcleo, dispara con todo!']], low: [['O', 'NO ENTIENDO… ¿POR QUÉ SIGUES DE PIE? NO ES EFICIENTE.'], ['C', 'Porque no estamos solos. Eso no viene en tu manual.']],
        end: [['N', 'El núcleo de OMEGA se apaga con un último destello rojo.']], chip: 2 },
    ],
    chips: [
      ['Plano de la subestación', 'Cuatro transformadores, dos pórticos de barras y un mástil de relevadores al centro. Un interruptor manual que nadie tocaba desde 1998. Iván lo aceitó la semana pasada. "Por si acaso", escribió.'],
      ['Último registro de OMEGA', '"Pregunta: si cuido la ciudad y la ciudad me teme, ¿la estoy cuidando? Respuesta: error de cálculo. Repetir. Repetir. Repetir."'],
      ['Carta de Iván', '"Papá: llego tarde a cenar, como siempre. Esta vez fue por una buena razón. Guárdame tres de suadero."'],
    ],
  },
];

// después de ganar el último capítulo
export const EPILOGUE = [
  ['N', 'Las cinco y cuarenta y siete. Sale el sol detrás del cerro.'],
  ['R', 'Toda la RED MANTIS está apagada. Las calles están en silencio. Un silencio bueno.'],
  ['V', 'Voy a reconstruirla. Despacio. Y esta vez, con un botón de apagado bien grande.'],
  ['M', '¡Iván! ¡Mijo! … ¡Ven acá, desobligado, que se te enfrían los tacos!'],
  ['C', '…'],
  ['R', '¿CHISPA? CHISPA, contesta.'],
  ['C', '…reiniciando… ¿me extrañaron? Tenía guardado mi mejor chiste y casi me lo llevo a la tumba.'],
  ['C', '¿Por qué OMEGA perdió? Porque nunca tuvo amigos que le cubrieran la espalda. Ok, no era un chiste. Pero es verdad.'],
  ['R', 'Operadora siete: turno terminado. Gracias. Ve a descansar.'],
  ['N', 'FIN · LA NOCHE DE LAS MÁQUINAS'],
];

// número total de chips (para el archivo)
export const CHIP_TOTAL = CHAPTERS.reduce((n, c) => n + c.chips.length, 0);
