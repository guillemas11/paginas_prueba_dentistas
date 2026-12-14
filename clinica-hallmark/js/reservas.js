/* =====================================================================
   RESERVA DE CITA (DEMOSTRACIÓN)
   ---------------------------------------------------------------------
   Demo interactiva: no se envía nada a ninguna clínica. La cita solo se
   guarda en este navegador (localStorage) para poder verla al recargar.

   Estructura del archivo:
     1. Utilidades de fecha (todo en hora de Madrid)
     2. Agenda: días abiertos, huecos y horas ocupadas (lógica pura)
     3. Almacenamiento (localStorage, siempre con try/catch)
     4. Interfaz: pasos, calendario, horas, formulario y "Tu cita"
   Los datos (horario, festivos, tratamientos) están en datos-clinica.js.
   ===================================================================== */

(function () {
  "use strict";

  var D = window.Olmo && window.Olmo.datos;
  var raiz = document.getElementById("reserva-app");
  if (!D || !raiz) return;

  /* ---------------------------------------------------------------
     1. UTILIDADES DE FECHA
     Las fechas se manejan como texto "AAAA-MM-DD" y se calculan en UTC
     para que el día de la semana no dependa de la zona del visitante.
     --------------------------------------------------------------- */

  var DIAS = ["domingo", "lunes", "martes", "miércoles", "jueves", "viernes", "sábado"];
  var DIAS_CORTOS = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  var MESES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
    "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  function dos(n) { return (n < 10 ? "0" : "") + n; }

  /* Fecha y minutos actuales en Madrid, sea cual sea la zona del equipo */
  function ahoraEnMadrid() {
    var partes = {};
    try {
      new Intl.DateTimeFormat("en-GB", {
        timeZone: D.zonaHoraria, year: "numeric", month: "2-digit", day: "2-digit",
        hour: "2-digit", minute: "2-digit", hourCycle: "h23"
      }).formatToParts(new Date()).forEach(function (p) { partes[p.type] = p.value; });
    } catch (e) {
      var d = new Date();
      partes = { year: d.getFullYear(), month: dos(d.getMonth() + 1), day: dos(d.getDate()),
        hour: dos(d.getHours()), minute: dos(d.getMinutes()) };
    }
    return {
      fecha: partes.year + "-" + partes.month + "-" + partes.day,
      minutos: (parseInt(partes.hour, 10) % 24) * 60 + parseInt(partes.minute, 10)
    };
  }

  function aUTC(fecha) {
    var p = fecha.split("-");
    return new Date(Date.UTC(+p[0], +p[1] - 1, +p[2]));
  }
  function deUTC(d) {
    return d.getUTCFullYear() + "-" + dos(d.getUTCMonth() + 1) + "-" + dos(d.getUTCDate());
  }
  function sumarDias(fecha, n) {
    var d = aUTC(fecha); d.setUTCDate(d.getUTCDate() + n); return deUTC(d);
  }
  function diaSemana(fecha) { return aUTC(fecha).getUTCDay(); }
  function aMinutos(hhmm) { var p = hhmm.split(":"); return +p[0] * 60 + +p[1]; }
  function aHora(min) { return Math.floor(min / 60) + ":" + dos(min % 60); }

  /* "martes 16 de diciembre" */
  function fechaLarga(fecha) {
    var d = aUTC(fecha);
    return DIAS[d.getUTCDay()] + " " + d.getUTCDate() + " de " + MESES[d.getUTCMonth()];
  }
  /* "martes 16 de diciembre de 2026" */
  function fechaCompleta(fecha) {
    return fechaLarga(fecha) + " de " + aUTC(fecha).getUTCFullYear();
  }

  /* ---------------------------------------------------------------
     2. AGENDA (lógica pura, sin tocar la página)
     --------------------------------------------------------------- */

  /* Tramos de apertura de un día, o [] si está cerrado */
  function tramosDelDia(fecha) {
    if (D.festivos[fecha]) return [];
    var tramos = D.horario[diaSemana(fecha)] || [];
    if (D.soloManana[fecha]) return tramos.slice(0, 1);
    return tramos;
  }

  /* Hash FNV-1a: convierte un texto en un número fijo. Sirve para que
     las horas ocupadas sean siempre las mismas para cada fecha. */
  function hash(texto) {
    var h = 2166136261;
    for (var i = 0; i < texto.length; i++) {
      h ^= texto.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  /* ¿Está ocupada esta hora en la agenda de ejemplo? */
  function horaOcupada(fecha, hora) {
    return (hash(fecha + "|" + hora) % 1000) / 1000 < D.proporcionOcupada;
  }

  /* Horas reservadas en esta sesión (y la cita guardada) */
  var reservadas = {};
  function clave(fecha, hora) { return fecha + "|" + hora; }

  /* Lista de huecos de un día: [{hora, estado: "libre"|"ocupada"|"pasada"}] */
  function huecosDelDia(fecha) {
    var ahora = ahoraEnMadrid();
    var lista = [];
    tramosDelDia(fecha).forEach(function (tramo) {
      for (var m = aMinutos(tramo[0]); m + D.intervaloMinutos <= aMinutos(tramo[1]); m += D.intervaloMinutos) {
        var hora = aHora(m);
        var estado = "libre";
        if (fecha === ahora.fecha && m < ahora.minutos + D.antelacionMinimaMinutos) estado = "pasada";
        else if (horaOcupada(fecha, hora) || reservadas[clave(fecha, hora)]) estado = "ocupada";
        lista.push({ hora: hora, minutos: m, tarde: m >= 15 * 60, estado: estado });
      }
    });
    return lista;
  }

  function hayHuecoLibre(fecha) {
    return huecosDelDia(fecha).some(function (h) { return h.estado === "libre"; });
  }

  /* Días que muestra el calendario: semanas completas desde el lunes actual */
  function diasDelCalendario() {
    var hoy = ahoraEnMadrid().fecha;
    var lunes = sumarDias(hoy, -((diaSemana(hoy) + 6) % 7));
    var dias = [];
    for (var i = 0; i < D.semanasVisibles * 7; i++) {
      var f = sumarDias(lunes, i);
      var motivo = "";
      if (f < hoy) motivo = "pasado";
      else if (diaSemana(f) === 0) motivo = "domingo";
      else if (D.festivos[f]) motivo = "festivo";
      else if (!hayHuecoLibre(f)) motivo = "completo";
      dias.push({ fecha: f, motivo: motivo });
    }
    return dias;
  }

  /* Los próximos huecos libres (para los botones de la portada) */
  function proximosHuecos(n) {
    var res = [];
    var dias = diasDelCalendario();
    for (var i = 0; i < dias.length && res.length < n; i++) {
      if (dias[i].motivo) continue;
      var libres = huecosDelDia(dias[i].fecha).filter(function (h) { return h.estado === "libre"; });
      if (libres.length) res.push({ fecha: dias[i].fecha, hora: libres[0].hora });
    }
    return res;
  }

  /* ---------------------------------------------------------------
     3. ALMACENAMIENTO (localStorage con try/catch)
     --------------------------------------------------------------- */

  var CLAVE_CITA = "olmo.cita.demo";

  function leerCita() {
    try {
      var texto = window.localStorage.getItem(CLAVE_CITA);
      if (!texto) return null;
      var cita = JSON.parse(texto);
      if (!cita || !cita.fecha || !cita.hora || !cita.tratamiento) return null;
      if (cita.fecha < ahoraEnMadrid().fecha) { borrarCita(); return null; }
      return cita;
    } catch (e) {
      return null;
    }
  }
  function guardarCita(cita) {
    try { window.localStorage.setItem(CLAVE_CITA, JSON.stringify(cita)); return true; }
    catch (e) { return false; }
  }
  function borrarCita() {
    try { window.localStorage.removeItem(CLAVE_CITA); } catch (e) { /* sin almacenamiento */ }
  }

  /* ---------------------------------------------------------------
     4. INTERFAZ
     --------------------------------------------------------------- */

  var estado = {
    paso: 1,
    tratamiento: null,
    fecha: null,
    hora: null,
    nombre: "",
    telefono: "",
    email: ""
  };

  var $ = function (sel, ctx) { return (ctx || raiz).querySelector(sel); };
  var $$ = function (sel, ctx) { return Array.prototype.slice.call((ctx || raiz).querySelectorAll(sel)); };

  var pasos = $$("[data-paso]");
  var marcadores = $$(".reserva-progreso li");
  var aviso = $("[data-aviso-preseleccion]");

  function nombreTratamiento(id) {
    for (var i = 0; i < D.tratamientos.length; i++) if (D.tratamientos[i].id === id) return D.tratamientos[i].nombre;
    return "";
  }

  /* Muestra un paso y mueve el foco a su título */
  function irAPaso(n, sinFoco) {
    estado.paso = n;
    var estadoTexto = $("[data-estado-reserva]");
    if (estadoTexto && n !== 1) estadoTexto.textContent = "";
    pasos.forEach(function (p) { p.hidden = +p.getAttribute("data-paso") !== n; });
    marcadores.forEach(function (li, i) {
      var num = i + 1;
      li.classList.toggle("is-hecho", num < n);
      if (num === n) li.setAttribute("aria-current", "step"); else li.removeAttribute("aria-current");
    });
    if (n === 2) pintarCalendario();
    if (n === 3) pintarHoras();
    if (n === 4) pintarResumenParcial();
    if (n === 5) pintarCita();
    pintarSeleccion();
    if (!sinFoco) {
      var titulo = $("[data-paso='" + n + "'] .reserva-titulo");
      if (titulo) { titulo.setAttribute("tabindex", "-1"); titulo.focus({ preventScroll: true }); }
      var caja = raiz.getBoundingClientRect();
      if (caja.top < 0 || caja.top > window.innerHeight * 0.4) {
        raiz.scrollIntoView({ behavior: reducirMovimiento() ? "auto" : "smooth", block: "start" });
      }
    }
  }

  function reducirMovimiento() {
    return window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  }

  /* Barra con lo elegido hasta ahora (tratamiento, día y hora) */
  function pintarSeleccion() {
    var barra = $("[data-seleccion]");
    if (!barra) return;
    var partes = [];
    if (estado.tratamiento) partes.push("<span>" + nombreTratamiento(estado.tratamiento) + "</span>");
    if (estado.fecha) partes.push("<span>" + fechaLarga(estado.fecha) + "</span>");
    if (estado.hora) partes.push("<span>a las " + estado.hora + "</span>");
    barra.innerHTML = partes.join("");
    barra.hidden = !partes.length || estado.paso >= 5;
  }

  /* --- Paso 1: tratamiento --- */
  function pintarTratamientos() {
    var lista = $("[data-lista-tratamientos]");
    lista.innerHTML = D.tratamientos.map(function (t) {
      return '<label class="opcion">' +
        '<input type="radio" name="tratamiento" value="' + t.id + '">' +
        '<span class="opcion-nombre">' + t.nombre + '</span>' +
        '<span class="opcion-detalle">' + t.detalle + '</span>' +
        '</label>';
    }).join("");
    lista.addEventListener("change", function (e) {
      if (e.target.name === "tratamiento") {
        estado.tratamiento = e.target.value;
        mostrarError(1, "");
        pintarSeleccion();
      }
    });
  }
  function marcarTratamiento() {
    $$("input[name='tratamiento']").forEach(function (r) { r.checked = r.value === estado.tratamiento; });
  }

  /* --- Paso 2: calendario --- */
  function pintarCalendario() {
    var dias = diasDelCalendario();
    var rejilla = $("[data-calendario]");
    var primero = aUTC(dias[0].fecha), ultimo = aUTC(dias[dias.length - 1].fecha);
    $("[data-rango-meses]").textContent = primero.getUTCMonth() === ultimo.getUTCMonth()
      ? MESES[primero.getUTCMonth()] + " de " + primero.getUTCFullYear()
      : MESES[primero.getUTCMonth()] + " de " + primero.getUTCFullYear() + " a " + MESES[ultimo.getUTCMonth()] + " de " + ultimo.getUTCFullYear();

    var motivos = { pasado: "día pasado", domingo: "cerrado los domingos", festivo: "festivo", completo: "sin horas libres" };
    rejilla.innerHTML = dias.map(function (d) {
      var u = aUTC(d.fecha);
      var num = u.getUTCDate();
      var etiqueta = fechaLarga(d.fecha) + (d.motivo ? ", " + (d.motivo === "festivo" ? D.festivos[d.fecha] + ", festivo" : motivos[d.motivo]) : "");
      if (!d.motivo && D.soloManana[d.fecha]) etiqueta += ", solo por la mañana";
      var mes = num === 1 ? '<span class="dia-mes">' + MESES[u.getUTCMonth()].slice(0, 3) + "</span>" : "";
      var clases = "dia" + (d.motivo ? " dia--" + d.motivo : "") + (d.fecha === estado.fecha ? " is-elegido" : "");
      return '<button type="button" class="' + clases + '" data-fecha="' + d.fecha + '"' +
        (d.motivo ? " disabled" : "") +
        ' aria-pressed="' + (d.fecha === estado.fecha) + '" aria-label="' + etiqueta + '">' +
        mes + '<span class="dia-num">' + num + "</span></button>";
    }).join("");
  }

  /* --- Paso 3: horas --- */
  function pintarHoras() {
    if (!estado.fecha) return;
    $("[data-dia-elegido]").textContent = fechaLarga(estado.fecha);
    var huecos = huecosDelDia(estado.fecha);
    var grupos = [
      { nombre: "Mañana", lista: huecos.filter(function (h) { return !h.tarde; }) },
      { nombre: "Tarde", lista: huecos.filter(function (h) { return h.tarde; }) }
    ];
    $("[data-horas]").innerHTML = grupos.filter(function (g) { return g.lista.length; }).map(function (g) {
      return '<div class="horas-grupo"><h4 class="horas-nombre">' + g.nombre + '</h4><div class="horas-rejilla">' +
        g.lista.map(function (h) {
          var elegida = h.hora === estado.hora && h.estado === "libre";
          var texto = h.estado === "libre" ? (elegida ? "elegida" : "libre") : (h.estado === "ocupada" ? "ocupada" : "no disponible");
          return '<button type="button" class="hora hora--' + h.estado + (elegida ? " is-elegida" : "") + '" data-hora="' + h.hora + '"' +
            (h.estado !== "libre" ? " disabled" : "") + ' aria-pressed="' + elegida + '"' +
            ' aria-label="' + h.hora + ", " + texto + '">' + h.hora + "</button>";
        }).join("") + "</div></div>";
    }).join("");
  }

  /* --- Paso 4: resumen breve encima del formulario --- */
  function pintarResumenParcial() {
    $("[data-resumen-parcial]").textContent =
      nombreTratamiento(estado.tratamiento) + ", " + fechaLarga(estado.fecha) + " a las " + estado.hora;
    var f = $("[data-form-datos]");
    f.nombre.value = estado.nombre; f.telefono.value = estado.telefono; f.email.value = estado.email;
  }

  /* --- Paso 5: Tu cita --- */
  function pintarCita() {
    var c = D.clinica;
    $("[data-cita-tratamiento]").textContent = nombreTratamiento(estado.tratamiento);
    $("[data-cita-dia]").textContent = DIAS[diaSemana(estado.fecha)];
    $("[data-cita-fecha]").textContent = fechaCompleta(estado.fecha).replace(DIAS[diaSemana(estado.fecha)] + " ", "");
    $("[data-cita-hora]").textContent = estado.hora;
    $("[data-cita-nombre]").textContent = estado.nombre;
    $("[data-cita-clinica]").textContent = c.nombre;
    $("[data-cita-direccion]").textContent = c.direccion + ", " + c.codigoPostal + " " + c.ciudad;
    $("[data-confirmar-cancelacion]").hidden = true;
    $("[data-acciones-cita]").hidden = false;
  }

  /* --- Validación del formulario (mensajes en español) --- */
  function normalizarTelefono(t) { return t.replace(/[\s.\-()]/g, ""); }
  function validarDatos(f) {
    var errores = {};
    var nombre = f.nombre.value.trim();
    var tel = normalizarTelefono(f.telefono.value.trim());
    var email = f.email.value.trim();

    if (!nombre) errores.nombre = "Escribe tu nombre para saber a quién esperamos.";
    else if (nombre.length < 2 || !/^[A-Za-zÁÉÍÓÚÜÑáéíóúüñÇç'’ ]+$/.test(nombre)) errores.nombre = "El nombre solo puede llevar letras y espacios.";

    if (!tel) errores.telefono = "Necesitamos un teléfono por si hay que mover la cita.";
    else if (!/^(\+34|0034)?[6789]\d{8}$/.test(tel)) errores.telefono = "Revisa el teléfono: son 9 cifras y empieza por 6, 7, 8 o 9.";

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) errores.email = "Este correo no parece válido. Puedes dejarlo en blanco.";

    ["nombre", "telefono", "email"].forEach(function (campo) {
      var input = f[campo];
      var msg = f.querySelector("[data-error='" + campo + "']");
      if (errores[campo]) {
        input.setAttribute("aria-invalid", "true");
        msg.textContent = errores[campo];
      } else {
        input.removeAttribute("aria-invalid");
        msg.textContent = "";
      }
    });
    var primero = ["nombre", "telefono", "email"].filter(function (c) { return errores[c]; })[0];
    if (primero) f[primero].focus();
    return !primero;
  }

  function mostrarError(paso, texto) {
    var el = $("[data-paso='" + paso + "'] [data-error-paso]");
    if (el) el.textContent = texto;
  }

  /* --- Confirmar, cambiar y cancelar --- */
  function confirmar() {
    reservadas[clave(estado.fecha, estado.hora)] = true;
    guardarCita({
      tratamiento: estado.tratamiento, fecha: estado.fecha, hora: estado.hora,
      nombre: estado.nombre, telefono: estado.telefono, email: estado.email,
      guardada: new Date().toISOString()
    });
    irAPaso(5);
    pintarProximos();
  }
  function liberarCitaActual() {
    if (estado.fecha && estado.hora) delete reservadas[clave(estado.fecha, estado.hora)];
    borrarCita();
  }
  function cambiarCita() {
    liberarCitaActual();
    estado.fecha = null; estado.hora = null;
    pintarProximos();
    irAPaso(2);
  }
  function cancelarCita() {
    liberarCitaActual();
    estado.tratamiento = null; estado.fecha = null; estado.hora = null;
    marcarTratamiento();
    pintarProximos();
    irAPaso(1);
    var aviso2 = $("[data-estado-reserva]");
    if (aviso2) aviso2.textContent = "Cita de ejemplo cancelada. Puedes reservar otra cuando quieras.";
  }

  /* --- Preselección desde fuera (portada y tratamientos) --- */
  function preseleccionar(opciones) {
    if (estado.paso === 5) return irAPaso(5);
    if (opciones.tratamiento) { estado.tratamiento = opciones.tratamiento; marcarTratamiento(); }
    if (opciones.fecha) { estado.fecha = opciones.fecha; estado.hora = opciones.hora || null; }
    if (aviso) {
      aviso.hidden = !(opciones.fecha && !opciones.tratamiento);
      if (opciones.fecha) aviso.textContent = "Has elegido el " + fechaLarga(opciones.fecha) + " a las " + opciones.hora + ". Ahora dinos para qué es la cita.";
    }
    irAPaso(estado.tratamiento ? (estado.hora ? 4 : 2) : 1);
  }

  /* Botones con los próximos huecos libres en la portada */
  function pintarProximos() {
    var cont = document.querySelector("[data-proximos-huecos]");
    if (!cont) return;
    var lista = proximosHuecos(3);
    var cuerpo = cont.querySelector("[data-proximos-lista]");
    cuerpo.innerHTML = lista.map(function (h) {
      var d = aUTC(h.fecha);
      return '<button type="button" class="hueco" data-fecha="' + h.fecha + '" data-hora="' + h.hora + '">' +
        '<span class="hueco-dia">' + DIAS_CORTOS[d.getUTCDay()] + " " + d.getUTCDate() + " " + MESES[d.getUTCMonth()].slice(0, 3) + "</span>" +
        '<span class="hueco-hora">' + h.hora + "</span></button>";
    }).join("");
    cont.hidden = !lista.length;
  }

  /* ---------------------------------------------------------------
     EVENTOS
     --------------------------------------------------------------- */
  raiz.addEventListener("click", function (e) {
    var b = e.target.closest("button");
    if (!b || b.disabled) return;

    if (b.hasAttribute("data-fecha") && b.classList.contains("dia")) {
      if (estado.fecha !== b.getAttribute("data-fecha")) estado.hora = null;
      estado.fecha = b.getAttribute("data-fecha");
      mostrarError(2, "");
      irAPaso(3);
      return;
    }
    if (b.classList.contains("hora")) {
      estado.hora = b.getAttribute("data-hora");
      mostrarError(3, "");
      pintarHoras();
      pintarSeleccion();
      var elegida = $(".hora.is-elegida");
      if (elegida) elegida.focus();
      return;
    }

    var accion = b.getAttribute("data-accion");
    if (accion === "atras") irAPaso(Math.max(1, estado.paso - 1));
    if (accion === "seguir-1") {
      if (!estado.tratamiento) return mostrarError(1, "Elige un tratamiento para continuar.");
      if (aviso) aviso.hidden = true;
      irAPaso(estado.fecha && estado.hora ? 4 : 2);
    }
    if (accion === "seguir-3") {
      if (!estado.hora) return mostrarError(3, "Elige una hora libre para continuar.");
      irAPaso(4);
    }
    if (accion === "cambiar") cambiarCita();
    if (accion === "pedir-cancelar") {
      $("[data-acciones-cita]").hidden = true;
      $("[data-confirmar-cancelacion]").hidden = false;
      $("[data-confirmar-cancelacion] button").focus();
    }
    if (accion === "no-cancelar") pintarCita();
    if (accion === "si-cancelar") cancelarCita();
  });

  $("[data-form-datos]").addEventListener("submit", function (e) {
    e.preventDefault();
    var f = e.currentTarget;
    if (!validarDatos(f)) return;
    estado.nombre = f.nombre.value.trim();
    estado.telefono = f.telefono.value.trim();
    estado.email = f.email.value.trim();
    confirmar();
  });

  /* Botones externos: [data-reservar] con data-tratamiento opcional */
  document.addEventListener("click", function (e) {
    var hueco = e.target.closest("[data-proximos-huecos] .hueco");
    if (hueco) {
      preseleccionar({ fecha: hueco.getAttribute("data-fecha"), hora: hueco.getAttribute("data-hora") });
      return;
    }
    var enlace = e.target.closest("[data-reservar-tratamiento]");
    if (enlace) {
      e.preventDefault();
      preseleccionar({ tratamiento: enlace.getAttribute("data-reservar-tratamiento") });
    }
  });

  /* ---------------------------------------------------------------
     ARRANQUE
     --------------------------------------------------------------- */
  raiz.classList.add("is-activa");
  pintarTratamientos();
  $$("[data-zona]").forEach(function (el) { el.textContent = D.etiquetaZona; });

  var guardada = leerCita();
  if (guardada) {
    estado.tratamiento = guardada.tratamiento;
    estado.fecha = guardada.fecha;
    estado.hora = guardada.hora;
    estado.nombre = guardada.nombre || "";
    estado.telefono = guardada.telefono || "";
    estado.email = guardada.email || "";
    reservadas[clave(guardada.fecha, guardada.hora)] = true;
    marcarTratamiento();
    irAPaso(5, true);
  } else {
    irAPaso(1, true);
  }
  pintarProximos();

  /* Expuesto para depurar desde la consola si hace falta */
  window.Olmo.agenda = { huecosDelDia: huecosDelDia, diasDelCalendario: diasDelCalendario, horaOcupada: horaOcupada };
})();
