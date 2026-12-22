'use strict';
// Datos estáticos de la app. Fuentes: APP-EJ_Entrenamiento_v2, APP-EJ_Alimentacion_v2, APP-EJ_Juego_Progreso_v1.
// Marcas en los textos: [CP] criterio propio (no sale de una guía).

const INICIO = '2027-01-04'; // lunes, semana 1 de la temporada 1

// ---------- Ejercicios (Entrenamiento v2, sección 3) ----------
// medida: reps | tiempo | minutos. grupo: para la Biblioteca. patron: escalera de niveles (sección 6).
const EJERCICIOS = [
  { id: 'E01', nombre: 'Sentarse y pararse de una silla', musculo: 'Muslos, glúteos', medida: 'reps', grupo: 'piernas', patron: 'PIERNAS', para: 'Levantarte y estar de pie con más fuerza', como: 'Pies al ancho de caderas, baja en 3 s, toca la silla y sube.', error: 'Dejarse caer o meter las rodillas', facil: 'Silla más alta', dificil: 'Pausa de 2 s sin apoyarte; mochila al pecho' },
  { id: 'E02', nombre: 'Flexión inclinada', musculo: 'Pecho, hombros, tríceps', medida: 'reps', grupo: 'brazos', patron: 'EMPUJE', para: 'Empujar', como: 'Manos en mesa firme, cuerpo en línea, pecho hacia el borde.', error: 'Hundir la cadera', facil: 'Contra la pared', dificil: 'Apoyo más bajo' },
  { id: 'E03', nombre: 'Puente de glúteo', musculo: 'Glúteos', medida: 'reps', grupo: 'piernas', patron: 'PUENTE', para: 'Apoyo para la zona lumbar', como: 'Boca arriba, sube la cadera y aprieta 2 s.', error: 'Arquear la espalda', facil: 'Recorrido corto', dificil: 'A una pierna' },
  { id: 'E04', nombre: 'Remo con mochila', musculo: 'Espalda media', medida: 'reps', grupo: 'brazos', patron: 'TIRAR', para: 'Tirar y sostener la postura', como: 'Inclina el tronco, espalda recta, mochila al ombligo.', error: 'Encoger los hombros', facil: 'Menos libros', dificil: 'Más libros; pausa de 2 s arriba',
    pasos: ['Mochila con libros colgando al frente; pies al ancho de caderas, rodillas apenas dobladas.', 'Inclina el tronco desde la cadera, espalda recta, mirada al piso.', 'Lleva la mochila al ombligo juntando los omóplatos. Pausa de 1 s.', 'Baja en 2 o 3 s.'], ojo: 'No encojas los hombros. Si molesta la espalda, apoya una mano en la mesa y rema con un solo brazo.' },
  { id: 'E05', nombre: 'Bird-dog', musculo: 'Tronco', medida: 'reps', porLado: true, grupo: 'abdomen', patron: 'BIRDDOG', para: 'Estabilidad', como: 'En cuatro apoyos, brazo y pierna contrarios, 2 s.', error: 'Girar la cadera', facil: 'Solo piernas', dificil: 'Pausa de 5 s' },
  { id: 'E06', nombre: 'Plancha con rodillas', musculo: 'Abdomen', medida: 'tiempo', seg: 30, grupo: 'abdomen', patron: 'PLANCHA', para: 'Sostener el tronco', como: 'Codos bajo los hombros, línea de hombros a rodillas. 20 a 40 s.', error: 'Hundir o levantar la cadera', facil: 'Manos en una mesa', dificil: 'Plancha completa' },
  { id: 'E07', nombre: 'Bisagra de cadera con mochila', musculo: 'Parte posterior del muslo, glúteos', medida: 'reps', grupo: 'piernas', patron: 'CADERA', para: 'Agacharte usando la cadera', como: 'Cadera atrás, espalda recta, rodillas apenas flexionadas.', error: 'Redondear la espalda', facil: 'Sin mochila', dificil: 'Más libros; bajar en 3 s',
    pasos: ['De pie, mochila contra el pecho o frente a los muslos; rodillas apenas dobladas y quietas.', 'Lleva la cadera hacia atrás; el tronco baja con la espalda recta.', 'Para al sentir tensión atrás del muslo.', 'Aprieta los glúteos y sube.'], ojo: 'No es una sentadilla: las rodillas casi no se mueven. Truco: párate a un paso de una pared y tócala con el glúteo.' },
  { id: 'E08', nombre: 'Elevación lateral de pierna', musculo: 'Cadera', medida: 'reps', porLado: true, grupo: 'piernas', patron: 'LATERAL', para: 'Apoyo para la rodilla', como: 'De lado, sube la pierna de arriba.', error: 'Girar la cadera hacia atrás', facil: 'Menos altura', dificil: 'Pausa de 3 s arriba' },
  { id: 'E09', nombre: 'Dead bug', musculo: 'Abdomen', medida: 'reps', porLado: true, grupo: 'abdomen', patron: 'DEADBUG', para: 'Abdomen con la espalda apoyada', como: 'Boca arriba, baja brazo y pierna contrarios.', error: 'Separar la zona lumbar del piso', facil: 'Solo brazos', dificil: 'Bajar en 3 s' },
  { id: 'E10', nombre: 'Elevación de pantorrillas', musculo: 'Pantorrillas', medida: 'reps', grupo: 'piernas', patron: 'PANTORRILLAS', para: 'Tolerar estar de pie', como: 'Apoyado en la pared, sube y baja lento.', error: 'Rebotar', facil: 'Menos repeticiones', dificil: 'A una pierna',
    pasos: ['Frente a la pared, manos apoyadas, pies paralelos.', 'Sube sobre las puntas en 2 s. Pausa de 1 s.', 'Baja en 2 o 3 s.'], ojo: 'No rebotes abajo.' },
  { id: 'E11', nombre: 'Gato-camello', musculo: 'Columna', medida: 'reps', grupo: 'movilidad', para: 'Movilidad', como: 'En cuatro apoyos, redondea y arquea lento.', error: 'Forzar el final', facil: 'Recorrido corto', dificil: 'Más lento' },
  { id: 'E12', nombre: 'Rotación de lado', musculo: 'Espalda media', medida: 'reps', porLado: true, grupo: 'movilidad', para: 'Movilidad de la espalda media', como: 'De lado, rodillas juntas, abre el brazo de arriba.', error: 'Separar las rodillas', facil: 'Recorrido corto', dificil: 'Pausa de 3 s abierto',
    pasos: ['De lado, cabeza sobre un cojín, rodillas dobladas a 90° y juntas, brazos estirados al frente.', 'Abre el brazo de arriba como un libro y sigue la mano con la mirada.', 'Abre solo hasta donde llegues sin forzar. Vuelve.', 'Haz 8 por lado.'], ojo: 'Las rodillas no se separan; gira el pecho, no las piernas.' },
  { id: 'E13', nombre: 'Estiramiento de flexores de cadera', musculo: 'Cadera', medida: 'tiempo', porLado: true, grupo: 'movilidad', para: 'Compensar el tiempo sentado', como: 'Un pie adelante, aprieta el glúteo de atrás.', error: 'Arquear la espalda', facil: 'De pie, con apoyo', dificil: 'Subir el brazo del mismo lado' },
  { id: 'E14', nombre: 'W boca abajo', musculo: 'Espalda media', medida: 'reps', grupo: 'brazos', para: 'Postura', como: 'Codos en W, despégalos juntando escápulas.', error: 'Levantar el cuello', facil: 'De pie contra la pared', dificil: 'Pausa de 3 s',
    pasos: ['Boca abajo, frente sobre una toalla; brazos en W (codos doblados, manos junto a los hombros).', 'Junta los omóplatos y despega los codos unos centímetros.', 'Mantén 2 s y baja.'], ojo: 'Movimiento pequeño; no arquees la zona lumbar ni levantes el cuello.' },
  { id: 'E15', nombre: 'Retracción escapular', musculo: 'Espalda media', medida: 'reps', grupo: 'brazos', para: 'Postura', como: 'De pie, junta omóplatos 2 s.', error: 'Subir los hombros', facil: 'Menos repeticiones', dificil: 'Pausa de 5 s' },
  { id: 'E16', nombre: 'Postura del niño', musculo: 'Espalda', medida: 'tiempo', grupo: 'movilidad', para: 'Relajar', como: 'Cadera hacia los talones, brazos al frente.', error: 'Forzar las rodillas', facil: 'Cojín entre cadera y talones', dificil: 'Caminar las manos a cada lado' },
  { id: 'E17', nombre: 'Marcha en el lugar', musculo: 'General', medida: 'tiempo', grupo: 'calentamiento', para: 'Calentar', como: 'Rodillas a altura cómoda, mueve los brazos.', error: 'Empezar muy rápido', facil: 'Más lenta', dificil: 'Rodillas más altas' },
  { id: 'E18', nombre: 'Círculos de brazos', musculo: 'Hombros', medida: 'tiempo', grupo: 'calentamiento', para: 'Calentar', como: 'Círculos amplios en ambos sentidos.', error: 'Encoger los hombros', facil: 'Círculos pequeños', dificil: 'Más amplios' },
  { id: 'E19', nombre: 'Caminata', musculo: 'Cardio', medida: 'minutos', grupo: 'cardio', patron: 'CARDIO', para: 'Base aeróbica', como: 'Paso que permita hablar en frases (esfuerzo 4 a 6).', error: 'Salir demasiado rápido con calor', facil: 'Ruta plana', dificil: 'Ruta con pendiente suave' },
  { id: 'E20', nombre: 'Natación', musculo: 'Cardio, cuerpo entero', medida: 'minutos', grupo: 'cardio', patron: 'NATACION', para: 'Resistencia sin impacto', como: 'Ritmo cómodo, pausas libres.', error: 'Ir al máximo desde el inicio', facil: 'Más pausas', dificil: 'Menos pausas' },
];

