'use strict';
// ============ Estado y almacenamiento ============
const CLAVE = 'appEjercicio.v1';
const TREP = { curlUp: 10, birdDog: 10, ytw: 8, puente: 5, piernaRecta: 5 }; // segundos por repetición
const EJ = Object.fromEntries(EJERCICIOS.map(e => [e.id, e]));
const RU = Object.fromEntries(RUTINAS.map(r => [r.id, r]));

function hoyStr(d = new Date()) {
  const z = n => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}`;
}
function aFecha(s) { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); }
function sumarDias(s, n) { const d = aFecha(s); d.setDate(d.getDate() + n); return hoyStr(d); }
function lunesDe(s) { const d = aFecha(s); const dow = (d.getDay() + 6) % 7; d.setDate(d.getDate() - dow); return hoyStr(d); }
function uid() { return Date.now().toString(36) + Math.random().toString(36).slice(2, 7); }
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

function estadoInicial() {
  const ejercicios = {};
  for (const e of EJERCICIOS) ejercicios[e.id] = { nivel: 0, objetivo: e.rango[0], racha: 0, pausado: false, hist: [] };
  return {
    version: 1, inicio: hoyStr(),
    ajustes: { cuota: 4, sonido: true, plan: { ...PLAN_DEFECTO }, pesoMetaMin: 5, pesoMetaOpt: 10 },
    ejercicios, sesiones: [], pesos: [], pausas: {}, cambiosHoy: {},
  };
}
let S;
function cargar() {
  try { S = JSON.parse(localStorage.getItem(CLAVE)); } catch { S = null; }
  if (!S) S = estadoInicial();
  // completar ejercicios nuevos si la biblioteca crece
  for (const e of EJERCICIOS) if (!S.ejercicios[e.id]) S.ejercicios[e.id] = { nivel: 0, objetivo: e.rango[0], racha: 0, pausado: false, hist: [] };
  S.cambiosHoy ||= {}; S.pausas ||= {};
}
function guardar() { localStorage.setItem(CLAVE, JSON.stringify(S)); }

// ============ Cálculos ============
function estimarSeg(rutina) {
  let t = 0;
  for (const b of rutina.bloques) {
    let ronda = 0;
    for (const it of b.items) {
      const e = EJ[it.ej]; const st = S.ejercicios[it.ej];
      if (st.pausado) continue;
      const lados = e.porLado ? 2 : 1;
      if (it.seg) ronda += it.seg;
      else if (e.modo === 'seg') ronda += st.objetivo * lados;
      else ronda += st.objetivo * lados * (TREP[e.id] || 3.5);
      ronda += b.descanso + 10;
    }
    t += ronda * b.rondas;
  }
  return t;
}
function rutinaDelDia(fecha) {
  if (S.cambiosHoy[fecha]) return S.cambiosHoy[fecha];
  return S.ajustes.plan[aFecha(fecha).getDay()];
}
function sesionesDe(fecha) { return S.sesiones.filter(s => s.fecha === fecha); }
function diasConSesion(desde, hasta) {
  const set = new Set();
  for (const s of S.sesiones) if (s.fecha >= desde && s.fecha <= hasta) set.add(s.fecha);
  return set.size;
}

// Recorre semanas desde el inicio y calcula cumplidas, comodines y racha.
function historialSemanas() {
  const cuota = S.ajustes.cuota;
  const primera = lunesDe([S.inicio, ...S.sesiones.map(s => s.fecha)].sort()[0]);
  const actual = lunesDe(hoyStr());
  let comodines = 1, racha = 0, cumplidasTot = 0, mejorRacha = 0;
  const semanas = [];
  for (let w = primera; w <= actual; w = sumarDias(w, 7)) {
    const n = diasConSesion(w, sumarDias(w, 6));
    const enCurso = w === actual;
    let estado;
    if (n >= cuota) estado = 'cumplida';
    else if (enCurso) estado = 'en curso';
    else if (n === cuota - 1 && comodines > 0) { estado = 'comodín'; comodines--; }
    else estado = 'fallada';
    if (estado === 'cumplida' || estado === 'comodín') {
      racha++; cumplidasTot++; mejorRacha = Math.max(mejorRacha, racha);
      if (estado === 'cumplida' && cumplidasTot % 3 === 0) comodines = Math.min(3, comodines + 1);
    } else if (estado === 'fallada') racha = 0;
    semanas.push({ lunes: w, n, estado });
  }
  return { semanas, comodines, racha, cumplidas: cumplidasTot, mejorRacha };
}

function minutosPorTipo(desde, hasta) {
  const r = { fuerza: 0, cardio: 0, movilidad: 0, otra: 0 };
  for (const s of S.sesiones) if (s.fecha >= desde && s.fecha <= hasta) r[s.tipo] = (r[s.tipo] || 0) + s.minutos;
  return r;
}
function juego() {
  const h = historialSemanas();
  const xp = S.sesiones.reduce((a, s) => a + (s.xp || 0), 0);
  const tot = minutosPorTipo('0000', '9999');
  const at = m => Math.floor(Math.sqrt(m / 15)) + 1;
  return {
    ...h, xp, nivel: 1 + h.cumplidas,
    atributos: [
      ['Fuerza', at(tot.fuerza), tot.fuerza],
      ['Resistencia', at(tot.cardio + tot.otra), tot.cardio + tot.otra],
      ['Movilidad', at(tot.movilidad), tot.movilidad],
      ['Constancia', h.cumplidas + 1, h.cumplidas],
    ],
  };
}
const JEFE = { fuerza: 8, movilidad: 6, cardio: 6 };
function jefeDelMes() {
  const h = hoyStr(); const ini = h.slice(0, 8) + '01'; const fin = h.slice(0, 8) + '31';
  const c = { fuerza: 0, movilidad: 0, cardio: 0 };
  for (const s of S.sesiones) if (s.fecha >= ini && s.fecha <= fin) {
    const t = s.tipo === 'otra' ? 'cardio' : s.tipo; if (c[t] !== undefined) c[t]++;
  }
  let hecho = 0, total = 0;
  for (const k in JEFE) { hecho += Math.min(c[k], JEFE[k]); total += JEFE[k]; }
  return { c, pct: hecho / total };
}
const LOGROS = [
  ['Primera sesión', () => S.sesiones.length >= 1],
  ['Primera semana cumplida', g => g.cumplidas >= 1],
  ['Racha de 4 semanas', g => g.mejorRacha >= 4],
  ['66 días: hábito formado', () => { const f = S.sesiones.map(s => s.fecha).sort(); return f.length && (aFecha(hoyStr()) - aFecha(f[0])) / 864e5 >= 66 && f.length >= 30; }],
  ['50 sesiones', () => S.sesiones.length >= 50],
  ['180 sesiones (meta 2027)', () => S.sesiones.length >= 180],
  ['Primer nivel subido en un ejercicio', () => Object.values(S.ejercicios).some(e => e.nivel > 0)],
  ['Jefe del mes vencido', () => jefeDelMes().pct >= 1],
  ['-5 kg', () => cambioPeso() <= -5],
  ['-10 kg', () => cambioPeso() <= -10],
];
function cambioPeso() {
  if (S.pesos.length < 2) return 0;
  const p = [...S.pesos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  return p[p.length - 1].kg - p[0].kg;
}

// ============ Navegación ============
let vista = 'hoy';
const $ = sel => document.querySelector(sel);
function ir(v) { vista = v; render(); window.scrollTo(0, 0); }
function render() {
  document.querySelectorAll('nav button').forEach(b => b.classList.toggle('activo', b.dataset.v === vista));
  const m = $('#main');
  m.innerHTML = ({ hoy: vHoy, semana: vSemana, progreso: vProgreso, biblioteca: vBiblioteca, datos: vDatos })[vista]();
  enlazar(m);
}
function enlazar(root) {
  root.querySelectorAll('[data-acc]').forEach(el => el.addEventListener('click', ev => {
    ev.stopPropagation();
    ACC[el.dataset.acc](el.dataset.arg, el);
  }));
}

// ============ Vistas ============
function chipNivel(id) {
  const e = EJ[id], st = S.ejercicios[id];
  if (e.sinProgresion) return '';
  return `<span class="chip">Nivel ${st.nivel + 1}/${e.niveles.length}</span>`;
}
function objetivoTxt(id, segFijo) {
  const e = EJ[id], st = S.ejercicios[id];
  if (segFijo) return `${Math.round(segFijo / 60)} min`;
  const v = e.modo === 'seg' ? (st.objetivo >= 120 ? `${Math.round(st.objetivo / 60)} min` : `${st.objetivo} s`) : `${st.objetivo} reps`;
  return v + (e.porLado ? ' por lado' : '');
}

function vHoy() {
  const f = hoyStr(); const g = juego();
  const sem = g.semanas[g.semanas.length - 1];
  const r = RU[rutinaDelDia(f)];
  const hechas = sesionesDe(f);
  const falta = Math.max(0, S.ajustes.cuota - sem.n);
  const pausas = S.pausas[f] || 0;
  const pesoReciente = S.pesos.some(p => p.fecha > sumarDias(f, -7));
  const items = [...new Set(r.bloques.flatMap(b => b.items.map(i => i.ej)))];
  return `
  <header class="top"><div><div class="sub">${DIAS[aFecha(f).getDay()]} ${aFecha(f).getDate()}</div><h1>Hoy</h1></div>
   <div class="nivel" title="Nivel: sube con cada semana cumplida">Nv ${g.nivel}<small>${g.xp} XP</small></div></header>

  <section class="card semana-mini">
    <div class="fila"><b>Semana: ${sem.n}/${S.ajustes.cuota} sesiones</b><span>${falta ? `faltan ${falta}` : '✓ cumplida'}</span></div>
    <div class="barra"><i style="width:${Math.min(100, sem.n / S.ajustes.cuota * 100)}%"></i></div>
    <div class="fila mini"><span>Racha: ${g.racha} semana${g.racha === 1 ? '' : 's'}</span><span>Comodines: ${'★'.repeat(g.comodines) || 'ninguno'}</span></div>
  </section>

  ${hechas.length ? `<section class="card ok"><b>✓ Hoy ya entrenaste</b>${hechas.map(s => `<div class="mini">${esc(s.nombre)} · ${s.minutos} min · esfuerzo ${s.rpe ?? '-'}</div>`).join('')}<div class="mini">Puedes hacer otra si quieres, o descansar.</div></section>` : ''}

  <section class="card mision">
    <div class="sub">Misión del día · ~${Math.round(estimarSeg(r) / 60)} min</div>
    <h2>${esc(r.nombre)}</h2>
    <p class="porque">${esc(r.porque)}</p>
    <details><summary>Ver los ${items.length} ejercicios</summary><ul class="lista-ej">${items.map(id => `<li data-acc="verEj" data-arg="${id}"><span>${esc(EJ[id].nombre)}${S.ejercicios[id].pausado ? ' <em>(en pausa)</em>' : ''}</span><span class="dim">${chipNivel(id)}</span></li>`).join('')}</ul></details>
    <button class="btn grande" data-acc="empezar" data-arg="${r.id}">▶ Empezar</button>
    <div class="dos">
      <button class="btn sec" data-acc="registrarRapido" data-arg="${r.id}">Ya la hice</button>
      <button class="btn sec" data-acc="cambiarRutina">Cambiar rutina</button>
    </div>
    <button class="btn sec ancho" data-acc="otraActividad">+ Otra actividad (natación, jiu-jitsu, caminata…)</button>
  </section>

  <section class="card">
    <div class="fila"><b>Pausas activas hoy: ${pausas}</b><button class="btn peq" data-acc="pausa">+1 pausa</button></div>
    <div class="mini dim">Levántate cada 1 o 2 horas: 10 hombros atrás, 5 extensiones de espalda, 10 sentadillas a silla. <a href="#" data-acc="verEj" data-arg="pausaActiva">Por qué</a></div>
  </section>

  ${pesoReciente ? '' : `<section class="card"><b>Peso de la semana</b><div class="mini dim">Pésate en ayunas, mismo día de la semana.</div>
    <div class="fila"><input id="pesoIn" type="number" step="0.1" inputmode="decimal" placeholder="kg"><button class="btn peq" data-acc="guardarPeso">Guardar</button></div></section>`}
  `;
}

function vSemana() {
  const f = hoyStr(); const lun = lunesDe(f); const g = juego(); const j = jefeDelMes();
  const mins = minutosPorTipo(lun, sumarDias(lun, 6));
  const aer = S.sesiones.filter(s => s.fecha >= lun && s.fecha <= sumarDias(lun, 6)).reduce((a, s) => a + (s.aerobico ?? ((s.tipo === 'cardio' || s.tipo === 'otra') ? s.minutos : 0)), 0);
  const diasFuerza = new Set(S.sesiones.filter(s => s.fecha >= lun && s.fecha <= sumarDias(lun, 6) && s.tipo === 'fuerza').map(s => s.fecha)).size;
  let dias = '';
  for (let i = 0; i < 7; i++) {
    const d = sumarDias(lun, i); const dow = aFecha(d).getDay(); const ss = sesionesDe(d);
    const r = RU[rutinaDelDia(d)];
    dias += `<li class="${d === f ? 'hoy' : ''} ${ss.length ? 'hecho' : ''}" data-acc="editarDia" data-arg="${dow}">
      <span class="d">${DIAS[dow].slice(0, 3)}</span><span class="r">${esc(r.nombre)}<small>${ss.map(s => `✓ ${esc(s.nombre)} ${s.minutos}′`).join(' · ')}</small></span><span class="m">${ss.length ? '✓' : d < f ? '·' : ''}</span></li>`;
  }
  return `<header class="top"><div><div class="sub">Desde el lunes ${aFecha(lun).getDate()}</div><h1>Semana</h1></div></header>
  <section class="card"><ul class="dias">${dias}</ul><div class="mini dim">Toca un día para cambiar la rutina de ese día de la semana en tu plan.</div></section>

  <section class="card"><b>Contra las guías esta semana</b>
   <div class="guia"><span>Aeróbico (OMS: 150 min)</span><span>${aer} min</span></div><div class="barra"><i style="width:${Math.min(100, aer / 150 * 100)}%;background:var(--s2)"></i></div>
   <div class="guia"><span>Días de fuerza (OMS/ACSM: 2+)</span><span>${diasFuerza}</span></div><div class="barra"><i style="width:${Math.min(100, diasFuerza / 2 * 100)}%;background:var(--s1)"></i></div>
   <div class="mini dim">Cuentan las caminatas dentro de las sesiones largas, el cardio, la natación y el jiu-jitsu.</div>
  </section>

  <section class="card"><div class="fila"><b>Jefe del mes</b><span>${Math.round(j.pct * 100)}%</span></div>
   <div class="barra jefe"><i style="width:${j.pct * 100}%"></i></div>
   <div class="mini">Fuerza ${j.c.fuerza}/${JEFE.fuerza} · Movilidad ${j.c.movilidad}/${JEFE.movilidad} · Cardio ${j.c.cardio}/${JEFE.cardio}</div>
   <div class="mini dim">Se vence completando el balance del mes. Recompensa sugerida: el detalle del mes para ti.</div></section>

  <section class="card"><b>Cómo funciona la semana cumplida</b>
   <div class="mini">Cuota: ${S.ajustes.cuota} días con sesión por semana. Si te falta 1, se usa un comodín y la racha sigue. Ganas un comodín cada 3 semanas cumplidas (máximo 3). Comodines hoy: ${g.comodines}.</div>
   <div class="mini dim">Por qué: las metas con días de reserva logran más constancia que las estrictas, y fallar un día suelto no daña el hábito. <a href="${FUENTES.wharton.url}" target="_blank" rel="noopener">Wharton</a> · <a href="${FUENTES.habito.url}" target="_blank" rel="noopener">UCL</a></div>
  </section>`;
}

// ---------- Gráficos (SVG simple) ----------
function graficoMinutos(semanas) {
  const W = 340, H = 170, pl = 30, pb = 22, pt = 8;
  const datos = semanas.map(w => ({ w, m: minutosPorTipo(w, sumarDias(w, 6)) }));
  const max = Math.max(150, ...datos.map(d => d.m.fuerza + d.m.cardio + d.m.movilidad + d.m.otra));
  const y = v => pt + (H - pt - pb) * (1 - v / max);
  const bw = (W - pl) / datos.length;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="graf" role="img" aria-label="Minutos por semana y tipo">`;
  for (const v of [0, 150, max > 300 ? 300 : null].filter(v => v !== null)) s += `<line x1="${pl}" x2="${W}" y1="${y(v)}" y2="${y(v)}" class="grid${v === 150 ? ' ref' : ''}"/><text x="${pl - 4}" y="${y(v) + 3}" class="ax" text-anchor="end">${v}</text>`;
  datos.forEach((d, i) => {
    let acc = 0; const x = pl + i * bw + 3, w = bw - 6;
    const tip = `Semana del ${d.w.slice(8)}/${d.w.slice(5, 7)}: ` + Object.keys(TIPOS).map(k => `${TIPOS[k].nombre} ${d.m[k]}`).join(', ') + ' min';
    for (const k of Object.keys(TIPOS)) {
      const v = d.m[k]; if (!v) continue;
      const y0 = y(acc), y1 = y(acc + v); acc += v;
      s += `<rect x="${x}" y="${y1 + 1}" width="${w}" height="${Math.max(0, y0 - y1 - 2)}" fill="${TIPOS[k].color}" rx="2"/>`;
    }
    s += `<rect x="${pl + i * bw}" y="0" width="${bw}" height="${H - pb}" fill="transparent" data-tip="${esc(tip)}"/>`;
    if (i % 2 === datos.length % 2 || datos.length < 8) s += `<text x="${x + w / 2}" y="${H - 6}" class="ax" text-anchor="middle">${aFecha(d.w).getDate()}/${aFecha(d.w).getMonth() + 1}</text>`;
  });
  return s + '</svg>' + `<div class="leyenda">${Object.values(TIPOS).map(t => `<span><i style="background:${t.color}"></i>${t.nombre}</span>`).join('')}<span><i class="refl"></i>Guía OMS: 150 min</span></div>`;
}
function heatmap(nSem) {
  const lunHoy = lunesDe(hoyStr()); const ini = sumarDias(lunHoy, -7 * (nSem - 1));
  const porDia = {}; for (const s of S.sesiones) porDia[s.fecha] = (porDia[s.fecha] || 0) + s.minutos;
  const c = 13, W = nSem * c + 24, H = 7 * c + 4;
  let s = `<svg viewBox="0 0 ${W} ${H}" class="graf heat" role="img" aria-label="Días con ejercicio">`;
  ['L', '', 'X', '', 'V', '', 'D'].forEach((l, i) => s += `<text x="8" y="${i * c + 10}" class="ax" text-anchor="middle">${l}</text>`);
  for (let w = 0; w < nSem; w++) for (let d = 0; d < 7; d++) {
    const f = sumarDias(ini, w * 7 + d); if (f > hoyStr()) continue;
    const m = porDia[f] || 0;
    const nivel = m === 0 ? 0 : m < 20 ? 1 : m < 40 ? 2 : m < 70 ? 3 : 4;
    s += `<rect x="${20 + w * c}" y="${d * c}" width="${c - 2}" height="${c - 2}" rx="2" class="h${nivel}" data-tip="${f}: ${m} min"/>`;
  }
  return s + '</svg><div class="leyenda"><span>Menos</span>' + [0, 1, 2, 3, 4].map(n => `<i class="cuadro h${n}"></i>`).join('') + '<span>Más minutos</span></div>';
}
function graficoPeso() {
  const p = [...S.pesos].sort((a, b) => a.fecha.localeCompare(b.fecha));
  if (p.length < 2) return `<div class="mini dim">Registra tu peso una vez por semana para ver la tendencia${p.length ? ` (primer registro: ${p[0].kg} kg)` : ''}.</div>`;
  const W = 340, H = 160, pl = 34, pb = 20, pt = 10;
  const base = p[0].kg, metaMin = base - S.ajustes.pesoMetaMin, metaOpt = base - S.ajustes.pesoMetaOpt;
  const vals = p.map(x => x.kg);
  const lo = Math.min(metaMin, ...vals) - 0.5, hi = Math.max(...vals) + 0.5;
  const t0 = aFecha(p[0].fecha).getTime(), t1 = Math.max(aFecha(p[p.length - 1].fecha).getTime(), t0 + 864e5);
  const X = f => pl + (W - pl - 6) * (aFecha(f).getTime() - t0) / (t1 - t0);
  const Y = v => pt + (H - pt - pb) * (hi - v) / (hi - lo);
  let s = `<svg viewBox="0 0 ${W} ${H}" class="graf" role="img" aria-label="Peso semanal">`;
  for (const [v, l] of [[base, `${base}`], [metaMin, `Meta -${S.ajustes.pesoMetaMin}`]]) s += `<line x1="${pl}" x2="${W}" y1="${Y(v)}" y2="${Y(v)}" class="grid ${l.startsWith('Meta') ? 'ref' : ''}"/><text x="${pl - 4}" y="${Y(v) + 3}" class="ax" text-anchor="end">${v.toFixed(1)}</text>`;
  s += `<text x="${W}" y="${Y(metaMin) - 3}" class="ax" text-anchor="end">Meta mínima ${metaMin.toFixed(1)} kg</text>`;
  if (metaOpt >= lo) s += `<line x1="${pl}" x2="${W}" y1="${Y(metaOpt)}" y2="${Y(metaOpt)}" class="grid ref"/>`;
  // media móvil de 3 registros para ver tendencia sin ruido
  const mm = p.map((x, i) => { const v = p.slice(Math.max(0, i - 2), i + 1).map(z => z.kg); return v.reduce((a, b) => a + b) / v.length; });
  s += `<polyline points="${p.map((x, i) => `${X(x.fecha)},${Y(mm[i])}`).join(' ')}" class="linea"/>`;
  p.forEach(x => s += `<circle cx="${X(x.fecha)}" cy="${Y(x.kg)}" r="4" class="punto"/><circle cx="${X(x.fecha)}" cy="${Y(x.kg)}" r="12" fill="transparent" data-tip="${x.fecha}: ${x.kg} kg"/>`);
  s += `<text x="${pl}" y="${H - 4}" class="ax">${p[0].fecha}</text><text x="${W}" y="${H - 4}" class="ax" text-anchor="end">${p[p.length - 1].fecha}</text>`;
  return s + '</svg><div class="leyenda"><span><i class="pt"></i>Registro</span><span><i style="background:var(--s1);height:2px"></i>Tendencia (media de 3)</span></div>';
}

