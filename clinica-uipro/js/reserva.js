/* =====================================================================
   CERRO CLARO · RESERVA DE CITA (DEMOSTRACIÓN)
   ---------------------------------------------------------------------
   Esta reserva es una DEMO: no envía nada a ninguna clínica ni a ningún
   servidor. La cita solo se guarda en el navegador (localStorage).
   Para usarla de verdad habría que conectarla a una agenda real.
   ===================================================================== */

(function () {
  "use strict";

  var D = window.CerroClaro.datos;
  var raiz = document.getElementById("reserva-app");
  if (!raiz) return;

  var CLAVE = "cerroclaro.cita.v1";
  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  var DIAS_CORTOS = ["Dom", "Lun", "Mar", "Mié", "Jue", "Vie", "Sáb"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
    "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  /* ------------------------------------------------------------------
     Fechas: trabajamos con fechas "de calendario" (año, mes, día) en
     UTC para que la zona del visitante no mueva los días. "Hoy" y la
     hora actual se calculan siempre en la hora de Monterrey.
     ------------------------------------------------------------------ */
  function ahoraMonterrey() {
    var partes = {};
    try {
      new Intl.DateTimeFormat("en-CA", {
        timeZone: D.zonaHoraria, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
      }).formatToParts(new Date()).forEach(function (p) { partes[p.type] = p.value; });
    } catch (e) {
      var d = new Date(Date.now() - 6 * 3600 * 1000); // respaldo: UTC-6 fijo
      partes = { year: d.getUTCFullYear(), month: d.getUTCMonth() + 1, day: d.getUTCDate(),
        hour: d.getUTCHours(), minute: d.getUTCMinutes() };
    }
    var h = +partes.hour % 24;
    return { fecha: fechaUTC(+partes.year, +partes.month - 1, +partes.day), minutos: h * 60 + (+partes.minute) };
  }
  function fechaUTC(a, m, d) { return new Date(Date.UTC(a, m, d)); }
  function sumarDias(f, n) { return new Date(f.getTime() + n * 86400000); }
  function iso(f) { return f.toISOString().slice(0, 10); }
  function desdeIso(s) { var p = s.split("-"); return fechaUTC(+p[0], +p[1] - 1, +p[2]); }
  function aMinutos(hhmm) { var p = hhmm.split(":"); return +p[0] * 60 + (+p[1]); }
  function hhmm(min) { var h = Math.floor(min / 60), m = min % 60; return (h < 10 ? "0" : "") + h + ":" + (m < 10 ? "0" : "") + m; }

  /* "5:30 p. m." */
  function horaMx(hhmmTexto) {
    var min = aMinutos(hhmmTexto), h = Math.floor(min / 60), m = min % 60;
    var sufijo = h < 12 ? "a.\u00a0m." : "p.\u00a0m.";
    var h12 = h % 12 === 0 ? 12 : h % 12;
    return h12 + ":" + (m < 10 ? "0" : "") + m + " " + sufijo;
  }
  /* "martes 16 de diciembre" (+ " de 2026" si conAnio) */
  function fechaMx(f, conAnio) {
    var t = DIAS[f.getUTCDay()] + " " + f.getUTCDate() + " de " + MESES[f.getUTCMonth()];
    return conAnio ? t + " de " + f.getUTCFullYear() : t;
  }

  /* ------------------------------------------------------------------
     Días festivos oficiales de México (Ley Federal del Trabajo, art. 74)
     + Jueves y Viernes Santo + cierres propios de la clínica.
     ------------------------------------------------------------------ */
  function nesimoLunes(anio, mes, n) {
    var primero = fechaUTC(anio, mes, 1);
    var desplaz = (8 - primero.getUTCDay()) % 7; // días hasta el primer lunes
    return iso(fechaUTC(anio, mes, 1 + desplaz + (n - 1) * 7));
  }
  function domingoPascua(anio) { // algoritmo anónimo gregoriano
    var a = anio % 19, b = Math.floor(anio / 100), c = anio % 100, d = Math.floor(b / 4), e = b % 4,
      f = Math.floor((b + 8) / 25), g = Math.floor((b - f + 1) / 3), h = (19 * a + b - d - g + 15) % 30,
      i = Math.floor(c / 4), k = c % 4, l = (32 + 2 * e + 2 * i - h - k) % 7,
      m = Math.floor((a + 11 * h + 22 * l) / 451), mes = Math.floor((h + l - 7 * m + 114) / 31),
      dia = ((h + l - 7 * m + 114) % 31) + 1;
    return fechaUTC(anio, mes - 1, dia);
  }
  var cacheFestivos = {};
  function festivosDe(anio) {
    if (cacheFestivos[anio]) return cacheFestivos[anio];
    var f = {};
    f[anio + "-01-01"] = "Año Nuevo";
    f[nesimoLunes(anio, 1, 1)] = "Día de la Constitución";
    f[nesimoLunes(anio, 2, 3)] = "Natalicio de Benito Juárez";
    f[anio + "-05-01"] = "Día del Trabajo";
    f[anio + "-09-16"] = "Día de la Independencia";
    f[nesimoLunes(anio, 10, 3)] = "Día de la Revolución";
    f[anio + "-12-25"] = "Navidad";
    if ((anio - 2024) % 6 === 0) f[anio + "-10-01"] = "Transmisión del Poder Ejecutivo";
    var pascua = domingoPascua(anio);
    f[iso(sumarDias(pascua, -3))] = "Jueves Santo";
    f[iso(sumarDias(pascua, -2))] = "Viernes Santo";
    Object.keys(D.cierresClinica || {}).forEach(function (md) {
      f[anio + "-" + md] = D.cierresClinica[md];
    });
    cacheFestivos[anio] = f;
    return f;
  }
  function festivo(f) { return festivosDe(f.getUTCFullYear())[iso(f)] || null; }

  /* ------------------------------------------------------------------
     Horas ocupadas "fijas": un hash de fecha + hora decide si está
     ocupada. Siempre da lo mismo para la misma fecha, aunque recargues.
     ------------------------------------------------------------------ */
  function hash(texto) {
    var h = 2166136261;
    for (var i = 0; i < texto.length; i++) { h ^= texto.charCodeAt(i); h = Math.imul(h, 16777619); }
    h ^= h >>> 13; h = Math.imul(h, 0x5bd1e995); h ^= h >>> 15;
    return (h >>> 0) / 4294967296;
  }
  function ocupadaFija(fechaIso, hora) { return hash("cerro-claro|" + fechaIso + "|" + hora) < D.proporcionOcupadas; }

  /* Horas tomadas en esta sesión (tras confirmar) */
  var tomadasSesion = {};

  function horasDelDia(f) {
    var tramos = D.horario[f.getUTCDay()] || [];
    var ahora = ahoraMonterrey();
    var esHoy = iso(f) === iso(ahora.fecha);
    var lista = [];
    tramos.forEach(function (t, idx) {
      for (var m = aMinutos(t[0]); m <= aMinutos(t[1]); m += 30) {
        var h = hhmm(m), clave = iso(f) + " " + h;
        var pasada = esHoy && m < ahora.minutos + D.anticipacionMinutos;
        if (pasada) continue;
        lista.push({ hora: h, tramo: idx, ocupada: ocupadaFija(iso(f), h) || !!tomadasSesion[clave] });
      }
    });
    return lista;
  }
  function diaReservable(f) {
    if (!D.horario[f.getUTCDay()]) return false;
    if (festivo(f)) return false;
    return horasDelDia(f).some(function (h) { return !h.ocupada; });
  }

  /* ------------------------------------------------------------------
     Almacenamiento (con try/catch: modo privado, cuotas, etc.)
     ------------------------------------------------------------------ */
  function leerCita() {
    try {
      var c = JSON.parse(localStorage.getItem(CLAVE) || "null");
      if (!c || !c.fecha || !c.hora) return null;
      var ahora = ahoraMonterrey();
      var pasada = c.fecha < iso(ahora.fecha) || (c.fecha === iso(ahora.fecha) && aMinutos(c.hora) < ahora.minutos);
      if (pasada) { borrarCita(); return null; }
      return c;
    } catch (e) { return null; }
  }
  function guardarCita(c) { try { localStorage.setItem(CLAVE, JSON.stringify(c)); return true; } catch (e) { return false; } }
  function borrarCita() { try { localStorage.removeItem(CLAVE); } catch (e) { /* sin acceso */ } }

  /* ------------------------------------------------------------------
     Estado y elementos
     ------------------------------------------------------------------ */
  var estado = { paso: 1, servicio: null, fecha: null, hora: null, nombre: "", telefono: "", correo: "", reemplaza: null };
  var $ = function (sel) { return raiz.querySelector(sel); };
  var pasos = raiz.querySelectorAll("[data-paso]");
  var marcas = raiz.querySelectorAll("[data-marca]");
  var contadorPaso = $("#reserva-contador");
  var listaServicios = $("#lista-servicios");
  var calendario = $("#calendario");
  var gruposHoras = $("#grupos-horas");
  var form = $("#form-datos");
  var resumen = {
    servicio: $("#res-servicio"), fecha: $("#res-fecha"), hora: $("#res-hora")
  };
  var anuncio = document.getElementById("reserva-anuncio");

  function servicioPorId(id) {
    for (var i = 0; i < D.servicios.length; i++) if (D.servicios[i].id === id) return D.servicios[i];
    return null;
  }
  function pesos(n) { return "$" + n.toLocaleString("es-MX") + " MXN"; }

  /* ------------------------------------------------------------------
     Paso 1 · Servicios
     ------------------------------------------------------------------ */
  function pintarServicios() {
    listaServicios.innerHTML = "";
    D.servicios.forEach(function (s) {
      var li = document.createElement("li");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "opcion-servicio";
      b.setAttribute("aria-pressed", String(estado.servicio === s.id));
      b.dataset.id = s.id;
      b.innerHTML = '<span class="opcion-servicio__nombre"></span>' +
        '<span class="opcion-servicio__meta"><span>' + s.duracion + '</span><span>desde ' + pesos(s.desde) + "</span></span>";
      b.querySelector(".opcion-servicio__nombre").textContent = s.nombre;
      b.addEventListener("click", function () {
        estado.servicio = s.id;
        irA(2);
      });
      li.appendChild(b);
      listaServicios.appendChild(li);
    });
  }

  /* ------------------------------------------------------------------
     Paso 2 · Calendario (solo próximas semanas)
     ------------------------------------------------------------------ */
  function pintarCalendario() {
    var hoy = ahoraMonterrey().fecha;
    var lunes = sumarDias(hoy, -((hoy.getUTCDay() + 6) % 7));
    var fin = sumarDias(lunes, D.semanasReserva * 7 - 1); // semanas completas, de lunes a domingo
    calendario.innerHTML = "";

    var cab = document.createElement("div");
    cab.className = "cal__cabecera";
    cab.setAttribute("aria-hidden", "true");
    [1, 2, 3, 4, 5, 6, 0].forEach(function (d) {
      var s = document.createElement("span"); s.textContent = DIAS_CORTOS[d]; cab.appendChild(s);
    });
    calendario.appendChild(cab);

    var rejilla = document.createElement("div");
    rejilla.className = "cal__rejilla";
    var mesAnterior = null;
    for (var f = lunes; f <= fin; f = sumarDias(f, 1)) {
      var celda = document.createElement("button");
      celda.type = "button";
      celda.className = "cal__dia";
      var fIso = iso(f);
      var nombreFestivo = festivo(f);
      var fuera = f < hoy;
      var domingo = f.getUTCDay() === 0;
      var disponible = !fuera && !domingo && !nombreFestivo && diaReservable(f);
      var etiquetaMes = "";
      if (f.getUTCMonth() !== mesAnterior && !fuera) {
        etiquetaMes = MESES[f.getUTCMonth()].slice(0, 3);
        mesAnterior = f.getUTCMonth();
      }
      celda.innerHTML = (etiquetaMes ? '<span class="cal__mes">' + etiquetaMes + "</span>" : "") +
        '<span class="cal__num">' + f.getUTCDate() + "</span>";

      var motivo = "";
      if (fuera) { celda.classList.add("es-pasado"); motivo = "día pasado"; }
      else if (domingo) { celda.classList.add("es-cerrado"); motivo = "domingo, cerrado"; }
      else if (nombreFestivo) {
        celda.classList.add("es-festivo"); motivo = nombreFestivo + ", cerrado";
        celda.title = nombreFestivo;
        celda.insertAdjacentHTML("beforeend", '<span class="cal__punto" aria-hidden="true"></span>');
      } else if (!disponible) { celda.classList.add("es-lleno"); motivo = "sin horas libres"; }
      if (f.getUTCDay() === 6 && disponible) celda.classList.add("es-sabado");
      if (fIso === iso(hoy)) celda.classList.add("es-hoy");

      celda.setAttribute("aria-label", fechaMx(f) + (motivo ? " — " + motivo : f.getUTCDay() === 6 ? " — solo por la mañana" : ""));
      if (!disponible) {
        celda.disabled = true;
      } else {
        celda.dataset.fecha = fIso;
        celda.setAttribute("aria-pressed", String(estado.fecha === fIso));
        celda.addEventListener("click", function () {
          estado.fecha = this.dataset.fecha;
          estado.hora = null;
          irA(3);
        });
      }
      rejilla.appendChild(celda);
    }
    calendario.appendChild(rejilla);
  }

  /* ------------------------------------------------------------------
     Paso 3 · Horas (libres y ocupadas)
     ------------------------------------------------------------------ */
  function pintarHoras() {
    var f = desdeIso(estado.fecha);
    $("#horas-fecha").textContent = fechaMx(f);
    gruposHoras.innerHTML = "";
    var horas = horasDelDia(f);
    var nombres = ["Mañana", "Tarde"];
    [0, 1].forEach(function (t) {
      var delTramo = horas.filter(function (h) { return h.tramo === t; });
      if (!delTramo.length) return;
      var grupo = document.createElement("fieldset");
      grupo.className = "horas__grupo";
      var leyenda = document.createElement("legend");
      leyenda.textContent = nombres[t];
      grupo.appendChild(leyenda);
      var ul = document.createElement("div");
      ul.className = "horas__lista";
      delTramo.forEach(function (h) {
        var b = document.createElement("button");
        b.type = "button";
        b.className = "hora" + (h.ocupada ? " es-ocupada" : "");
        b.textContent = horaMx(h.hora);
        if (h.ocupada) {
          b.disabled = true;
          b.setAttribute("aria-label", horaMx(h.hora) + ", ocupada");
        } else {
          b.setAttribute("aria-label", horaMx(h.hora) + ", libre");
          b.setAttribute("aria-pressed", String(estado.hora === h.hora));
          b.addEventListener("click", function () { estado.hora = h.hora; irA(4); });
        }
        ul.appendChild(b);
      });
      grupo.appendChild(ul);
      gruposHoras.appendChild(grupo);
    });
    if (f.getUTCDay() === 6) {
      gruposHoras.insertAdjacentHTML("beforeend", '<p class="horas__nota">Los sábados atendemos solo por la mañana.</p>');
    }
  }

  /* ------------------------------------------------------------------
     Paso 4 · Datos con validación en español
     ------------------------------------------------------------------ */
  var campos = {
    nombre: form.querySelector("#campo-nombre"),
    telefono: form.querySelector("#campo-telefono"),
    correo: form.querySelector("#campo-correo")
  };
  function soloDigitos(t) { return t.replace(/\D/g, ""); }
  function validar(nombre) {
    var v = campos[nombre].value.trim();
    if (nombre === "nombre") {
      if (!v) return "Escribe tu nombre para saber a quién esperar.";
      if (v.replace(/[^A-Za-zÁÉÍÓÚÜÑáéíóúüñ]/g, "").length < 3) return "Escribe tu nombre completo, por favor.";
      if (/\d/.test(v)) return "El nombre no debe llevar números.";
    }
    if (nombre === "telefono") {
      var d = soloDigitos(v);
      if (d.length === 12 && d.indexOf("52") === 0) d = d.slice(2);
      if (!v) return "Necesitamos tu teléfono para confirmarte la cita.";
      if (d.length !== 10) return "Escribe un número de 10 dígitos, por ejemplo 81 1234 5678.";
    }
    if (nombre === "correo" && v) {
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v)) return "Revisa tu correo: parece que le falta algo (ejemplo: nombre@correo.com).";
    }
    return "";
  }
  function mostrarError(nombre, msg) {
    var c = campos[nombre], e = form.querySelector("#error-" + nombre);
    e.textContent = msg;
    c.setAttribute("aria-invalid", msg ? "true" : "false");
    c.closest(".campo").classList.toggle("tiene-error", !!msg);
  }
  Object.keys(campos).forEach(function (n) {
    campos[n].addEventListener("blur", function () { if (campos[n].value.trim() || n !== "correo") mostrarError(n, validar(n)); });
    campos[n].addEventListener("input", function () {
      if (campos[n].getAttribute("aria-invalid") === "true") mostrarError(n, validar(n));
    });
  });
  form.addEventListener("submit", function (ev) {
    ev.preventDefault();
    var primero = null;
    Object.keys(campos).forEach(function (n) {
      var msg = validar(n);
      mostrarError(n, msg);
      if (msg && !primero) primero = campos[n];
    });
    if (primero) { primero.focus(); return; }
    // ¿Sigue libre la hora? (por si cambió durante la sesión)
    var libre = horasDelDia(desdeIso(estado.fecha)).some(function (h) { return h.hora === estado.hora && !h.ocupada; });
    if (!libre) { anunciar("Esa hora ya no está libre. Elige otra, por favor."); irA(3); return; }
    confirmar();
  });

  function confirmar() {
    if (estado.reemplaza) delete tomadasSesion[estado.reemplaza.fecha + " " + estado.reemplaza.hora];
    var cita = {
      servicio: estado.servicio,
      fecha: estado.fecha,
      hora: estado.hora,
      nombre: campos.nombre.value.trim(),
      telefono: campos.telefono.value.trim(),
      correo: campos.correo.value.trim(),
      creada: new Date().toISOString()
    };
    tomadasSesion[cita.fecha + " " + cita.hora] = true;
    var guardada = guardarCita(cita);
    estado.reemplaza = null;
    estado.cita = cita;
    $("#aviso-guardado").hidden = guardada;
    irA(5);
  }

  /* ------------------------------------------------------------------
     Paso 5 · Tu cita
     ------------------------------------------------------------------ */
  function pintarCita() {
    var c = estado.cita, f = desdeIso(c.fecha), s = servicioPorId(c.servicio);
    $("#cita-servicio").textContent = s ? s.nombre : c.servicio;
    $("#cita-dia").textContent = DIAS[f.getUTCDay()];
    $("#cita-fecha").textContent = fechaMx(f, true);
    $("#cita-hora").textContent = horaMx(c.hora);
    $("#cita-nombre").textContent = c.nombre;
    $("#cita-telefono").textContent = c.telefono;
    $("#cita-clinica").textContent = D.clinica.nombre;
    $("#cita-direccion").textContent = D.clinica.direccion + ", " + D.clinica.ciudad + ", C.P. " + D.clinica.codigoPostal;
  }

  $("#btn-cambiar").addEventListener("click", function () {
    var c = estado.cita;
    estado.reemplaza = c;
    estado.servicio = c.servicio;
    estado.fecha = null; estado.hora = null;
    campos.nombre.value = c.nombre; campos.telefono.value = c.telefono; campos.correo.value = c.correo || "";
    irA(2);
    anunciar("Elige la nueva fecha. Tu cita actual se mantiene hasta que confirmes la nueva.");
  });
  $("#btn-cancelar").addEventListener("click", function () {
    var c = estado.cita;
    if (!window.confirm("¿Seguro que quieres cancelar tu cita del " + fechaMx(desdeIso(c.fecha)) + " a las " + horaMx(c.hora) + "?")) return;
    delete tomadasSesion[c.fecha + " " + c.hora];
    borrarCita();
    estado = { paso: 1, servicio: null, fecha: null, hora: null, reemplaza: null };
    form.reset();
    irA(1);
    anunciar("Tu cita se canceló. Cuando quieras, agenda otra.");
  });

  /* Volver atrás */
  raiz.querySelectorAll("[data-volver]").forEach(function (b) {
    b.addEventListener("click", function () { irA(+b.dataset.volver); });
  });
  var btnNoCambiar = $("#btn-no-cambiar");
  btnNoCambiar.addEventListener("click", function () {
    var c = leerCita() || estado.reemplaza;
    estado.reemplaza = null;
    if (c) { estado.cita = c; irA(5); }
  });

  /* ------------------------------------------------------------------
     Navegación entre pasos + resumen lateral
     ------------------------------------------------------------------ */
  function anunciar(t) { anuncio.textContent = ""; setTimeout(function () { anuncio.textContent = t; }, 60); }

  function actualizarResumen() {
    var s = servicioPorId(estado.servicio);
    resumen.servicio.textContent = s ? s.nombre : "Por elegir";
    resumen.fecha.textContent = estado.fecha ? fechaMx(desdeIso(estado.fecha)) : "Por elegir";
    resumen.hora.textContent = estado.hora ? horaMx(estado.hora) : "Por elegir";
    [resumen.servicio, resumen.fecha, resumen.hora].forEach(function (el) {
      el.classList.toggle("es-vacio", el.textContent === "Por elegir");
    });
  }

  function irA(n, sinFoco) {
    estado.paso = n;
    if (n === 1) pintarServicios();
    if (n === 2) pintarCalendario();
    if (n === 3) pintarHoras();
    if (n === 5) pintarCita();
    pasos.forEach(function (p) { p.hidden = +p.dataset.paso !== n; });
    marcas.forEach(function (m) {
      var k = +m.dataset.marca;
      m.classList.toggle("es-actual", k === n);
      m.classList.toggle("es-hecho", k < n);
      if (k === n) m.setAttribute("aria-current", "step"); else m.removeAttribute("aria-current");
    });
    contadorPaso.textContent = "Paso " + n + " de 5";
    raiz.classList.toggle("es-final", n === 5);
    btnNoCambiar.hidden = !(estado.reemplaza && n < 5);
    actualizarResumen();
    if (!sinFoco) {
      var titulo = raiz.querySelector('[data-paso="' + n + '"] .paso__titulo');
      if (titulo) titulo.focus({ preventScroll: true });
      var caja = raiz.getBoundingClientRect();
      if (caja.top < 0 || caja.top > window.innerHeight * 0.6) {
        raiz.scrollIntoView({ behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth", block: "start" });
      }
    }
  }

  /* API pública: preseleccionar un servicio desde otras partes de la página */
  window.CerroClaro.elegirServicio = function (id) {
    if (estado.paso === 5) {
      anunciar("Ya tienes una cita. Usa «Cambiar cita» si quieres moverla.");
      raiz.scrollIntoView({ block: "start" });
      return;
    }
    if (!servicioPorId(id)) return;
    estado.servicio = id;
    irA(2);
  };

  /* Zona horaria siempre visible */
  raiz.querySelectorAll("[data-zona]").forEach(function (el) { el.textContent = D.etiquetaZona; });

  /* Arranque: ¿hay una cita guardada? */
  var guardada = leerCita();
  if (guardada) {
    tomadasSesion[guardada.fecha + " " + guardada.hora] = true;
    estado.cita = guardada;
    estado.servicio = guardada.servicio;
    estado.fecha = guardada.fecha;
    estado.hora = guardada.hora;
    irA(5, true);
  } else {
    /* Servicio preelegido desde otra página: agendar.html?servicio=carillas */
    var pedido = null;
    try { pedido = new URLSearchParams(window.location.search).get("servicio"); } catch (e) { /* navegador antiguo */ }
    if (pedido && servicioPorId(pedido)) {
      estado.servicio = pedido;
      irA(2, true);
    } else {
      irA(1, true);
    }
  }

  /* Exponer utilidades de formato para el resto de la página */
  window.CerroClaro.formato = { horaMx: horaMx, fechaMx: fechaMx, ahoraMonterrey: ahoraMonterrey, iso: iso };
})();