const GRUPOS = [
  ['piernas', 'Piernas y cadera', 'verde'], ['brazos', 'Brazos y espalda', 'verde'], ['abdomen', 'Abdomen', 'verde'],
  ['movilidad', 'Movilidad', 'morado'], ['cardio', 'Cardio', 'naranja'], ['calentamiento', 'Calentamiento', 'gris'],
];

// ---------- Escalera de niveles (Entrenamiento v2, sección 6) ----------
// hoy = nivel de partida (empieza en 1). examen: qué se prueba y cuándo pasa (sección 7.5).
const PATRONES = {
  PIERNAS: { nombre: 'Piernas · sentarse y pararse', ej: 'E01', hoy: 2, niveles: [['Silla alta', 'Con un cojín'], ['Silla normal', 'Baja en 3 s'], ['Mochila al pecho', 'Pausa de 2 s sin sentarte'], ['Zancada atrás', 'Apoyado en la mesa']], pasa: '8 limpias, sin dolor de rodilla' },
  EMPUJE: { nombre: 'Empuje · flexión', ej: 'E02', hoy: 2, niveles: [['Pared', 'Si hoy no llegas a la mesa'], ['Mesa', 'Cuerpo en línea'], ['Silla baja', 'Más peso en los brazos'], ['Rodillas en el piso', 'Pecho al piso'], ['Completa', 'Meta de largo plazo']], pasa: '8 con el cuerpo en línea' },
  TIRAR: { nombre: 'Tirar · remo', ej: 'E04', hoy: 1, niveles: [['Mochila', 'Con pocos libros'], ['Más libros', 'Pausa de 2 s arriba'], ['A un brazo', 'Otra mano en la mesa'], ['Con banda', 'Necesita una banda elástica']], pasa: '8 por lado, sin encoger los hombros' },
  CADERA: { nombre: 'Cadera · bisagra', ej: 'E07', hoy: 2, niveles: [['Sin peso', 'Para aprender el gesto'], ['Con mochila', 'Baja en 2 s'], ['Más libros', 'Baja en 3 s'], ['A una pierna', 'Con la otra pierna atrás']], pasa: '8 sin redondear la espalda' },
  PLANCHA: { nombre: 'Tronco · plancha', ej: 'E06', hoy: 2, tiempo: true, niveles: [['Plancha en la mesa', 'Antebrazos arriba'], ['Con rodillas', '20 a 40 s'], ['Completa', 'Empieza con 20 s'], ['Con una pierna arriba', 'Cadera quieta']], pasa: '20 s con la cadera sin hundirse' },
  PUENTE: { nombre: 'Glúteos · puente', ej: 'E03', hoy: 2, niveles: [['Recorrido corto', 'Sube poco'], ['Puente', 'Aprieta 2 s'], ['Con pausa de 3 s', 'Arriba, sin arquear'], ['A una pierna', 'La otra pierna estirada']], pasa: '8 sin arquear la espalda' },
  BIRDDOG: { nombre: 'Tronco · bird-dog', ej: 'E05', hoy: 2, niveles: [['Solo piernas', 'El brazo se queda abajo'], ['Brazo y pierna', 'Contrarios, 2 s'], ['Con pausa de 5 s', 'Cadera quieta']], pasa: '8 por lado, sin girar la cadera' },
  LATERAL: { nombre: 'Cadera lateral · elevación', ej: 'E08', hoy: 2, niveles: [['Menos altura', 'Pierna de arriba'], ['Altura normal', 'Sin girar la cadera'], ['Con pausa de 3 s', 'Arriba']], pasa: '8 por lado, sin girar la cadera' },
  DEADBUG: { nombre: 'Abdomen · dead bug', ej: 'E09', hoy: 2, niveles: [['Solo brazos', 'Piernas quietas'], ['Brazo y pierna', 'Contrarios'], ['Bajando en 3 s', 'Espalda baja pegada']], pasa: '8 por lado, espalda baja pegada al piso' },
  PANTORRILLAS: { nombre: 'Pantorrillas', ej: 'E10', hoy: 1, niveles: [['Con la pared', 'Dos pies'], ['A una pierna', 'Con apoyo en la pared'], ['A una pierna', 'Sin apoyo']], pasa: '8 por pierna, sin rebotar' },
  CARDIO: { nombre: 'Cardio · caminata', ej: 'E19', hoy: 1, sinExamen: true, niveles: [['Caminata continua', '45 a 60 min, esfuerzo 4 a 6'], ['Intervalos caminando', '6 × (1 min rápido + 2 min suave)'], ['Trote suave por intervalos', '5 × (1 min trote + 2 min caminata), si la rodilla lo permite'], ['Más tiempo trotando', '2 + 2, luego 3 + 2']], pasa: '45 min seguidos a esfuerzo 6 o menos, en 2 sesiones sin dolor' },
  NATACION: { nombre: 'Natación', ej: 'E20', hoy: 1, sinExamen: true, niveles: [['30 a 45 min', 'Ritmo cómodo'], ['Series de largos más rápidos', 'Con pausas cortas']], pasa: '45 min con pausas de menos de 30 s' },
};

