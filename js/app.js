'use strict';
// Vistas, temporizador y almacenamiento. Las reglas están en reglas.js; los datos, en datos.js.
const CLAVE = 'entrenoApp.v1';
const CLAVE_ANTERIOR = 'appEjercicio.v1'; // app anterior: solo se lee para exportar
const VERSION_APP = '2.1.1';

// ============ Almacén ============
let S;
function cargar() {
  try { S = JSON.parse(localStorage.getItem(CLAVE)); } catch { S = null; }
  const base = estadoVacio();
  if (!S) S = base;
  for (const k of Object.keys(base)) if (S[k] === undefined) S[k] = base[k];
  for (const k of Object.keys(base.config)) if (S.config[k] === undefined) S.config[k] = base.config[k];
  for (const k of Object.keys(base.juego)) if (S.juego[k] === undefined) S.juego[k] = base.juego[k];
  // Respaldo de "Mi entreno v2.1": el plan viene como { 1: { rutina, hora, minutos } } en vez de { dias: { 1: { rutina_id } } }.
  if (S.config.plan && !S.config.plan.dias) {
    const dias = {};
    for (let d = 1; d <= 7; d++) { const x = S.config.plan[d]; dias[d] = x && x.rutina ? { rutina_id: x.rutina, hora: String(x.hora || '').padStart(5, '0'), opcional: !!x.opcional, minutos_por_semana: d >= 6 ? x.minutos : undefined } : JSON.parse(JSON.stringify(PLAN_DEFECTO[d])); }
    S.config.plan = { dias };
  }
  if (!S.config.metas) S.config.metas = base.config.metas;
  for (const s of S.sesiones) if (!s.nombre && RUTINAS[s.rutina_id]) s.nombre = RUTINAS[s.rutina_id].nombre;
}
function guardar() { try { localStorage.setItem(CLAVE, JSON.stringify(S)); } catch (e) { aviso('No se pudo guardar: ' + e.message); } }
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 6);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const $ = s => document.querySelector(s);
const hoy = () => hoyStr();
const fmtFecha = f => { const d = aFecha(f); return `${['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'][d.getDay()]} ${d.getDate()} ${['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'][d.getMonth()]}`; };
const DIAS = ['', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];
const num = (n, d = 1) => n.toFixed(d).replace('.', ',');

// ============ Navegación ============
let vista = 'hoy';
const sub = { comida: 'hoy', progreso: 'resumen', biblioteca: 'ejercicios' };
function ir(v) { vista = v; render(); scrollTo(0, 0); }
function render() {
  document.querySelectorAll('nav button').forEach(b => b.setAttribute('aria-current', b.dataset.v === vista ? 'page' : 'false'));
  const m = $('#main');
  m.innerHTML = ({ hoy: vHoy, semana: vSemana, comida: vComida, progreso: vProgreso, biblioteca: vBiblioteca, ajustes: vAjustes })[vista]();
  enlazar(m);
  const cs = $('#calscroll'); if (cs) { const h = cs.querySelector('i.hoy'); cs.scrollLeft = h ? Math.max(0, h.offsetLeft - cs.clientWidth / 2) : 0; }
}
function enlazar(root) {
  root.querySelectorAll('[data-a]').forEach(el => el.addEventListener('click', ev => { ev.preventDefault(); ev.stopPropagation(); ACC[el.dataset.a](el.dataset.x, el); }));
}
const ICO_AJUSTES = '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true"><path d="M4 7h9M19 7h1M4 17h1M11 17h9"/><circle cx="16" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/></svg>';
function cabecera(titulo, sobre, bajada) {
  return `<header class="top"><div><p class="mono">${sobre || ''}</p><h1>${titulo}</h1>${bajada ? `<p class="m">${bajada}</p>` : ''}</div><button class="ico" data-a="ir" data-x="ajustes" aria-label="Ajustes">${ICO_AJUSTES}</button></header>`;
}
function tabs(grupo, lista) {
  return `<div class="tabs" role="tablist">${lista.map(([k, n]) => `<button role="tab" aria-selected="${sub[grupo] === k}" data-a="tab" data-x="${grupo}:${k}">${n}</button>`).join('')}</div>`;
}
let avisoT;
function aviso(t) { const a = $('#aviso'); a.textContent = t; a.hidden = false; clearTimeout(avisoT); avisoT = setTimeout(() => a.hidden = true, 3500); }

// ============ Piezas comunes ============
function dibujo(ej, nivel) {
  const e = EJ[ej]; const P = e.patron && PATRONES[e.patron];
  if (P && nivel && DIB_NIVEL[e.patron] && DIB_NIVEL[e.patron][nivel - 1]) return DIB_NIVEL[e.patron][nivel - 1];
  return DIB_EJ[ej] ? DIB_EJ[ej].svg : '';
}
function nivelTxt(ej) {
  const e = EJ[ej]; if (!e.patron) return '';
  const n = nivelDe(S, e.patron); const [t, d] = PATRONES[e.patron].niveles[n - 1];
  return `Nivel ${n}: ${t}${d ? ' · ' + d : ''}`;
}
function casilla(id, on, texto, extra = '') { return `<button class="chk ${on ? 'on' : ''}" role="checkbox" aria-checked="${!!on}" data-a="habito" data-x="${id}" ${extra}><span class="caja">${on ? '✓' : ''}</span><span>${texto}</span></button>`; }
function chips(nombre, valores, sel, fmt = v => v) { return `<div class="chips" data-grupo="${nombre}">${valores.map(v => `<button class="chip ${String(v) === String(sel) ? 'on' : ''}" data-a="chip" data-x="${nombre}:${v}">${fmt(v)}</button>`).join('')}</div>`; }
function escalaEsfuerzo(sel) {
  return `<div class="esf"><div class="escala"></div><div class="esf-num" data-grupo="esfuerzo">${[1, 2, 3, 4, 5, 6, 7, 8, 9, 10].map(v => `<button class="chip ${v === sel ? 'on' : ''}" data-a="chip" data-x="esfuerzo:${v}" aria-label="Esfuerzo ${v}">${v}</button>`).join('')}</div><div class="escala-t"><span>1 casi nada</span><span>5 puedo hablar</span><span>7 me quedan unas 3</span><span>10 ni una más</span></div></div>`;
}
function puntos(hechos, cuota) { const n = Math.max(cuota, hechos); return `<div class="puntos" role="img" aria-label="${hechos} de ${cuota} días">${Array.from({ length: n }, (_, i) => `<i class="${i < hechos ? (i < cuota ? 'on' : 'on extra') : ''}"></i>`).join('')}</div>`; }
function barra(pct, clase = '') { return `<div class="barra ${clase}"><i style="width:${Math.max(0, Math.min(100, pct * 100))}%"></i></div>`; }

