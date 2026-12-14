/* =========================================================================
   Clínica Poró · Reserva de cita (DEMOSTRACIÓN)
   -------------------------------------------------------------------------
   - No envía nada a ningún servidor ni hay panel de gestión.
   - La cita confirmada se guarda solo en este navegador (localStorage).
   - Horario de la clínica en hora de Costa Rica (UTC-6, sin horario de
     verano): lunes a viernes 8:00 a. m. a 6:00 p. m.; sábados 8:00 a. m.
     a 12:00 mediodía. Domingos y feriados, cerrado.
   - Usa WHATSAPP_NUMERO y waLink() definidos en js/main.js.
   ========================================================================= */
(function () {
  "use strict";

  var CLINICA = {
    nombre: "Clínica Poró · Ortodoncia y odontología",
    direccion: "Avenida 7, calle 33, Barrio Escalante, San José (del Farolito, 125 m al norte)"
  };
  var CLAVE = "poro-cita-demo";
  var SEMANAS = 5;              /* cuántas semanas se muestran en el calendario */
  var ANTELACION_MIN = 60;      /* hoy: solo horas con al menos 60 min de margen */

  var TIPOS = {
    valoracion: { nombre: "Valoración de ortodoncia", dur: "45 min", desde: "₡25 000" },
    control: { nombre: "Control de brackets", dur: "30 min", desde: "Incluido en su plan" },
    infantil: { nombre: "Ortodoncia infantil (valoración)", dur: "45 min", desde: "₡25 000" },
    limpieza: { nombre: "Limpieza o chequeo", dur: "45 min", desde: "₡30 000" },
    urgencia: { nombre: "Urgencia", dur: "30 min", desde: "₡25 000" }
  };

  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio", "agosto", "setiembre", "octubre", "noviembre", "diciembre"];

  /* ---------------------------------------------------------------- fechas */
  /* "Ahora" en Costa Rica, como fecha UTC desplazada: se leen con getUTC*. */
  function ahoraCR() { return new Date(Date.now() - 6 * 3600 * 1000); }
  function ymd(d) { return d.getUTCFullYear() + "-" + pad(d.getUTCMonth() + 1) + "-" + pad(d.getUTCDate()); }
  function pad(n) { return (n < 10 ? "0" : "") + n; }
  function desdeYmd(s) { var p = s.split("-"); return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2])); }
  function sumarDias(d, n) { return new Date(d.getTime() + n * 86400000); }

  /* "martes 16 de diciembre" (+ año si se pide) */
  function fechaLarga(d, conAnio) {
    return DIAS[d.getUTCDay()] + " " + d.getUTCDate() + " de " + MESES[d.getUTCMonth()] + (conAnio ? " de " + d.getUTCFullYear() : "");
  }
  /* minutos desde medianoche -> "3:30 p. m." / "12:00 mediodía" */
  function hora(min) {
    var h = Math.floor(min / 60), m = min % 60;
    if (h === 12 && m === 0) return "12:00 mediodía";
    var suf = h < 12 ? "a. m." : "p. m.";
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ":" + pad(m) + " " + suf;
  }

  /* Domingo de Pascua (algoritmo de Meeus/Butcher), para Semana Santa */
  function pascua(y) {
    var a = y % 19, b = Math.floor(y / 100), c = y % 100, d = Math.floor(b / 4), e = b % 4,
        f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
        i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7,
        m = Math.floor((a + 11 * h + 22 * l) / 451), mes = Math.floor((h + l - 7 * m + 114) / 31),
        dia = ((h + l - 7 * m + 114) % 31) + 1;
    return new Date(Date.UTC(y, mes - 1, dia));
  }
  /* Feriados de Costa Rica (Código de Trabajo, art. 148). Algunos años la ley
     traslada un feriado al lunes; revise el calendario oficial de cada año. */
  var cacheFeriados = {};
  function feriados(y) {
    if (cacheFeriados[y]) return cacheFeriados[y];
    var f = {};
    [["01-01", "Año Nuevo"], ["04-11", "Día de Juan Santamaría"], ["05-01", "Día del Trabajador"],
     ["07-25", "Anexión del Partido de Nicoya"], ["08-02", "Virgen de los Ángeles"], ["08-15", "Día de la Madre"],
     ["08-31", "Día de la Persona Negra y la Cultura Afrocostarricense"], ["09-15", "Día de la Independencia"],
     ["12-01", "Abolición del Ejército"], ["12-25", "Navidad"]].forEach(function (x) { f[y + "-" + x[0]] = x[1]; });
    var p = pascua(y);
    f[ymd(sumarDias(p, -3))] = "Jueves Santo";
    f[ymd(sumarDias(p, -2))] = "Viernes Santo";
    cacheFeriados[y] = f;
    return f;
  }
  function feriado(d) { return feriados(d.getUTCFullYear())[ymd(d)] || null; }

  /* Horas de inicio de cita (cada 30 min) según el día */
  function horasDelDia(d) {
    var dow = d.getUTCDay(), ini = 8 * 60, fin;
    if (dow === 0) return [];
    fin = dow === 6 ? 12 * 60 : 18 * 60;   /* la última cita empieza 30 min antes del cierre */
    var out = [];
    for (var t = ini; t < fin; t += 30) out.push(t);
    return out;
  }

  /* Ocupación ficticia y estable para que la agenda se vea real (demo) */
  function ocupadaDemo(fecha, min) {
    var s = fecha + "|" + min, h = 0;
    for (var i = 0; i < s.length; i++) h = (h * 31 + s.charCodeAt(i)) >>> 0;
    return h % 100 < 27;
  }

  /* ------------------------------------------------------------- almacén */
  function leerCita() {
    try { var raw = window.localStorage.getItem(CLAVE); return raw ? JSON.parse(raw) : null; }
    catch (e) { return null; }
  }
  function guardarCita(c) {
    try { window.localStorage.setItem(CLAVE, JSON.stringify(c)); return true; }
    catch (e) { return false; }
  }
  function borrarCita() {
    try { window.localStorage.removeItem(CLAVE); } catch (e) { /* sin almacenamiento: nada que borrar */ }
  }

  /* Horas reservadas en esta sesión (y la cita guardada) => se ven ocupadas */
  var reservadasSesion = {};

  /* --------------------------------------------------------------- estado */
  var estado = { paso: 1, tipo: null, fecha: null, min: null, datos: {} };

  /* ---------------------------------------------------------------- DOM */
  var $ = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };
  var root = $("#reserva");
  if (!root) return;

  var pasos = $$(".paso", root);
  var indicador = $$(".steps li", root);
  var cal = $("#calendario");
  var slotsBox = $("#horas");
  var diaElegido = $("#dia-elegido");
  var form = $("#form-datos");
  var vistaHecha = $("#cita-hecha");
  var flujo = $("#flujo");

  function irA(n, enfocar) {
    estado.paso = n;
    pasos.forEach(function (p) { p.hidden = +p.getAttribute("data-paso") !== n; });
    indicador.forEach(function (li, i) {
      li.classList.toggle("is-done", i + 1 < n);
      li.classList.toggle("is-current", i + 1 === n);
      if (i + 1 === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    if (n === 2) pintarCalendario();
    if (n === 3) pintarHoras();
    if (n === 5) pintarRevision();
    actualizarResumen();
    if (enfocar !== false) {
      var p = $('.paso[data-paso="' + n + '"]', root);
      var h = p && p.querySelector("h2");
      if (h) {
        h.setAttribute("tabindex", "-1");
        h.focus({ preventScroll: true });
        var top = root.getBoundingClientRect().top + window.pageYOffset - 90;
        if (window.pageYOffset > top) window.scrollTo(0, top);
      }
    }
  }

  /* --- Paso 1: tipo de cita --- */
  $$('input[name="tipo"]', root).forEach(function (r) {
    r.addEventListener("change", function () {
      estado.tipo = r.value;
      $("#p1-error").hidden = true;
      actualizarResumen();
    });
  });
  $("#p1-sig").addEventListener("click", function () {
    if (!estado.tipo) { var e = $("#p1-error"); e.hidden = false; $('input[name="tipo"]', root).focus(); return; }
    irA(2);
  });

  /* --- Paso 2: calendario --- */
  function diaDisponible(d, hoy) {
    if (d.getUTCDay() === 0) return { ok: false, motivo: "domingo, cerrado" };
    var f = feriado(d);
    if (f) return { ok: false, motivo: "feriado: " + f, feriado: true };
    if (ymd(d) < ymd(hoy)) return { ok: false, motivo: "fecha pasada" };
    if (ymd(d) === ymd(hoy) && horasLibres(d).length === 0) return { ok: false, motivo: "sin horas libres hoy" };
    return { ok: true };
  }
  function horasLibres(d) {
    var fecha = ymd(d), hoy = ahoraCR(), esHoy = fecha === ymd(hoy);
    var minAhora = hoy.getUTCHours() * 60 + hoy.getUTCMinutes();
    return horasDelDia(d).filter(function (m) {
      if (esHoy && m < minAhora + ANTELACION_MIN) return false;
      return !estaOcupada(fecha, m);
    });
  }
  function estaOcupada(fecha, m) {
    if (reservadasSesion[fecha + "|" + m]) return true;
    return ocupadaDemo(fecha, m);
  }

  function pintarCalendario() {
    var hoy = ahoraCR();
    var hoyD = desdeYmd(ymd(hoy));
    var dow = (hoyD.getUTCDay() + 6) % 7;            /* lunes = 0 */
    var inicio = sumarDias(hoyD, -dow);
    var fin = sumarDias(inicio, SEMANAS * 7 - 1);
    var html = "", mesActual = -1, d;
    var DOW = ["L", "K", "M", "J", "V", "S", "D"];
    var DOW_LARGO = ["lunes", "martes", "miércoles", "jueves", "viernes", "sábado", "domingo"];
    for (var s = 0; s < SEMANAS; s++) {
      var semanaIni = sumarDias(inicio, s * 7);
      /* título de mes cuando cambia (se cuenta por el jueves de la semana) */
      var ref = sumarDias(semanaIni, 3);
      if (ref.getUTCMonth() !== mesActual) {
        if (mesActual !== -1) html += "</div>";
        mesActual = ref.getUTCMonth();
        html += '<p class="cal__month">' + MESES[mesActual].charAt(0).toUpperCase() + MESES[mesActual].slice(1) + " " + ref.getUTCFullYear() + "</p>";
        html += '<div class="cal__grid" role="group" aria-label="Días de ' + MESES[mesActual] + '">';
        for (var w = 0; w < 7; w++) html += '<span class="cal__dow" aria-hidden="true"><abbr title="' + DOW_LARGO[w] + '">' + DOW[w] + "</abbr></span>";
      }
      for (var k = 0; k < 7; k++) {
        d = sumarDias(semanaIni, k);
        var disp = diaDisponible(d, hoy);
        var f = ymd(d);
        var cls = "cal__day" + (disp.feriado ? " is-holiday" : "") + (f === ymd(hoy) ? " is-today" : "");
        var label = fechaLarga(d) + (disp.ok ? "" : ", no disponible (" + disp.motivo + ")") + (f === ymd(hoy) ? ", hoy" : "");
        html += '<button type="button" class="' + cls + '" data-fecha="' + f + '" aria-pressed="' + (estado.fecha === f) + '" aria-label="' + label + '"' +
          (disp.ok ? "" : " disabled") + (disp.feriado ? ' title="' + feriado(d) + '"' : "") + ">" + d.getUTCDate() + "</button>";
      }
    }
    html += "</div>";
    cal.innerHTML = html;
    $$(".cal__day:not([disabled])", cal).forEach(function (b) {
      b.addEventListener("click", function () {
        estado.fecha = b.getAttribute("data-fecha");
        if (estado.min !== null && estaOcupada(estado.fecha, estado.min)) estado.min = null;
        estado.min = null;
        $$(".cal__day", cal).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        $("#p2-error").hidden = true;
        actualizarResumen();
      });
    });
  }
  $("#p2-ant").addEventListener("click", function () { irA(1); });
  $("#p2-sig").addEventListener("click", function () {
    if (!estado.fecha) { $("#p2-error").hidden = false; var b = $(".cal__day:not([disabled])", cal); if (b) b.focus(); return; }
    irA(3);
  });

  /* --- Paso 3: hora --- */
  function pintarHoras() {
    var d = desdeYmd(estado.fecha), hoy = ahoraCR(), esHoy = estado.fecha === ymd(hoy);
    var minAhora = hoy.getUTCHours() * 60 + hoy.getUTCMinutes();
    diaElegido.textContent = fechaLarga(d, false).charAt(0).toUpperCase() + fechaLarga(d, false).slice(1);
    var manana = "", tarde = "";
    horasDelDia(d).forEach(function (m) {
      if (esHoy && m < minAhora + ANTELACION_MIN) return;
      var ocupada = estaOcupada(estado.fecha, m);
      var b = '<button type="button" class="slot" data-min="' + m + '" aria-pressed="' + (estado.min === m) + '"' +
        (ocupada ? ' disabled aria-label="' + hora(m) + ', ocupada"' : "") + ">" + hora(m) +
        (ocupada ? "<small>Ocupada</small>" : "") + "</button>";
      if (m < 12 * 60) manana += b; else tarde += b;
    });
    slotsBox.innerHTML =
      (manana ? '<div class="slots-group"><h3>Mañana</h3><div class="slots">' + manana + "</div></div>" : "") +
      (tarde ? '<div class="slots-group"><h3>Tarde</h3><div class="slots">' + tarde + "</div></div>" : "");
    $$(".slot:not([disabled])", slotsBox).forEach(function (b) {
      b.addEventListener("click", function () {
        estado.min = +b.getAttribute("data-min");
        $$(".slot", slotsBox).forEach(function (x) { x.setAttribute("aria-pressed", String(x === b)); });
        $("#p3-error").hidden = true;
        actualizarResumen();
      });
    });
  }
  $("#p3-ant").addEventListener("click", function () { irA(2); });
  $("#p3-sig").addEventListener("click", function () {
    if (estado.min === null) { $("#p3-error").hidden = false; var b = $(".slot:not([disabled])", slotsBox); if (b) b.focus(); return; }
    irA(4);
  });

  /* --- Paso 4: datos, con validación en español --- */
  var reglas = {
    nombre: function (v) { return v.trim().length >= 3 && /\s/.test(v.trim()) ? "" : "Escriba el nombre y un apellido del paciente."; },
    telefono: function (v) {
      var n = v.replace(/[\s\-().]/g, "").replace(/^\+?506/, "");
      return /^[245678]\d{7}$/.test(n) ? "" : "Escriba un teléfono de Costa Rica de 8 dígitos, por ejemplo 8888-8888.";
    },
    correo: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? "" : "Escriba un correo con @, por ejemplo nombre@correo.com."; },
    edad: function (v) { var n = Number(v); return /^\d{1,2}$/.test(v.trim()) && n >= 1 && n <= 99 ? "" : "Escriba la edad del paciente en números, de 1 a 99 años."; },
    comentario: function () { return ""; }
  };
  function validar() {
    var errores = 0, primero = null;
    Object.keys(reglas).forEach(function (k) {
      var input = form.elements[k];
      var msg = reglas[k](input.value);
      var err = $("#err-" + k);
      if (msg) {
        errores++; input.setAttribute("aria-invalid", "true");
        if (err) { err.textContent = msg; err.hidden = false; }
        if (!primero) primero = input;
      } else {
        input.removeAttribute("aria-invalid");
        if (err) err.hidden = true;
      }
    });
    var st = $("#form-status");
    st.textContent = errores ? (errores === 1 ? "Revise 1 dato marcado en rojo." : "Revise " + errores + " datos marcados en rojo.") : "";
    if (primero) primero.focus();
    return errores === 0;
  }
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validar()) return;
    estado.datos = {
      nombre: form.elements.nombre.value.trim(),
      telefono: form.elements.telefono.value.trim(),
      correo: form.elements.correo.value.trim(),
      edad: form.elements.edad.value.trim(),
      comentario: form.elements.comentario.value.trim()
    };
    irA(5);
  });
  $("#p4-ant").addEventListener("click", function () { irA(3); });

  /* --- Paso 5: revisión y confirmación --- */
  function textoCuando(c) {
    var d = desdeYmd(c.fecha);
    return { dia: fechaLarga(d, true), hora: hora(c.min) };
  }
  function pintarRevision() {
    var c = { fecha: estado.fecha, min: estado.min };
    var t = textoCuando(c);
    $("#rev-cuando").innerHTML = cap(t.dia) + "<span>" + t.hora + "</span>";
    $("#rev-tipo").textContent = TIPOS[estado.tipo].nombre + " (" + TIPOS[estado.tipo].dur + ")";
    $("#rev-paciente").textContent = estado.datos.nombre + ", " + estado.datos.edad + " años";
    $("#rev-contacto").textContent = estado.datos.telefono + " · " + estado.datos.correo;
    $("#rev-comentario").textContent = estado.datos.comentario || "Sin comentario";
  }
  function cap(s) { return s.charAt(0).toUpperCase() + s.slice(1); }

  function mensajeWhatsApp(c) {
    var t = textoCuando(c);
    return "Hola, buenas. Quisiera confirmar esta cita en Clínica Poró:\n" +
      "• Tipo de cita: " + TIPOS[c.tipo].nombre + "\n" +
      "• Día: " + t.dia + "\n" +
      "• Hora: " + t.hora.replace(" ", " ") + " (hora de Costa Rica, UTC-6)\n" +
      "• Paciente: " + c.datos.nombre + " (" + c.datos.edad + " años)\n" +
      "• Teléfono: " + c.datos.telefono + "\n" +
      "• Correo: " + c.datos.correo + "\n" +
      (c.datos.comentario ? "• Comentario: " + c.datos.comentario + "\n" : "") +
      "Muchas gracias.";
  }

  function confirmar(porWhatsApp) {
    var c = { tipo: estado.tipo, fecha: estado.fecha, min: estado.min, datos: estado.datos, creada: new Date().toISOString() };
    reservadasSesion[c.fecha + "|" + c.min] = true;
    var ok = guardarCita(c);
    if (porWhatsApp) window.open(waLink(mensajeWhatsApp(c)), "_blank", "noopener");
    mostrarHecha(c, ok);
  }
  $("#btn-confirmar").addEventListener("click", function () { confirmar(false); });
  $("#btn-confirmar-wa").addEventListener("click", function () { confirmar(true); });
  $("#p5-ant").addEventListener("click", function () { irA(4); });

  /* --- Vista "Su cita" (tras confirmar o al volver a la página) --- */
  function mostrarHecha(c, guardada) {
    var t = textoCuando(c);
    flujo.hidden = true;
    vistaHecha.hidden = false;
    $("#hecha-cuando").innerHTML = cap(t.dia) + "<span>" + t.hora + "</span>";
    $("#hecha-tipo").textContent = TIPOS[c.tipo].nombre;
    $("#hecha-paciente").textContent = c.datos.nombre + ", " + c.datos.edad + " años";
    $("#hecha-guardado").textContent = guardada
      ? "La cita quedó guardada en este navegador: si recarga la página, la seguirá viendo aquí."
      : "Este navegador no permite guardar datos, así que la cita se verá solo mientras tenga la página abierta.";
    $("#hecha-wa").setAttribute("href", waLink(mensajeWhatsApp(c)));
    estado.tipo = c.tipo; estado.fecha = c.fecha; estado.min = c.min; estado.datos = c.datos;
    actualizarResumen();
    var h = $("h2", vistaHecha); h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true });
  }
  $("#btn-cambiar").addEventListener("click", function () {
    var c = leerCita() || { fecha: estado.fecha, min: estado.min };
    if (c && c.fecha) delete reservadasSesion[c.fecha + "|" + c.min];
    borrarCita();
    estado.fecha = null; estado.min = null;
    vistaHecha.hidden = true; flujo.hidden = false;
    irA(2);
  });
  $("#btn-cancelar").addEventListener("click", function () {
    var c = leerCita() || { fecha: estado.fecha, min: estado.min };
    if (c && c.fecha) delete reservadasSesion[c.fecha + "|" + c.min];
    borrarCita();
    estado = { paso: 1, tipo: null, fecha: null, min: null, datos: {} };
    form.reset();
    $$('input[name="tipo"]', root).forEach(function (r) { r.checked = false; });
    vistaHecha.hidden = true; flujo.hidden = false;
    $("#cancelada").hidden = false;
    irA(1);
  });

  /* --- Resumen lateral "Su cita" --- */
  function actualizarResumen() {
    function put(id, val) { var el = $(id); el.textContent = val || "Por elegir"; el.classList.toggle("is-empty", !val); }
    put("#res-tipo", estado.tipo ? TIPOS[estado.tipo].nombre : "");
    put("#res-dia", estado.fecha ? cap(fechaLarga(desdeYmd(estado.fecha), true)) : "");
    put("#res-hora", estado.min !== null ? hora(estado.min) : "");
    put("#res-paciente", estado.datos && estado.datos.nombre ? estado.datos.nombre : "");
  }

  /* --- Arranque --- */
  $("#reloj-cr").textContent = (function () {
    var n = ahoraCR();
    return "Ahora en Costa Rica: " + fechaLarga(n) + ", " + hora(n.getUTCHours() * 60 + n.getUTCMinutes() - (n.getUTCMinutes() % 1));
  })();
  /* tipo de cita desde la URL: reservar.html?tipo=urgencia */
  var q = /[?&]tipo=([a-z]+)/.exec(window.location.search);
  if (q && TIPOS[q[1]]) { var r = $('input[name="tipo"][value="' + q[1] + '"]', root); if (r) { r.checked = true; estado.tipo = q[1]; } }

  var guardada = leerCita();
  if (guardada && guardada.fecha && TIPOS[guardada.tipo]) {
    var finCita = desdeYmd(guardada.fecha).getTime() + guardada.min * 60000;
    if (finCita > ahoraCR().getTime()) {
      reservadasSesion[guardada.fecha + "|" + guardada.min] = true;
      mostrarHecha(guardada, true);
      return;
    }
    borrarCita();
  }
  irA(1, false);
})();
