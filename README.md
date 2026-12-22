# Entreno

App personal de ejercicio y comida (PWA instalable, funciona sin conexión). Versión 2.1: une la 2.0 (construida sobre el paquete APP-EJ) con lo mejor de "Mi entreno v2.1" (progreso, niveles, biblioteca agrupada). Acepta respaldos JSON de ambas.

- Los datos viven solo en el teléfono (localStorage, clave `entrenoApp.v1`). Respaldo JSON y CSV para analizar desde ⚙ Ajustes.
- Los datos de la versión 1 (clave `appEjercicio.v1`) no se tocan y se pueden exportar desde Ajustes.
- La temporada empieza el lunes 4 de enero de 2027. Antes de esa fecha la app está en modo ensayo: lo que registres se borra solo al empezar (medidas y ajustes se conservan).

## Estructura

| Archivo | Qué tiene |
|---|---|
| `index.html`, `css/app.css` | Página y estilos (tema claro y oscuro) |
| `js/datos.js` | Ejercicios, rutinas, plan, niveles, juego, menú |
| `js/reglas.js` | Reglas puras: cuota, comodín, dosis, XP, niveles, examen, proteína, agua |
| `js/app.js` | Vistas, temporizador, registro, exportación |
| `data/dibujos.js` | Dibujos SVG de los ejercicios |
| `sw.js` | Caché sin conexión. Para publicar cambios, sube `VERSION` |
| `tests/reglas.test.mjs` | Pruebas: `node --test tests/reglas.test.mjs` |
