/* =====================================================================
   INTERFAZ GENERAL: menú móvil, tratamientos por pestañas, año del pie.
   La reserva vive en js/reservas.js y los datos en js/datos-clinica.js.
   ===================================================================== */

(function () {
  "use strict";

  /* --- Menú móvil ------------------------------------------------- */
  var boton = document.querySelector("[data-menu-boton]");
  var menu = document.getElementById("menu-principal");

  function cerrarMenu() {
    if (!boton) return;
    boton.setAttribute("aria-expanded", "false");
    boton.querySelector("[data-menu-texto]").textContent = "Menú";
    document.documentElement.classList.remove("menu-abierto");
  }

  if (boton && menu) {
    boton.addEventListener("click", function () {
      var abierto = boton.getAttribute("aria-expanded") === "true";
      boton.setAttribute("aria-expanded", String(!abierto));
      boton.querySelector("[data-menu-texto]").textContent = abierto ? "Menú" : "Cerrar";
      document.documentElement.classList.toggle("menu-abierto", !abierto);
    });
    menu.addEventListener("click", function (e) {
      if (e.target.closest("a")) cerrarMenu();
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && boton.getAttribute("aria-expanded") === "true") {
        cerrarMenu();
        boton.focus();
      }
    });
    window.matchMedia("(min-width: 64rem)").addEventListener("change", cerrarMenu);
  }

  /* --- Tratamientos: pestañas accesibles --------------------------
     Sin JavaScript se ven todas las fichas seguidas. Con JavaScript se
     muestra una cada vez, con flechas del teclado entre pestañas. */
  var lista = document.querySelector("[data-pestanas]");
  if (lista) {
    var pestanas = Array.prototype.slice.call(lista.querySelectorAll("[role='tab']"));
    var paneles = pestanas.map(function (p) { return document.getElementById(p.getAttribute("aria-controls")); });

    function activar(i, foco) {
      pestanas.forEach(function (p, j) {
        var activa = i === j;
        p.setAttribute("aria-selected", String(activa));
        p.tabIndex = activa ? 0 : -1;
        paneles[j].hidden = !activa;
      });
      if (foco) pestanas[i].focus();
    }

    lista.addEventListener("click", function (e) {
      var p = e.target.closest("[role='tab']");
      if (p) activar(pestanas.indexOf(p), false);
    });
    lista.addEventListener("keydown", function (e) {
      var i = pestanas.indexOf(document.activeElement);
      if (i < 0) return;
      var n = pestanas.length;
      var destino = { ArrowDown: i + 1, ArrowRight: i + 1, ArrowUp: i - 1, ArrowLeft: i - 1, Home: 0, End: n - 1 }[e.key];
      if (destino === undefined) return;
      e.preventDefault();
      activar((destino + n) % n, true);
    });
    activar(0, false);
  }

  /* --- Año en el pie ---------------------------------------------- */
  var anio = document.querySelector("[data-anio]");
  if (anio) anio.textContent = String(new Date().getFullYear());
})();
