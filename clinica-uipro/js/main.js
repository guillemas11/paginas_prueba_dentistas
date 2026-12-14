/* =====================================================================
   CERRO CLARO · INTERACCIONES COMUNES A TODAS LAS PÁGINAS
   Menú en celular, índice de servicios y año del pie.
   ===================================================================== */
(function () {
  "use strict";

  /* --- Menú en celular (en computadora la navegación está siempre a la vista) --- */
  var boton = document.querySelector(".boton-menu");
  var menu = document.getElementById("lateral-menu");
  if (boton && menu) {
    var cerrar = function () {
      document.body.classList.remove("menu-abierto");
      boton.setAttribute("aria-expanded", "false");
      boton.setAttribute("aria-label", "Abrir menú");
    };
    boton.addEventListener("click", function () {
      var abrir = boton.getAttribute("aria-expanded") !== "true";
      document.body.classList.toggle("menu-abierto", abrir);
      boton.setAttribute("aria-expanded", String(abrir));
      boton.setAttribute("aria-label", abrir ? "Cerrar menú" : "Abrir menú");
    });
    menu.addEventListener("click", function (e) { if (e.target.closest("a")) cerrar(); });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && document.body.classList.contains("menu-abierto")) { cerrar(); boton.focus(); }
    });
    window.matchMedia("(min-width: 1024px)").addEventListener("change", function (m) { if (m.matches) cerrar(); });
  }

  /* --- Índice de servicios: la vista previa sigue a la fila activa --- */
  var vista = document.getElementById("indice-imagen");
  var filas = document.querySelectorAll(".servicio");
  function mostrar(fila) {
    filas.forEach(function (f) { f.classList.toggle("es-activa", f === fila); });
    var src = fila.dataset.imagen;
    if (!vista || vista.getAttribute("src") === src) return;
    vista.classList.add("cambiando");
    setTimeout(function () { vista.src = src; vista.classList.remove("cambiando"); }, 140);
  }
  filas.forEach(function (fila, i) {
    if (i === 0) fila.classList.add("es-activa");
    fila.addEventListener("mouseenter", function () { mostrar(fila); });
    fila.addEventListener("focusin", function () { mostrar(fila); });
    var det = fila.querySelector("details");
    if (det) det.addEventListener("toggle", function () { if (this.open) mostrar(fila); });
  });
  /* Si llegas con servicios.html#endodoncia, se abre ese servicio */
  if (location.hash) {
    var objetivo = document.getElementById(location.hash.slice(1));
    if (objetivo && objetivo.classList.contains("servicio")) {
      objetivo.querySelector("details").open = true;
      mostrar(objetivo);
    }
  }

  /* --- Año del pie --- */
  document.querySelectorAll(".js-anio").forEach(function (el) { el.textContent = new Date().getFullYear(); });
})();