function vProgreso() {
  const g = juego(); const lun = lunesDe(hoyStr());
  const semanas = []; for (let i = 11; i >= 0; i--) semanas.push(sumarDias(lun, -7 * i));
  const ult4 = S.sesiones.filter(s => s.fecha >= sumarDias(lun, -21)).length;
  const dp = cambioPeso();
  const progresos = EJERCICIOS.filter(e => !e.sinProgresion && S.ejercicios[e.id].hist.length);
  const logros = LOGROS.map(([n, f]) => [n, !!f(g)]);
  const tabla = semanas.map(w => { const m = minutosPorTipo(w, sumarDias(w, 6)); return `<tr><td>${w}</td><td>${diasConSesion(w, sumarDias(w, 6))}</td>${Object.keys(TIPOS).map(k => `<td>${m[k]}</td>`).join('')}</tr>`; }).join('');
  return `<header class="top"><div><h1>Progreso</h1></div><div class="nivel">Nv ${g.nivel}<small>${g.xp} XP</small></div></header>
  <section class="tiles">
    <div class="tile"><b>${g.cumplidas}</b><span>semanas cumplidas</span></div>
    <div class="tile"><b>${g.racha}</b><span>racha actual (mejor ${g.mejorRacha})</span></div>
    <div class="tile"><b>${S.sesiones.length}</b><span>sesiones (meta 180)</span></div>
    <div class="tile"><b>${dp ? (dp > 0 ? '+' : '') + dp.toFixed(1) + ' kg' : '—'}</b><span>cambio de peso</span></div>
  </section>
  <section class="card"><b>Constancia · últimas 16 semanas</b>${heatmap(16)}<div class="mini dim">${ult4} sesiones en las últimas 4 semanas.</div></section>
  <section class="card"><b>Minutos por semana y tipo</b>${graficoMinutos(semanas)}
    <details><summary>Ver como tabla</summary><table class="tabla"><tr><th>Semana</th><th>Días</th>${Object.values(TIPOS).map(t => `<th>${t.nombre}</th>`).join('')}</tr>${tabla}</table></details></section>
  <section class="card"><b>Peso</b>${graficoPeso()}
    <div class="fila"><input id="pesoIn" type="number" step="0.1" inputmode="decimal" placeholder="Peso de hoy (kg)"><button class="btn peq" data-acc="guardarPeso">Guardar</button></div>
    <div class="mini dim">Bajar 5 a 10 kg en 2027 es 0,1 a 0,2 kg por semana. Los puntos del juego van a conductas (sesiones), no a kilos.</div></section>
  <section class="card"><b>Atributos</b>${g.atributos.map(([n, l, m]) => `<div class="guia"><span>${n}</span><span>Nv ${l}</span></div>`).join('')}<div class="mini dim">Fuerza, Resistencia y Movilidad suben con minutos de ese tipo; Constancia con semanas cumplidas.</div></section>
  <section class="card"><b>Progresión de ejercicios</b>
   ${progresos.length ? `<table class="tabla"><tr><th>Ejercicio</th><th>Nivel</th><th>Objetivo</th><th>Cambios</th></tr>${progresos.map(e => { const st = S.ejercicios[e.id]; return `<tr data-acc="verEj" data-arg="${e.id}"><td>${esc(e.nombre)}</td><td>${st.nivel + 1}</td><td>${objetivoTxt(e.id)}</td><td>${st.hist.length}</td></tr>`; }).join('')}</table>` : '<div class="mini dim">Aquí verás cómo suben repeticiones y niveles. Regla: si logras el objetivo con esfuerzo de 7 o menos dos sesiones seguidas, sube.</div>'}
  </section>
  <section class="card"><b>Logros</b><ul class="logros">${logros.map(([n, ok]) => `<li class="${ok ? 'ok' : ''}">${ok ? '🏅' : '○'} ${n}</li>`).join('')}</ul></section>`;
}