// ============ HOY ============
function vHoy() {
  const f = hoy(), w = semanaDe(f), sem = estadoSemana(S, w, f), plan = planDelDia(S, f);
  const xp = xpDetalle(S, f), nv = nivelJugador(xp.total);
  const hechas = S.sesiones.filter(s => s.fecha === f);
  const validaHoy = hechas.some(esValida);
  const faltan = Math.max(0, sem.cuota - sem.dias);
  const ensayo = f < INICIO;
  const h = hueco(S, f), sinComida = diasSinHabitos(S, f);
  let html = cabecera('Hoy', `${fmtFecha(f)} · ${ensayo ? 'Ensayo' : 'Semana ' + w} · ${TIPO_DIA_NOMBRE[tipoDia(S, f)]}`);
  if (ensayo) html += `<p class="nota">Modo ensayo: lo que registres antes del lunes 4 de enero se borra ese día. Tu peso y tus ajustes se quedan.</p>`;
  // Una sola tarjeta de retorno (Juego 8 y Alimentación 9.3)
  if (h >= 7 && !validaHoy) html += `<section class="card destacada"><h2>Retomar con un Express</h2><p class="m">15 minutos y listo. El plan vuelve ${h >= 21 ? 'a la dosis de la semana 1' : 'a la semana anterior'} y esta semana la cuota es 3.</p><button class="btn grande" data-a="empezar" data-x="R01:15">▶ Empezar Express</button></section>`;
  else if (sinComida >= 3 && Object.keys(S.habitos).length) html += `<section class="card destacada"><h2>Retomar con el desayuno</h2><p class="m">Marca solo el desayuno de hoy. Lo de los otros días no hace falta.</p></section>`;
  // Semana
  html += `<section class="card"><div class="fila"><b>${sem.estado === 'cumplida' ? '✓ Semana cumplida' : `Faltan ${faltan} ${faltan === 1 ? 'día' : 'días'} esta semana`}</b><span class="m">${sem.dias} de ${sem.cuota}</span></div>${puntos(sem.dias, sem.cuota)}
    <p class="m">${sem.estado === 'cumplida' ? 'Todo lo que sumes ahora es extra.' : `Comodín de la semana: disponible. Si al cerrar el domingo te falta 1 día, se usa solo.`}</p></section>`;
  // Hoy toca
  html += tarjetaEntreno(f, plan, hechas, validaHoy);
  // Ahora toca (comida)
  const toma = ahoraToca(S, f, horaStr());
  if (toma) html += tarjetaAhoraToca(f, toma);
  html += tarjetaCuidado(f);
  // Medidas
  const lun = lunesDe(f);
  const pesoSem = S.medidas.some(m => m.peso_kg != null && m.fecha >= lun && m.fecha <= f);
  if (!pesoSem) html += tarjetaMedida('peso', 'Peso de la semana', 'Lunes al despertar, antes de desayunar.');
  if ([1, 5, 9, 13].includes(w) && !S.medidas.some(m => m.cintura_cm != null && m.fecha >= lun && m.fecha <= f))
    html += tarjetaMedida('cintura', 'Cintura (semana ' + w + ')', 'Punto medio entre la última costilla y la cresta de la cadera, al final de una espiración normal.');
  // Respaldo
  const dr = S.respaldo.ultimo ? difDias(S.respaldo.ultimo.slice(0, 10), f) : 99;
  if (dr >= 14 && S.sesiones.length >= 3) html += `<section class="card"><div class="fila"><span>${S.respaldo.ultimo ? `Último respaldo hace ${dr} días.` : 'Aún no tienes respaldo.'}</span><button class="btn peq" data-a="exportarJSON">Respaldar</button></div></section>`;
  // Cierre de temporada
  if (w >= 13 && !S.juego.cierre) html += `<section class="card destacada"><h2>Cierre de la temporada 1</h2><p class="m">Mira tu resumen y responde una pregunta.</p><button class="btn" data-a="cierre">Ver cierre</button></section>`;
  html += `<p class="m centro">Nivel ${nv} · ${xp.total} XP</p>`;
  return html;
}
function tarjetaEntreno(f, plan, hechas, validaHoy) {
  const r = plan.rutina_id && RUTINAS[plan.rutina_id];
  const lista = hechas.map(s => `<li>✓ ${esc(s.nombre)} · ${s.minutos} min${esValida(s) ? '' : ' <span class="m">(no llega al mínimo)</span>'}</li>`).join('');
  if (validaHoy) return `<section class="card ok"><h2>Hoy ya entrenaste</h2><ul class="lista">${lista}</ul><div class="dos"><button class="btn sec" data-a="registrar" data-x="">+ Otra sesión</button><button class="btn sec" data-a="cambiarHoy">Cambiar plan</button></div></section>`;
  if (!r) return `<section class="card"><p class="m">Hoy toca</p><h2>Descanso</h2>${lista ? `<ul class="lista">${lista}</ul>` : ''}<div class="dos"><button class="btn sec" data-a="cambiarHoy">Entrenar igual</button><button class="btn sec" data-a="registrar" data-x="">Ya hice algo</button></div></section>`;
  const tarde = plan.opcional && horaStr() > HORA_LIMITE_EXPRESS;
  const d = plan.dosis; const w = d.w;
  const etiquetas = [plan.opcional ? 'Opcional' : '', d.liviana ? 'Semana liviana' : '', d.retorno ? 'Retomando' : '', plan.cambiado ? 'Cambiado' : ''].filter(Boolean);
  const examen = esSemanaExamen(w) && ['R02', 'R03'].includes(plan.rutina_id);
  const ejs = r.ejercicios ? r.ejercicios.filter(e => !estaPausado(S, e)) : [];
  return `<section class="card mision ${r.color}"><p class="m">Hoy toca${plan.hora ? ' · ' + plan.hora : ''}</p>
    <h2>${esc(r.nombre)} <span class="m">· ${plan.minutos} min</span></h2>
    ${etiquetas.length ? `<p>${etiquetas.map(t => `<span class="tag">${t}</span>`).join(' ')}</p>` : ''}
    <p>${esc(r.que)}</p>
    ${plan.opcional ? `<p class="m">${tarde ? 'Ya es tarde: mejor dormir. Saltarlo no gasta nada.' : `Solo si llegas antes de las ${HORA_LIMITE_EXPRESS} y la cama queda antes de las 23:15.`}</p>` : ''}
    ${ejs.length ? `<div class="mini-ej">${ejs.map(e => `<button data-a="verEj" data-x="${e}" aria-label="${esc(EJ[e].nombre)}">${dibujo(e, EJ[e].patron && nivelDe(S, EJ[e].patron))}<span>${esc(EJ[e].nombre.split(' ')[0])}</span></button>`).join('')}</div>` : ''}
    ${tarde ? `<button class="btn sec ancho" data-a="empezar" data-x="${plan.rutina_id}:${plan.minutos}">Hacerlo igual</button>` : `<button class="btn grande" data-a="empezar" data-x="${plan.rutina_id}:${plan.minutos}">▶ Empezar</button>`}
    <div class="dos"><button class="btn sec" data-a="registrar" data-x="${plan.rutina_id}:${plan.minutos}">Ya la hice</button><button class="btn sec" data-a="cambiarHoy">Cambiar</button></div>
    ${examen ? `<button class="btn sec ancho naranja" data-a="examen">Examen de nivel (semana ${w})</button>` : ''}
    ${lista ? `<ul class="lista">${lista}</ul>` : ''}</section>`;
}
function tarjetaAhoraToca(f, toma) {
  const m = menuDelDia(S, f), mp = metasProteina(S, f), h = habito(S, f);
  const meta = toma === 't4' ? mp.t4 : mp.toma;
  const nombre = TOMAS.find(t => t[0] === toma)[1];
  let plato = m[toma], cuerpo;
  if (toma === 't2' && !plato) cuerpo = `<p><b>Almuerzo de la empresa</b></p><p class="m">${esc(REGLA_EMPRESA[1])} ${esc(REGLA_EMPRESA[2])}</p>`;
  else if (plato === 'libre') cuerpo = `<p><b>Almuerzo libre</b></p><p class="m">Idea: ${esc(PLATOS[m.idea].nombre)}. Proteína primero.</p>`;
  else { const p = PLATOS[plato]; cuerpo = `<p><b>${plato} · ${esc(p.nombre)}</b> <span class="etq gr prot" title="Proteína aproximada, por verificar">≈ ${num(p.p, 0)} g proteína</span></p><p class="m">${esc(p.ing)}${m.envase && toma === 't3' ? ' · En envase, a temperatura ambiente.' : ''}</p>`; }
  if (toma === 't4') cuerpo += `<p class="m">Después de entrenar o al llegar, 30 a 90 min antes de dormir.</p>`;
  return `<section class="card"><p class="m">Ahora toca · ${nombre} · meta ${meta} g</p>${cuerpo}${casilla(toma, h[toma], 'Hecho, con proteína')}</section>`;
}
function tarjetaCuidado(f) {
  const h = habito(S, f), meta = aguaMeta(S, f), vasos = h.agua_vasos || 0, ds = diaSemana(f);
  const manana = horaStr() < '12:00';
  const meditoSemana = Object.entries(S.habitos).some(([k, v]) => v.meditacion && lunesDe(k) === lunesDe(f));
  const nombreToma = { t1: 'Desayuno', t2: 'Almuerzo', t3: 'Cena', t4: 'Noche' };
  let html = `<section class="card"><div class="fila"><h2>Comida y cuidado</h2><span class="m">${tomasOk(h)} de 4 tomas</span></div>
    <div class="tomas">${TOMAS.map(([k]) => casilla(k, h[k], nombreToma[k])).join('')}</div>
    ${casilla('media_manana', h.media_manana, 'Media mañana (opcional)')}
    ${ds <= 2 ? casilla('almuerzo_propio', h.almuerzo_propio, 'Llevé mi almuerzo') : ''}
    <div class="fila"><b>Agua</b><span class="m">${vasos} de ${meta} vasos</span></div>
    <div class="vasos">${Array.from({ length: meta }, (_, i) => `<button class="vaso ${i < vasos ? 'on' : ''}" data-a="agua" data-x="${i + 1}" aria-label="Vaso ${i + 1}"></button>`).join('')}</div>`;
  if (manana || h.sueno_ok) html += casilla('sueno_ok', h.sueno_ok, `Dormí lo suficiente (${metaSueno(S, f)})`);
  const ayer = habito(S, sumarDias(f, -1)), anteayer = habito(S, sumarDias(f, -2));
  if (!manana && !h.sueno_ok && S.habitos[sumarDias(f, -1)] && !ayer.sueno_ok && S.habitos[sumarDias(f, -2)] && !anteayer.sueno_ok) html += `<p class="m">Esta noche, cama antes.</p>`;
  if (meditoSemana && !h.meditacion) html += `<p class="m">✓ Meditación de esta semana hecha.</p>`;
  else html += casilla('meditacion', h.meditacion, ds >= 4 && !meditoSemana ? 'Meditación de la semana: aún falta (5 min o más)' : 'Meditación (1 por semana)');
  return html + `</section>`;
}
function tarjetaMedida(tipo, titulo, ayuda) {
  const lista = tipo === 'peso' ? pesosOrdenados(S) : cinturasOrdenadas(S);
  const ult = lista.length ? lista[lista.length - 1][tipo === 'peso' ? 'peso_kg' : 'cintura_cm'] : (tipo === 'peso' ? 81 : 90);
  borrador[tipo] = borrador[tipo] ?? ult;
  const paso = tipo === 'peso' ? 0.1 : 0.5;
  return `<section class="card"><b>${titulo}</b><p class="m">${ayuda}</p>
    <div class="stepper"><button class="btn sec" data-a="paso" data-x="${tipo}:-${paso * 5}">−${num(paso * 5)}</button><button class="btn sec" data-a="paso" data-x="${tipo}:-${paso}">−</button>
    <output id="out-${tipo}">${num(borrador[tipo])} ${tipo === 'peso' ? 'kg' : 'cm'}</output>
    <button class="btn sec" data-a="paso" data-x="${tipo}:${paso}">+</button><button class="btn sec" data-a="paso" data-x="${tipo}:${paso * 5}">+${num(paso * 5)}</button></div>
    <button class="btn ancho" data-a="guardarMedida" data-x="${tipo}">Guardar</button></section>`;
}
const borrador = {};

// ============ SEMANA ============
function vSemana() {
  const f = hoy(), w = semanaDe(f), lun = lunesDe(f), sem = estadoSemana(S, w, f), d = dosis(S, f);
  const j = jefe(S, f.slice(0, 7));
  const aerobico = S.sesiones.filter(x => x.fecha >= lun && x.fecha <= sumarDias(lun, 6) && ['caminata', 'natacion', 'jiujitsu'].includes(x.tipo)).reduce((a, x) => a + x.minutos, 0);
  let filas = '';
  for (let i = 0; i < 7; i++) {
    const dia = sumarDias(lun, i), p = planDelDia(S, dia), ss = S.sesiones.filter(s => s.fecha === dia);
    const r = p.rutina_id && RUTINAS[p.rutina_id], td = tipoDia(S, dia);
    const ok = ss.some(esValida);
    filas += `<li class="${dia === f ? 'hoy' : ''} borde-${r ? r.color : 'gris'}" data-a="cambiarDia" data-x="${dia}">
      <span class="d"><b>${DIAS[i + 1].slice(0, 3)}</b><small>${aFecha(dia).getDate()}</small></span>
      <span class="r">${r ? `${esc(r.nombre)} · ${p.minutos} min${p.opcional ? ' <small>(opcional)</small>' : ''}` : '<span class="m">Descanso</span>'}
        <small><span class="tag gris">${td}</span> ${ss.map(s => `✓ ${esc(s.nombre)} ${s.minutos}′`).join(' · ')}</small></span>
      <span class="e">${ok ? '<span class="punto verde"></span>' : ''}</span></li>`;
  }
  const est = { cumplida: '✓ Cumplida', en_curso: 'En curso', comodin: 'Con comodín', sin_completar: 'Sin completar', futura: '' }[sem.estado];
  return cabecera('Semana', `${f < INICIO ? 'Ensayo' : 'Semana ' + w} · desde el ${fmtFecha(lun)}`) +
    `<section class="card"><div class="fila"><b>${est}</b><span class="m">${sem.dias} de ${sem.cuota} días</span></div>${puntos(sem.dias, sem.cuota)}
     <p class="m">Cuota ${sem.cuota}${sem.cuota === 3 ? (w <= 5 ? ' (bloque 1)' : esSemanaExamen(w) ? ' (semana liviana)' : ' (semana de retorno)') : ''}. Comodín: se usa solo si al cerrar te falta 1 día.${d.liviana ? ' Semana liviana: 2 series y unos 70 % del cardio.' : ''}${esSemanaExamen(w) ? ' Esta semana hay examen de nivel.' : ''}</p></section>
    <section class="card"><ul class="dias">${filas}</ul><p class="m">Toca un día para mover o cambiar su sesión. El plan fijo se edita en Ajustes (arriba a la derecha).</p></section>
    <section class="card"><div class="fila"><b>Jefe del mes</b><span class="m">${j.dias} de ${j.meta} días</span></div>${barra(j.dias / j.meta, j.vencido ? 'ok' : 'naranja')}
     <p class="m">${j.vencido ? '✓ Vencido. Tienes una recompensa disponible.' : 'Días activos en el mes. La barra solo sube.'}</p></section>
    <section class="card">${titulo('Cardio de la semana', `${aerobico} de 150 min`)}${barra(aerobico / 150, aerobico >= 150 ? 'ok' : 'naranja')}<p class="m">150 min es la guía de la OMS. Tu plan sube poco a poco con la caminata y la natación.</p></section>
    <details class="card"><summary><b>¿Cómo funciona la semana?</b></summary><p class="m">Cada punto es un día con una sesión válida (fuerza o Express de 10 min o más, caminata o natación de 20 min o más). La meta es 3 días en las semanas 1 a 5, en las de examen y al volver de una pausa; 4 en las demás. Si al cerrar el domingo te falta 1 día, el comodín la da por cumplida. Una semana sin cumplir no te quita nada.</p></details>
    <section class="card"><b>Tipos de día</b><p class="m">N21: entreno a las 21:00 (mié, vie). NTARDE: llegas 22:00 a 22:30, solo Express (lun, mar, jue). M06: 6:00 (sáb, dom).</p></section>`;
}

