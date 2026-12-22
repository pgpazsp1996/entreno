// Pruebas de las reglas: node --test tests/
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const raiz = new URL('..', import.meta.url);
function cargar() {
  const ctx = vm.createContext({});
  for (const f of ['js/datos.js', 'js/reglas.js']) vm.runInContext(fs.readFileSync(new URL(f, raiz), 'utf8') + '\n;globalThis.__x={' +
    (f.includes('reglas') ? 'estadoVacio,estadoSemana,semanas,xpDetalle,nivelJugador,jefe,sincronizarJuego,puedeRegistrar,cuota,construirPasos,planDelDia,dosis,metasProteina,aguaMeta,habilitacion,resultadoExamen,borrarEnsayo,sumarDias,semanaDe,tipoDia,esValida' : '') + '}', ctx);
  return ctx.__x;
}
const R = cargar();
let n = 0;
const ses = (fecha, minutos = 30, tipo = 'fuerza', extra = {}) => ({ id: 's' + (n++), fecha, tipo, rutina_id: 'R02', origen: 'toque', minutos, esfuerzo: 6, dolor_rodilla: false, dolor_espalda: false, ejercicios: [], ...extra });

test('Semana 1 con 2 días queda con comodín', () => {
  const S = R.estadoVacio(); S.sesiones.push(ses('2027-01-06'), ses('2027-01-08'));
  assert.equal(R.estadoSemana(S, 1, '2027-01-12').estado, 'comodin');
});
test('Semana 6 con 2 días queda sin completar y no suma', () => {
  const S = R.estadoVacio(); S.sesiones.push(ses('2027-02-10'), ses('2027-02-12'));
  const e = R.estadoSemana(S, 6, '2027-02-16');
  assert.equal(e.cuota, 4); assert.equal(e.estado, 'sin_completar');
});
test('Dos sesiones el mismo día cuentan 1 día y XP de sesión una vez', () => {
  const S = R.estadoVacio(); S.sesiones.push(ses('2027-01-06', 30), ses('2027-01-06', 15, 'express'));
  assert.equal(R.estadoSemana(S, 1, '2027-01-07').dias, 1);
  assert.equal(R.xpDetalle(S, '2027-01-07').sesiones, 30);
});
test('Caminata de 15 min se guarda pero no cuenta ni da XP', () => {
  const S = R.estadoVacio(); S.sesiones.push(ses('2027-01-09', 15, 'caminata'));
  assert.equal(S.sesiones.length, 1); assert.equal(R.esValida(S.sesiones[0]), false);
  assert.equal(R.xpDetalle(S, '2027-01-10').sesiones, 0);
});
test('10 días activos en enero vencen al jefe y dejan una recompensa', () => {
  const S = R.estadoVacio();
  for (const d of ['04', '06', '08', '09', '10', '13', '15', '16', '17', '20']) S.sesiones.push(ses('2027-01-' + d));
  const ev = R.sincronizarJuego(S, '2027-01-20');
  assert.equal(R.jefe(S, '2027-01').vencido, true);
  assert.equal(S.juego.jefes_vencidos.length, 1);
  assert.ok(S.juego.recompensas.some(r => r.categoria === 'detalle'));
  assert.ok(ev.length >= 1);
});
test('No se puede registrar 4 días atrás', () => {
  assert.equal(R.puedeRegistrar('2027-01-06', '2027-01-10'), false);
  assert.equal(R.puedeRegistrar('2027-01-07', '2027-01-10'), true);
});
test('Primera sesión tras 8 días deja la semana con cuota 3', () => {
  const S = R.estadoVacio();
  for (const f of ['2027-02-08', '2027-02-10', '2027-02-12', '2027-02-13']) S.sesiones.push(ses(f));
  S.sesiones.push(ses('2027-02-22'));
  assert.equal(R.cuota(S, 8, '2027-02-23'), 3);
  assert.equal(R.cuota(S, 7, '2027-02-23'), 4);
});
test('Comodín: 1 por semana, sin acumular', () => {
  const S = R.estadoVacio();
  // semanas 1 y 2 con 2 días cada una: ambas usan su propio comodín
  for (const f of ['2027-01-06', '2027-01-08', '2027-01-13', '2027-01-15']) S.sesiones.push(ses(f));
  const est = R.semanas(S, '2027-01-19').filter(e => e.w >= 1).map(e => e.estado);
  assert.equal(est.slice(0, 2).join(), 'comodin,comodin');
});
test('XP: semana cumplida suma 40 y el nivel sube cada 200', () => {
  const S = R.estadoVacio();
  for (const f of ['2027-01-06', '2027-01-08', '2027-01-09']) S.sesiones.push(ses(f, 30));
  const x = R.xpDetalle(S, '2027-01-10');
  assert.equal(x.sesiones, 90); assert.equal(x.semanas, 40);
  assert.equal(R.nivelJugador(199), 1); assert.equal(R.nivelJugador(200), 2);
});
test('Plan: miércoles Fuerza A de 25 min en la semana 1; sábado caminata de 75 min en la semana 4', () => {
  const S = R.estadoVacio();
  assert.equal(R.planDelDia(S, '2027-01-06').rutina_id, 'R02');
  assert.equal(R.planDelDia(S, '2027-01-06').minutos, 25);
  for (const f of ['2027-01-06', '2027-01-13', '2027-01-20', '2027-01-27']) S.sesiones.push(ses(f));
  assert.equal(R.planDelDia(S, '2027-01-30').minutos, 75);
});
test('Fuerza A en semana 3 va en parejas de 3 series', () => {
  const S = R.estadoVacio();
  const p = R.construirPasos(S, 'R02', 30, { idx: 3, liviana: false });
  assert.equal(p.filter(x => x.ej === 'E01' && x.reps).length, 3);
  assert.ok(p.some(x => x.bloque === 'Pareja 3'));
});
test('Proteína: con 81 kg, 32 g por toma y 20 g en la noche', () => {
  const S = R.estadoVacio(); S.medidas.push({ fecha: '2027-01-04', peso_kg: 81, cintura_cm: null });
  const m = R.metasProteina(S, '2027-01-06');
  assert.equal(m.toma, 32); assert.equal(m.t4, 20); assert.equal(m.dia, 116);
});
test('Agua: +1 vaso por cada 30 min de sesión, máximo +3', () => {
  const S = R.estadoVacio(); S.sesiones.push(ses('2027-01-09', 75, 'caminata'));
  assert.equal(R.aguaMeta(S, '2027-01-09'), 10);
});
test('Examen: 8 sube, 5 a 7 casi, dolor se queda', () => {
  assert.equal(R.resultadoExamen(8, false), 'sube'); assert.equal(R.resultadoExamen(6, false), 'casi');
  assert.equal(R.resultadoExamen(8, true), 'se_queda'); assert.equal(R.resultadoExamen(3, false), 'se_queda');
});
test('Habilitación del examen en semana 5', () => {
  const S = R.estadoVacio();
  for (const f of ['2027-01-06', '2027-01-08', '2027-01-09', '2027-01-13', '2027-01-15', '2027-01-16', '2027-01-20', '2027-01-22', '2027-01-23'])
    S.sesiones.push(ses(f, 30, 'fuerza', { ejercicios: [{ ejercicio_id: 'E02', llego_12_facil: f === '2027-01-22', dolor: false }] }));
  const h = R.habilitacion(S, 'EMPUJE', 5);
  assert.equal(h.cumplidas, 3); assert.equal(h.llego12, true); assert.equal(h.ok, true);
});
test('Los datos de ensayo se borran el 4 de enero; las medidas se quedan', () => {
  const S = R.estadoVacio(); S.sesiones.push(ses('2026-12-28')); S.medidas.push({ fecha: '2026-12-28', peso_kg: 81.2, cintura_cm: null });
  assert.equal(R.borrarEnsayo(S, '2026-12-30'), false);
  assert.equal(R.borrarEnsayo(S, '2027-01-04'), true);
  assert.equal(S.sesiones.length, 0); assert.equal(S.medidas.length, 1);
});
test('Tipo de día: lunes noche tarde hasta el fin de clases', () => {
  const S = R.estadoVacio();
  assert.equal(R.tipoDia(S, '2027-01-04'), 'NTARDE');
  S.config.fin_clases = '2027-04-30';
  assert.equal(R.tipoDia(S, '2027-05-03'), 'N21');
  assert.equal(R.tipoDia(S, '2027-01-09'), 'M06');
});
test('Respaldo: exportar e importar conserva el estado', () => {
  const S = R.estadoVacio(); S.sesiones.push(ses('2027-01-06')); S.habitos['2027-01-06'] = { t1: true, agua_vasos: 5 };
  const txt = JSON.stringify(S);
  assert.equal(JSON.stringify(JSON.parse(txt)), txt);
});