let filtroBib = '';
function vBiblioteca() {
  const grupos = { movilidad: 'Movilidad y espalda', fuerza: 'Fuerza y core', cardio: 'Cardio de bajo impacto' };
  return `<header class="top"><div><h1>Biblioteca</h1></div></header>
  <section class="card"><b>Rutinas</b><ul class="lista-ej">${RUTINAS.map(r => `<li data-acc="verRutina" data-arg="${r.id}"><span>${esc(r.nombre)}</span><span class="dim">~${Math.round(estimarSeg(r) / 60)} min</span></li>`).join('')}</ul></section>
  ${Object.entries(grupos).map(([k, n]) => `<section class="card"><b>${n}</b><ul class="lista-ej">${EJERCICIOS.filter(e => e.tipo === k).map(e => `<li data-acc="verEj" data-arg="${e.id}"><span>${esc(e.nombre)}<small class="dim"> · ${esc(e.zona)}</small></span><span>${chipNivel(e.id)}${S.ejercicios[e.id].pausado ? '<span class="chip warn">pausa</span>' : ''}</span></li>`).join('')}</ul></section>`).join('')}
  <section class="card"><b>Fuentes</b><ul class="fuentes">${Object.values(FUENTES).map(f => `<li><a href="${f.url}" target="_blank" rel="noopener">${esc(f.cita)}</a></li>`).join('')}</ul>
  <div class="mini dim">Esta app no da consejo médico. Si una molestia es persistente o aumenta, la app pausa el ejercicio y conviene consultar a un profesional.</div></section>`;
}