// ============ COMIDA ============
function vComida() {
  const f = hoy(), mp = metasProteina(S, f);
  let html = cabecera('Comida', `Meta: ${mp.toma} g por toma · ${mp.t4} g en la noche`) + tabs('comida', [['hoy', 'Hoy'], ['semana', 'Semana'], ['sabado', 'Sábado'], ['reglas', 'Reglas']]);
  const nombreToma = Object.fromEntries(TOMAS);
  const platoHtml = (id, toma, m) => {
    if (id === null) return `<b>Empresa</b><p class="m">Reglas del almuerzo de la empresa</p>`;
    if (id === 'libre') return `<b>Libre</b><p class="m">Idea: ${m.idea} ${esc(PLATOS[m.idea].nombre)}</p>`;
    const p = PLATOS[id]; return `<b>${id} · ${esc(p.nombre)}</b> <span class="etq gr prot" title="Proteína aproximada, por verificar">≈ ${num(p.p, 0)} g proteína</span><p class="m">${esc(p.ing)}</p>${p.nota ? `<p class="m">${esc(p.nota)}</p>` : ''}`;
  };
  if (sub.comida === 'hoy') {
    const m = menuDelDia(S, f), h = habito(S, f);
    html += `<section class="card"><p class="m">${fmtFecha(f)} · ${TIPO_DIA_NOMBRE[tipoDia(S, f)]}${m.envase ? ' · cena en envase' : ''}</p>${TOMAS.map(([k, n]) => `<div class="toma"><p class="m">${n} · meta ${k === 't4' ? mp.t4 : mp.toma} g</p>${platoHtml(m[k], k, m)}${casilla(k, h[k], 'Hecho')}</div>`).join('')}</section>
    <section class="card"><b>Media mañana (opcional)</b><p class="m">Fruta más 1 huevo sancochado, un yogur o un puñado de maní.</p></section>
    <section class="card"><b>Si el día salió torcido</b>${RESCATE.map(([t, d]) => `<p><b>${t}.</b> <span class="m">${d}</span></p>`).join('')}</section>`;
  } else if (sub.comida === 'semana') {
    html += `<section class="card"><div class="tabla-scroll"><table class="tabla"><thead><tr><th>Día</th><th>Desayuno</th><th>Almuerzo</th><th>Cena</th><th>Noche</th></tr></thead><tbody>${[1, 2, 3, 4, 5, 6, 7].map(d => { const m = MENU_BASE[d]; const t2 = m.t2 === null ? 'Empresa' : m.t2 === 'libre' ? 'Libre' : m.t2 + (m.t2DesdeSemana ? '*' : ''); return `<tr><td>${DIAS[d].slice(0, 3)}</td><td>${m.t1}</td><td>${t2}</td><td>${m.t3}${m.envase ? ' 🥡' : ''}</td><td>${m.t4}</td></tr>`; }).join('')}</tbody></table></div>
      <p class="m">* El martes es almuerzo propio desde la semana 5; antes, empresa. 🥡 = en envase. El menú se cambia cada 4 semanas, no cada día.</p></section>
      <section class="card"><b>Platos</b>${Object.entries(PLATOS).map(([id, p]) => `<p><b>${id}</b> ${esc(p.nombre)} <span class="m">≈ ${num(p.p, 0)} g · ${nombreToma[p.toma]}</span></p>`).join('')}
      <p class="m">La proteína de los platos sale de tablas de composición con valores aún por verificar. Si una etiqueta dice otra cosa, manda la etiqueta.</p></section>`;
  } else if (sub.comida === 'sabado') {
    const k = lunesDe(f), sab = S.sabado[k] || {};
    const lista = (pref, items) => items.map((t, i) => `<button class="chk ${sab[pref + i] ? 'on' : ''}" role="checkbox" aria-checked="${!!sab[pref + i]}" data-a="sabado" data-x="${pref + i}"><span class="caja">${sab[pref + i] ? '✓' : ''}</span><span>${esc(t)}</span></button>`).join('');
    const hp = SABADO_PREP.filter((_, i) => sab['p' + i]).length, hc = SABADO_COMPRAS.filter((_, i) => sab['c' + i]).length;
    html += `<section class="card"><div class="fila"><h2>Compras</h2><span class="m">${hc} de ${SABADO_COMPRAS.length}</span></div>${barra(hc / SABADO_COMPRAS.length)}${lista('c', SABADO_COMPRAS)}</section>
      <section class="card"><div class="fila"><h2>Preparación (50 a 60 min)</h2><span class="m">${hp} de ${SABADO_PREP.length}</span></div>${barra(hp / SABADO_PREP.length)}${lista('p', SABADO_PREP)}
      <p class="m">Enfría arroz y fréjol en recipientes bajos y al frío en menos de 1 hora. De sábado a martes son 3 días en nevera.</p></section>`;
  } else {
    html += `<section class="card"><h2>Almuerzo de la empresa</h2><ol>${REGLA_EMPRESA.map(r => `<li>${esc(r)}</li>`).join('')}</ol></section>
      <section class="card"><h2>Toque asiático</h2>${TOQUE_ASIATICO.map(([t, d]) => `<p><b>${t}.</b> <span class="m">${d}</span></p>`).join('')}</section>
      <section class="card"><h2>Cuidado</h2>${CUIDADO.map(([t, d]) => `<p><b>${t}.</b> <span class="m">${d}</span></p>`).join('')}</section>
      <section class="card"><p class="m">Sin contar calorías. La app no da consejo médico.</p></section>`;
  }
  return html;
}

// ============ PROGRESO ============
function vProgreso() {
  const f = hoy();
  let html = cabecera('Cómo vas', 'Progreso', 'Solo suma: nada se pierde si fallas una semana.') + tabs('progreso', [['resumen', 'Resumen'], ['cuerpo', 'Cuerpo'], ['niveles', 'Niveles'], ['premios', 'Premios']]);
  return html + ({ resumen: pResumen, cuerpo: pCuerpo, niveles: pNiveles, premios: pPremios })[sub.progreso](f);
}
const MESES_C = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];
const cortaF = f => `${+f.slice(8)} ${MESES_C[+f.slice(5, 7) - 1]}`;
const COLOR_TIPO = { fuerza: 'fz', express: 'ex', movilidad: 'mv', caminata: 'cd', natacion: 'cd', jiujitsu: 'cd' };
function titulo(t, d) { return `<div class="titulo fila"><h2>${t}</h2>${d != null ? `<span class="mono">${d}</span>` : ''}</div>`; }
function etiqueta(c, t) { return `<span class="etq ${c}">${t}</span>`; }
function cifras(items, dos) { return `<div class="cifras${dos ? ' dosx' : ''}">${items.map(([b, s]) => `<div><b>${b}</b><span>${s}</span></div>`).join('')}</div>`; }
function metaFila(accion, texto, pasos) { return `<div class="metafila"><div><small>Meta</small><b>${texto}</b></div>${pasos.map(([d, t]) => `<button class="btn sec" data-a="${accion}" data-x="${d}" aria-label="${t} a la meta">${t}</button>`).join('')}</div>`; }

