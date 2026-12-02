(() => {
  'use strict';

  /* ---------- Constantes ---------- */
  const TOTAL = 28;
  const KEY = 'riego-pasto-v1';
  const DIAS = ['domingo', 'lunes', 'martes', 'miércoles', 'jueves', 'viernes', 'sábado'];
  const DIAS3 = ['dom', 'lun', 'mar', 'mié', 'jue', 'vie', 'sáb'];
  const MESES = ['enero', 'febrero', 'marzo', 'abril', 'mayo', 'junio', 'julio', 'agosto', 'septiembre', 'octubre', 'noviembre', 'diciembre'];
  const TASK_IDS = ['manana', 'repaso', 'largo', 'bordes', 'profundo', 'prueba', 'corte', 'recup', 'rescate'];
  const ADAPT_TITLES = { recup: 'Riego de recuperación', rescate: 'Riego corto de rescate' };
  const CALOR = 27; // máxima desde la cual se adapta el riego
  const TIERRA = { seca: 'Seca', humeda: 'Húmeda', encharcada: 'Encharcada' };
  const COLOR = { verde: 'Verde', amarillento: 'Amarillento', grisaceo: 'Grisáceo' };
  const LLUVIA = { si: 'Sí', no: 'No' };

  const FORECAST = {
    '2026-11-15': 22, '2026-11-16': 19, '2026-11-17': 22, '2026-11-18': 23, '2026-11-19': 22, '2026-11-20': 23,
    '2026-11-21': 21, '2026-11-22': 24, '2026-11-23': 24, '2026-11-24': 27, '2026-11-25': 30, '2026-11-26': 27
  };

  // Pronóstico en línea (Open-Meteo, gratis y sin clave) para Recoleta, Santiago.
  const CLIMA_KEY = 'riego-pasto-clima';
  const CLIMA_URL = 'https://api.open-meteo.com/v1/forecast?latitude=-33.4067&longitude=-70.6403'
    + '&daily=temperature_2m_max,precipitation_sum,precipitation_probability_max'
    + '&timezone=America%2FSantiago&past_days=3&forecast_days=10';
  const CLIMA_VIGENCIA = 3 * 3600 * 1000; // se actualiza si el dato tiene más de 3 h
  let clima = { at: 0, d: {} };

  const PHASES = [null,
    { name: 'Enraizamiento', desc: 'Riego diario en la mañana y repaso corto a las 15:00 si la máxima es de 21 °C o más.', rango: 'Días 1 a 14 · 15 al 28 nov' },
    { name: 'Transición', desc: 'Riego largo día por medio. Los días sin riego, revisa los bordes.', rango: 'Días 15 a 21 · 29 nov al 5 dic' },
    { name: 'Establecido', desc: 'Riego profundo lunes, miércoles y viernes.', rango: 'Días 22 a 28 · 6 al 12 dic' }
  ];

  const HITOS = [
    { n: 14, txt: 'Prueba de enraizamiento' },
    { n: 16, txt: 'Primer corte' },
    { n: 21, txt: 'Último día sin pisar' },
    { n: 28, txt: 'Fin del seguimiento' }
  ];

  const SEED = {
    days: {
      '2026-11-15': { t: { manana: 'done', repaso: 'done' }, tierra: 'humeda', color: 'amarillento', lluvia: 'si', nota: 'Algunos pastos estaban más amarillos que otros.' },
      '2026-11-16': { t: { manana: 'done' }, tierra: 'humeda', color: 'amarillento', lluvia: 'no' },
      '2026-11-17': { t: { manana: 'done', repaso: 'done' }, tierra: 'humeda', color: 'amarillento', lluvia: 'no' },
      '2026-11-18': { t: { manana: 'done', repaso: 'done' }, tierra: 'humeda', color: 'verde', lluvia: 'no' },
      '2026-11-19': { t: { manana: 'done' }, tierra: 'humeda', color: 'verde', lluvia: 'no' },
      '2026-11-20': { t: { manana: 'done', repaso: 'done' } }
    },
    max: {}
  };

  /* ---------- Utilidades ---------- */
  const $ = (id) => document.getElementById(id);
  const pad = (n) => String(n).padStart(2, '0');
  const keyOf = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const dateOfDay = (n) => new Date(2026, 10, 15 + n - 1);
  const esc = (s) => String(s).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const clone = (o) => JSON.parse(JSON.stringify(o));
  const longDate = (d) => `${DIAS[d.getDay()]} ${d.getDate()} de ${MESES[d.getMonth()]}`;
  const shortDate = (d) => `${d.getDate()} ${MESES[d.getMonth()].slice(0, 3)}`;

  // Para pruebas: ?ahora=2026-11-21T16:00 simula la hora actual.
  const FAKE = (() => {
    try {
      const v = new URLSearchParams(location.search).get('ahora');
      const d = v ? new Date(v) : null;
      return d && !isNaN(d) ? d : null;
    } catch (e) { return null; }
  })();
  const now = () => FAKE || new Date();

  function todayRaw() {
    const t = now();
    const a = new Date(t.getFullYear(), t.getMonth(), t.getDate());
    return Math.round((a - dateOfDay(1)) / 864e5) + 1;
  }
  const clamp = (v, a, b) => Math.min(b, Math.max(a, v));

  /* ---------- Almacenamiento ---------- */
  let storageOK = true;

  function readStore() {
    try { return localStorage.getItem(KEY); } catch (e) { storageOK = false; return null; }
  }
  function writeStore(text) {
    try { localStorage.setItem(KEY, text); return true; } catch (e) { storageOK = false; return false; }
  }

  function sanitize(d) {
    if (!d || typeof d !== 'object' || !d.days || typeof d.days !== 'object') return null;
    const out = { days: {}, max: {} };
    const fecha = /^\d{4}-\d{2}-\d{2}$/;
    Object.keys(d.days).forEach((k) => {
      const r = d.days[k];
      if (!fecha.test(k) || !r || typeof r !== 'object') return;
      const o = { t: {} };
      if (r.t && typeof r.t === 'object') {
        TASK_IDS.forEach((id) => { if (r.t[id] === 'done' || r.t[id] === 'skip') o.t[id] = r.t[id]; });
      }
      if (r.tierra in TIERRA) o.tierra = r.tierra;
      if (r.color in COLOR) o.color = r.color;
      if (r.lluvia in LLUVIA) o.lluvia = r.lluvia;
      if (typeof r.nota === 'string') o.nota = r.nota.slice(0, 1000);
      out.days[k] = o;
    });
    if (d.max && typeof d.max === 'object') {
      Object.keys(d.max).forEach((k) => {
        const v = d.max[k];
        if (fecha.test(k) && typeof v === 'number' && isFinite(v) && v > -20 && v < 60) out.max[k] = v;
      });
    }
    return out;
  }

  function loadState() {
    const raw = readStore();
    if (raw) {
      try {
        const s = sanitize(JSON.parse(raw));
        if (s) return s;
      } catch (e) { /* datos dañados: se parte de los iniciales */ }
    }
    const s = clone(SEED);
    writeStore(JSON.stringify(s));
    return s;
  }

  let state = loadState();

  function persist() {
    const ok = writeStore(JSON.stringify(state));
    $('aviso-almacen').hidden = storageOK;
    return ok;
  }

  const rec = (key) => state.days[key] || {};
  function ensure(key) {
    if (!state.days[key]) state.days[key] = { t: {} };
    if (!state.days[key].t) state.days[key].t = {};
    return state.days[key];
  }
  function maxFor(key) {
    if (typeof state.max[key] === 'number') return state.max[key];
    if (clima.d[key] && typeof clima.d[key].max === 'number') return clima.d[key].max;
    return key in FORECAST ? FORECAST[key] : null;
  }

  /* ---------- Pronóstico en línea ---------- */
  try {
    const c = JSON.parse(localStorage.getItem(CLIMA_KEY));
    if (c && typeof c.at === 'number' && c.d && typeof c.d === 'object') clima = c;
  } catch (e) { /* sin pronóstico guardado */ }

  let climaBuscando = false;
  function actualizarClima() {
    if (climaBuscando || FAKE || !/^https?:$/.test(location.protocol)) return;
    if (Date.now() - clima.at < CLIMA_VIGENCIA) return;
    climaBuscando = true;
    const ctl = typeof AbortController === 'function' ? new AbortController() : null;
    const corte = setTimeout(() => { if (ctl) ctl.abort(); }, 10000);
    fetch(CLIMA_URL, ctl ? { signal: ctl.signal } : undefined)
      .then((r) => { if (!r.ok) throw new Error('http'); return r.json(); })
      .then((j) => {
        const dd = j && j.daily;
        if (!dd || !Array.isArray(dd.time)) throw new Error('formato');
        const d = Object.assign({}, clima.d);
        dd.time.forEach((k, i) => {
          const mx = dd.temperature_2m_max && dd.temperature_2m_max[i];
          if (!/^\d{4}-\d{2}-\d{2}$/.test(k) || typeof mx !== 'number' || !isFinite(mx)) return;
          const mm = dd.precipitation_sum && dd.precipitation_sum[i];
          const pr = dd.precipitation_probability_max && dd.precipitation_probability_max[i];
          d[k] = { max: Math.round(mx), mm: typeof mm === 'number' ? mm : 0, prob: typeof pr === 'number' ? pr : null };
        });
        clima = { at: Date.now(), d };
        try { localStorage.setItem(CLIMA_KEY, JSON.stringify(clima)); } catch (e) { /* sin guardar */ }
        const a = document.activeElement;
        if (!(a && /^(TEXTAREA|INPUT)$/.test(a.tagName))) render(false);
      })
      .catch(() => { /* sin conexión: se usa el último pronóstico guardado */ })
      .then(() => { clearTimeout(corte); climaBuscando = false; });
  }

  /* ---------- Reglas del riego ---------- */
  const phaseOf = (n) => (n <= 14 ? 1 : n <= 21 ? 2 : 3);

  function tasksFor(n) {
    const d = dateOfDay(n), key = keyOf(d), ph = phaseOf(n), list = [];
    if (ph === 1) {
      list.push({ id: 'manana', title: 'Riego de la mañana', sub: 'Riego parejo, hasta dejar húmeda la tierra bajo el rollo', req: true });
      const m = maxFor(key);
      list.push({
        id: 'repaso', title: 'Repaso corto · 15:00', req: m !== null && m >= 21,
        sub: m === null ? 'Sin dato de máxima: solo si hace calor'
          : m >= 21 ? `Máxima de ${m} °C: toca repaso corto` : `Día fresco (${m} °C): repaso opcional`
      });
    } else if (ph === 2) {
      if ((n - 15) % 2 === 0) list.push({ id: 'largo', title: 'Riego largo', sub: 'Riego día por medio, en la mañana', req: true });
      else list.push({ id: 'bordes', title: 'Revisar los bordes', sub: 'Hoy no se riega: mira que bordes y uniones no se sequen', req: true });
    } else if ([1, 3, 5].includes(d.getDay())) {
      list.push({ id: 'profundo', title: 'Riego profundo', sub: 'Lunes, miércoles y viernes, en la mañana', req: true });
    }
    if (n === 14) list.push({ id: 'prueba', title: 'Prueba de enraizamiento', sub: 'Tira suave de una esquina: si ofrece resistencia, ya enraizó', req: true });
    if (n === 16) list.push({ id: 'corte', title: 'Primer corte', sub: 'Solo si mide 8 a 10 cm; corta solo la punta', req: true });
    return list;
  }

  function notasDia(n) {
    const out = [];
    if (phaseOf(n) === 3 && ![1, 3, 5].includes(dateOfDay(n).getDay())) out.push('Hoy no toca riego. Se riega lunes, miércoles y viernes.');
    if (n === 21) out.push('Desde mañana ya puedes pisar el pasto con cuidado.');
    if (n > 21) out.push('Ya puedes pisar el pasto con cuidado.');
    if (n === 28) out.push('Último día del seguimiento.');
    return out;
  }

  function dayStatus(n) {
    const tr = todayRaw();
    if (n > tr) return 'fut';
    const req = tasksFor(n).filter((t) => t.req);
    if (!req.length) return 'rest';
    const t = rec(keyOf(dateOfDay(n))).t || {};
    let d = 0, s = 0;
    req.forEach((x) => { if (t[x.id] === 'done') d++; else if (t[x.id] === 'skip') s++; });
    if (d + s === req.length) return d === 0 ? 'skip' : 'ok';
    if (d + s === 0) return n === tr ? 'pend' : 'miss';
    return 'part';
  }

  const resolvedDay = (n) => {
    const st = dayStatus(n);
    return st === 'ok' || st === 'skip' || st === 'rest';
  };

  function stats() {
    const tr = todayRaw(), last = Math.min(tr, TOTAL);
    let req = 0, done = 0;
    for (let n = 1; n <= last; n++) {
      const t = rec(keyOf(dateOfDay(n))).t || {};
      tasksFor(n).filter((x) => x.req).forEach((x) => {
        const s = t[x.id];
        if (s === 'skip') return;
        if (n === tr && !s) return; // lo pendiente de hoy aún no cuenta en contra
        req++;
        if (s === 'done') done++;
      });
    }
    let streak = 0;
    for (let n = last; n >= 1; n--) {
      if (resolvedDay(n)) streak++;
      else if (n === tr) continue;
      else break;
    }
    const base = clamp(tr, 1, TOTAL);
    const h = HITOS.find((x) => x.n >= base);
    let hito;
    if (tr > TOTAL) hito = { big: '✓', small: 'Seguimiento terminado' };
    else if (tr < 1) hito = { big: '—', small: 'Aún no parte' };
    else {
      const diff = h.n - tr;
      hito = { big: diff === 0 ? 'Hoy' : diff === 1 ? 'Mañana' : `${diff} días`, small: `${h.txt} · ${shortDate(dateOfDay(h.n))}` };
    }
    return { pct: req ? Math.round((done / req) * 100) : null, streak, hito };
  }

  function mensaje(n) {
    const nw = now(), h = nw.getHours() + nw.getMinutes() / 60;
    const tasks = tasksFor(n), t = rec(keyOf(dateOfDay(n))).t || {};
    const am = tasks.find((x) => ['manana', 'largo', 'profundo'].includes(x.id)) || adaptacion(n).tasks.find((x) => x.id === 'recup');
    const rep = tasks.find((x) => x.id === 'repaso');
    if (h >= 19) return { cls: 'stop', txt: 'Ya no riegues hoy. Pasadas las 19:00 el pasto queda húmedo toda la noche.' };
    if (h >= 15.5) return { cls: 'sol', txt: 'Sol directo sobre el pasto: si se ve grisáceo, dale un riego corto (antes de las 19:00).' };
    if (h >= 14 && rep) {
      return { cls: rep.req ? 'sol' : 'info', txt: (h >= 15 ? 'Es la hora del repaso de las 15:00. ' : 'Prepara el repaso de las 15:00. ') + (rep.req ? 'Hoy toca, por el calor.' : 'Hoy es opcional: es un día fresco.') };
    }
    if (am) {
      if (t[am.id] === 'done') return { cls: 'ok', txt: `${am.title} listo.` + (rep ? ' Más tarde viene el repaso de las 15:00.' : ' Hoy no necesitas regar más.') };
      if (t[am.id] === 'skip') return { cls: 'info', txt: `${am.title} omitido hoy.` };
      return { cls: 'info', txt: h < 14 ? `Hora del riego de la mañana (${am.title.toLowerCase()}).` : `Aún no registras el ${am.title.toLowerCase()}: hazlo antes de las 19:00.` };
    }
    return { cls: 'info', txt: phaseOf(n) === 2 ? 'Hoy no se riega: revisa los bordes y uniones.' : 'Hoy no toca riego.' };
  }

  function consejos(n, r) {
    const out = [];
    const tr = todayRaw(), late = n === tr && now().getHours() >= 19;
    if (r.tierra === 'seca') {
      out.push(late ? { a: true, txt: 'Tierra seca, pero ya pasó la hora: mañana riega temprano y un poco más.' }
        : n === tr ? { a: true, txt: 'Tierra seca: riega unos minutos ahora (solo si es antes de las 19:00).' }
          : { a: true, txt: 'Ese día la tierra estaba seca: riega unos minutos (siempre antes de las 19:00).' });
    }
    if (r.tierra === 'encharcada') out.push({ a: true, txt: 'Tierra encharcada: salta el próximo riego y deja que drene.' });
    if (r.color === 'grisaceo') out.push({ a: true, txt: late ? 'Pasto grisáceo: mañana temprano dale un riego corto.' : 'Pasto grisáceo: dale un riego corto ahora (antes de las 19:00).' });
    if (r.color === 'amarillento') {
      out.push({ txt: n <= 14 ? 'Pasto amarillento: es normal las primeras semanas. Da más agua en bordes y uniones.' : 'Pasto amarillento: da más agua en bordes y uniones y revisa que la tierra no esté seca.' });
    }
    if (r.lluvia === 'si') {
      out.push({ txt: r.tierra === 'humeda' ? 'Llovió y la tierra está húmeda: puedes marcar el riego como omitido.' : 'Llovió: revisa la tierra bajo el rollo antes de decidir si riegas o lo omites.' });
    }
    return out;
  }

  /* ---------- Adaptación según cumplimiento y clima (solo para hoy) ---------- */
  const RIEGOS = ['manana', 'largo', 'profundo'];

  function adaptacion(n) {
    const out = { tasks: [], notes: [], tags: {} };
    if (n !== todayRaw() || n < 1 || n > TOTAL) return out;
    const key = keyOf(dateOfDay(n)), r = rec(key), t = r.t || {};
    const base = tasksFor(n);
    const riegosHoy = base.filter((x) => RIEGOS.includes(x.id));
    const ayer = rec(keyOf(dateOfDay(Math.max(1, n - 1))));
    const ef = (r.tierra || r.color) ? r : ayer; // estado de hoy; si aún no registras, el de ayer
    const enchar = ef.tierra === 'encharcada'; // con tierra encharcada no se sugiere regar

    // 1) Hitos que quedaron pendientes (últimos 7 días): se arrastran hasta marcarlos.
    for (let o = Math.max(1, n - 7); o < n; o++) {
      const to = rec(keyOf(dateOfDay(o))).t || {};
      tasksFor(o).forEach((x) => {
        if ((x.id === 'corte' || x.id === 'prueba') && !to[x.id]) {
          out.tasks.push({ ...x, req: false, adapt: true, origin: o, title: `${x.title} (pendiente)`, sub: `Quedó pendiente del ${shortDate(dateOfDay(o))}. ${x.sub}` });
        }
      });
    }
    if (out.tasks.some((x) => x.id === 'corte') && r.lluvia === 'si') out.tags.corte = 'Llovió hoy: espera a que el pasto esté seco para cortar';

    // 2) Riegos que faltaron ayer o anteayer.
    const falto = (p) => {
      if (p < 1) return false;
      const tp = rec(keyOf(dateOfDay(p))).t || {};
      return tasksFor(p).some((x) => RIEGOS.includes(x.id) && x.req && !tp[x.id]);
    };
    if (falto(n - 1)) {
      if (enchar) {
        out.notes.push({ cls: 'sol', txt: 'Ayer no quedó marcado el riego, pero la tierra está encharcada: no recuperes el riego, deja que drene.' });
      } else if (!riegosHoy.length) {
        out.tasks.push({ id: 'recup', title: ADAPT_TITLES.recup, sub: 'Ayer faltó el riego programado: hazlo hoy en la mañana (antes de las 19:00).', req: false, adapt: true });
        out.notes.push({ cls: 'sol', txt: 'Ayer no quedó marcado el riego. Si sí regaste, márcalo en ese día; si no, hoy toca un riego de recuperación.' });
      } else {
        out.notes.push({ cls: 'sol', txt: 'Ayer no quedó marcado el riego: hoy riega con unos 20 % más de tiempo y revisa bordes y uniones. Si sí regaste, márcalo en ese día.' });
      }
      if (falto(n - 2)) out.notes.push({ cls: 'stop', txt: 'Van dos días sin riego marcado. Mira si las esquinas se enroscan o el pasto se ve grisáceo: si es así, riega profundo hoy en la mañana y haz un repaso a las 15:00.' });
    }
    if (n > 1 && ayer.t && ayer.t.recup === 'done' && riegosHoy.length) {
      out.notes.push({ cls: 'info', txt: 'Ayer hiciste el riego de recuperación: hoy riega normal, o más corto si la tierra sigue húmeda.' });
    }

    // 3) Clima y estado del pasto (hoy; si aún no registras, lo de ayer).
    const max = maxFor(key);
    if (max !== null && max >= CALOR && !enchar) {
      if (riegosHoy.length) out.tags[riegosHoy[0].id] = `Calor (${max} °C): alarga el riego un 20 % aprox.`;
      else out.tasks.push({ id: 'rescate', title: 'Riego corto por calor', sub: `Máxima de ${max} °C: 3 a 5 minutos en bordes y uniones, antes de las 19:00.`, req: false, adapt: true });
    }
    if ((ef.tierra === 'seca' || ef.color === 'grisaceo') && !enchar && !out.tasks.some((x) => x.id === 'rescate')) {
      out.tasks.push({
        id: 'rescate', title: ADAPT_TITLES.rescate, req: false, adapt: true,
        sub: ef.color === 'grisaceo' ? 'Pasto grisáceo: 3 a 5 minutos ahora, antes de las 19:00.' : 'Tierra seca: unos minutos ahora, antes de las 19:00.'
      });
    }
    if (enchar) {
      riegosHoy.forEach((x) => { out.tags[x.id] = 'Tierra encharcada: mejor omitir este riego'; });
      out.notes.push({ cls: 'info', txt: 'La tierra estaba encharcada: salta el próximo riego y deja que drene.' });
    }
    if ((r.lluvia === 'si' || ayer.lluvia === 'si') && ef.tierra === 'humeda' && riegosHoy.length) {
      out.notes.push({ cls: 'info', txt: 'Llovió y la tierra está húmeda: el riego de hoy puede marcarse como omitido.' });
    }
    const cl = clima.d[key];
    if (cl && riegosHoy.length && !enchar && (cl.mm >= 2 || (cl.prob !== null && cl.prob >= 60 && cl.mm >= 0.5))) {
      out.notes.push({ cls: 'info', txt: `El pronóstico para Recoleta anuncia lluvia hoy (${cl.mm} mm${cl.prob !== null ? `, ${cl.prob} % de probabilidad` : ''}): antes de regar, revisa la humedad de la tierra; si ya llovió lo suficiente, omite el riego.` });
    }
    const manana = n < TOTAL ? maxFor(keyOf(dateOfDay(n + 1))) : null;
    if (manana !== null && manana >= CALOR) out.notes.push({ cls: 'info', txt: `Mañana se esperan ${manana} °C: revisa la humedad hoy en la tarde y riega temprano.` });
    return out;
  }

  /* ---------- Estado de la interfaz ---------- */
  let tab = 'hoy';
  let sel = clamp(todayRaw(), 1, TOTAL);
  let toastTimer = null;

  function toast(txt) {
    const t = $('toast');
    t.textContent = txt;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 1300);
  }
  function saved() { persist(); toast('Guardado'); }

  /* ---------- Vistas ---------- */
  function statsHTML() {
    const s = stats();
    return `<div class="stats">
      <div class="stat"><b>${s.pct === null ? '—' : s.pct + '%'}</b><span>riegos cumplidos</span></div>
      <div class="stat"><b>${s.streak}</b><span>${s.streak === 1 ? 'día al día (racha)' : 'días al día (racha)'}</span></div>
      <div class="stat hito"><b>${esc(s.hito.big)}</b><span>${esc(s.hito.small)}</span></div>
    </div>`;
  }

  function ringSVG(n) {
    const C = 2 * Math.PI * 52, off = C * (1 - n / TOTAL);
    return `<svg class="ring" viewBox="0 0 120 120" role="img" aria-label="Día ${n} de ${TOTAL}">
      <circle class="ring-bg" cx="60" cy="60" r="52"/>
      <circle class="ring-fg" cx="60" cy="60" r="52" stroke-dasharray="${C.toFixed(1)}" stroke-dashoffset="${off.toFixed(1)}" transform="rotate(-90 60 60)"/>
      <text x="60" y="48" class="r-s">Día</text><text x="60" y="78" class="r-n">${n}</text><text x="60" y="97" class="r-s">de ${TOTAL}</text></svg>`;
  }

  const abiertos = new Set();
  const lis = (a, cls) => `<ul${cls ? ` class="${cls}"` : ''}>${a.map((x) => `<li>${esc(x)}</li>`).join('')}</ul>`;

  function detalleHTML(id) {
    const g = window.DETALLE && window.DETALLE[id];
    if (!g) return '';
    return `<details class="det" data-did="${id}"${abiertos.has(id) ? ' open' : ''}><summary>Cómo hacerlo, paso a paso</summary><div class="detb">
      <p><b>Cuándo:</b> ${esc(g.cuando)}</p><p><b>Cuánto:</b> ${esc(g.cuanto)}</p>
      <h4>Paso a paso</h4><ol>${g.pasos.map((x) => `<li>${esc(x)}</li>`).join('')}</ol>
      <h4>Qué revisar</h4>${lis(g.revisar)}<h4>Señales de alerta</h4>${lis(g.alerta, 'al')}</div></details>`;
  }

  function faseGuiaHTML(p) {
    const g = window.FASES_GUIA && window.FASES_GUIA[p];
    if (!g) return '';
    const did = 'fase' + p;
    return `<details class="det fase-g" data-did="${did}"${abiertos.has(did) ? ' open' : ''}><summary>Guía de la fase ${p}: qué hacer y qué evitar</summary><div class="detb">
      <p><b>Objetivo:</b> ${esc(g.objetivo)}</p><h4>Qué hacer</h4>${lis(g.hacer)}<h4>Qué evitar</h4>${lis(g.evitar, 'al')}
      <h4>Señales de que va bien</h4>${lis(g.senales)}<h4>Cómo medir el riego</h4>${lis(window.GUIA_RIEGO || [])}</div></details>`;
  }

  function renderHoy(center) {
    const root = $('tab-hoy');
    const oldStrip = root.querySelector('.strip');
    const sl = oldStrip ? oldStrip.scrollLeft : 0, y = window.scrollY;

    const n = sel, d = dateOfDay(n), key = keyOf(d), r = rec(key), tr = todayRaw();
    const fut = n > tr, isToday = n === tr, ph = PHASES[phaseOf(n)];
    const tasks = tasksFor(n), t = r.t || {};
    const req = tasks.filter((x) => x.req);
    const hechas = req.filter((x) => t[x.id]).length;
    const pct = fut ? 0 : req.length ? Math.round((hechas / req.length) * 100) : 100;
    const m = maxFor(key), edited = typeof state.max[key] === 'number';
    const fuente = edited ? 'editada por ti' : clima.d[key] ? 'pronóstico para Recoleta' : key in FORECAST ? 'pronóstico' : 'sin dato';

    let chips = '';
    for (let i = 1; i <= TOTAL; i++) {
      const di = dateOfDay(i);
      chips += `<button class="chip${i === sel ? ' sel' : ''}${i === tr ? ' today' : ''}${i > tr ? ' fut' : ''}" data-act="sel-day" data-n="${i}" aria-label="Día ${i}, ${longDate(di)}"${i === sel ? ' aria-current="true"' : ''}>
        <span class="w">${DIAS3[di.getDay()]}</span><span class="d">${di.getDate()}</span><span class="dot st-${dayStatus(i)}"></span></button>`;
    }

    let banners = '';
    if (isToday) { const ms = mensaje(n); banners += `<div class="banner ${ms.cls}" id="msg">${esc(ms.txt)}</div>`; }
    else if (fut) banners += `<div class="banner info">Día futuro: puedes ver qué toca, pero aún no se registra.</div>`;
    else banners += `<div class="banner info">Estás viendo un día pasado. Puedes editarlo.</div>`;
    notasDia(n).forEach((x) => { banners += `<div class="banner ok">${esc(x)}</div>`; });

    // Ajustes adaptativos (solo para hoy) y tareas adaptadas ya registradas en días pasados
    const ad = isToday ? adaptacion(n) : { tasks: [], notes: [], tags: {} };
    Object.keys(ADAPT_TITLES).forEach((id) => {
      if (t[id] && !ad.tasks.some((x) => x.id === id)) ad.tasks.push({ id, title: ADAPT_TITLES[id], sub: 'Tarea adaptada de ese día', req: false, adapt: true });
    });

    const taskBtn = (x) => {
      const s = (x.origin ? (rec(keyOf(dateOfDay(x.origin))).t || {}) : t)[x.id] || '';
      const lab = s === 'done' ? 'Hecho' : s === 'skip' ? 'Omitido' : 'Pendiente';
      const ic = s === 'done' ? '✓' : s === 'skip' ? '–' : '';
      const tag = ad.tags[x.id];
      return `<button class="task ${s}" data-act="task" data-id="${x.id}"${x.origin ? ` data-origin="${x.origin}"` : ''}${fut ? ' disabled' : ''} aria-label="${esc(x.title)}: ${lab}. Toca para cambiar.">
        <span class="ic" aria-hidden="true">${ic}</span>
        <span class="tx"><b>${esc(x.title)}${x.adapt ? '<span class="tag ad">adaptada</span>' : x.req ? '' : '<span class="tag">opcional</span>'}</b><small>${esc(x.sub)}</small>${tag ? `<small class="tagw">⚠ ${esc(tag)}</small>` : ''}</span>
        <span class="lab">${lab}</span></button>${detalleHTML(x.id)}`;
    };
    const taskHTML = tasks.length ? tasks.map(taskBtn).join('') : '<p class="small">No hay tareas para este día.</p>';
    const adaptHTML = (ad.notes.length || ad.tasks.length) ? `<div class="card adapt"><h2>Ajustes de hoy</h2>
      <div class="small">Según lo que falta por hacer y el clima.</div>
      ${ad.notes.map((x) => `<div class="banner ${x.cls}">${esc(x.txt)}</div>`).join('')}
      ${ad.tasks.map(taskBtn).join('')}</div>` : '';

    const opt = (field, map) => Object.keys(map).map((v) =>
      `<button class="opt${r[field] === v ? ' on' : ''}" data-act="opt" data-field="${field}" data-val="${v}"${fut ? ' disabled' : ''} aria-pressed="${r[field] === v}">${map[v]}</button>`).join('');

    const tips = fut ? [] : consejos(n, r);

    root.innerHTML = `
      <div class="strip" aria-label="Selector de días">${chips}</div>
      <div class="card hero">${ringSVG(n)}
        <div class="info"><div class="fecha">${longDate(d)}</div>
          <span class="badge">Fase ${phaseOf(n)} · ${ph.name}</span>
          <div class="fase">${ph.rango}</div></div></div>
      ${faseGuiaHTML(phaseOf(n))}
      ${banners}
      <div class="rule">Nunca riegues después de las 19:00. Sol directo sobre el pasto: 15:30 a 19:00.</div>
      <div class="card"><h2>Tareas del día</h2>
        <div class="small">${fut ? 'Aún no corresponde' : req.length ? `${hechas} de ${req.length} tareas resueltas` : 'Día sin tareas obligatorias'}</div>
        <div class="bar" role="progressbar" aria-valuemin="0" aria-valuemax="100" aria-valuenow="${pct}"><i style="width:${pct}%"></i></div>
        ${taskHTML}
        ${tasks.length ? '<div class="small">Toca una tarea: pendiente → hecho → omitido.</div>' : ''}
      </div>
      ${adaptHTML}
      <div class="card"><h2>Temperatura máxima</h2>
        <div class="maxrow"><div class="lbl small">Considera el repaso de las 15:00 (${fuente})</div>
          <button class="step" data-act="max-step" data-d="-1" aria-label="Bajar un grado">−</button>
          <input id="maxinput" type="number" inputmode="numeric" min="-5" max="45" step="1" value="${m === null ? '' : m}" placeholder="—" aria-label="Máxima en grados">
          <button class="step" data-act="max-step" data-d="1" aria-label="Subir un grado">+</button>
          <span>°C</span>
          ${edited ? '<button class="link" data-act="max-reset">Volver al pronóstico</button>' : ''}
        </div></div>
      <div class="card"><h2>Registro del día</h2>
        <div class="group"><div class="q">Tierra bajo el rollo</div><div class="opts">${opt('tierra', TIERRA)}</div></div>
        <div class="group"><div class="q">Color del pasto</div><div class="opts">${opt('color', COLOR)}</div></div>
        <div class="group"><div class="q">¿Llovió?</div><div class="opts">${opt('lluvia', LLUVIA)}</div></div>
        <div class="group"><div class="q"><label for="nota">Nota</label></div>
          <textarea id="nota" maxlength="500" placeholder="${fut ? 'Disponible cuando llegue el día' : 'Escribe lo que observaste…'}"${fut ? ' disabled' : ''}>${esc(r.nota || '')}</textarea></div>
      </div>
      ${tips.length ? `<div class="card"><h2>Consejo</h2><ul class="tips">${tips.map((x) => `<li class="${x.a ? 'alert' : ''}">${esc(x.txt)}</li>`).join('')}</ul></div>` : ''}
      ${statsHTML()}`;

    const strip = root.querySelector('.strip');
    if (center) {
      const b = strip.querySelector('.sel');
      strip.scrollLeft = b.offsetLeft - (strip.clientWidth - b.offsetWidth) / 2;
    } else strip.scrollLeft = sl;
    window.scrollTo(0, y);
  }

  /* ---------- Panel de indicadores ---------- */
  function resumen() {
    const tr = todayRaw(), last = Math.min(tr, TOTAL);
    const dias = [];
    for (let n = 1; n <= TOTAL; n++) {
      const key = keyOf(dateOfDay(n)), r = rec(key), t = r.t || {};
      const tareas = tasksFor(n), req = tareas.filter((x) => x.req);
      let d = 0, s = 0;
      req.forEach((x) => { if (t[x.id] === 'done') d++; else if (t[x.id] === 'skip') s++; });
      const hechasTodas = tareas.filter((x) => t[x.id] === 'done').length;
      const omitidasTodas = tareas.filter((x) => t[x.id] === 'skip').length;
      dias.push({ n, key, r, req: req.length, d, s, hechasTodas, omitidasTodas, st: dayStatus(n), max: maxFor(key), fut: n > tr });
    }
    return { tr, last, dias };
  }

  function cumplDia(dd, tr) {
    if (dd.fut) return { num: 0, den: 0 };
    if (dd.n === tr) return { num: dd.d, den: dd.d };
    return { num: dd.d, den: dd.req - dd.s };
  }

  function svgBarras(dias) {
    const W = 340, H = 132, L = 30, B = 18, T = 8, ph = H - B - T, bw = (W - L) / TOTAL;
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Cumplimiento de cada día">`;
    [0, 50, 100].forEach((v) => {
      const y = T + ph * (1 - v / 100);
      s += `<line class="gl" x1="${L}" x2="${W}" y1="${y}" y2="${y}"/><text class="ax" x="${L - 4}" y="${y + 3}" text-anchor="end">${v}%</text>`;
    });
    dias.forEach((dd, i) => {
      const x = L + i * bw + 1;
      if ([1, 7, 14, 21, 28].includes(dd.n)) s += `<text class="ax" x="${x + (bw - 2) / 2}" y="${H - 4}" text-anchor="middle">${dd.n}</text>`;
      if (dd.fut) return;
      const p = dd.req ? (dd.d + dd.s) / dd.req : 0.12;
      const h = Math.max(3, ph * p);
      const etiqueta = dd.req ? `Día ${dd.n}: ${dd.d} de ${dd.req} tareas hechas${dd.s ? `, ${dd.s} omitidas` : ''}` : `Día ${dd.n}: sin riego`;
      s += `<rect class="b st-${dd.st}" x="${x.toFixed(1)}" y="${(T + ph - h).toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${h.toFixed(1)}" rx="2"><title>${etiqueta}</title></rect>`;
    });
    return s + '</svg>';
  }

  function svgTemperaturas(dias) {
    const W = 340, H = 140, L = 30, B = 28, T = 8, ph = H - B - T, bw = (W - L) / TOTAL, lo = 10, hi = 35;
    const yv = (v) => T + ph * (1 - (clamp(v, lo, hi) - lo) / (hi - lo));
    let s = `<svg viewBox="0 0 ${W} ${H}" class="chart" role="img" aria-label="Temperatura máxima de cada día">`;
    [10, 20, 30].forEach((v) => { s += `<line class="gl" x1="${L}" x2="${W}" y1="${yv(v)}" y2="${yv(v)}"/><text class="ax" x="${L - 4}" y="${yv(v) + 3}" text-anchor="end">${v}°</text>`; });
    dias.forEach((dd, i) => {
      const x = L + i * bw + 1;
      if ([1, 7, 14, 21, 28].includes(dd.n)) s += `<text class="ax" x="${x + (bw - 2) / 2}" y="${H - 4}" text-anchor="middle">${dd.n}</text>`;
      if (dd.max !== null) {
        const y = yv(dd.max);
        s += `<rect class="${dd.max >= 21 ? 'tb-hot' : 'tb-cool'}" x="${x.toFixed(1)}" y="${y.toFixed(1)}" width="${(bw - 2).toFixed(1)}" height="${(T + ph - y).toFixed(1)}" rx="2"><title>Día ${dd.n}: máxima ${dd.max} °C</title></rect>`;
      }
      if (!dd.fut && dd.r.lluvia === 'si') s += `<circle class="rain" cx="${(x + (bw - 2) / 2).toFixed(1)}" cy="${H - 16}" r="3.4"><title>Día ${dd.n}: llovió</title></circle>`;
    });
    s += `<line class="thr" x1="${L}" x2="${W}" y1="${yv(21)}" y2="${yv(21)}"/><text class="ax thr-t" x="${W}" y="${yv(21) - 3}" text-anchor="end">21 °C: repaso</text>`;
    return s + '</svg>';
  }

  function renderPanel() {
    const { tr, last, dias } = resumen();
    const st = stats();
    const pasados = dias.filter((d) => d.n <= last);
    let hechas = 0, omitidas = 0, faltantes = 0;
    pasados.forEach((d) => {
      hechas += d.hechasTodas; omitidas += d.omitidasTodas;
      if (d.n < tr) faltantes += d.req - d.d - d.s;
    });
    let mejor = 0, run = 0;
    pasados.forEach((d) => {
      if (resolvedDay(d.n)) { run++; mejor = Math.max(mejor, run); } else if (d.n !== tr) run = 0;
    });
    const completos = pasados.filter((d) => d.r.tierra && d.r.color && d.r.lluvia).length;
    const avance = Math.round((last / TOTAL) * 100);

    const fases = [1, 2, 3].map((p) => {
      let num = 0, den = 0;
      dias.filter((d) => phaseOf(d.n) === p).forEach((d) => { const c = cumplDia(d, tr); num += c.num; den += c.den; });
      const pct = den ? Math.round((num / den) * 100) : null;
      return `<div class="prow"><div class="plab"><span>Fase ${p} · ${PHASES[p].name}</span><b>${pct === null ? 'aún no' : pct + '%'}</b></div>
        <div class="pbar"><i style="width:${pct || 0}%"></i></div><div class="small">${PHASES[p].rango}</div></div>`;
    }).join('');

    const conColor = pasados.filter((d) => d.r.color);
    const cuentaColor = { verde: 0, amarillento: 0, grisaceo: 0 };
    conColor.forEach((d) => { cuentaColor[d.r.color]++; });
    const ultimoColor = conColor.length ? conColor[conColor.length - 1] : null;
    const timeline = dias.map((d) => `<i class="tl ${d.r.color && !d.fut ? d.r.color : 'nd'}" title="Día ${d.n}: ${d.r.color && !d.fut ? COLOR[d.r.color].toLowerCase() : 'sin dato'}"></i>`).join('');

    const conTierra = pasados.filter((d) => d.r.tierra);
    const cuentaTierra = { seca: 0, humeda: 0, encharcada: 0 };
    conTierra.forEach((d) => { cuentaTierra[d.r.tierra]++; });
    const segTierra = Object.keys(cuentaTierra).filter((k) => cuentaTierra[k]).map((k) =>
      `<i class="seg t-${k}" style="flex:${cuentaTierra[k]}" title="${TIERRA[k]}: ${cuentaTierra[k]}">${cuentaTierra[k]}</i>`).join('');
    const diasLluvia = pasados.filter((d) => d.r.lluvia === 'si').length;
    const conLluvia = pasados.filter((d) => d.r.lluvia).length;

    const conMax = dias.filter((d) => d.max !== null);
    const calor = conMax.filter((d) => d.max >= 21).length;
    const maxDia = conMax.reduce((a, d) => (a === null || d.max > a.max ? d : a), null);
    const prom = conMax.length ? Math.round(conMax.reduce((a, d) => a + d.max, 0) / conMax.length) : null;

    // Atención
    const aviso = [];
    const irA = (n, txt) => `<button class="link-i" data-act="go-day" data-n="${n}">${txt}</button>`;
    if (tr >= 1 && tr <= TOTAL) {
      const hoy = dias[tr - 1];
      if (hoy.req && hoy.d + hoy.s < hoy.req) aviso.push({ a: false, h: `Hoy tienes ${hoy.req - hoy.d - hoy.s} tarea(s) pendiente(s). ${irA(tr, 'Ir a hoy')}` });
    }
    adaptacion(tr).tasks.filter((x) => x.origin).forEach((x) => aviso.push({ a: true, h: `${esc(x.title)}. ${irA(tr, 'Ir a hoy')}` }));
    const falt = pasados.filter((d) => d.n < tr && d.req - d.d - d.s > 0);
    if (falt.length) aviso.push({ a: true, h: `Tareas sin marcar en ${falt.length} día(s): ${falt.slice(-6).map((d) => irA(d.n, shortDate(dateOfDay(d.n)))).join(', ')}${falt.length > 6 ? '…' : ''}. Si sí se hicieron, márcalas.` });
    const sinReg = pasados.filter((d) => d.n < tr && !d.r.tierra && !d.r.color);
    if (sinReg.length) aviso.push({ a: false, h: `${sinReg.length} día(s) sin registro de tierra ni color: ${sinReg.slice(-6).map((d) => irA(d.n, shortDate(dateOfDay(d.n)))).join(', ')}${sinReg.length > 6 ? '…' : ''}.` });
    if (ultimoColor && ultimoColor.r.color !== 'verde') aviso.push({ a: true, h: `Último color registrado (${shortDate(dateOfDay(ultimoColor.n))}): ${COLOR[ultimoColor.r.color].toLowerCase()}. ${ultimoColor.r.color === 'grisaceo' ? 'Dale un riego corto.' : 'Refuerza bordes y uniones.'}` });
    const ultimaTierra = conTierra.length ? conTierra[conTierra.length - 1] : null;
    if (ultimaTierra && ultimaTierra.r.tierra !== 'humeda') aviso.push({ a: true, h: `Última lectura de tierra (${shortDate(dateOfDay(ultimaTierra.n))}): ${TIERRA[ultimaTierra.r.tierra].toLowerCase()}. ${ultimaTierra.r.tierra === 'seca' ? 'Riega unos minutos antes de las 19:00.' : 'Salta el próximo riego.'}` });
    const alertasHTML = aviso.length
      ? `<ul class="tips">${aviso.map((x) => `<li class="${x.a ? 'alert' : ''}">${x.h}</li>`).join('')}</ul>`
      : '<p class="small">✓ Todo en orden: no hay pendientes ni señales de alerta.</p>';

    $('tab-panel').innerHTML = `
      <div class="kpis">
        <div class="kpi"><span>Cumplimiento</span><b>${st.pct === null ? '—' : st.pct + '%'}</b><small>tareas obligatorias hechas</small></div>
        <div class="kpi"><span>Racha</span><b>${st.streak}</b><small>días al día · mejor: ${mejor}</small></div>
        <div class="kpi"><span>Tareas</span><b>${hechas}</b><small>hechas · ${omitidas} omitidas · ${faltantes} sin marcar</small></div>
        <div class="kpi"><span>Registro completo</span><b>${completos}/${pasados.length}</b><small>días con tierra, color y lluvia</small></div>
        <div class="kpi"><span>Avance</span><b>${avance}%</b><small>día ${clamp(tr, 0, TOTAL)} de ${TOTAL}</small></div>
        <div class="kpi"><span>Próximo hito</span><b>${esc(st.hito.big)}</b><small>${esc(st.hito.small)}</small></div>
      </div>
      <div class="card"><h2>Atención</h2>${alertasHTML}</div>
      <div class="card"><h2>Cumplimiento por fase</h2>${fases}</div>
      <div class="card"><h2>Cumplimiento día a día</h2>${svgBarras(dias)}
        <div class="legend"><span><i style="background:var(--ok)"></i>Al día</span><span><i style="background:var(--part)"></i>Parcial</span><span><i style="background:var(--miss)"></i>Faltó</span><span><i style="background:var(--skip)"></i>Omitido</span><span><i style="background:var(--rest)"></i>Sin riego</span></div></div>
      <div class="card"><h2>Temperatura máxima y lluvia</h2>${svgTemperaturas(dias)}
        <div class="legend"><span><i style="background:var(--warm)"></i>21 °C o más</span><span><i style="background:var(--sec)"></i>Menos de 21 °C</span><span><i class="c" style="background:var(--rain)"></i>Llovió</span></div>
        <p class="small">${conMax.length ? `${conMax.length} días con dato · promedio ${prom} °C · ${calor} con repaso obligatorio · máxima ${maxDia.max} °C el ${shortDate(dateOfDay(maxDia.n))}.` : 'Sin datos de temperatura.'} Edita la máxima de cualquier día en la pestaña Hoy.</p></div>
      <div class="card"><h2>Color del pasto</h2><div class="tlgrid">${timeline}</div>
        <div class="legend"><span><i class="c" style="background:#3fae4f"></i>Verde ${cuentaColor.verde}</span><span><i class="c" style="background:#e8c52e"></i>Amarillento ${cuentaColor.amarillento}</span><span><i class="c" style="background:#8d9690"></i>Grisáceo ${cuentaColor.grisaceo}</span><span><i class="c nd"></i>Sin dato</span></div>
        <p class="small">${conColor.length ? `${Math.round((cuentaColor.verde / conColor.length) * 100)}% de los días registrados con pasto verde.` : 'Aún no hay registros de color.'}</p></div>
      <div class="card"><h2>Humedad de la tierra</h2>
        ${segTierra ? `<div class="stack">${segTierra}</div>` : '<p class="small">Aún no hay registros.</p>'}
        <div class="legend"><span><i style="background:var(--part)"></i>Seca</span><span><i style="background:var(--ok)"></i>Húmeda</span><span><i style="background:var(--skip)"></i>Encharcada</span></div>
        <p class="small">Llovió ${diasLluvia} de ${conLluvia} días con registro.</p></div>`;
  }

  function renderSeg() {
    const tr = todayRaw();
    let cells = ['D', 'L', 'M', 'M', 'J', 'V', 'S'].map((x) => `<div class="h">${x}</div>`).join('');
    for (let n = 1; n <= TOTAL; n++) {
      const d = dateOfDay(n), r = rec(keyOf(d)), st = dayStatus(n);
      cells += `<button class="cell st-${st}${n === tr ? ' today' : ''}" data-act="go-day" data-n="${n}" aria-label="Día ${n}, ${longDate(d)}">
        <b>${n}</b><small>${d.getDate()}/${d.getMonth() + 1}</small>${r.color && n <= tr ? `<i class="pc ${r.color}"></i>` : ''}</button>`;
    }
    let log = '';
    for (let n = TOTAL; n >= 1; n--) {
      const d = dateOfDay(n), r = rec(keyOf(d));
      if (!r.nota || !r.nota.trim()) continue;
      const chips = [r.tierra && `tierra ${TIERRA[r.tierra].toLowerCase()}`, r.color && `pasto ${COLOR[r.color].toLowerCase()}`, r.lluvia === 'si' && 'llovió'].filter(Boolean).join(' · ');
      log += `<li><div class="meta"><button data-act="go-day" data-n="${n}">Día ${n} · ${longDate(d)}</button>${chips ? ' · ' + chips : ''}</div><p>${esc(r.nota)}</p></li>`;
    }
    $('tab-seg').innerHTML = `
      ${statsHTML()}
      <div class="card"><h2>Los 28 días</h2><div class="grid">${cells}</div>
        <div class="legend"><span><i style="background:var(--ok)"></i>Al día</span><span><i style="background:var(--part)"></i>Parcial</span><span><i style="background:var(--miss)"></i>Faltó</span><span><i style="background:var(--skip)"></i>Omitido</span><span><i style="background:var(--rest)"></i>Sin riego</span>
          <span><i class="c" style="background:#3fae4f"></i>Verde</span><span><i class="c" style="background:#e8c52e"></i>Amarillento</span><span><i class="c" style="background:#8d9690"></i>Grisáceo</span></div>
        <p class="small">Los riegos cumplidos cuentan las tareas obligatorias hechas; las omitidas a propósito no restan. Toca un día para abrirlo.</p></div>
      <div class="card"><h2>Bitácora</h2>${log ? `<ul class="log">${log}</ul>` : '<p class="small">Aún no hay notas. Escríbelas en el registro de cada día.</p>'}</div>`;
  }

  function renderDatos() {
    const canShare = !!(navigator.canShare && typeof File === 'function' && navigator.canShare({ files: [new File(['{}'], 'a.json', { type: 'application/json' })] }));
    $('tab-datos').innerHTML = `
      <div class="card"><h2>Respaldo</h2>
        <p class="small">Los datos viven solo en este teléfono. Exporta un archivo para guardarlos o pasarlos a otro teléfono.</p>
        <button class="btn" data-act="export">Exportar datos (JSON)</button>
        ${canShare ? '<button class="btn sec" data-act="share">Compartir respaldo…</button>' : ''}
        <button class="btn sec" data-act="import">Importar datos (JSON)</button>
        <input type="file" id="file" accept="application/json,.json" hidden>
      </div>
      <div class="card"><h2>Restaurar</h2>
        <p class="small">Vuelve a los datos iniciales (15 al 20 de noviembre) y borra lo registrado después.</p>
        <button class="btn danger" data-act="reset">Restaurar datos iniciales</button></div>
      <p class="small" style="text-align:center">${storageOK ? 'Almacenamiento local activo.' : 'Almacenamiento local no disponible.'}</p>`;
  }

  function render(center) {
    if (tab === 'hoy') renderHoy(center);
    else if (tab === 'panel') renderPanel();
    else if (tab === 'seg') renderSeg();
    else renderDatos();
  }

  function setTab(name) {
    tab = name;
    ['hoy', 'panel', 'seg', 'datos'].forEach((x) => { $('tab-' + x).hidden = x !== name; });
    document.querySelectorAll('.tabbar button').forEach((b) => {
      const on = b.dataset.tab === name;
      b.classList.toggle('on', on);
      if (on) b.setAttribute('aria-current', 'page'); else b.removeAttribute('aria-current');
    });
    render(true);
    window.scrollTo(0, 0);
  }

  /* ---------- Exportar / importar ---------- */
  function exportJSON() {
    return JSON.stringify({ app: 'riego-pasto', version: 1, exportado: now().toISOString(), days: state.days, max: state.max }, null, 2);
  }
  const fileName = () => `riego-pasto-${keyOf(now())}.json`;

  function doExport() {
    try {
      const url = URL.createObjectURL(new Blob([exportJSON()], { type: 'application/json' }));
      const a = document.createElement('a');
      a.href = url; a.download = fileName();
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 5000);
      toast('Respaldo exportado');
    } catch (e) { toast('No se pudo exportar'); }
  }
  async function doShare() {
    try {
      await navigator.share({ files: [new File([exportJSON()], fileName(), { type: 'application/json' })], title: 'Respaldo riego del pasto' });
    } catch (e) { if (!e || e.name !== 'AbortError') toast('No se pudo compartir'); }
  }
  function doImport(file) {
    if (!file) return;
    const fr = new FileReader();
    fr.onerror = () => toast('No se pudo leer el archivo');
    fr.onload = () => {
      let s = null;
      try { s = sanitize(JSON.parse(fr.result)); } catch (e) { s = null; }
      if (!s) { toast('Archivo no válido'); return; }
      if (!confirm('Esto reemplaza los datos actuales de este teléfono por los del archivo. ¿Continuar?')) return;
      state = s; persist(); render(false); toast('Datos importados');
    };
    fr.readAsText(file);
  }

  /* ---------- Eventos ---------- */
  function setMax(v) {
    const key = keyOf(dateOfDay(sel));
    if (v === null) delete state.max[key]; else state.max[key] = clamp(Math.round(v), -5, 45);
    saved(); renderHoy(false);
  }

  document.addEventListener('click', (e) => {
    const b = e.target.closest('[data-act]');
    if (!b) return;
    const act = b.dataset.act;
    if (act === 'tab') return setTab(b.dataset.tab);
    if (act === 'sel-day') { sel = +b.dataset.n; return renderHoy(true); }
    if (act === 'go-day') { sel = +b.dataset.n; return setTab('hoy'); }
    if (act === 'task') {
      if (sel > todayRaw()) return;
      // Las tareas pendientes de días anteriores se marcan en su día de origen.
      const origen = b.dataset.origin ? +b.dataset.origin : sel;
      const r = ensure(keyOf(dateOfDay(origen))), id = b.dataset.id, cur = r.t[id];
      if (!cur) r.t[id] = 'done'; else if (cur === 'done') r.t[id] = 'skip'; else delete r.t[id];
      saved(); return renderHoy(false);
    }
    if (act === 'opt') {
      if (sel > todayRaw()) return;
      const r = ensure(keyOf(dateOfDay(sel))), f = b.dataset.field, v = b.dataset.val;
      if (r[f] === v) delete r[f]; else r[f] = v;
      saved(); return renderHoy(false);
    }
    if (act === 'max-step') {
      const cur = maxFor(keyOf(dateOfDay(sel)));
      return setMax((cur === null ? 20 : cur) + (+b.dataset.d));
    }
    if (act === 'max-reset') return setMax(null);
    if (act === 'export') return doExport();
    if (act === 'share') return doShare();
    if (act === 'import') { const f = $('file'); if (f) f.click(); return; }
    if (act === 'reset') {
      if (confirm('Se borrará todo lo registrado y volverán los datos iniciales. ¿Continuar?')) {
        state = clone(SEED); persist(); render(false); toast('Datos restaurados');
      }
    }
  });

  document.addEventListener('input', (e) => {
    if (e.target.id !== 'nota' || sel > todayRaw()) return;
    const r = ensure(keyOf(dateOfDay(sel)));
    r.nota = e.target.value;
    saved();
  });

  document.addEventListener('change', (e) => {
    if (e.target.id === 'maxinput') {
      const v = e.target.value.trim();
      const num = Number(v);
      if (v === '') setMax(null); else if (isFinite(num)) setMax(num); else renderHoy(false);
    } else if (e.target.id === 'file') {
      doImport(e.target.files && e.target.files[0]);
      e.target.value = '';
    }
  });

  // Recuerda qué guías están abiertas para que no se cierren al re-dibujar.
  document.addEventListener('toggle', (e) => {
    const d = e.target;
    if (!d || !d.dataset || !d.dataset.did) return;
    if (d.open) abiertos.add(d.dataset.did); else abiertos.delete(d.dataset.did);
  }, true);

  function refreshClock() {
    const a = document.activeElement;
    if (tab === 'hoy' && sel === todayRaw() && !(a && /^(TEXTAREA|INPUT)$/.test(a.tagName))) renderHoy(false);
  }
  setInterval(refreshClock, 60000);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { refreshClock(); actualizarClima(); } });

  /* ---------- Inicio ---------- */
  $('aviso-almacen').hidden = storageOK;
  render(true);
  actualizarClima();

  if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) {
    // Si hay una versión nueva, se recarga una sola vez para mostrarla de inmediato.
    const teniaSW = !!navigator.serviceWorker.controller;
    let recargado = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (teniaSW && !recargado) { recargado = true; location.reload(); }
    });
    window.addEventListener('load', () => { navigator.serviceWorker.register('sw.js').catch(() => {}); });
  }
})();