function vDatos() {
  const p = S.ajustes.plan;
  return `<header class="top"><div><h1>Datos y ajustes</h1></div></header>
  <section class="card"><b>Exportar para analizar</b>
   <div class="mini dim">CSV para Excel, Google Sheets o Python. El JSON es el respaldo completo (también sirve para pasárselo a Claude).</div>
   <button class="btn sec ancho" data-acc="exportar" data-arg="sesiones">Sesiones (CSV)</button>
   <button class="btn sec ancho" data-acc="exportar" data-arg="ejercicios">Ejercicios por sesión (CSV)</button>
   <button class="btn sec ancho" data-acc="exportar" data-arg="pesos">Peso (CSV)</button>
   <button class="btn sec ancho" data-acc="exportar" data-arg="pausas">Pausas activas (CSV)</button>
   <button class="btn ancho" data-acc="exportar" data-arg="json">Respaldo completo (JSON)</button>
   <label class="btn sec ancho">Importar respaldo (JSON)<input type="file" accept=".json,application/json" id="importIn" hidden></label>
  </section>
  <section class="card"><b>Ajustes</b>
   <div class="guia"><span>Cuota de días por semana</span><span><button class="btn peq" data-acc="cuota" data-arg="-1">−</button> ${S.ajustes.cuota} <button class="btn peq" data-acc="cuota" data-arg="1">+</button></span></div>
   <div class="guia"><span>Sonido y vibración</span><button class="btn peq" data-acc="sonido">${S.ajustes.sonido ? 'Activado' : 'Apagado'}</button></div>
   <div class="mini dim">Plan semanal actual:</div>
   <ul class="lista-ej">${[1, 2, 3, 4, 5, 6, 0].map(d => `<li data-acc="editarDia" data-arg="${d}"><span>${DIAS[d]}</span><span class="dim">${esc(RU[p[d]].nombre)}</span></li>`).join('')}</ul>
  </section>
  <section class="card"><b>Historial de sesiones</b>
   ${S.sesiones.length ? `<ul class="lista-ej">${[...S.sesiones].reverse().slice(0, 30).map(s => `<li><span>${s.fecha} · ${esc(s.nombre)}<small class="dim"> ${s.minutos} min · esfuerzo ${s.rpe ?? '-'}${s.nota ? ' · ' + esc(s.nota) : ''}</small></span><button class="btn peq sec" data-acc="borrarSesion" data-arg="${s.id}">Borrar</button></li>`).join('')}</ul>` : '<div class="mini dim">Aún no hay sesiones.</div>'}
  </section>
  <section class="card"><button class="btn peligro ancho" data-acc="reiniciar">Borrar todos los datos</button><div class="mini dim">Los datos viven solo en este teléfono. Exporta el JSON de vez en cuando (por ejemplo a tu Drive) como respaldo.</div></section>
  <div class="mini dim centro">App de ejercicio v1 · ${S.inicio}</div>`;
}