function pResumen(f) {
  const xp = xpDetalle(S, f), nv = nivelJugador(xp.total), resto = xp.total % JUEGO.xpPorNivel;
  const ss = semanas(S, f).filter(e => e.w >= 1), cumplidas = ss.filter(cuentaCumplida).length;
  let o = `<section class="card">${titulo(`Puntos · nivel ${nv}`, `${resto} de ${JUEGO.xpPorNivel} XP`)}${barra(resto / JUEGO.xpPorNivel, 'ok')}
    <p class="m">Ganas XP al entrenar, comer bien, dormir y cumplir la semana. Es aparte de los niveles de cada ejercicio. Llevas ${xp.total} XP: ejercicio ${xp.sesiones + xp.semanas}, cuidado ${xp.cuidado}, medidas ${xp.medidas}, exámenes ${xp.examenes}.</p></section>`;
  o += tarjetaTemporada(f) + calendarioAnual(f);
  o += cifras([[cumplidas, 'semanas cumplidas'], [`${meditacionesAnio(S, f < '2027-01-01' ? '2027' : f.slice(0, 4))}`, 'de 52 meditaciones']]);
  // Constancia y minutos: últimas 13 semanas
  const ult = ss.slice(-13);
  if (ult.length) {
    o += `<section class="card">${titulo('Constancia', 'días por semana')}<div class="cols">${ult.map(e => `<div title="Semana ${e.w}: ${e.dias} de ${e.cuota}"><div class="col"><i class="${cuentaCumplida(e) ? 'fz' : e.estado === 'en_curso' ? 'na' : 'gr'}" style="height:${Math.min(7, e.dias) / 7 * 100}%"></i><u style="bottom:${e.cuota / 7 * 100}%"></u></div><small>${e.w}${e.estado === 'comodin' ? '•' : ''}</small></div>`).join('')}</div>
      <p class="m">La raya es la meta de la semana. Verde: cumplida (• con comodín). Naranja: en curso.</p></section>`;
    const datos = ult.map(e => { const l = lunesDeSemana(e.w), r = { fz: 0, cd: 0, mv: 0 }; for (const s of S.sesiones) if (s.fecha >= l && s.fecha <= sumarDias(l, 6)) r[{ ex: 'fz' }[COLOR_TIPO[s.tipo]] || COLOR_TIPO[s.tipo] || 'fz'] += s.minutos; return r; });
    const tope = Math.max(60, ...datos.map(d => d.fz + d.cd + d.mv)), aer = datos[datos.length - 1].cd;
    o += `<section class="card">${titulo('Minutos por tipo', 'por semana')}<div class="cols">${datos.map((d, i) => `<div title="${d.fz + d.cd + d.mv} min"><div class="col pila">${['fz', 'cd', 'mv'].map(k => d[k] ? `<i class="${k}" style="height:${d[k] / tope * 100}%"></i>` : '').join('')}</div><small>${ult[i].w}</small></div>`).join('')}</div>
      <div class="leyenda">${etiqueta('fz', 'Fuerza y Express')}${etiqueta('cd', 'Caminata y natación')}${etiqueta('mv', 'Movilidad')}</div>
      <p class="m">Aeróbico esta semana: ${aer} min.${aer < 150 ? ' La OMS sugiere 150; con este plan es normal llegar de a poco.' : ' Cumples los 150 de la OMS.'}</p></section>`;
  }
  return o;
}
function tarjetaTemporada(f) {
  if (f < INICIO) return '';
  const t = temporada(S, f), w = semanaDe(f);
  if (w > 17) return '';
  return `<section class="card">${titulo(w > 13 ? 'Cierre de la temporada 1' : 'Temporada 1', `${t.cumplidas} de 13 semanas`)}<div class="escalones">${t.semanas.map(e => `<i class="${cuentaCumplida(e) ? 'on' : e.w === w ? 'ya' : ''}" title="Semana ${e.w}"></i>`).join('')}</div>
    <p class="m">${t.completada ? 'Temporada completada. ' : ''}Con 10 semanas cumplidas de 13 ganas un equipo. Termina el ${fmtFecha(sumarDias(INICIO, 90))}.</p>
    ${w >= 13 && !S.juego.cierre ? '<button class="btn ancho naranja" data-a="cierre">Cerrar la temporada</button>' : ''}</section>`;
}
function calendarioAnual(f) {
  const anio = f < '2027-01-01' ? '2027' : f.slice(0, 4), meta = S.config.metas.dias, dias = diasAnio(S, anio);
  const porDia = {}; let minutos = 0;
  for (const s of S.sesiones) if (s.fecha.startsWith(anio) && s.fecha <= f && esValida(s)) { minutos += s.minutos; if (!porDia[s.fecha] || s.minutos > porDia[s.fecha].minutos) porDia[s.fecha] = s; }
  const ini = anio === INICIO.slice(0, 4) ? INICIO : anio + '-01-01', fin = anio + '-12-31';
  const esperados = f < ini ? 0 : Math.round(meta * Math.min(1, (difDias(ini, f) + 1) / (difDias(ini, fin) + 1)));
  const dif = dias - esperados;
  // Racha de semanas cumplidas seguidas
  const ss = semanas(S, f).filter(e => e.w >= 1 && e.estado !== 'en_curso'); let racha = 0, mejor = 0, r = 0;
  for (const e of ss) { r = cuentaCumplida(e) ? r + 1 : 0; mejor = Math.max(mejor, r); } racha = r;
  const primero = lunesDe(anio + '-01-01'), nSem = Math.floor(difDias(primero, fin) / 7) + 1;
  let meses = '', celdas = '';
  for (let w = 0; w < nSem; w++) {
    const lun = sumarDias(primero, w * 7), dom = sumarDias(lun, 6);
    meses += `<span>${dom.startsWith(anio) && +dom.slice(8) <= 7 ? MESES_C[+dom.slice(5, 7) - 1] : ''}</span>`;
    for (let d = 0; d < 7; d++) {
      const x = sumarDias(lun, d);
      if (!x.startsWith(anio)) { celdas += '<i class="no"></i>'; continue; }
      const s = porDia[x], txt = `${fmtFecha(x)}: ${s ? `${esc(s.nombre || TIPOS[s.tipo].nombre)}, ${s.minutos} min` : x > f ? 'aún no llega' : 'sin sesión'}`;
      celdas += `<i class="${s ? 'si ' + COLOR_TIPO[s.tipo] : x > f || x < ini ? 'fut' : ''}${x === f ? ' hoy' : ''}" data-t="${txt}"></i>`;
    }
  }
  return `<section class="card">${titulo(`Ejercicio ${anio}`, `${dias} de ${meta} días`)}${barra(dias / meta, 'ok')}
    <div class="cal"><div class="cal-dias"><span></span><span>Lun</span><span></span><span>Mié</span><span></span><span>Vie</span><span></span><span>Dom</span></div>
    <div class="cal-scroll" id="calscroll"><div class="cal-meses">${meses}</div><div class="cal-red" id="calred">${celdas}</div></div></div>
    <p class="m" id="celda" aria-live="polite">${f < INICIO ? 'Empieza a contar el lunes 4 de enero.' : 'Toca un cuadro para ver ese día.'}</p>
    <div class="leyenda">${etiqueta('fz', 'Fuerza')}${etiqueta('ex', 'Express')}${etiqueta('cd', 'Caminata y natación')}${etiqueta('mv', 'Movilidad')}</div>
    ${metaFila('metaDias', `${meta} días en ${anio}`, [[-5, '−5'], [5, '+5']])}</section>
  ${cifras([[`${Math.round(dias / Math.max(1, meta) * 100)} %`, 'de la meta anual'], [dif >= 0 ? `+${dif}` : `${-dif}`, `${dif >= 0 ? 'días sobre el ritmo' : 'días para ir a ritmo'} (${esperados} a hoy)`],
    [`${Math.floor(minutos / 60)} h ${minutos % 60} min`, 'tiempo invertido'], [racha, `semanas seguidas · mejor: ${mejor}`]], true)}`;
}
function graficoLinea(lista, campo, metaVal, u) {
  if (!lista.length) return '<p class="m">Sin registros todavía. El primero marca tu punto de partida.</p>';
  const pts = lista.map(m => ({ f: m.fecha, v: m[campo] }));
  const v = pts.map(p => p.v).concat(metaVal ?? []), lo = Math.min(...v), hi = Math.max(...v), mg = Math.max(0.5, (hi - lo) * 0.12), min = lo - mg, max = hi + mg;
  const f0 = pts[0].f, largo = Math.max(28, difDias(f0, pts[pts.length - 1].f));
  const x = f => 34 + difDias(f0, f) / largo * 276, y = k => 14 + (max - k) / (max - min) * 104;
  const media = pts.map(p => { const l = pts.filter(q => { const d = difDias(q.f, p.f); return d >= 0 && d < 28; }); return `${x(p.f).toFixed(1)},${y(l.reduce((a, q) => a + q.v, 0) / l.length).toFixed(1)}`; });
  return `<svg class="graf" viewBox="0 0 320 140" role="img" aria-label="De ${num(pts[0].v)} a ${num(pts[pts.length - 1].v)} ${u}">
    ${[hi, lo].filter((k, i, a) => !i || a[0] !== k).map(k => `<text x="0" y="${y(k) + 4}">${num(k)}</text>`).join('')}
    ${metaVal != null ? `<line class="meta" x1="34" x2="314" y1="${y(metaVal)}" y2="${y(metaVal)}"/><text class="tm" x="314" y="${y(metaVal) - 5}" text-anchor="end">meta</text>` : ''}
    <polyline class="linea" points="${media.join(' ')}"/>${pts.map(p => `<circle class="pto" cx="${x(p.f).toFixed(1)}" cy="${y(p.v).toFixed(1)}" r="3.5"><title>${fmtFecha(p.f)}: ${num(p.v)} ${u}</title></circle>`).join('')}
    <text x="34" y="136">${cortaF(f0)}</text>${pts.length > 1 ? `<text x="314" y="136" text-anchor="end">${cortaF(pts[pts.length - 1].f)}</text>` : ''}</svg>`;
}
function pCuerpo(f) {
  const bloque = (tipo, nombre, u, lista, campo, metaVal, accion, pasos, nota, ayuda) => {
    const t = tendencia(lista, campo, f), ult = lista.length ? lista[lista.length - 1][campo] : null;
    const falta = metaVal != null && ult != null ? Math.round((ult - metaVal) * 10) / 10 : null;
    const tend = t == null ? (lista.length ? 'Tendencia: se ve desde las 4 semanas de registros' : '') : t === 0 ? 'Igual que hace 4 semanas' : `${t > 0 ? '+' : '−'}${num(Math.abs(t))} ${u} en 4 semanas`;
    borrador[tipo] = borrador[tipo] ?? (ult ?? (tipo === 'peso' ? 81 : 90));
    const paso = tipo === 'peso' ? 0.1 : 0.5;
    return `<section class="card">${titulo(nombre, ult != null ? `${num(ult)} ${u}` : '—')}${graficoLinea(lista, campo, metaVal, u)}
      <div class="registro"><p class="m">${ayuda}</p><div class="stepper"><button class="btn sec" data-a="paso" data-x="${tipo}:-${paso * 5}">−${num(paso * 5)}</button><button class="btn sec" data-a="paso" data-x="${tipo}:-${paso}">−</button><output id="out-${tipo}">${num(borrador[tipo])} ${u}</output><button class="btn sec" data-a="paso" data-x="${tipo}:${paso}">+</button><button class="btn sec" data-a="paso" data-x="${tipo}:${paso * 5}">+${num(paso * 5)}</button></div>
      <button class="btn ancho" data-a="guardarMedida" data-x="${tipo}">Registrar ${nombre.toLowerCase()}</button></div>
      ${metaFila(accion, metaVal == null ? 'sin definir' : `${num(metaVal)} ${u}`, pasos)}
      ${falta == null ? '' : `<p>${falta > 0 ? `Faltan <b>${num(falta)} ${u}</b>` : '<b>Meta alcanzada</b>'}</p>`}<p class="m">${tend ? tend + '. ' : ''}${nota}</p>
      ${lista.length ? `<details><summary>Últimos registros</summary>${[...lista].reverse().slice(0, 8).map(m => `<div class="fila reg"><span>${fmtFecha(m.fecha)} · <b>${num(m[campo])} ${u}</b></span><button class="btn peq peligro" data-a="borrarMedida" data-x="${m.fecha}:${campo}">Borrar</button></div>`).join('')}</details>` : ''}</section>`;
  };
  const p = pesosOrdenados(S), c = cinturasOrdenadas(S);
  const metaP = S.config.metas.peso ?? (p.length ? Math.round((p[0].peso_kg - 5) * 10) / 10 : null);
  return bloque('peso', 'Peso', 'kg', p, 'peso_kg', metaP, 'metaPeso', [[-0.5, '−0,5'], [0.5, '+0,5']], 'Mira la línea, no el punto: un solo pesaje varía mucho. 5 kg en el año son unos 0,4 kg cada 4 semanas.', 'Lunes al despertar, antes de desayunar.')
    + bloque('cintura', 'Cintura', 'cm', c, 'cintura_cm', S.config.metas.cintura, 'metaCintura', [[-1, '−1'], [1, '+1']], 'Mide en las semanas 1, 5, 9 y 13.', 'Al soltar el aire, a media altura entre la última costilla y la cadera.');
}
const GRUPOS_NIVEL = [['Piernas y glúteos', ['PIERNAS', 'CADERA', 'PUENTE', 'LATERAL', 'PANTORRILLAS']], ['Brazos y espalda', ['EMPUJE', 'TIRAR']], ['Abdomen y tronco', ['PLANCHA', 'BIRDDOG', 'DEADBUG']], ['Cardio', ['CARDIO', 'NATACION']]];
function pNiveles(f) {
  const ensayo = f < INICIO, w = ensayo ? 0 : semanaDe(f), pos = ensayo ? 0 : (w - 1) % 5 + 1, examenW = ensayo ? 5 : Math.ceil(w / 5) * 5;
  const ex = !ensayo && esSemanaExamen(w);
  const info = Object.fromEntries(Object.keys(PATRONES).map(k => [k, PATRONES[k].sinExamen || ensayo ? null : habilitacion(S, k, ex ? w : examenW)]));
  const listos = ex ? Object.values(info).filter(a => a && a.ok && !a.yaHecho).length : 0;
  const ahora = ensayo ? `Empiezas el 4 de enero. Tu primer examen es la semana del ${cortaF(lunesDeSemana(5))}.` : ex ? (listos ? `Esta es la semana de examen: tienes ${listos} ${listos === 1 ? 'ejercicio listo' : 'ejercicios listos'}.` : 'Esta es la semana de examen. No te queda ninguno por rendir.') : `Vas en la semana ${pos} de 5. El próximo examen es la semana del ${cortaF(lunesDeSemana(examenW))}.`;
  let o = `<section class="card guia"><h2>Para qué sirven</h2><p>Cada ejercicio tiene versiones, de fácil a difícil. Cuando una ya te sale cómoda, pasas a la siguiente. Así el músculo sigue trabajando y no te saltas pasos.</p>
    <div class="ejemplo" aria-label="Ejemplo con la flexión">${['Pared', 'Mesa', 'Silla baja', 'Piso'].map((t, i) => `<span class="${i === 1 ? 'yo' : ''}" style="--alto:${28 + i * 18}px"><i></i>${t}</span>`).join('')}</div><p class="m">Ejemplo: la flexión. Empiezas en la mesa y vas bajando el apoyo.</p>
    <h2 class="sep">Cómo se sube</h2><div class="bloque">${[1, 2, 3, 4, 5].map(k => `<span class="${k === 5 ? 'ex' : ''} ${k === pos ? 'ya' : ''}">${k === 5 ? 'Examen' : `Sem. ${k}`}</span>`).join('')}</div>
    <ol class="pasos"><li><b>Entrena 4 semanas</b> en tu nivel. La app ya sabe cuál te toca.</li><li><b>Al registrar</b>, marca los ejercicios en los que llegaste a 12 repeticiones sin sufrir.</li><li><b>En la semana 5</b> pruebas una serie de la versión siguiente. Con 8 repeticiones bien hechas (20 s en la plancha), subes. Si no, sigues igual y pruebas en 5 semanas.</li></ol>
    <p class="ahora"><b>${ahora}</b></p>${ex && listos ? '<button class="btn ancho naranja" data-a="examen">Hacer el examen</button>' : ''}</section>`;
  const fila = k => {
    const P = PATRONES[k], n = nivelDe(S, k), a = info[k], tope = n >= P.niveles.length, ult = S.examenes.filter(e => e.patron === k).pop();
    const nv = ([t, d]) => `${esc(t)}${d ? ', ' + esc(d).toLowerCase() : ''}`;
    const estado = tope ? etiqueta('fz', 'Último nivel') : P.sinExamen ? etiqueta('gr', 'Sin examen') : a && a.yaHecho ? etiqueta('gr', 'Examen hecho') : ex && a && a.ok ? etiqueta('na', 'Rinde el examen') : a && a.ok ? etiqueta('fz', 'Listo') : etiqueta('gr', `Nivel ${n} de ${P.niveles.length}`);
    const req = (ok, t, s) => `<li class="${ok ? 'si' : ''}"><i>${ok ? '✓' : ''}</i><span>${t}<br><small>${s}</small></span></li>`;
    const plancha = P.ej === 'E06';
    return `<details class="card nivel"><summary><span class="fila"><b>${esc(EJ[P.ej].nombre)}</b>${estado}</span><span>Ahora: <b>${nv(P.niveles[n - 1])}</b>${tope ? '' : `<br><small>Después: ${nv(P.niveles[n])}</small>`}</span></summary>
      <div class="fila-fig mini">${P.niveles.map((l, i) => `<figure class="${i + 1 === n ? 'aqui' : i === n && !P.sinExamen ? 'prox' : ''}">${(DIB_NIVEL[k] || [])[i] || ''}<figcaption><b>${i + 1}. ${esc(l[0])}</b>${i + 1 === n ? 'Estás aquí' : i === n ? 'Sigue' : i + 1 < n ? 'Más fácil' : ''}</figcaption></figure>`).join('')}</div>
      ${tope ? '' : P.sinExamen ? '<p class="m">Este todavía no tiene examen en la app. Sube el tiempo poco a poco con el plan.</p>' : !a ? '' : a.yaHecho ? '<p class="m">Ya rendiste el examen de este bloque.</p>' : `<h3>${a.ok ? 'Cumples todo para el examen' : 'Qué te falta para el examen'}</h3><ul class="req">${req(a.cumplidas >= 3, 'Cumplir 3 de las 4 semanas', `Llevas ${Math.min(4, a.cumplidas)}`)}${req(a.llego12, plancha ? 'Aguantar 40 s sin sufrir' : 'Llegar a 12 repeticiones sin sufrir', 'Se marca al registrar la sesión, con esfuerzo 7 o menos')}${req(a.sinDolor, 'Entrenarlo sin dolor', estaPausado(S, P.ej) ? 'Está en pausa: reactívalo en su ficha' : a.sinDolor ? 'Sin dolor registrado' : 'Registraste dolor en este bloque')}</ul>`}
      ${ult ? `<p class="m">Último examen, ${fmtFecha(ult.fecha)}: ${{ sube: 'subiste', casi: 'casi', se_queda: 'te quedaste en tu nivel' }[ult.resultado]}.</p>` : ''}
      <div class="dos"><button class="btn sec" data-a="verEj" data-x="${P.ej}">Cómo se hace</button>${n > 1 && S.niveles[k] ? `<button class="btn sec" data-a="bajarNivel" data-x="${k}">Bajar un nivel</button>` : '<span></span>'}</div></details>`;
  };
  return o + titulo('Tus ejercicios', 'toca uno para ver más') + GRUPOS_NIVEL.map(([t, ks]) => `<h3>${t}</h3>${ks.filter(k => PATRONES[k]).map(fila).join('')}`).join('');
}
function pPremios(f) {
  const j = jefe(S, f.slice(0, 7)), L = S.juego.logros, R = S.juego.recompensas, disp = R.filter(r => !r.entregada_en);
  const mes = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'][+f.slice(5, 7) - 1];
  let o = f >= INICIO ? `<section class="card">${titulo(`Jefe de ${mes}`, `${j.dias} de ${j.meta} días`)}${barra(j.dias / j.meta, j.vencido ? 'ok' : 'naranja')}<p class="m">${j.vencido ? 'Vencido: ganaste el detalle del mes.' : 'Días activos en el mes. La barra solo sube.'} Jefes vencidos: ${S.juego.jefes_vencidos.length}.</p></section>` : '';
  o += `<section class="card">${titulo('Recompensas', `Guardadas: ${disp.length}`)}<p class="m">Jefe del mes: cocina, pastelería o juego de mesa. Temporada y 90 días: equipo. 180 días: un curso. Tope USD 20 a 25 cada una; puedes juntarlas.</p>${disp.length ? `<p><b>Disponible: USD ${20 * disp.length} a ${25 * disp.length}</b></p>` : ''}
    ${R.map(r => `<div class="premio"><div class="fila"><span><b>${{ detalle: 'Detalle del mes', equipo: 'Equipo', curso: 'Curso' }[r.categoria] || 'Recompensa'}</b><br><small>Ganada: ${fmtFecha(r.disponible_en)}</small></span>${r.entregada_en ? etiqueta('gr', 'Entregada') : `<button class="btn sec peq" data-a="entregar" data-x="${r.id}">Ya la tengo</button>`}</div>
      ${r.entregada_en ? `<div>${esc(r.nombre)}</div>` : `<input class="nombre-premio" data-premio="${r.id}" value="${esc(r.nombre_elegido || '')}" placeholder="¿Qué vas a elegir?" aria-label="Qué vas a elegir" maxlength="60">`}</div>`).join('') || '<p class="m">Aún no hay ninguna.</p>'}
    ${RECOMPENSAS_FIJAS.filter(r => !R.some(x => x.id === r.id)).map(r => `<div class="premio bloq"><div class="fila"><span>🔒 ${esc(r.nombre)}</span><small>${LOGROS.find(l => l[0] === r.disparador)[1]}</small></div></div>`).join('')}</section>`;
  o += titulo('Logros', `${L.length} de ${LOGROS.length}`) + LOGROS.map(([id, n, c]) => { const l = L.find(x => x.id === id); return `<div class="card logro ${l ? 'ok' : ''}"><div class="fila"><div><b>${l ? '★' : '☆'} ${n}</b><div class="m">${c}</div></div>${l ? etiqueta('fz', fmtFecha(l.fecha)) : etiqueta('gr', 'Por lograr')}</div></div>`; }).join('');
  return o;
}