// ---------- Rutinas (Entrenamiento v2, sección 4) ----------
// tipo: para la cuota y los minutos por tipo (Juego 2.1). min: minutos por defecto.
const RUTINAS = {
  R00: { nombre: 'Calentamiento', tipo: 'calentamiento', min: 5, color: 'gris', que: 'Marcha 2 min, brazos 1, gato-camello 1, silla suave 1.', porque: 'Sube la temperatura y ensaya los movimientos sin cansarte.' },
  R01: { nombre: 'Express', tipo: 'express', min: 15, color: 'verde', que: 'Calentamiento y 2 vueltas de silla, flexión, puente y bird-dog (8 a 12).', porque: 'Para días complicados. Cuenta igual que una sesión completa para la cuota.', ejercicios: ['E01', 'E02', 'E03', 'E05'] },
  R02: { nombre: 'Fuerza A', tipo: 'fuerza', min: 30, color: 'verde', que: 'Cuerpo completo: una pierna, empujar, cadera, tirar y dos de tronco.', porque: 'Se alternan piernas y brazos para que una zona descanse mientras trabaja otra.', ejercicios: ['E01', 'E02', 'E03', 'E04', 'E05', 'E06'] },
  R03: { nombre: 'Fuerza B', tipo: 'fuerza', min: 30, color: 'verde', que: 'El complemento de A: parte posterior, cadera lateral y pantorrillas.', porque: 'Repite flexión y remo para que pecho y espalda se trabajen 2 veces por semana.', ejercicios: ['E07', 'E08', 'E02', 'E04', 'E09', 'E10'] },
  R04: { nombre: 'Espalda, movilidad y core', tipo: 'movilidad', min: 20, color: 'morado', que: '50 s de trabajo y 10 s de cambio. Primero se mueve, luego se activa y al final se relaja.', porque: 'Día suave pensado para tu zona media.', ejercicios: ['E11', 'E12', 'E13', 'E14', 'E05', 'E09', 'E15', 'E16'] },
  R05: { nombre: 'Caminata', tipo: 'caminata', min: 40, color: 'naranja', que: 'Paso que permita hablar en frases (esfuerzo 4 a 6).', porque: 'Tu base aeróbica: barata y de bajo impacto. En el calor de Guayaquil se mide por esfuerzo, no por ritmo.' },
  R06: { nombre: 'Natación', tipo: 'natacion', min: 30, color: 'naranja', que: 'Ritmo cómodo, pausas libres.', porque: 'Resistencia sin impacto. Piscina al aire libre: protector antes y después de nadar.' },
  R07: { nombre: 'Larga', tipo: 'fuerza', min: 45, color: 'verde', que: 'Fuerza B, 10 min de caminata y 5 de movilidad.', porque: 'Para un día con más tiempo.' },
};
const TIPOS = {
  fuerza: { nombre: 'Fuerza', color: 'verde', min: 10 }, express: { nombre: 'Express', color: 'verde', min: 10 },
  movilidad: { nombre: 'Movilidad', color: 'morado', min: 10 }, caminata: { nombre: 'Caminata', color: 'naranja', min: 20 },
  natacion: { nombre: 'Natación', color: 'naranja', min: 20 }, jiujitsu: { nombre: 'Jiu-jitsu', color: 'naranja', min: 20 },
};