// ============ Hojas modales ============
function hoja(html) {
  const h = $('#hoja'); h.innerHTML = `<div class="hoja-in"><button class="cerrar" aria-label="Cerrar">✕</button>${html}</div>`;
  h.hidden = false; h.querySelector('.cerrar').onclick = cerrarHoja;
  h.onclick = e => { if (e.target === h) cerrarHoja(); };
  enlazar(h);
}
function cerrarHoja() { $('#hoja').hidden = true; render(); }

function fichaEj(id) {
  const e = EJ[id], st = S.ejercicios[id];
  const molestias = S.sesiones.flatMap(s => (s.ejercicios || []).filter(x => x.ej === id && x.molestia).map(() => s.fecha));
  return `<div class="sub">${esc(e.zona)} · ${esc(e.musculos)}</div><h2>${esc(e.nombre)}</h2>
   ${!e.sinProgresion ? `<div class="fila"><span>Nivel ${st.nivel + 1}: <b>${esc(e.niveles[st.nivel])}</b></span><span>${objetivoTxt(id)}</span></div>` : ''}
   <h3>Cómo hacerlo</h3><ol>${e.como.map(c => `<li>${esc(c)}</li>`).join('')}</ol>
   <h3>Para qué sirve</h3><p>${esc(e.porque)}</p>
   <h3>Cuidado</h3><p>${esc(e.cuidado)}</p>
   ${e.niveles.length > 1 ? `<h3>Niveles</h3><ol class="niveles">${e.niveles.map((n, i) => `<li class="${i === st.nivel ? 'act' : ''}">${esc(n)}</li>`).join('')}</ol>
   <div class="dos"><button class="btn peq sec" data-acc="nivel" data-arg="${id}:-1">Bajar nivel</button><button class="btn peq sec" data-acc="nivel" data-arg="${id}:1">Subir nivel</button></div>` : ''}
   ${molestias.length ? `<p class="warn">Molestias registradas: ${molestias.join(', ')}</p>` : ''}
   ${!e.sinProgresion ? `<button class="btn sec ancho" data-acc="pausarEj" data-arg="${id}">${st.pausado ? 'Reactivar ejercicio' : 'Pausar ejercicio (se salta en las rutinas)'}</button>` : ''}
   <h3>Fuentes</h3><ul class="fuentes">${e.fuentes.map(k => `<li><a href="${FUENTES[k].url}" target="_blank" rel="noopener">${esc(FUENTES[k].cita)}</a></li>`).join('')}</ul>`;
}

// ============ Reproductor guiado ============
let P = null; // estado del reproductor
function construirPasos(r) {
  const pasos = [];
  for (const b of r.bloques) for (let ron = 1; ron <= b.rondas; ron++) for (const it of b.items) {
    const e = EJ[it.ej], st = S.ejercicios[it.ej];
    if (st.pausado) continue;
    const base = { ej: it.ej, bloque: b.nombre, ronda: ron, rondas: b.rondas };
    if (it.seg) pasos.push({ ...base, tipo: 'tiempo', seg: it.seg });
    else if (e.modo === 'seg') {
      if (e.porLado) { pasos.push({ ...base, tipo: 'tiempo', seg: st.objetivo, lado: 'Lado derecho' }); pasos.push({ ...base, tipo: 'tiempo', seg: st.objetivo, lado: 'Lado izquierdo' }); }
      else pasos.push({ ...base, tipo: 'tiempo', seg: st.objetivo });
    } else pasos.push({ ...base, tipo: 'reps', reps: st.objetivo });
    if (b.descanso) pasos.push({ tipo: 'descanso', seg: b.descanso, bloque: b.nombre });
  }
  while (pasos.length && pasos[pasos.length - 1].tipo === 'descanso') pasos.pop();
  return pasos;
}
let audio;
function pitido(f = 880, d = 0.15) {
  if (!S.ajustes.sonido) return;
  try {
    audio ||= new (window.AudioContext || window.webkitAudioContext)();
    const o = audio.createOscillator(), g = audio.createGain();
    o.frequency.value = f; o.connect(g); g.connect(audio.destination);
    g.gain.setValueAtTime(0.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d);
    o.start(); o.stop(audio.currentTime + d);
    navigator.vibrate?.(120);
  } catch { }
}
let wakeLock = null;
async function pedirWakeLock() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { } }

function empezar(rid) {
  const r = RU[rid];
  P = { r, pasos: construirPasos(r), i: 0, rest: 0, pausado: false, inicio: Date.now(), molestias: new Set(), timer: null };
  pitido(660, 0.05);
  pedirWakeLock();
  $('#player').hidden = false;
  iniciarPaso();
}
function iniciarPaso() {
  const p = P.pasos[P.i];
  if (!p) return terminar();
  if (P.molestias.has(p.ej)) { P.i++; return iniciarPaso(); }
  P.rest = p.seg || 0;
  clearInterval(P.timer);
  if (p.tipo !== 'reps') P.timer = setInterval(tic, 1000);
  dibujarPaso();
}
function tic() {
  if (P.pausado) return;
  P.rest--;
  if (P.rest <= 3 && P.rest > 0) pitido(660, 0.08);
  if (P.rest <= 0) { pitido(990, 0.3); P.i++; return iniciarPaso(); }
  const n = $('#pl-num'); if (n) n.textContent = fmtSeg(P.rest);
}
const fmtSeg = s => s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : `${s}`;
function dibujarPaso() {
  const p = P.pasos[P.i];
  const sig = P.pasos.slice(P.i + 1).find(x => x.tipo !== 'descanso');
  const prog = `${Math.round(P.i / P.pasos.length * 100)}%`;
  let cuerpo;
  if (p.tipo === 'descanso') {
    cuerpo = `<div class="pl-tipo">Descanso</div><div id="pl-num" class="pl-num">${fmtSeg(P.rest)}</div>
      ${sig ? `<div class="pl-sig">Sigue: <b>${esc(EJ[sig.ej].nombre)}</b> · ${sig.tipo === 'reps' ? sig.reps + ' reps' + (EJ[sig.ej].porLado ? ' por lado' : '') : fmtSeg(sig.seg) + ' s'}</div>` : ''}
      <div class="dos"><button class="btn sec" data-pl="mas">+15 s</button><button class="btn" data-pl="sig">Saltar</button></div>`;
  } else {
    const e = EJ[p.ej], st = S.ejercicios[p.ej];
    cuerpo = `<div class="pl-tipo">${esc(p.bloque)}${p.rondas > 1 ? ` · ronda ${p.ronda}/${p.rondas}` : ''}</div>
      <h2>${esc(e.nombre)}</h2>
      ${!e.sinProgresion ? `<div class="sub">Nivel ${st.nivel + 1}: ${esc(e.niveles[st.nivel])}</div>` : ''}
      ${p.tipo === 'reps' ? `<div class="pl-num">${p.reps}</div><div class="pl-uni">repeticiones${e.porLado ? ' por lado' : ''}${TREP[e.id] >= 8 ? ' · sostén 8 a 10 s cada una' : ''}</div>`
        : `<div id="pl-num" class="pl-num">${fmtSeg(P.rest)}</div><div class="pl-uni">${p.lado || 'segundos'}</div>`}
      <details class="pl-como"><summary>Cómo hacerlo</summary><ol>${e.como.map(c => `<li>${esc(c)}</li>`).join('')}</ol><p class="dim">${esc(e.cuidado)}</p></details>
      ${p.tipo === 'reps' ? `<button class="btn grande" data-pl="sig">✓ Hecho</button>` : `<button class="btn grande" data-pl="sig">Siguiente</button>`}
      <div class="dos"><button class="btn sec" data-pl="pausa">${P.pausado ? 'Reanudar' : 'Pausa'}</button><button class="btn sec warn" data-pl="molestia">Me molesta</button></div>`;
  }
  $('#player').innerHTML = `<div class="pl-top"><button class="btn peq sec" data-pl="salir">✕ Salir</button><span>${esc(P.r.nombre)}</span><span>${Math.round((Date.now() - P.inicio) / 60000)} min</span></div>
    <div class="barra"><i style="width:${prog}"></i></div><div class="pl-cuerpo">${cuerpo}</div>`;
  $('#player').querySelectorAll('[data-pl]').forEach(b => b.onclick = () => accPlayer(b.dataset.pl));
}
function accPlayer(a) {
  if (a === 'sig') { pitido(880, 0.06); P.i++; iniciarPaso(); }
  else if (a === 'mas') { P.rest += 15; dibujarPaso(); }
  else if (a === 'pausa') { P.pausado = !P.pausado; dibujarPaso(); }
  else if (a === 'molestia') {
    const p = P.pasos[P.i];
    if (confirm(`¿Marcar molestia en "${EJ[p.ej].nombre}"? Se salta el resto de sus series y bajará un nivel.`)) { P.molestias.add(p.ej); P.i++; iniciarPaso(); }
  } else if (a === 'salir') {
    if (confirm('¿Terminar ahora? Puedes guardar lo que hiciste.')) terminar(true);
  }
}
function terminar(parcial = false) {
  clearInterval(P.timer); wakeLock?.release?.(); wakeLock = null;
  const minutos = Math.max(1, Math.round((Date.now() - P.inicio) / 60000));
  const hechos = [...new Set(P.pasos.slice(0, parcial ? P.i : P.pasos.length).filter(p => p.ej).map(p => p.ej))];
  P.minutos = minutos; P.hechos = hechos; P.parcial = parcial;
  pitido(1180, 0.4);
  $('#player').innerHTML = `<div class="pl-cuerpo fin"><h2>${parcial ? 'Sesión parcial' : '¡Sesión completa!'}</h2>
   <label>Minutos <input id="finMin" type="number" value="${minutos}" inputmode="numeric"></label>
   <div class="sub">¿Qué tan duro fue? (1 muy fácil · 10 máximo)</div>
   <div class="rpe">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button class="btn peq sec" data-rpe="${n}">${n}</button>`).join('')}</div>
   <div class="sub">¿Lograste el objetivo de cada ejercicio?</div>
   <ul class="lista-ej chk">${hechos.map(id => `<li><label><input type="checkbox" data-log="${id}" ${P.molestias.has(id) ? '' : 'checked'}> ${esc(EJ[id].nombre)} <small class="dim">${objetivoTxt(id)}</small>${P.molestias.has(id) ? ' <em class="warn">molestia</em>' : ''}</label></li>`).join('')}</ul>
   <textarea id="finNota" placeholder="Nota opcional (cómo te sentiste, qué molestó…)"></textarea>
   <button class="btn grande" id="finGuardar">Guardar</button>
   <button class="btn sec ancho" id="finDescartar">Descartar</button></div>`;
  let rpe = null;
  $('#player').querySelectorAll('[data-rpe]').forEach(b => b.onclick = () => { rpe = +b.dataset.rpe; $('#player').querySelectorAll('[data-rpe]').forEach(x => x.classList.toggle('sel', x === b)); });
  $('#finDescartar').onclick = () => { if (confirm('¿Descartar esta sesión?')) { $('#player').hidden = true; P = null; render(); } };
  $('#finGuardar').onclick = () => {
    const logrados = {}; $('#player').querySelectorAll('[data-log]').forEach(c => logrados[c.dataset.log] = c.checked);
    const msgs = registrarSesion({
      rutina: P.r.id, nombre: P.r.nombre, tipo: P.r.tipo, minutos: +$('#finMin').value || minutos, rpe,
      nota: $('#finNota').value.trim(), completa: !P.parcial,
      ejercicios: P.hechos.map(id => ({ ej: id, nivel: S.ejercicios[id].nivel, objetivo: S.ejercicios[id].objetivo, logrado: !!logrados[id], molestia: P.molestias.has(id) })),
    });
    $('#player').hidden = true; P = null;
    mostrarResultado(msgs);
  };
}

// Registra la sesión, suma XP y aplica la progresión doble.
function registrarSesion(d) {
  const antes = juego();
  const xp = Math.round(d.minutos * (d.tipo === 'otra' ? 0.8 : 1)) + (d.completa ? 20 : 0);
  const s = { id: uid(), fecha: hoyStr(), hora: new Date().toTimeString().slice(0, 5), xp, ...d };
  // minutos aeróbicos: los de la rutina (si la tiene) o todos si es cardio u otra actividad
  if (s.aerobico == null) s.aerobico = (s.tipo === 'cardio' || s.tipo === 'otra') ? s.minutos : Math.min(s.minutos, RU[s.rutina]?.aerobico || 0);
  S.sesiones.push(s);
  const msgs = [`+${xp} XP`];
  for (const x of d.ejercicios || []) {
    const e = EJ[x.ej], st = S.ejercicios[x.ej];
    if (e.sinProgresion) continue;
    const prev = `${st.nivel}:${st.objetivo}`;
    if (x.molestia) {
      st.nivel = Math.max(0, st.nivel - 1); st.objetivo = e.rango[0]; st.racha = 0;
      const recientes = S.sesiones.slice(-6).flatMap(z => (z.ejercicios || []).filter(y => y.ej === x.ej && y.molestia));
      if (recientes.length >= 2) { st.pausado = true; msgs.push(`⏸ ${e.nombre}: segunda molestia reciente, queda en pausa. Si persiste, consulta a un profesional.`); }
      else msgs.push(`↓ ${e.nombre}: molestia anotada, baja a nivel ${st.nivel + 1}.`);
    } else if (x.logrado && (d.rpe ?? 10) <= 7) {
      st.racha++;
      if (st.racha >= 2) {
        st.racha = 0; st.objetivo += e.paso;
        if (st.objetivo > e.rango[1]) {
          if (st.nivel < e.niveles.length - 1) { st.nivel++; st.objetivo = e.rango[0]; msgs.push(`⬆ ${e.nombre}: ¡nuevo nivel! ${e.niveles[st.nivel]}.`); }
          else { st.objetivo = e.rango[1]; }
        } else msgs.push(`↑ ${e.nombre}: objetivo sube a ${objetivoTxt(x.ej)}.`);
      }
    } else if (!x.logrado) st.racha = 0;
    if (`${st.nivel}:${st.objetivo}` !== prev) st.hist.push({ fecha: s.fecha, nivel: st.nivel, objetivo: st.objetivo });
  }
  if (d.rpe == null && d.ejercicios?.length) msgs.push('Sin esfuerzo marcado: la progresión no avanza esta vez.');
  guardar();
  const despues = juego();
  const semAntes = antes.semanas[antes.semanas.length - 1], semAhora = despues.semanas[despues.semanas.length - 1];
  if (semAntes.estado !== 'cumplida' && semAhora.estado === 'cumplida') msgs.unshift('🏆 ¡Semana cumplida! Subes a nivel ' + despues.nivel + '.');
  const nuevos = LOGROS.filter(([n, f]) => f(despues) && !f(antes)).map(([n]) => '🏅 Logro: ' + n);
  return [...msgs, ...nuevos];
}
function mostrarResultado(msgs) {
  hoja(`<h2>Guardado</h2><ul class="res">${msgs.map(m => `<li>${esc(m)}</li>`).join('')}</ul><button class="btn grande" onclick="cerrarHoja()">Listo</button>`);
}

// ============ Exportar / importar ============
function csv(filas) {
  const q = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; };
  return '\ufeff' + filas.map(f => f.map(q).join(',')).join('\n');
}
async function descargar(nombre, contenido, tipo) {
  const blob = new Blob([contenido], { type: tipo });
  const file = new File([blob], nombre, { type: tipo });
  if (navigator.canShare?.({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) {
    try { await navigator.share({ files: [file], title: nombre }); return; } catch (e) { if (e.name === 'AbortError') return; }
  }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre;
  document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 2000);
}
function exportar(que) {
  const f = hoyStr();
  if (que === 'json') return descargar(`ejercicio_respaldo_${f}.json`, JSON.stringify(S, null, 1), 'application/json');
  let filas;
  if (que === 'sesiones') filas = [['id', 'fecha', 'hora', 'semana_lunes', 'rutina_id', 'rutina', 'tipo', 'minutos', 'esfuerzo_1_10', 'min_aerobicos', 'completa', 'xp', 'nota'],
    ...S.sesiones.map(s => [s.id, s.fecha, s.hora, lunesDe(s.fecha), s.rutina, s.nombre, s.tipo, s.minutos, s.rpe ?? '', s.aerobico ?? '', s.completa ? 1 : 0, s.xp, s.nota || ''])];
  if (que === 'ejercicios') filas = [['sesion_id', 'fecha', 'ejercicio_id', 'ejercicio', 'tipo', 'nivel', 'nivel_nombre', 'objetivo', 'unidad', 'por_lado', 'logrado', 'molestia'],
    ...S.sesiones.flatMap(s => (s.ejercicios || []).map(x => { const e = EJ[x.ej]; return [s.id, s.fecha, x.ej, e?.nombre, e?.tipo, x.nivel + 1, e?.niveles[x.nivel], x.objetivo, e?.modo === 'seg' ? 'segundos' : 'reps', e?.porLado ? 1 : 0, x.logrado ? 1 : 0, x.molestia ? 1 : 0]; }))];
  if (que === 'pesos') filas = [['fecha', 'peso_kg'], ...[...S.pesos].sort((a, b) => a.fecha.localeCompare(b.fecha)).map(p => [p.fecha, p.kg])];
  if (que === 'pausas') filas = [['fecha', 'pausas_activas'], ...Object.entries(S.pausas).sort()];
  descargar(`ejercicio_${que}_${f}.csv`, csv(filas), 'text/csv;charset=utf-8');
}
function importar(file) {
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!d.sesiones || !d.ejercicios || !d.ajustes) throw new Error('formato');
      if (!confirm(`Reemplazar los datos actuales por el respaldo (${d.sesiones.length} sesiones)?`)) return;
      localStorage.setItem(CLAVE, JSON.stringify(d)); cargar(); guardar(); render(); alert('Respaldo importado.');
    } catch { alert('El archivo no parece un respaldo de esta app.'); }
  };
  rd.readAsText(file);
}

// ============ Acciones ============
const ACC = {
  empezar: id => empezar(id),
  verEj: id => hoja(fichaEj(id)),
  verRutina: id => {
    const r = RU[id];
    hoja(`<div class="sub">~${Math.round(estimarSeg(r) / 60)} min · ${TIPOS[r.tipo].nombre}</div><h2>${esc(r.nombre)}</h2><p>${esc(r.porque)}</p>
     ${r.bloques.map(b => `<h3>${esc(b.nombre)}${b.rondas > 1 ? ` · ${b.rondas} rondas` : ''}</h3><ul class="lista-ej">${b.items.map(i => `<li data-acc="verEj" data-arg="${i.ej}"><span>${esc(EJ[i.ej].nombre)}</span><span class="dim">${objetivoTxt(i.ej, i.seg)}</span></li>`).join('')}</ul>`).join('')}
     <button class="btn grande" data-acc="empezarHoja" data-arg="${id}">▶ Empezar esta rutina</button>`);
  },
  empezarHoja: id => { $('#hoja').hidden = true; empezar(id); },
  registrarRapido: id => {
    const r = RU[id];
    hoja(`<h2>Registrar ${esc(r.nombre)}</h2><label>Minutos <input id="rMin" type="number" value="${Math.round(estimarSeg(r) / 60)}" inputmode="numeric"></label>
     <div class="sub">Esfuerzo (1 a 10)</div><div class="rpe">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button class="btn peq sec" data-acc="selRpe" data-arg="${n}">${n}</button>`).join('')}</div>
     <textarea id="rNota" placeholder="Nota opcional"></textarea><button class="btn grande" data-acc="guardarRapido" data-arg="${id}">Guardar</button>
     <div class="mini dim">Registro rápido: cuenta para la semana, pero no mueve la progresión de ejercicios (para eso usa Empezar).</div>`);
  },
  selRpe: (n, el) => { el.parentElement.querySelectorAll('button').forEach(b => b.classList.toggle('sel', b === el)); el.parentElement.dataset.v = n; },
  guardarRapido: id => {
    const r = RU[id]; const rpe = +($('#hoja .rpe').dataset.v || 0) || null;
    const msgs = registrarSesion({ rutina: id, nombre: r.nombre, tipo: r.tipo, minutos: +$('#rMin').value || r.min, rpe, nota: $('#rNota').value.trim(), completa: true, ejercicios: [] });
    mostrarResultado(msgs);
  },
  otraActividad: () => hoja(`<h2>Otra actividad</h2>
    <label>Actividad <select id="oAct"><option>Natación</option><option>Jiu-jitsu</option><option>Caminata</option><option>Bicicleta</option><option>Fútbol</option><option>Otra</option></select></label>
    <label>Tipo <select id="oTipo"><option value="cardio">Cardio</option><option value="fuerza">Fuerza</option><option value="movilidad">Movilidad</option><option value="otra">Otra</option></select></label>
    <label>Minutos <input id="oMin" type="number" value="45" inputmode="numeric"></label>
    <div class="sub">Esfuerzo (1 a 10)</div><div class="rpe">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(n => `<button class="btn peq sec" data-acc="selRpe" data-arg="${n}">${n}</button>`).join('')}</div>
    <textarea id="oNota" placeholder="Nota opcional"></textarea><button class="btn grande" data-acc="guardarOtra">Guardar</button>`),
  guardarOtra: () => {
    const rpe = +($('#hoja .rpe').dataset.v || 0) || null;
    const msgs = registrarSesion({ rutina: 'otra', nombre: $('#oAct').value, tipo: $('#oTipo').value, minutos: +$('#oMin').value || 30, rpe, nota: $('#oNota').value.trim(), completa: true, ejercicios: [] });
    mostrarResultado(msgs);
  },
  cambiarRutina: () => hoja(`<h2>Cambiar la rutina de hoy</h2><div class="mini dim">Solo cambia hoy; tu plan semanal sigue igual.</div><ul class="lista-ej">${RUTINAS.map(r => `<li data-acc="ponerHoy" data-arg="${r.id}"><span>${esc(r.nombre)}</span><span class="dim">~${Math.round(estimarSeg(r) / 60)} min</span></li>`).join('')}</ul>`),
  ponerHoy: id => { S.cambiosHoy = { [hoyStr()]: id }; guardar(); cerrarHoja(); },
  editarDia: dow => hoja(`<h2>Plan de los ${DIAS[dow].toLowerCase()}</h2><ul class="lista-ej">${RUTINAS.map(r => `<li data-acc="ponerPlan" data-arg="${dow}:${r.id}" class="${S.ajustes.plan[dow] === r.id ? 'sel' : ''}"><span>${esc(r.nombre)}</span><span class="dim">~${Math.round(estimarSeg(r) / 60)} min</span></li>`).join('')}</ul>`),
  ponerPlan: a => { const [d, id] = a.split(':'); S.ajustes.plan[d] = id; guardar(); cerrarHoja(); },
  pausa: () => { const f = hoyStr(); S.pausas[f] = (S.pausas[f] || 0) + 1; guardar(); render(); },
  guardarPeso: () => {
    const v = parseFloat(String($('#pesoIn').value).replace(',', '.'));
    if (!(v > 30 && v < 250)) return alert('Escribe un peso válido en kg.');
    const f = hoyStr(); S.pesos = S.pesos.filter(p => p.fecha !== f); S.pesos.push({ fecha: f, kg: v }); guardar(); render();
  },
  nivel: a => {
    const [id, dlt] = a.split(':'); const e = EJ[id], st = S.ejercicios[id];
    st.nivel = Math.min(e.niveles.length - 1, Math.max(0, st.nivel + +dlt)); st.objetivo = e.rango[0]; st.racha = 0;
    st.hist.push({ fecha: hoyStr(), nivel: st.nivel, objetivo: st.objetivo, manual: true }); guardar(); hoja(fichaEj(id));
  },
  pausarEj: id => { S.ejercicios[id].pausado = !S.ejercicios[id].pausado; guardar(); hoja(fichaEj(id)); },
  exportar: q => exportar(q),
  cuota: d => { S.ajustes.cuota = Math.min(7, Math.max(1, S.ajustes.cuota + +d)); guardar(); render(); },
  sonido: () => { S.ajustes.sonido = !S.ajustes.sonido; guardar(); render(); },
  borrarSesion: id => { if (confirm('¿Borrar esta sesión?')) { S.sesiones = S.sesiones.filter(s => s.id !== id); guardar(); render(); } },
  reiniciar: () => { if (confirm('Esto borra TODO. ¿Exportaste un respaldo?') && confirm('¿Seguro? No se puede deshacer.')) { localStorage.removeItem(CLAVE); cargar(); render(); } },
};

// ============ Tooltip para gráficos ============
function tooltip() {
  const t = $('#tip');
  const show = e => { const el = e.target.closest('[data-tip]'); if (!el) { t.hidden = true; return; } t.textContent = el.dataset.tip; t.hidden = false; const r = el.getBoundingClientRect(); t.style.left = Math.min(innerWidth - t.offsetWidth - 8, Math.max(8, r.left + r.width / 2 - t.offsetWidth / 2)) + 'px'; t.style.top = (r.top + scrollY - t.offsetHeight - 6) + 'px'; };
  document.addEventListener('pointerover', show); document.addEventListener('pointerdown', show);
}

// ============ Inicio ============
cargar(); guardar();
document.querySelectorAll('nav button').forEach(b => b.onclick = () => ir(b.dataset.v));
document.addEventListener('change', e => { if (e.target.id === 'importIn' && e.target.files[0]) importar(e.target.files[0]); });
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible' && P) pedirWakeLock(); });
tooltip();
render();
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) navigator.serviceWorker.register('sw.js').catch(() => { });