// ============ BIBLIOTECA ============
const GRUPOS_BIB = [
  ['pi', 'Piernas y glúteos', ['E01', 'E03', 'E07', 'E08', 'E10']],
  ['br', 'Brazos y espalda', ['E02', 'E04']],
  ['ab', 'Abdomen y tronco', ['E05', 'E06', 'E09']],
  ['mv', 'Espalda y movilidad', ['E11', 'E12', 'E13', 'E14', 'E15', 'E16']],
  ['cd', 'Cardio', ['E19', 'E20']],
  ['gr', 'Calentamiento', ['E17', 'E18']],
];
const COLOR_RUT = { verde: 'fz', naranja: 'cd', morado: 'mv', gris: 'gr' };
let filtroBib = '';
function vBiblioteca() {
  let html = cabecera('Biblioteca', 'Referencia', 'Cómo se hace cada cosa. El color dice de qué es.') + tabs('biblioteca', [['ejercicios', 'Ejercicios'], ['rutinas', 'Rutinas'], ['guia', 'Guía']]);
  if (sub.biblioteca === 'ejercicios') {
    html += `<div class="chips filtro"><button class="chip ${!filtroBib ? 'on' : ''}" data-a="filtroBib" data-x="">Todo</button>${GRUPOS_BIB.map(([c, n]) => `<button class="chip etq ${c} ${filtroBib === c ? 'on' : ''}" data-a="filtroBib" data-x="${c}">${n}</button>`).join('')}</div>`;
    html += GRUPOS_BIB.filter(g => !filtroBib || g[0] === filtroBib).map(([c, n, ids]) => `${titulo(n, ids.length)}<ul class="lista">${ids.map(id => { const e = EJ[id]; const nv = e.patron ? nivelDe(S, e.patron) : 0; return `<li><button class="dia ${c}" data-a="verEj" data-x="${id}"><span class="mini">${dibujo(id, nv)}</span><span class="txt"><b>${esc(e.nombre)}</b><small>${esc(e.musculo)}${nv ? ` · nivel ${nv}` : ''}</small></span>${estaPausado(S, id) ? etiqueta('na', 'En pausa') : '<span class="flecha">›</span>'}</button></li>`; }).join('')}</ul>`).join('');
  } else if (sub.biblioteca === 'rutinas') {
    html += `<ul class="lista">${Object.entries(RUTINAS).map(([id, r]) => `<li><button class="dia ${COLOR_TIPO[r.tipo] || 'gr'}" data-a="verRutina" data-x="${id}"><span class="txt"><b>${esc(r.nombre)}</b><small>${r.min} min · ${esc(r.que)}</small></span><span class="flecha">›</span></button></li>`).join('')}</ul>`;
  } else html += guia();
  return html;
}
function guia() {
  return `<section class="card"><h2>Escala de esfuerzo</h2><div class="escala"><i></i></div><div class="escala-t"><span>1 casi nada</span><span>5 puedo hablar</span><span>7 me quedan unas 3</span><span>10 ni una más</span></div>
     <p class="m">Fuerza: 6 a 7. Cardio: 4 a 6, se puede hablar en frases. "Sin sufrir" = 7 o menos.</p></section>
    <section class="card"><h2>Examen de nivel</h2><div class="tl">${[1, 2, 3, 4].map(n => `<i class="verde">${n}</i>`).join('')}<i class="naranja ancha">5</i>${[6, 7, 8, 9].map(n => `<i class="morado">${n}</i>`).join('')}</div>
     <p>Cada 4 semanas pruebas el <b>siguiente nivel</b> de cada ejercicio: una sola serie, cuentas repeticiones limpias y paras al llegar a 8.</p>
     <p class="m">Habilitado si: 3 de 4 semanas cumplidas (el comodín cuenta), llegaste a 12 repeticiones con esfuerzo 7 o menos, y sin dolor nuevo.</p>
     <p class="m">8 limpias: sube. 5 a 7: casi, otro bloque. 0 a 4 o con dolor: se queda. Los cortes son criterio propio, no de una guía.</p></section>
    <section class="card"><h2>Dolor</h2><p>Si un ejercicio provoca o aumenta dolor de rodilla o espalda, se detiene, se anota y la app lo pausa. Si persiste, revísalo con un fisioterapeuta o médico.</p><p class="m">La app no da consejo médico.</p></section>
    <section class="card"><h2>Fuentes</h2><ul class="fuentes">${FUENTES.map(([t, u]) => `<li><a href="${u}" target="_blank" rel="noopener">${esc(t)}</a></li>`).join('')}</ul></section>`;
}
function fichaEj(id) {
  const e = EJ[id], P = e.patron && PATRONES[e.patron], n = P && nivelDe(S, e.patron);
  const extra = DIB_EJ[id] || {}, g = GRUPOS_BIB.find(x => x[2].includes(id));
  let html = `<p class="mono">${esc(g ? g[1] : '')}</p><h2 class="titulo-ficha">${esc(e.nombre)}</h2><p class="m">${esc(e.musculo)} · ${esc(e.para)}</p>`;
  if (estaPausado(S, id)) html += `<div class="card aviso-v naranja"><b>En pausa por dolor</b> desde el ${fmtFecha(S.pausados.find(p => p.ejercicio_id === id).desde)}. Se salta en las rutinas. Si persiste, revísalo con un fisioterapeuta o médico.<button class="btn sec ancho" data-a="reactivar" data-x="${id}">Ya no me duele: reactivar</button></div>`;
  const figs = DIB_PASOS[id] || [];
  html += figs.length ? `<div class="fila-fig">${figs.map(p => `<figure>${p.svg}<figcaption><b>${esc(p.titulo)}</b>${esc(p.detalle)}</figcaption></figure>`).join('')}</div>` : `<div class="fig grande">${dibujo(id, n)}</div>`;
  if (P) html += `<p><span class="tag">${esc(nivelTxt(id))}</span></p>`;
  html += `<section class="card explica"><h3>Cómo se hace</h3>${e.pasos ? `<ol class="pasos">${e.pasos.map(p => `<li>${esc(p)}</li>`).join('')}</ol>` : `<p>${esc(e.como)}</p>`}
    ${extra.porque ? `<h3>Por qué está en tu plan</h3><p>${esc(extra.porque.replace('En Quito se mide', 'Con calor se mide'))}</p>` : ''}</section>
    <div class="card aviso-v naranja"><b>Error común:</b> ${esc(e.error)}.${e.ojo ? `<br>${esc(e.ojo)}` : ''}</div>
    <section class="card"><h3>Ajusta la dificultad</h3><p><b>Más fácil:</b> ${esc(e.facil)}<br><b>Más difícil:</b> ${esc(e.dificil)}${extra.alternativa ? `<br><b>Si no te gusta:</b> ${esc(extra.alternativa)}` : ''}</p></section>`;
  if (P) {
    const dn = DIB_NIVEL[e.patron] || [];
    html += `<h3>Escalera de niveles</h3><div class="fila-fig">${P.niveles.map(([t, d], i) => `<figure class="${i + 1 === n ? 'aqui' : i + 1 === n + 1 && !P.sinExamen ? 'prox' : ''}">${dn[i] || ''}<figcaption><b>${i + 1}. ${esc(t)}</b>${esc(d)}${i + 1 === n ? '<br><span class="tag">Tu nivel</span>' : ''}${i + 1 === n + 1 && !P.sinExamen ? '<br><span class="tag contorno">Siguiente: el examen prueba este</span>' : ''}</figcaption></figure>`).join('')}</div>
      <p class="m">Pasa el examen si: ${esc(P.pasa)}.</p>`;
  }
  return html;
}
function fichaRutina(id) {
  const r = RUTINAS[id], min = id === 'R02' || id === 'R03' ? MIN_FUERZA[dosis(S, hoy()).idx - 1] : r.min;
  return `<p class="mono">Rutina</p><h2 class="titulo-ficha">${esc(r.nombre)}</h2><p class="m">${min} min · ${esc(r.que)}</p>${EQUIPO_RUT[id] ? `<p>Ten a mano: ${esc(EQUIPO_RUT[id])}.</p>` : ''}<p class="m">${esc(r.porque)}</p>
    ${id === 'R00' ? '' : `<button class="btn grande" data-a="empezar" data-x="${id}:${min}">▶ Empezar</button><button class="btn sec ancho" data-a="registrar" data-x="${id}:${min}">Ya la hice</button>`}
    ${r.ejercicios ? `<h3>Ejercicios</h3><ul class="lista">${r.ejercicios.map(e => { const x = EJ[e]; const nv = x.patron ? nivelDe(S, x.patron) : 0; return `<li><button class="dia ${(GRUPOS_BIB.find(g => g[2].includes(e)) || ['gr'])[0]}" data-a="verEj" data-x="${e}"><span class="mini">${dibujo(e, nv)}</span><span class="txt"><b>${esc(x.nombre)}</b>${nv ? `<small>${esc(nivelTxt(e))}</small>` : ''}</span><span class="flecha">›</span></button></li>`; }).join('')}</ul>` : ''}`;
}
const EQUIPO_RUT = { R01: 'silla y mesa firmes', R02: 'silla, mesa y mochila con libros', R03: 'mesa, pared y mochila con libros', R04: 'cojín, toalla y ropa cómoda', R05: 'agua y protector solar si pasas de las 8:00', R06: 'agua y protector: póntelo otra vez al salir', R07: 'mesa, pared, mochila y agua' };