// ---------- Plan semanal real (Construcción, aprobado 22 dic) ----------
// dia: 1 = lunes ... 7 = domingo. minutos por semana de bloque [s1, s2, s3, s4].
const PLAN_DEFECTO = {
  1: { rutina_id: 'R01', hora: '22:15', opcional: true },
  2: { rutina_id: 'R01', hora: '22:15', opcional: true },
  3: { rutina_id: 'R02', hora: '21:00', opcional: false },
  4: { rutina_id: 'R01', hora: '22:15', opcional: true },
  5: { rutina_id: 'R03', hora: '21:00', opcional: false },
  6: { rutina_id: 'R05', hora: '06:00', opcional: false, minutos_por_semana: [40, 50, 60, 75] },
  7: { rutina_id: 'R06', hora: '06:00', opcional: false, minutos_por_semana: [30, 35, 40, 45] },
};
const MIN_FUERZA = [25, 30, 30, 30];
const HORA_LIMITE_EXPRESS = '22:45';

// ---------- Juego (Juego y progreso v1) ----------
const JUEGO = {
  xp: { sesionCorta: 20, sesionLarga: 30, semana: 40, comida: 3, agua: 2, sueno: 5, almuerzo: 5, meditacion: 10, peso: 5, cintura: 5, examen: 50, sube: 10 },
  xpPorNivel: 200,
  metaJefe: { '2027-01': 10, '2027-02': 12, '2027-03': 13 }, metaJefeLuego: 14,
  temporada: { id: 1, inicio: INICIO, semanas: 13, meta_semanas: 10 },
  metaDias: 180, metaMeditaciones: 52,
};
const LOGROS = [
  ['L1', 'Primera semana', '1 semana cumplida'], ['L2', 'Primer peldaño', '1 patrón sube en un examen'], ['L3', 'Primer jefe', '1 jefe vencido'],
  ['L4', 'Temporada 1', '10 de 13 semanas'], ['L5', '45 días', '45 días activos en 2027'], ['L6', '90 días', '90 días activos'],
  ['L7', 'Meta 180', '180 días activos'], ['L8', '13 meditaciones', '13 meditaciones'], ['L9', 'Meta 52', '52 meditaciones'],
];
const RECOMPENSAS_FIJAS = [
  { id: 'EQ1', categoria: 'equipo', nombre: 'Equipo 1: banda elástica', disparador: 'L4' },
  { id: 'EQ2', categoria: 'equipo', nombre: 'Equipo 2', disparador: 'L6' },
  { id: 'CUR', categoria: 'curso', nombre: 'Un curso', disparador: 'L7' },
];

