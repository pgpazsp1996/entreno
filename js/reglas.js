'use strict';
// Reglas puras: no tocan la pantalla ni el almacenamiento. Se prueban en tests/reglas.test.mjs.
// Todo lo que Juego 9.2 llama "derivado" se calcula aquí al leer; no se guarda.

// ---------- Fechas (locales, nunca UTC) ----------
function hoyStr(d = new Date()) { const z = n => String(n).padStart(2, '0'); return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`; }
function aFecha(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d, 12); }
function sumarDias(s, n) { const d = aFecha(s); d.setDate(d.getDate() + n); return hoyStr(d); }
function difDias(a, b) { return Math.round((aFecha(b) - aFecha(a)) / 864e5); }
function diaSemana(s) { return ((aFecha(s).getDay() + 6) % 7) + 1; } // 1 lunes ... 7 domingo
function lunesDe(s) { return sumarDias(s, 1 - diaSemana(s)); }
function semanaDe(s) { return Math.floor(difDias(INICIO, s) / 7) + 1; }
function lunesDeSemana(w) { return sumarDias(INICIO, (w - 1) * 7); }
function horaStr(d = new Date()) { return d.toTimeString().slice(0, 5); }

// ---------- Estado vacío ----------
function estadoVacio() {
  return {
    version: 1,
    config: { plan: { dias: JSON.parse(JSON.stringify(PLAN_DEFECTO)) }, cambios: {}, fin_clases: null, meta_proteina_g: null, sonido: true, vibracion: true, metas: { dias: JUEGO.metaDias, peso: null, cintura: null } },
    sesiones: [], medidas: [], habitos: {}, niveles: {}, examenes: [], pausados: [], sabado: {},
    juego: { inicio: INICIO, jiujitsu_activo: false, logros: [], jefes_vencidos: [], temporadas: [], recompensas: [], cierre: null, ensayo_borrado: false },
    respaldo: { ultimo: null },
  };
}

// ---------- Sesiones ----------
function esValida(s) { const t = TIPOS[s.tipo]; return !!t && s.minutos >= t.min; }
function validas(S) { return S.sesiones.filter(esValida); }
function diasActivos(S, desde, hasta) { const set = new Set(); for (const s of validas(S)) if (s.fecha >= desde && s.fecha <= hasta) set.add(s.fecha); return set; }
function ultimaValidaAntes(S, f) { let u = null; for (const s of validas(S)) if (s.fecha < f && (!u || s.fecha > u)) u = s.fecha; return u; }
function hueco(S, f) { const u = ultimaValidaAntes(S, f); return u ? difDias(u, f) : 0; }
function puedeRegistrar(f, hoy) { const d = difDias(f, hoy); return d >= 0 && d <= 3; }

// ---------- Semana cumplida, cuota y comodín (Juego 2) ----------
function esRetorno(S, w, hoy) {
  const ini = lunesDeSemana(w), fin = sumarDias(ini, 6);
  const dias = [...diasActivos(S, ini, fin)].sort();
  if (dias.length) { const prev = ultimaValidaAntes(S, dias[0]); return !!prev && difDias(prev, dias[0]) >= 7; }
  // semana en curso sin sesiones: si hoy ya hay un hueco de 7 días o más, se trata como retorno
  if (hoy && hoy >= ini && hoy <= fin) return hueco(S, hoy) >= 7;
  return false;
}
function cuota(S, w, hoy) { return (w <= 5 || w % 5 === 0 || esRetorno(S, w, hoy)) ? 3 : 4; }
function estadoSemana(S, w, hoy) {
  const ini = lunesDeSemana(w), fin = sumarDias(ini, 6);
  const dias = diasActivos(S, ini, fin).size, q = cuota(S, w, hoy);
  let estado;
  if (ini > hoy) estado = 'futura';
  else if (dias >= q) estado = 'cumplida';
  else if (hoy <= fin) estado = 'en_curso';
  else if (dias === q - 1) estado = 'comodin';
  else estado = 'sin_completar';
  return { w, lunes: ini, dias, cuota: q, estado };
}
function primeraSemana(S) { let w = 1; for (const s of S.sesiones) w = Math.min(w, semanaDe(s.fecha)); return w; }
function semanas(S, hoy) { const out = []; for (let w = primeraSemana(S); w <= semanaDe(hoy); w++) out.push(estadoSemana(S, w, hoy)); return out; }
function cuentaCumplida(e) { return e.estado === 'cumplida' || e.estado === 'comodin'; }

// ---------- Dosis del plan (Entrenamiento 4 y 7.1; Construcción 7) ----------
function dosisBase(w) {
  if (w <= 4) return { idx: Math.max(1, w), liviana: false };
  const pos = ((w - 1) % 5) + 1;
  if (pos === 5) return { idx: 4, liviana: true };
  return { idx: pos % 2 === 1 ? 3 : 4, liviana: false }; // semanas 6+ alternan las dosis de las semanas 3 y 4
}
function dosis(S, f) {
  const w = semanaDe(f), h = hueco(S, f);
  if (h >= 21) return { ...dosisBase(1), w, retorno: 'largo' };
  if (h >= 7) return { ...dosisBase(w - 1), liviana: false, w, retorno: 'corto' };
  return { ...dosisBase(w), w, retorno: null };
}
const r5 = n => Math.max(5, Math.round(n / 5) * 5);
function planDelDia(S, f) {
  const cambio = S.config.cambios[f];
  const base = S.config.plan.dias[diaSemana(f)] || { rutina_id: null };
  const rid = cambio !== undefined ? cambio : base.rutina_id;
  if (!rid || rid === 'descanso') return { rutina_id: null, cambiado: cambio !== undefined };
  const d = dosis(S, f);
  let minutos = RUTINAS[rid].min;
  const porSemana = base.rutina_id === rid && base.minutos_por_semana;
  if (porSemana) minutos = d.liviana ? r5(porSemana[3] * 0.7) : porSemana[d.idx - 1];
  else if (rid === 'R02' || rid === 'R03') minutos = MIN_FUERZA[d.idx - 1];
  return { rutina_id: rid, minutos, opcional: cambio === undefined && !!base.opcional, hora: base.hora, dosis: d, cambiado: cambio !== undefined };
}
function tipoDia(S, f) {
  const d = diaSemana(f);
  if (d === 3 || d === 5) return 'N21';
  if (d >= 6) return 'M06';
  if (d === 4) return 'NTARDE';
  return (S.config.fin_clases && f >= S.config.fin_clases) ? 'N21' : 'NTARDE';
}
const TIPO_DIA_NOMBRE = { N21: 'Noche 21:00', NTARDE: 'Noche tarde', M06: 'Mañana 6:00' };

// ---------- Pasos del temporizador ----------
function estaPausado(S, id) { return S.pausados.some(p => p.ejercicio_id === id); }
function nivelDe(S, patron) { return (S.niveles[patron] && S.niveles[patron].nivel_actual) || PATRONES[patron].hoy; }
function construirPasos(S, rid, minutos, d) {
  const pasos = [];
  const add = p => { if (p.ej && estaPausado(S, p.ej)) return; pasos.push(p); };
  const descanso = seg => pasos.length && pasos[pasos.length - 1].tipo !== 'descanso' && pasos.push({ tipo: 'descanso', seg });
  const trabajo = (ej, extra) => add({ tipo: 'trabajo', ej, ...extra });
  const fuerzaItem = (ej, serie, series, bloque) => {
    const e = EJ[ej];
    if (e.medida === 'tiempo') trabajo(ej, { seg: e.seg || 30, serie, series, bloque });
    else trabajo(ej, { reps: '8 a 12', serie, series, bloque });
  };
  const calentar = () => {
    trabajo('E17', { seg: 120, bloque: 'Calentamiento' }); trabajo('E18', { seg: 60, bloque: 'Calentamiento' });
    trabajo('E11', { seg: 60, bloque: 'Calentamiento' }); trabajo('E01', { seg: 60, bloque: 'Calentamiento', nota: 'Suave' });
  };
  if (rid === 'R00') calentar();
  else if (rid === 'R01') {
    calentar();
    for (let v = 1; v <= 2; v++) for (const ej of RUTINAS.R01.ejercicios) { fuerzaItem(ej, v, 2, 'Vuelta ' + v); descanso(30); }
  } else if (rid === 'R02' || rid === 'R03' || rid === 'R07') {
    calentar();
    const lista = RUTINAS[rid === 'R07' ? 'R03' : rid].ejercicios;
    if (d.idx <= 2 || d.liviana) {
      for (const ej of lista) for (let s = 1; s <= 2; s++) { fuerzaItem(ej, s, 2, 'Fuerza'); descanso(60); }
    } else {
      for (let i = 0; i < lista.length; i += 2) for (let s = 1; s <= 3; s++) for (const ej of lista.slice(i, i + 2)) { fuerzaItem(ej, s, 3, 'Pareja ' + (i / 2 + 1)); descanso(30); }
    }
    if (rid === 'R07') { trabajo('E19', { seg: 600, bloque: 'Caminata' }); for (const ej of ['E11', 'E12', 'E16']) trabajo(ej, { seg: 100, bloque: 'Movilidad' }); }
  } else if (rid === 'R04') {
    const vueltas = minutos >= 25 ? 3 : 2;
    for (let v = 1; v <= vueltas; v++) for (const ej of RUTINAS.R04.ejercicios) { trabajo(ej, { seg: 50, bloque: `Vuelta ${v} de ${vueltas}` }); descanso(10); }
    if (minutos >= 20 && minutos < 25) { trabajo('E13', { seg: 120, bloque: 'Extra' }); trabajo('E16', { seg: 120, bloque: 'Extra' }); }
    if (minutos >= 30) trabajo('E19', { seg: 300, bloque: 'Caminata suave' });
  } else if (rid === 'R05') trabajo('E19', { seg: minutos * 60, bloque: 'Caminata' });
  else if (rid === 'R06') trabajo('E20', { seg: minutos * 60, bloque: 'Natación' });
  while (pasos.length && pasos[pasos.length - 1].tipo === 'descanso') pasos.pop();
  return pasos;
}
function segundosPasos(pasos) { return pasos.reduce((a, p) => a + (p.seg || (p.reps ? 40 : 0)), 0); }

// ---------- Comida, agua y sueño (Alimentación 2.3, 8 y 9) ----------
function pesosOrdenados(S) { return S.medidas.filter(m => m.peso_kg != null).sort((a, b) => a.fecha.localeCompare(b.fecha)); }
function cinturasOrdenadas(S) { return S.medidas.filter(m => m.cintura_cm != null).sort((a, b) => a.fecha.localeCompare(b.fecha)); }
function pesoSemana(S, f) {
  const p = pesosOrdenados(S).filter(m => m.fecha <= f);
  const ult7 = p.filter(m => difDias(m.fecha, f) < 7);
  if (ult7.length) return ult7.reduce((a, m) => a + m.peso_kg, 0) / ult7.length;
  return p.length ? p[p.length - 1].peso_kg : 81;
}
function metasProteina(S, f) {
  const peso = pesoSemana(S, lunesDe(f)); // se recalcula cada lunes
  let toma = Math.min(40, Math.max(20, Math.round(0.4 * peso)));
  if (S.config.meta_proteina_g) toma = S.config.meta_proteina_g;
  const t4 = Math.max(20, Math.round(0.25 * peso));
  return { toma, t4, dia: 3 * toma + t4, peso };
}
function minutosDelDia(S, f) { return S.sesiones.filter(s => s.fecha === f).reduce((a, s) => a + s.minutos, 0); }
function aguaMeta(S, f) { return 8 + Math.min(3, Math.floor(minutosDelDia(S, f) / 30)); }
function habito(S, f) { return S.habitos[f] || {}; }
function tomasOk(h) { return ['t1', 't2', 't3', 't4'].filter(k => h[k]).length; }
function diaComidaOk(h) { return tomasOk(h) >= 3; }
function aguaOk(S, f) { return (habito(S, f).agua_vasos || 0) >= aguaMeta(S, f) - 1; }
function metaSueno(S, f) { return tipoDia(S, sumarDias(f, -1)) === 'NTARDE' ? '6,5 h' : '7 h'; } // la noche anterior manda
function menuDelDia(S, f) {
  const m = MENU_BASE[diaSemana(f)];
  const t2 = (m.t2DesdeSemana && semanaDe(f) < m.t2DesdeSemana) ? null : m.t2;
  return { ...m, t2 };
}
function ahoraToca(S, f, hora) {
  const td = tipoDia(S, f);
  if (hora >= '05:00' && hora < '09:30') return 't1';
  if (hora >= '12:00' && hora < '14:30') return 't2';
  if (hora >= (td === 'NTARDE' ? '19:00' : '16:30') && hora < '20:30') return 't3';
  if (hora >= '21:00' && hora <= '23:30') return 't4';
  return null;
}
function diasSinHabitos(S, hoy) {
  let n = 0;
  for (let i = 1; i <= 30; i++) { const f = sumarDias(hoy, -i); const h = S.habitos[f]; if (h && Object.keys(h).some(k => k !== 'editado_en' && h[k])) break; n++; }
  return n;
}

// ---------- XP y nivel (Juego 4) ----------
function xpDetalle(S, hoy) {
  const X = JUEGO.xp; const r = { sesiones: 0, semanas: 0, cuidado: 0, medidas: 0, examenes: 0 };
  const porDia = {};
  for (const s of validas(S)) porDia[s.fecha] = Math.max(porDia[s.fecha] || 0, s.minutos >= 25 ? X.sesionLarga : X.sesionCorta);
  r.sesiones = Object.values(porDia).reduce((a, b) => a + b, 0);
  r.semanas = semanas(S, hoy).filter(cuentaCumplida).length * X.semana;
  const almuerzos = {}, medit = {};
  for (const [f, h] of Object.entries(S.habitos)) {
    if (diaComidaOk(h)) r.cuidado += X.comida;
    if (h.agua_vasos && aguaOk(S, f)) r.cuidado += X.agua;
    if (h.sueno_ok) r.cuidado += X.sueno;
    const w = semanaDe(f);
    if (h.almuerzo_propio) almuerzos[w] = (almuerzos[w] || 0) + 1;
    if (h.meditacion) medit[w] = true;
  }
  r.cuidado += Object.values(almuerzos).reduce((a, n) => a + Math.min(2, n) * X.almuerzo, 0) + Object.keys(medit).length * X.meditacion;
  const sp = new Set(pesosOrdenados(S).map(m => semanaDe(m.fecha)));
  const sc = new Set(cinturasOrdenadas(S).map(m => Math.floor((semanaDe(m.fecha) - 1) / 4)));
  r.medidas = sp.size * X.peso + sc.size * X.cintura;
  const bloques = new Set(S.examenes.map(e => semanaDe(e.fecha)));
  r.examenes = bloques.size * X.examen + S.examenes.filter(e => e.resultado === 'sube').length * X.sube;
  r.total = r.sesiones + r.semanas + r.cuidado + r.medidas + r.examenes;
  return r;
}
function nivelJugador(xp) { return 1 + Math.floor(xp / JUEGO.xpPorNivel); }

// ---------- Metas, jefe y temporada (Juego 3 y 5) ----------
function diasAnio(S, anio) { return diasActivos(S, `${anio}-01-01`, `${anio}-12-31`).size; }
function meditacionesAnio(S, anio) { const w = new Set(); for (const [f, h] of Object.entries(S.habitos)) if (h.meditacion && f.startsWith(anio)) w.add(lunesDe(f)); return w.size; }
function metaJefe(mes) { return JUEGO.metaJefe[mes] || JUEGO.metaJefeLuego; }
function jefe(S, mes) {
  const desde = mes + '-01' < INICIO && mes === INICIO.slice(0, 7) ? INICIO : mes + '-01';
  const dias = diasActivos(S, desde, mes + '-31').size, meta = metaJefe(mes);
  return { mes, meta, dias, vencido: dias >= meta };
}
function temporada(S, hoy) {
  const T = JUEGO.temporada; const out = [];
  for (let w = 1; w <= T.semanas; w++) out.push(lunesDeSemana(w) <= hoy ? estadoSemana(S, w, hoy) : { w, estado: 'futura' });
  const cumplidas = out.filter(cuentaCumplida).length;
  return { semanas: out, cumplidas, completada: cumplidas >= T.meta_semanas, semanaActual: semanaDe(hoy) };
}

// ---------- Examen de nivel (Entrenamiento 7) ----------
function esSemanaExamen(w) { return w >= 5 && w % 5 === 0; }
function habilitacion(S, patron, w) {
  const P = PATRONES[patron]; const ini = lunesDeSemana(w - 4), fin = sumarDias(lunesDeSemana(w), -1);
  const hoy = sumarDias(fin, 1);
  let cumplidas = 0; for (let x = w - 4; x < w; x++) if (cuentaCumplida(estadoSemana(S, x, hoy))) cumplidas++;
  const enBloque = S.sesiones.filter(s => s.fecha >= ini && s.fecha <= fin);
  const llego12 = enBloque.some(s => (s.ejercicios || []).some(e => e.ejercicio_id === P.ej && e.llego_12_facil));
  const conDolor = enBloque.some(s => (s.ejercicios || []).some(e => e.ejercicio_id === P.ej && e.dolor)) || estaPausado(S, P.ej);
  const yaHecho = S.examenes.some(e => e.patron === patron && semanaDe(e.fecha) === w);
  const tope = nivelDe(S, patron) >= P.niveles.length;
  return { cumplidas, llego12, sinDolor: !conDolor, yaHecho, tope, ok: cumplidas >= 3 && llego12 && !conDolor && !tope };
}
function resultadoExamen(reps, dolor) { if (dolor) return 'se_queda'; if (reps >= 8) return 'sube'; if (reps >= 5) return 'casi'; return 'se_queda'; }

// ---------- Logros, jefes y recompensas que se guardan con fecha (Juego 5 y 6) ----------
function condicionesLogros(S, hoy) {
  const ok = new Set(); const anio = hoy.slice(0, 4);
  if (semanas(S, hoy).some(e => e.w >= 1 && cuentaCumplida(e))) ok.add('L1');
  if (S.examenes.some(e => e.resultado === 'sube')) ok.add('L2');
  if (S.juego.jefes_vencidos.length) ok.add('L3');
  if (temporada(S, hoy).completada) ok.add('L4');
  const d = diasAnio(S, anio); if (d >= 45) ok.add('L5'); if (d >= 90) ok.add('L6'); if (d >= 180) ok.add('L7');
  const m = meditacionesAnio(S, anio); if (m >= 13) ok.add('L8'); if (m >= 52) ok.add('L9');
  return ok;
}
function sincronizarJuego(S, hoy) {
  const ev = []; const J = S.juego;
  if (hoy >= INICIO) {
    // Mes actual y el anterior: se puede registrar hasta 3 días atrás al cambiar de mes.
    const mesAnt = sumarDias(hoy.slice(0, 7) + '-01', -1).slice(0, 7);
    const meses = mesAnt >= INICIO.slice(0, 7) ? [mesAnt, hoy.slice(0, 7)] : [hoy.slice(0, 7)];
    for (const j of meses.map(m => jefe(S, m))) if (j.vencido && !J.jefes_vencidos.some(x => x.mes === j.mes)) {
      J.jefes_vencidos.push({ mes: j.mes, fecha: hoy, meta: j.meta, dias: j.dias });
      J.recompensas.push({ id: 'J-' + j.mes, categoria: 'detalle', nombre: 'Detalle del mes: cocina, pastelería o juego de mesa', disparador: 'jefe ' + j.mes, disponible_en: hoy, entregada_en: null });
      ev.push('Jefe del mes vencido: recompensa disponible');
    }
  }
  for (const id of condicionesLogros(S, hoy)) if (!J.logros.some(l => l.id === id)) {
    J.logros.push({ id, fecha: hoy }); ev.push('Logro: ' + LOGROS.find(l => l[0] === id)[1]);
    const r = RECOMPENSAS_FIJAS.find(x => x.disparador === id);
    if (r && !J.recompensas.some(x => x.id === r.id)) { J.recompensas.push({ ...r, disponible_en: hoy, entregada_en: null }); ev.push('Recompensa disponible: ' + r.nombre); }
  }
  const t = temporada(S, hoy);
  if (t.completada && !J.temporadas.some(x => x.id === 1)) J.temporadas.push({ ...JUEGO.temporada, completada_en: hoy });
  return ev;
}

// ---------- Ensayo antes del 4 de enero ----------
function borrarEnsayo(S, hoy) {
  if (hoy < INICIO || S.juego.ensayo_borrado) return false;
  const antes = f => f < INICIO;
  S.sesiones = S.sesiones.filter(s => !antes(s.fecha));
  for (const f of Object.keys(S.habitos)) if (antes(f)) delete S.habitos[f];
  S.examenes = S.examenes.filter(e => !antes(e.fecha)); S.niveles = {}; S.pausados = [];
  S.juego.logros = []; S.juego.jefes_vencidos = []; S.juego.recompensas = []; S.juego.temporadas = [];
  for (const f of Object.keys(S.config.cambios)) if (antes(f)) delete S.config.cambios[f];
  S.juego.ensayo_borrado = true;
  return true;
}

// ---------- Tendencias (Juego 7) ----------
function tendencia(lista, campo, hoy) {
  if (!lista.length || difDias(lista[0].fecha, hoy) < 28) return null;
  const ult = lista[lista.length - 1]; const ref = lista.filter(m => difDias(m.fecha, ult.fecha) >= 28).pop();
  return ref ? ult[campo] - ref[campo] : null;
}
const EJ = Object.fromEntries(EJERCICIOS.map(e => [e.id, e]));