// ============ AJUSTES ============
function vAjustes() {
  const c = S.config, disp = S.juego.recompensas.filter(r => !r.entregada_en);
  const anterior = (() => { try { const d = JSON.parse(localStorage.getItem(CLAVE_ANTERIOR)); return d && d.sesiones ? d : null; } catch { return null; } })();
  return cabecera('Ajustes', 'Datos, plan y recompensas') + `
  <section class="card"><h2>Respaldo</h2><p class="m">Tus datos viven solo en este celular. ${S.respaldo.ultimo ? 'Último respaldo: ' + fmtFecha(S.respaldo.ultimo.slice(0, 10)) + '.' : 'Aún no hay respaldo.'} Guárdalo en Drive.</p>
   <button class="btn ancho" data-a="exportarJSON">Exportar respaldo (JSON)</button>
   <label class="btn sec ancho">Importar respaldo<input type="file" accept=".json,application/json" id="importar" hidden></label></section>
  <section class="card"><h2>Datos para analizar (CSV)</h2>${['sesiones', 'ejercicios', 'medidas', 'habitos', 'examenes'].map(k => `<button class="btn sec ancho" data-a="exportarCSV" data-x="${k}">${{ sesiones: 'Sesiones', ejercicios: 'Ejercicios por sesión', medidas: 'Peso y cintura', habitos: 'Hábitos diarios', examenes: 'Exámenes' }[k]}</button>`).join('')}</section>
  ${anterior ? `<section class="card"><h2>App anterior</h2><p class="m">En este celular quedan ${anterior.sesiones.length} sesiones y ${(anterior.pesos || []).length} pesos de la versión anterior. No se borran; expórtalos si los quieres guardar.</p><button class="btn sec ancho" data-a="exportarAnterior">Exportar datos de la app anterior</button></section>` : ''}
  <section class="card"><h2>Plan semanal</h2><p class="m">Toca un día para cambiar su rutina fija.</p><ul class="lista-sel">${[1, 2, 3, 4, 5, 6, 7].map(d => { const p = c.plan.dias[d] || {}; const r = p.rutina_id && RUTINAS[p.rutina_id]; return `<li data-a="editarPlan" data-x="${d}"><span>${DIAS[d]}</span><span class="m">${r ? esc(r.nombre) + (p.opcional ? ' (opcional)' : '') + ' · ' + (p.hora || '') : 'Descanso'}</span></li>`; }).join('')}</ul>
   <button class="btn sec peq" data-a="planDefecto">Volver al plan aprobado</button></section>
  <section class="card"><h2>Fin de clases de gastronomía</h2><p class="m">Desde esa fecha, lunes y martes pasan de noche tarde a noche 21:00.</p><input type="date" id="finClases" value="${c.fin_clases || ''}"></section>
  <section class="card"><div class="fila"><h2>Meta de proteína por toma</h2><span class="stepper peq"><button class="btn sec peq" data-a="metaProt" data-x="-1">−</button> ${metasProteina(S, hoy()).toma} g <button class="btn sec peq" data-a="metaProt" data-x="1">+</button></span></div><p class="m">${c.meta_proteina_g ? 'Fijada a mano. <a href="#" data-a="metaProt" data-x="auto">Volver a la automática</a>' : 'Automática: 0,4 g por kg de tu peso de la semana, entre 20 y 40 g.'}</p></section>
  <section class="card"><h2>Recompensas</h2><p class="m">Ahora están en Progreso → Premios: ahí escribes qué vas a elegir y marcas cuando ya la tienes.</p><button class="btn sec ancho" data-a="irPremios">Ver premios</button></section>
  <section class="card"><h2>Ejercicios en pausa</h2>${S.pausados.length ? S.pausados.map(p => `<div class="fila"><span>${esc(EJ[p.ejercicio_id].nombre)} <small class="m">desde ${fmtFecha(p.desde)}</small></span><button class="btn peq" data-a="reactivar" data-x="${p.ejercicio_id}">Reactivar</button></div>`).join('') : '<p class="m">Ninguno.</p>'}</section>
  <section class="card"><h2>Sonido y vibración</h2>${casillaAj('sonido', c.sonido, 'Pitidos del temporizador')}${casillaAj('vibracion', c.vibracion, 'Vibración')}${casillaAj('jiujitsu', S.juego.jiujitsu_activo, 'Jiu-jitsu (apagado en la temporada 1)')}</section>
  <section class="card"><h2>Alarmas del reloj</h2><p class="m">La app no manda avisos. Crea estas alarmas en el reloj de Android (máximo 6):</p><table class="tabla"><tbody>${ALARMAS.map(a => `<tr><td><b>${a[0]}</b></td><td>${a[1]}</td><td class="m">${a[2]}</td></tr>`).join('')}</tbody></table></section>
  <section class="card"><button class="btn peligro ancho" data-a="borrarTodo">Borrar todos los datos</button></section>
  <p class="m centro">Entreno ${VERSION_APP}</p>`;
}
function casillaAj(k, on, t) { return `<button class="chk ${on ? 'on' : ''}" role="checkbox" aria-checked="${!!on}" data-a="ajuste" data-x="${k}"><span class="caja">${on ? '✓' : ''}</span><span>${t}</span></button>`; }

// ============ Hojas ============
function hoja(html) {
  const h = $('#hoja'); h.innerHTML = `<div class="hoja-in" role="dialog" aria-modal="true"><button class="cerrar" aria-label="Cerrar">✕</button>${html}</div>`;
  h.hidden = false; h.querySelector('.cerrar').onclick = cerrarHoja; h.onclick = e => { if (e.target === h) cerrarHoja(); };
  enlazar(h);
}
function cerrarHoja() { $('#hoja').hidden = true; render(); }

// ---------- Registro (minutos, esfuerzo, dolor, "llegué a 12") ----------
let R = null;
function abrirRegistro(o) {
  R = { fecha: hoy(), rutina_id: o.rutina_id || null, minutos: o.minutos || null, esfuerzo: null, dolor_rodilla: !!o.dolor, dolor_espalda: false, origen: o.origen || 'toque', ejercicios: o.ejercicios || null, dolorEj: o.dolorEj || [], nota: '' };
  pintarRegistro();
}
function pintarRegistro() {
  const opciones = ['R01', 'R02', 'R03', 'R04', 'R05', 'R06', 'R07', ...(S.juego.jiujitsu_activo ? ['JJ'] : [])];
  const r = R.rutina_id && RUTINAS[R.rutina_id];
  const ejs = R.ejercicios || (r && r.ejercicios && ['R01', 'R02', 'R03', 'R07'].includes(R.rutina_id) ? (RUTINAS[R.rutina_id === 'R07' ? 'R03' : R.rutina_id].ejercicios) : []);
  const fuerzaEjs = ejs.filter(e => EJ[e].patron && EJ[e].medida === 'reps');
  const fechas = [0, 1, 2, 3].map(i => sumarDias(hoy(), -i));
  hoja(`<h2>${R.origen === 'temporizador' ? '¡Sesión terminada!' : 'Registrar sesión'}</h2>
    ${R.origen === 'toque' ? `<p class="m">Día</p>${chips('fecha', fechas, R.fecha, f => f === hoy() ? 'Hoy' : f === sumarDias(hoy(), -1) ? 'Ayer' : fmtFecha(f))}` : ''}
    <p class="m">Qué hiciste</p>${chips('rutina', opciones, R.rutina_id, v => v === 'JJ' ? 'Jiu-jitsu' : RUTINAS[v].nombre)}
    <p class="m">Minutos</p>${chips('minutos', [...new Set([10, 15, 20, 30, 40, 45, 60, 75, ...(R.minutos ? [R.minutos] : [])])].sort((a, b) => a - b), R.minutos)}
    <p class="m"><b>Esfuerzo</b> · fuerza 6 a 7, cardio 4 a 6</p>${escalaEsfuerzo(R.esfuerzo)}
    <p class="m">Dolor</p><div class="dos">${['dolor_rodilla', 'dolor_espalda'].map(k => `<button class="chk ${R[k] ? 'on naranja' : ''}" data-a="regToggle" data-x="${k}"><span class="caja">${R[k] ? '!' : ''}</span><span>${k === 'dolor_rodilla' ? 'Rodilla' : 'Espalda'}</span></button>`).join('')}</div>
    ${fuerzaEjs.length ? `<p class="m">¿Llegaste a 12 repeticiones con esfuerzo 7 o menos? (habilita el examen)</p>${fuerzaEjs.map(e => `<button class="chk ${R['l12_' + e] ? 'on' : ''}" data-a="regToggle" data-x="l12_${e}"><span class="caja">${R['l12_' + e] ? '✓' : ''}</span><span>${esc(EJ[e].nombre)}${R.dolorEj.includes(e) ? ' <span class="naranja-t">(dolor)</span>' : ''}</span></button>`).join('')}` : ''}
    <details><summary>Nota (opcional)</summary><textarea id="regNota" placeholder="Cómo te sentiste">${esc(R.nota)}</textarea></details>
    ${(R.dolor_rodilla || R.dolor_espalda) ? '<p class="aviso-v naranja">Si el dolor persiste, revísalo con un fisioterapeuta o médico.</p>' : ''}
    <button class="btn grande" data-a="guardarRegistro">Guardar</button>${R.origen === 'temporizador' ? '<button class="btn sec ancho" data-a="descartar">Descartar</button>' : ''}`);
  R._ejs = ejs;
}
function guardarRegistro() {
  if (!R.rutina_id || !R.minutos) return aviso('Elige qué hiciste y los minutos.');
  if (!puedeRegistrar(R.fecha, hoy())) return aviso('Solo hasta 3 días atrás.');
  const nota = $('#regNota') ? $('#regNota').value.trim() : '';
  const antes = { xp: xpDetalle(S, hoy()).total, sem: estadoSemana(S, semanaDe(R.fecha), hoy()).estado };
  const jj = R.rutina_id === 'JJ';
  const s = {
    id: uid(), fecha: R.fecha, editado_en: new Date().toISOString(), tipo: jj ? 'jiujitsu' : RUTINAS[R.rutina_id].tipo, rutina_id: jj ? null : R.rutina_id,
    nombre: jj ? 'Jiu-jitsu' : RUTINAS[R.rutina_id].nombre, origen: R.origen, minutos: R.minutos, esfuerzo: R.esfuerzo,
    dolor_rodilla: R.dolor_rodilla, dolor_espalda: R.dolor_espalda,
    ejercicios: (R._ejs || []).filter(e => EJ[e].patron || R.dolorEj.includes(e)).map(e => ({ ejercicio_id: e, llego_12_facil: !!R['l12_' + e], dolor: R.dolorEj.includes(e) })),
    nota: nota || null,
  };
  if (s.tipo === 'calentamiento') s.tipo = 'express';
  S.sesiones.push(s);
  const ev = sincronizarJuego(S, hoy()); guardar();
  const despues = { xp: xpDetalle(S, hoy()).total, sem: estadoSemana(S, semanaDe(R.fecha), hoy()).estado };
  const msgs = [];
  msgs.push(esValida(s) ? `+${despues.xp - antes.xp} XP` : `Guardada. No llega al mínimo de ${TIPOS[s.tipo].min} min para contar en la semana.`);
  if (antes.sem !== 'cumplida' && despues.sem === 'cumplida') msgs.push('✓ Semana cumplida');
  msgs.push(...ev);
  R = null;
  hoja(`<h2>Guardado</h2><ul class="res">${msgs.map(m => `<li>${esc(m)}</li>`).join('')}</ul><button class="btn grande" data-a="cerrar">Listo</button>`);
}