// ---------- Comida (Alimentación v2) ----------
// Proteína de los platos: calculada con la tabla de alimentos, que aún tiene valores por verificar [V].
const PLATOS = {
  D1: { nombre: 'Huevos con queso y pan', toma: 't1', ing: '3 huevos, 60 g de queso fresco, 2 rebanadas de pan', p: 33.8 },
  D2: { nombre: 'Tortilla de verduras con pan y leche', toma: 't1', ing: '3 huevos, 20 g de queso, verduras, 2 rebanadas de pan, 250 mL de leche', p: 34.8 },
  B1: { nombre: 'Bolón de verde con huevos', toma: 't1', ing: '150 g de plátano verde sancochado y majado, 3 huevos, 70 g de queso', p: 32.5 },
  B2: { nombre: 'Tortillas de maíz con queso y huevos', toma: 't1', ing: '50 g de harina de maíz (2 tortillas finas), 60 g de queso, 3 huevos', p: 33.1 },
  B3: { nombre: 'Pan de yuca con 2 huevos', toma: 't1', ing: '60 g de almidón de yuca, 80 g de queso, 1 huevo en la masa y 2 sancochados', p: 33.2 },
  L1: { nombre: 'Salteado de vegetales con pollo', toma: 't2', ing: '150 g de pollo crudo, 2 tazas de verduras, ½ taza de arroz', p: 33.9 },
  L2: { nombre: 'Ensalada de fréjol con res', toma: 't2', ing: '100 g de res, 1 taza de fréjol cocido, tomate, pepino, cebolla, limón', p: 31.7, nota: 'Añade medio huevo o 15 g más de queso para llegar a la meta.' },
  L3: { nombre: 'Ensalada de fréjol con huevo y queso', toma: 't2', ing: '1 taza de fréjol, 2 huevos, 60 g de queso, verduras', p: 33.7 },
  L4: { nombre: 'Salteado de vegetales con res', toma: 't2', ing: '150 g de res, 2 tazas de verduras, ½ taza de arroz', p: 33.8 },
  C1: { nombre: 'Pollo salteado con verduras y arroz', toma: 't3', ing: '150 g de pollo crudo, 1 taza de arroz, 2 tazas de verduras', p: 35.7 },
  C4: { nombre: 'Res salteada con verduras y arroz', toma: 't3', ing: '150 g de res cruda, 1 taza de arroz, 2 tazas de verduras', p: 35.6 },
  C5: { nombre: 'Camarones salteados con verduras y arroz', toma: 't3', ing: '170 g de camarón, 1 taza de arroz, 2 tazas de verduras', p: 33.9 },
  C6: { nombre: 'Bowl tipo temaki con atún', toma: 't3', ing: '1 lata de atún escurrida, 150 g de arroz, verduras, nori aparte', p: 34.2 },
  C7: { nombre: 'Res con verduras al vapor y yuca', toma: 't3', ing: '150 g de res cruda, 150 g de yuca, verduras al vapor', p: 32.9 },
  C8: { nombre: 'Hand rolls (temaki) de camarón', toma: 't3', ing: '170 g de camarón cocido, 150 g de arroz, pepino, zanahoria, nori', p: 33.9 },
  C9: { nombre: 'Hand rolls (temaki) de pollo y huevo', toma: 't3', ing: '120 g de pollo, 1 huevo, 100 g de arroz, verduras, nori', p: 34.5 },
  N1: { nombre: 'Yogur con queso y maní', toma: 't4', ing: '200 g de yogur, 60 g de queso, 10 g de maní', p: 20.2 },
  N2: { nombre: 'Sánduche de huevo y queso', toma: 't4', ing: '2 rebanadas de pan, 1 huevo sancochado, 60 g de queso', p: 21.0 },
  N3: { nombre: 'Huevos con queso y fruta', toma: 't4', ing: '2 huevos sancochados, 60 g de queso, fruta', p: 23.3 },
};
// Menú base (5.3). 1 = lunes. t2 null = almuerzo de la empresa; 'libre' = fin de semana.
const MENU_BASE = {
  1: { t1: 'D1', t2: 'L1', t3: 'C4', t4: 'N1', envase: true },
  2: { t1: 'B2', t2: 'L2', t3: 'C1', t4: 'N2', envase: true, t2DesdeSemana: 5 },
  3: { t1: 'B1', t2: null, t3: 'C8', t4: 'N3' },
  4: { t1: 'B3', t2: null, t3: 'C6', t4: 'N1', envase: true },
  5: { t1: 'D2', t2: null, t3: 'C7', t4: 'N2' },
  6: { t1: 'B2', t2: 'libre', idea: 'L3', t3: 'C5', t4: 'N3' },
  7: { t1: 'B1', t2: 'libre', idea: 'L4', t3: 'C9', t4: 'N1' },
};
const TOMAS = [['t1', 'Desayuno'], ['t2', 'Almuerzo'], ['t3', 'Cena'], ['t4', 'Noche']];
const REGLA_EMPRESA = [
  'Elige lo que se parezca a un salteado de verduras con proteína, o a una ensalada con fréjol.',
  'Proteína primero: una pieza del tamaño de la palma. Si es pequeña, sírvete más.',
  'Verduras o ensalada antes que el arroz.',
  'Sin frito y sin bebida azucarada: agua o té sin azúcar.',
  'Come hasta el 80 %. Del arroz o la papa deja lo que sobre.',
];
const RESCATE = [
  ['Merienda de rescate (≈ 23 g)', '2 huevos sancochados más 60 g de queso fresco. Si el almuerzo quedó corto o falta la toma de la noche.'],
  ['No preparé el sábado', 'Desayuno y cena con atún de lata y huevos sancochados comprados el viernes: D1 o B2 y C6.'],
  ['Comí fuera (jueves con amigos)', 'El día cuenta con 3 de 4 tomas. No se compensa.'],
];
const SABADO_PREP = [
  'Arroz para 4 tazas en la olla arrocera',
  'Fréjol (1 taza para el martes) en la olla de presión',
  'Pollo 300 g y res 250 g al horno o en la air fryer',
  'Plátano verde: 2 bolones y congelarlos (miércoles y domingo)',
  'Pan de yuca: una tanda y congelar la porción del jueves',
  '12 huevos sancochados',
  'Empacar 4 envases: almuerzo y cena de lunes y martes',
  'Congelar el arroz del jueves',
];
const SABADO_COMPRAS = [
  'Huevos: 30 (35 con media mañana)', 'Queso fresco: 900 g', 'Yogur de leche entera: 600 g', 'Leche entera: 250 mL',
  'Pan de molde: 8 rebanadas', 'Maní: 30 g', 'Plátano verde: 2', 'Harina de maíz: 100 g', 'Almidón de yuca: 60 g',
  'Pollo: 420 g', 'Res: 550 g', 'Camarón congelado: 340 g', 'Atún: 1 lata', 'Fréjol: para 2 tazas cocidas',
  'Arroz: para 7 tazas cocidas', 'Yuca: 150 g', 'Nori: 8 a 10 hojas', 'Verduras y fruta: unos 2,8 kg',
];
const TOQUE_ASIATICO = [
  ['Verduras: 400 g al día', 'Unos 150 g en el almuerzo, 150 g en la cena y 100 g en el resto. Yuca, papa y camote no cuentan.'],
  ['Plato japonés', 'Tazón pequeño de arroz, proteína, dos platitos de verduras y una sopa o caldo.'],
  ['Poco pescado', 'Atún 1 vez por semana y camarón 2; el resto pollo, res, huevo y lácteos.'],
  ['Comer hasta el 80 %', 'Despacio, cubiertos abajo a mitad del plato. Proteína primero.'],
  ['Vapor, salteado o sopa', 'Jengibre, ajo, cebollín y limón. Soya, poca (sal: menos de 5 g al día).'],
  ['Bebida sin azúcar', 'Té o agua; cuenta para los vasos.'],
];
const CUIDADO = [
  ['Antes y después de entrenar', 'Mié y vie: cena hacia las 18:30 y la toma de la noche entre 21:45 y 22:15. Lun, mar y jue: cena en envase hacia las 19:30; si la cama pasaría de las 23:15, no hagas el Express. Sáb y dom: desayuno dentro de las 2 h siguientes.'],
  ['Sueño', '7 h o más; 6,5 h después de una noche tarde (lun, mar, jue). Si dormiste poco, el sueño pesa más que una sesión corta.'],
  ['Agua', '8 vasos al día, +1 por cada 30 min de sesión (máximo +3). Hasta la sed: no fuerces litros de más.'],
  ['Sol', 'Evita el sol directo de 10:00 a 15:00. Protector 30 o más cada 2 h y después de nadar. Gafas y gorra.'],
  ['Calor en casa', 'A las 21:00, ventilador o ventana abierta y ropa ligera.'],
];
const ALARMAS = [
  ['Pausa 1', '10:30, lun a vie', 'Pausa de 2 min y 1 vaso de agua'],
  ['Pausa 2', '15:30, lun a vie', 'Pausa de 2 min y 1 vaso de agua'],
  ['Cama', '22:30, mié, vie, sáb y dom', 'A la cama (toma de la noche hecha)'],
  ['Cama (noche tarde)', '23:00, lun, mar y jue', 'A la cama; el Express solo si cabe'],
  ['Cena antes de entrenar', '18:30, mié y vie', 'Cena (en 2,5 h entreno)'],
  ['Compras y preparación', 'Sábado, a media mañana', 'Lista fija y preparación'],
];