// ============ Temporizador ============
let P = null, audio, wakeLock = null;
function pitido(f = 880, d = 0.15) {
  if (S.config.vibracion) try { navigator.vibrate?.(120); } catch { }
  if (!S.config.sonido) return;
  try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); const o = audio.createOscillator(), g = audio.createGain(); o.frequency.value = f; o.connect(g); g.connect(audio.destination); g.gain.setValueAtTime(0.25, audio.currentTime); g.gain.exponentialRampToValueAtTime(0.001, audio.currentTime + d); o.start(); o.stop(audio.currentTime + d); } catch { }
}
async function pedirWakeLock() { try { wakeLock = await navigator.wakeLock?.request('screen'); } catch { } }
function empezar(rid, minutos) {
  const d = dosis(S, hoy());
  P = { rid, minutos: +minutos, pasos: construirPasos(S, rid, +minutos, d), i: 0, rest: 0, pausado: false, inicio: Date.now(), dolor: new Set(), timer: null };
  if (!P.pasos.length) { P = null; return aviso('Todos los ejercicios de esta rutina están en pausa.'); }
  $('#hoja').hidden = true; $('#player').hidden = false; pedirWakeLock(); pitido(660, 0.05); paso();
}
function paso() {
  const p = P.pasos[P.i];
  if (!p) return terminar(false);
  if (p.ej && P.dolor.has(p.ej)) { P.i++; return paso(); }
  if (p.tipo === 'descanso' && P.pasos[P.i + 1] && P.dolor.has(P.pasos[P.i + 1].ej)) { P.i++; return paso(); }
  P.rest = p.seg || 0; clearInterval(P.timer);
  if (p.seg) P.timer = setInterval(tic, 1000);
  pintarPaso();
}
function tic() {
  if (P.pausado) return;
  P.rest--;
  if (P.rest > 0 && P.rest <= 3) pitido(660, 0.08);
  if (P.rest <= 0) { pitido(990, 0.3); P.i++; return paso(); }
  const n = $('#pl-num'); if (n) n.textContent = mmss(P.rest);
}
const mmss = s => s >= 60 ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}` : String(s);
function pintarPaso() {
  const p = P.pasos[P.i], total = P.pasos.length;
  const sig = P.pasos.slice(P.i + 1).find(x => x.tipo === 'trabajo' && !P.dolor.has(x.ej));
  let cuerpo;
  if (p.tipo === 'descanso') cuerpo = `<p class="pl-tipo">Descanso</p><div id="pl-num" class="pl-num">${mmss(P.rest)}</div>
    ${sig ? `<p class="pl-sig">Sigue: <b>${esc(EJ[sig.ej].nombre)}</b></p><div class="fig">${dibujo(sig.ej, EJ[sig.ej].patron && nivelDe(S, EJ[sig.ej].patron))}</div>` : ''}
    <div class="dos"><button class="btn sec" data-p="mas">+15 s</button><button class="btn" data-p="sig">Saltar</button></div>`;
  else {
    const e = EJ[p.ej];
    cuerpo = `<p class="pl-tipo">${esc(p.bloque || '')}${p.series ? ` · serie ${p.serie} de ${p.series}` : ''}${p.nota ? ' · ' + p.nota : ''}</p>
      <h2>${esc(e.nombre)}</h2>${e.patron ? `<p class="m">${esc(nivelTxt(p.ej))}</p>` : ''}
      <div class="fig pl-fig">${dibujo(p.ej, e.patron && nivelDe(S, e.patron))}</div>
      ${p.reps ? `<div class="pl-num">${p.reps}</div><p class="pl-uni">repeticiones${e.porLado ? ' por lado' : ''} · esfuerzo 6 a 7</p><div class="escala mini"><span style="left:50%;width:20%"></span></div>` : `<div id="pl-num" class="pl-num">${mmss(P.rest)}</div><p class="pl-uni">${e.porLado && p.seg <= 60 ? 'cambia de lado a la mitad' : e.medida === 'minutos' ? 'esfuerzo 4 a 6, puedes hablar' : 'segundos'}</p>`}
      <p class="pl-ojo"><b>Ojo:</b> ${esc(e.error.charAt(0).toLowerCase() + e.error.slice(1))}.</p>
      <details class="pl-como"><summary>Cómo hacerlo</summary>${e.pasos ? `<ol class="pasos">${e.pasos.map(x => `<li>${esc(x)}</li>`).join('')}</ol>` : `<p>${esc(e.como)}</p>`}<p class="m"><b>Más fácil:</b> ${esc(e.facil)}. <b>Más difícil:</b> ${esc(e.dificil)}.</p>${e.ojo ? `<p class="m">${esc(e.ojo)}</p>` : ''}</details>
      <button class="btn grande" data-p="sig">${p.reps ? '✓ Hecho' : 'Siguiente'}</button>
      <div class="dos"><button class="btn sec" data-p="pausa">${P.pausado ? 'Reanudar' : 'Pausa'}</button><button class="btn sec naranja-t" data-p="duele">Me duele: parar este ejercicio</button></div>`;
  }
  $('#player').innerHTML = `<div class="pl-top"><button class="btn sec peq" data-p="salir">✕ Salir</button><span>${esc(RUTINAS[P.rid].nombre)}</span><span>${Math.floor((Date.now() - P.inicio) / 60000)} min</span></div>${barra(P.i / total)}<div class="pl-cuerpo">${cuerpo}</div>`;
  $('#player').querySelectorAll('[data-p]').forEach(b => b.onclick = () => accPaso(b.dataset.p));
}
function accPaso(a) {
  if (a === 'sig') { pitido(880, 0.05); P.i++; paso(); }
  else if (a === 'mas') { P.rest += 15; pintarPaso(); }
  else if (a === 'pausa') { P.pausado = !P.pausado; pintarPaso(); }
  else if (a === 'duele') {
    const ej = P.pasos[P.i].ej;
    if (!confirm(`¿Parar "${EJ[ej].nombre}"? Se anota y queda en pausa hasta que lo reactives.`)) return;
    P.dolor.add(ej); if (!estaPausado(S, ej)) S.pausados.push({ ejercicio_id: ej, desde: hoy() }); guardar();
    aviso('Pausado. Si el dolor persiste, revísalo con un fisioterapeuta o médico.'); P.i++; paso();
  } else if (a === 'salir') { if (confirm('¿Terminar ahora? Puedes guardar lo que hiciste.')) terminar(true); }
}
function terminar() {
  clearInterval(P.timer); try { wakeLock?.release(); } catch { } wakeLock = null; pitido(1180, 0.4);
  const min = Math.max(1, Math.round((Date.now() - P.inicio) / 60000));
  const hechos = [...new Set(P.pasos.slice(0, P.i + 1).filter(x => x.ej).map(x => x.ej))];
  $('#player').hidden = true;
  const rid = P.rid === 'R00' ? 'R01' : P.rid;
  abrirRegistro({ rutina_id: rid, minutos: min, origen: 'temporizador', ejercicios: hechos, dolorEj: [...P.dolor], dolor: false });
  P = null;
}

// ============ Examen ============
let EX = null;
function abrirExamen() {
  const w = semanaDe(hoy());
  EX = { w, res: {} };
  const filas = Object.entries(PATRONES).filter(([, P]) => !P.sinExamen).map(([k, P]) => ({ k, P, h: habilitacion(S, k, w), n: nivelDe(S, k) }));
  hoja(`<h2>Examen de nivel · semana ${w}</h2><p class="m">Calienta 5 min. Para cada ejercicio habilitado, una sola serie del nivel siguiente. Cuenta repeticiones limpias y para al llegar a 8. Descansa 2 min entre uno y otro.</p>
   ${filas.map(({ k, P, h, n }) => `<section class="card ${h.ok && !h.yaHecho ? '' : 'apagada'}"><div class="fila"><b>${esc(P.nombre)}</b><span class="tag">${n} → ${n + 1}</span></div>
     <p class="m">${h.cumplidas >= 3 ? '✓' : '○'} ${h.cumplidas} de 4 semanas · ${h.llego12 ? '✓' : '○'} llegó a 12 fácil · ${h.sinDolor ? '✓' : '○'} sin dolor${h.tope ? ' · ya está en el último nivel' : ''}</p>
     ${h.yaHecho ? '<p class="m">Ya rendido esta semana.</p>' : h.ok ? `<div class="fig">${(DIB_NIVEL[k] || [])[n] || ''}</div><p><b>Prueba:</b> ${esc(P.niveles[n][0])} · ${esc(P.niveles[n][1])}. Pasa si: ${esc(P.pasa)}.</p>
       ${P.tiempo ? chips('ex_' + k, ['No', 'Sí, 20 s'], null) : chips('ex_' + k, [0, 1, 2, 3, 4, 5, 6, 7, 8], null)}
       <button class="chk" data-a="exDolor" data-x="${k}"><span class="caja"></span><span>Hubo dolor</span></button>` : '<p class="m">No habilitado: se queda otro bloque.</p>'}</section>`).join('')}
   <button class="btn grande" data-a="guardarExamen">Guardar resultados</button>`);
}
function guardarExamen() {
  const f = hoy(), msgs = [];
  const antes = xpDetalle(S, f).total;
  for (const [k, r] of Object.entries(EX.res)) {
    if (r.reps == null) continue;
    const n = nivelDe(S, k), resultado = resultadoExamen(r.reps, r.dolor);
    S.examenes.push({ fecha: f, patron: k, nivel_probado: n + 1, repeticiones_limpias: r.reps, dolor: !!r.dolor, resultado });
    if (resultado === 'sube') { S.niveles[k] = { nivel_actual: n + 1, desde: f }; msgs.push(`⬆ ${PATRONES[k].nombre}: nivel ${n + 1}`); }
    else msgs.push(`${PATRONES[k].nombre}: ${resultado === 'casi' ? 'casi, otro bloque' : 'se queda'}`);
    if (r.dolor && !estaPausado(S, PATRONES[k].ej)) S.pausados.push({ ejercicio_id: PATRONES[k].ej, desde: f });
  }
  if (!msgs.length) return aviso('Anota al menos un resultado.');
  const ev = sincronizarJuego(S, f); guardar();
  msgs.unshift(`+${xpDetalle(S, f).total - antes} XP`);
  hoja(`<h2>Examen guardado</h2><ul class="res">${[...msgs, ...ev].map(m => `<li>${esc(m)}</li>`).join('')}</ul><p class="m">Desde la semana siguiente entrenas el nivel nuevo, empezando con 8 repeticiones.</p><button class="btn grande" data-a="cerrar">Listo</button>`);
}

// ============ Exportar e importar ============
async function descargar(nombre, contenido, tipo) {
  const blob = new Blob([contenido], { type: tipo });
  try { const file = new File([blob], nombre, { type: tipo }); if (navigator.canShare?.({ files: [file] }) && /Android|iPhone|iPad/i.test(navigator.userAgent)) { await navigator.share({ files: [file], title: nombre }); return true; } } catch (e) { if (e.name === 'AbortError') return false; }
  const a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nombre; document.body.appendChild(a); a.click(); a.remove(); setTimeout(() => URL.revokeObjectURL(a.href), 3000); return true;
}
function csv(filas) { const q = v => { const s = String(v ?? ''); return /[",\n;]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s; }; return '\ufeff' + filas.map(f => f.map(q).join(',')).join('\n'); }
function exportarCSV(k) {
  const f = hoy(); let filas;
  if (k === 'sesiones') filas = [['id', 'fecha', 'semana', 'tipo', 'rutina_id', 'rutina', 'origen', 'minutos', 'valida', 'esfuerzo', 'dolor_rodilla', 'dolor_espalda', 'nota'], ...S.sesiones.map(s => [s.id, s.fecha, semanaDe(s.fecha), s.tipo, s.rutina_id, s.nombre, s.origen, s.minutos, esValida(s) ? 1 : 0, s.esfuerzo ?? '', s.dolor_rodilla ? 1 : 0, s.dolor_espalda ? 1 : 0, s.nota || ''])];
  if (k === 'ejercicios') filas = [['sesion_id', 'fecha', 'ejercicio_id', 'ejercicio', 'llego_12_facil', 'dolor'], ...S.sesiones.flatMap(s => (s.ejercicios || []).map(e => [s.id, s.fecha, e.ejercicio_id, EJ[e.ejercicio_id]?.nombre, e.llego_12_facil ? 1 : 0, e.dolor ? 1 : 0]))];
  if (k === 'medidas') filas = [['fecha', 'peso_kg', 'cintura_cm'], ...[...S.medidas].sort((a, b) => a.fecha.localeCompare(b.fecha)).map(m => [m.fecha, m.peso_kg ?? '', m.cintura_cm ?? ''])];
  if (k === 'habitos') filas = [['fecha', 'tipo_dia', 't1', 't2', 't3', 't4', 'media_manana', 'almuerzo_propio', 'agua_vasos', 'agua_meta', 'sueno_ok', 'meditacion'], ...Object.keys(S.habitos).sort().map(d => { const h = S.habitos[d]; return [d, tipoDia(S, d), +!!h.t1, +!!h.t2, +!!h.t3, +!!h.t4, +!!h.media_manana, +!!h.almuerzo_propio, h.agua_vasos || 0, aguaMeta(S, d), +!!h.sueno_ok, +!!h.meditacion]; })];
  if (k === 'examenes') filas = [['fecha', 'patron', 'nivel_probado', 'repeticiones_limpias', 'dolor', 'resultado'], ...S.examenes.map(e => [e.fecha, e.patron, e.nivel_probado, e.repeticiones_limpias, e.dolor ? 1 : 0, e.resultado])];
  descargar(`entreno_${k}_${f}.csv`, csv(filas), 'text/csv;charset=utf-8');
}
async function exportarJSON() {
  const ok = await descargar(`entreno_respaldo_${hoy()}.json`, JSON.stringify(S, null, 1), 'application/json');
  if (ok) { S.respaldo.ultimo = new Date().toISOString(); guardar(); render(); aviso('Respaldo exportado.'); }
}
function importar(file) {
  const rd = new FileReader();
  rd.onload = () => {
    try {
      const d = JSON.parse(rd.result);
      if (!d || d.version !== 1 || !Array.isArray(d.sesiones) || !d.config) throw 0;
      if (!confirm(`¿Reemplazar los datos de este celular por el respaldo (${d.sesiones.length} sesiones)?`)) return;
      localStorage.setItem(CLAVE, JSON.stringify(d)); cargar(); guardar(); render(); aviso('Respaldo importado.');
    } catch { aviso('Ese archivo no es un respaldo de Entreno.'); }
  };
  rd.readAsText(file);
}

// ============ Acciones ============
const ACC = {
  ir: v => ir(v), cerrar: () => cerrarHoja(),
  tab: x => { const [g, k] = x.split(':'); sub[g] = k; render(); },
  empezar: x => { const [r, m] = x.split(':'); empezar(r, m); },
  registrar: x => { const [r, m] = (x || '').split(':'); abrirRegistro({ rutina_id: r || null, minutos: m ? +m : null }); },
  verEj: id => hoja(fichaEj(id)),
  verRutina: id => hoja(fichaRutina(id)),
  filtroBib: c => { filtroBib = c; render(); },
  bajarNivel: k => { const n = nivelDe(S, k); if (n > 1 && confirm(`¿Bajar ${PATRONES[k].nombre} al nivel ${n - 1}?`)) { S.niveles[k] = { nivel_actual: n - 1, desde: hoy(), bajado: true }; guardar(); render(); } },
  entregar: id => { const r = S.juego.recompensas.find(x => x.id === id); const el = document.querySelector(`[data-premio="${id}"]`); const nombre = (el && el.value.trim()) || r.nombre_elegido; if (!confirm('¿Marcar esta recompensa como entregada?')) return; if (nombre) r.nombre = nombre; r.entregada_en = hoy(); guardar(); render(); },
  chip: (x, el) => {
    const [g, v] = x.split(':');
    if (g === 'fecha') R.fecha = v; else if (g === 'rutina') { R.rutina_id = v; R.ejercicios = null; } else if (g === 'minutos') R.minutos = +v; else if (g === 'esfuerzo') R.esfuerzo = +v;
    else if (g.startsWith('ex_')) { const k = g.slice(3); EX.res[k] = { ...(EX.res[k] || {}), reps: v === 'Sí, 20 s' ? 8 : v === 'No' ? 0 : +v }; el.parentElement.querySelectorAll('.chip').forEach(c => c.classList.toggle('on', c === el)); return; }
    if (R) { R.nota = $('#regNota')?.value || R.nota; pintarRegistro(); }
  },
  regToggle: k => { R.nota = $('#regNota')?.value || R.nota; R[k] = !R[k]; pintarRegistro(); },
  guardarRegistro: () => guardarRegistro(),
  descartar: () => { if (confirm('¿Descartar esta sesión?')) { R = null; cerrarHoja(); } },
  habito: k => { const f = hoy(); const h = S.habitos[f] ||= {}; h[k] = !h[k]; h.editado_en = new Date().toISOString(); sincronizarJuego(S, f); guardar(); vista === 'hoy' || vista === 'comida' ? render() : null; },
  agua: n => { const f = hoy(); const h = S.habitos[f] ||= {}; h.agua_vasos = (h.agua_vasos || 0) === +n ? +n - 1 : +n; h.editado_en = new Date().toISOString(); guardar(); render(); },
  sabado: k => { const l = lunesDe(hoy()); const s = S.sabado[l] ||= {}; s[k] = !s[k]; guardar(); render(); },
  paso: x => { const [t, d] = x.split(':'); borrador[t] = Math.round((borrador[t] + +d) * 10) / 10; document.querySelectorAll('#out-' + t).forEach(o => o.textContent = `${num(borrador[t])} ${t === 'peso' ? 'kg' : 'cm'}`); },
  guardarMedida: t => {
    const f = hoy(); let m = S.medidas.find(x => x.fecha === f);
    if (!m) S.medidas.push(m = { fecha: f, peso_kg: null, cintura_cm: null });
    m[t === 'peso' ? 'peso_kg' : 'cintura_cm'] = borrador[t]; sincronizarJuego(S, f); guardar(); aviso('Guardado.'); render();
  },
  borrarMedida: x => { const [f, c] = x.split(':'); const m = S.medidas.find(y => y.fecha === f); if (m && confirm('¿Borrar este registro?')) { m[c] = null; S.medidas = S.medidas.filter(y => y.peso_kg != null || y.cintura_cm != null); guardar(); render(); } },
  cambiarHoy: () => ACC.cambiarDia(hoy()),
  cambiarDia: f => {
    const actual = planDelDia(S, f);
    hoja(`<h2>${fmtFecha(f)}</h2><p class="m">Cambia solo este día. El plan fijo no se toca.</p><ul class="lista-sel">${Object.entries(RUTINAS).filter(([id]) => id !== 'R00').map(([id, r]) => `<li data-a="ponerDia" data-x="${f}:${id}" class="${actual.rutina_id === id ? 'sel' : ''}"><span>${esc(r.nombre)}</span><span class="m">${r.min} min</span></li>`).join('')}
      <li data-a="ponerDia" data-x="${f}:descanso" class="${!actual.rutina_id ? 'sel' : ''}"><span>Descanso</span></li></ul>${S.config.cambios[f] !== undefined ? `<button class="btn sec ancho" data-a="quitarCambio" data-x="${f}">Volver al plan</button>` : ''}`);
  },
  ponerDia: x => { const [f, id] = x.split(':'); S.config.cambios[f] = id; guardar(); cerrarHoja(); },
  quitarCambio: f => { delete S.config.cambios[f]; guardar(); cerrarHoja(); },
  editarPlan: d => {
    const p = S.config.plan.dias[d] || {};
    hoja(`<h2>Plan de los ${DIAS[d].toLowerCase()}</h2><ul class="lista-sel">${Object.entries(RUTINAS).filter(([id]) => id !== 'R00').map(([id, r]) => `<li data-a="ponerPlan" data-x="${d}:${id}" class="${p.rutina_id === id ? 'sel' : ''}"><span>${esc(r.nombre)}</span><span class="m">${r.min} min</span></li>`).join('')}<li data-a="ponerPlan" data-x="${d}:" class="${!p.rutina_id ? 'sel' : ''}"><span>Descanso</span></li></ul>
      <p class="m">Hora</p>${chips('hora', ['06:00', '21:00', '22:15'], p.hora)}<button class="chk ${p.opcional ? 'on' : ''}" data-a="planOpcional" data-x="${d}"><span class="caja">${p.opcional ? '✓' : ''}</span><span>Opcional (no cuenta como falta si lo saltas)</span></button>`);
    $('#hoja').querySelectorAll('[data-grupo=hora] .chip').forEach(b => b.onclick = e => { e.stopPropagation(); p.hora = b.textContent; S.config.plan.dias[d] = p; guardar(); ACC.editarPlan(d); });
  },
  ponerPlan: x => { const [d, id] = x.split(':'); const p = S.config.plan.dias[d] || {}; const def = PLAN_DEFECTO[d]; S.config.plan.dias[d] = id ? { ...p, rutina_id: id, minutos_por_semana: def && def.rutina_id === id ? def.minutos_por_semana : undefined } : { rutina_id: null }; guardar(); ACC.editarPlan(d); },
  planOpcional: d => { const p = S.config.plan.dias[d]; p.opcional = !p.opcional; guardar(); ACC.editarPlan(d); },
  planDefecto: () => { if (confirm('¿Volver al plan aprobado (mié Fuerza A, vie Fuerza B, sáb caminata, dom natación, lun-mar-jue Express opcional)?')) { S.config.plan.dias = JSON.parse(JSON.stringify(PLAN_DEFECTO)); guardar(); render(); } },
  metaDias: d => { S.config.metas.dias = Math.max(10, S.config.metas.dias + +d); guardar(); render(); },
  metaPeso: d => { const p = pesosOrdenados(S); const base = S.config.metas.peso ?? (p.length ? p[0].peso_kg - 5 : 76); S.config.metas.peso = Math.round((base + +d) * 10) / 10; guardar(); render(); },
  metaCintura: d => { const c = cinturasOrdenadas(S); const base = S.config.metas.cintura ?? (c.length ? c[c.length - 1].cintura_cm : 90); S.config.metas.cintura = base + +d; guardar(); render(); },
  metaProt: d => { if (d === 'auto') S.config.meta_proteina_g = null; else S.config.meta_proteina_g = Math.min(40, Math.max(20, metasProteina(S, hoy()).toma + +d)); guardar(); render(); },
  ajuste: k => { if (k === 'jiujitsu') S.juego.jiujitsu_activo = !S.juego.jiujitsu_activo; else S.config[k] = !S.config[k]; guardar(); render(); },
  reactivar: id => { S.pausados = S.pausados.filter(p => p.ejercicio_id !== id); guardar(); aviso('Reactivado.'); $('#hoja').hidden ? render() : cerrarHoja(); },
  exportarJSON: () => exportarJSON(), exportarCSV: k => exportarCSV(k),
  exportarAnterior: () => descargar(`entreno_app_anterior_${hoy()}.json`, localStorage.getItem(CLAVE_ANTERIOR), 'application/json'),
  irPremios: () => { sub.progreso = 'premios'; ir('progreso'); },
  examen: () => abrirExamen(),
  exDolor: (k, el) => { EX.res[k] = { ...(EX.res[k] || {}), dolor: !(EX.res[k] || {}).dolor }; el.classList.toggle('on', EX.res[k].dolor); el.querySelector('.caja').textContent = EX.res[k].dolor ? '!' : ''; },
  guardarExamen: () => guardarExamen(),
  cierre: () => {
    const t = temporada(S, hoy()), subieron = S.examenes.filter(e => e.resultado === 'sube').length;
    hoja(`<h2>Temporada 1</h2><div class="tiles"><div class="tile"><b>${t.cumplidas}<small>/13</small></b><span>semanas cumplidas</span></div><div class="tile"><b>${diasActivos(S, INICIO, sumarDias(INICIO, 90)).size}</b><span>días activos</span></div><div class="tile"><b>${subieron}</b><span>niveles que subieron</span></div></div>
     <p><b>¿Qué cambio para la temporada 2?</b></p><textarea id="cierreTxt"></textarea><button class="btn grande" data-a="guardarCierre">Guardar</button>`);
  },
  guardarCierre: () => { S.juego.cierre = { fecha: hoy(), respuesta: $('#cierreTxt').value.trim() }; guardar(); cerrarHoja(); },
  borrarTodo: () => { if (confirm('Esto borra TODO lo de Entreno en este celular. ¿Exportaste un respaldo?') && confirm('¿Seguro? No se puede deshacer.')) { localStorage.removeItem(CLAVE); cargar(); guardar(); render(); } },
};

// ============ Inicio ============
cargar();
if (borrarEnsayo(S, hoy())) setTimeout(() => aviso('Empieza la temporada: se borraron los datos de ensayo.'), 500);
sincronizarJuego(S, hoy()); guardar();
navigator.storage?.persist?.().catch(() => { });
document.querySelectorAll('nav button').forEach(b => b.onclick = () => ir(b.dataset.v));
document.addEventListener('input', e => { const id = e.target.dataset && e.target.dataset.premio; if (id) { const r = S.juego.recompensas.find(x => x.id === id); r.nombre_elegido = e.target.value.trim(); guardar(); } });
document.addEventListener('click', e => { const c = e.target.closest && e.target.closest('#calred i[data-t]'); if (c) { $('#celda').textContent = c.dataset.t; document.querySelectorAll('#calred i.sel').forEach(x => x.classList.remove('sel')); c.classList.add('sel'); } });
document.addEventListener('change', e => {
  if (e.target.id === 'importar' && e.target.files[0]) importar(e.target.files[0]);
  if (e.target.id === 'finClases') { S.config.fin_clases = e.target.value || null; guardar(); aviso('Guardado.'); }
});
document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') { if (P) pedirWakeLock(); else if ($('#hoja').hidden) render(); } });
render();

// Service worker y aviso de versión nueva
if ('serviceWorker' in navigator && location.protocol.startsWith('http')) {
  navigator.serviceWorker.register('sw.js').then(reg => {
    const ofrecer = w => { const b = $('#actualizar'); b.hidden = false; b.onclick = () => w.postMessage('activar'); };
    if (reg.waiting && navigator.serviceWorker.controller) ofrecer(reg.waiting);
    reg.addEventListener('updatefound', () => { const w = reg.installing; w.addEventListener('statechange', () => { if (w.state === 'installed' && navigator.serviceWorker.controller) ofrecer(w); }); });
  }).catch(() => { });
  let recargado = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recargado && !P) { recargado = true; location.reload(); } });
}