const FUENTES = [
  ['OMS 2020. Guías de actividad física', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC7719906/'],
  ['ACSM 2026. Entrenamiento de fuerza en adultos sanos', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC12965823'],
  ['ISSN 2017. Proteína y ejercicio', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5477153'],
  ['ISSN 2017. Momento de los nutrientes', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC5596471'],
  ['AASM y SRS 2015. Sueño en adultos', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC4434546/'],
  ['Nedeltcheva 2010. Poco sueño y pérdida de grasa', 'https://pubmed.ncbi.nlm.nih.gov/20921542/'],
  ['ACSM 2007. Ejercicio y reposición de líquidos', 'https://pubmed.ncbi.nlm.nih.gov/17277604/'],
  ['Sharif y Shu. Metas con reserva', 'https://knowledge.wharton.upenn.edu/podcast/knowledge-at-wharton-podcast/emergency-reserve-can-help-us-reach-goals/'],
  ['Mazeas 2022. Gamificación y actividad física', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC8767479/'],
  ['Singh 2024. Formación de hábitos', 'https://pmc.ncbi.nlm.nih.gov/articles/PMC11641623/'],
  ['Protocolo de cintura (OMS y NIH)', 'https://www150.statcan.gc.ca/n1/pub/82-003-x/2012003/article/11707-eng.htm'],
];
