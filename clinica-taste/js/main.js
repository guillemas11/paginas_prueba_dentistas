/* =========================================================================
   Clínica Poró · script común a todas las páginas
   (script clásico, sin módulos ni fetch: el sitio funciona con doble clic
   en index.html, abierto como archivo local)
   ========================================================================= */

/* NÚMERO DE WHATSAPP DE LA CLÍNICA
   SUSTITUIR por el número real: código de país 506 + 8 dígitos, sin "+",
   espacios ni guiones (ejemplo de formato: "50688887777").
   El valor actual es falso a propósito. */
var WHATSAPP_NUMERO = "50600000000";

/* Mensajes prellenados por contexto (español de Costa Rica). */
var WA_MENSAJES = {
  general: "Hola, buenas. Les escribo desde la página web de Clínica Poró. Quisiera hacer una consulta, por favor.",
  dudas: "Hola, buenas. Estoy viendo la página de Clínica Poró y tengo unas dudas antes de sacar cita. ¿Me pueden ayudar, por favor?",
  tratamiento: "Hola, buenas. Me interesa el tratamiento de {t}. ¿Me podrían dar más información sobre el precio, la duración y si aplica para mi caso? Muchas gracias.",
  faq: "Hola, buenas. Tengo una consulta de las preguntas frecuentes de la página: «{q}». ¿Me podrían ayudar, por favor?",
  urgencia: "Hola, buenas. Tengo una urgencia dental y quisiera saber si me pueden atender hoy, por favor.",
  reserva: "Hola, buenas. Quisiera reservar una cita en Clínica Poró. ¿Qué espacios tienen disponibles esta semana?"
};

function waLink(texto) {
  return "https://wa.me/" + WHATSAPP_NUMERO + "?text=" + encodeURIComponent(texto);
}
window.waLink = waLink;

(function () {
  "use strict";
  var doc = document.documentElement;
  doc.classList.add("js");

  /* --- Enlaces de WhatsApp: data-wa="general|dudas|tratamiento|faq|urgencia|reserva"
         data-wa-t="nombre del tratamiento" · data-wa-q="pregunta" ----------- */
  function armarWhatsApp() {
    var links = document.querySelectorAll("[data-wa]");
    for (var i = 0; i < links.length; i++) {
      var a = links[i];
      var tipo = a.getAttribute("data-wa") || "general";
      var msg = WA_MENSAJES[tipo] || WA_MENSAJES.general;
      msg = msg.replace("{t}", a.getAttribute("data-wa-t") || "").replace("{q}", a.getAttribute("data-wa-q") || "");
      a.setAttribute("href", waLink(msg));
      a.setAttribute("target", "_blank");
      a.setAttribute("rel", "noopener");
    }
  }

  /* --- Menú de celular / tableta ----------------------------------------- */
  function armarMenu() {
    var btn = document.querySelector(".nav__toggle");
    var sheet = document.getElementById("menu-movil");
    if (!btn || !sheet) return;
    var lastFocus = null;
    function abrir() {
      lastFocus = document.activeElement;
      sheet.classList.add("is-open");
      sheet.removeAttribute("inert");
      btn.setAttribute("aria-expanded", "true");
      btn.setAttribute("aria-label", "Cerrar menú");
      document.body.classList.add("menu-open");
      var first = sheet.querySelector("a");
      if (first) setTimeout(function () { first.focus(); }, 30);
    }
    function cerrar(devolverFoco) {
      sheet.classList.remove("is-open");
      sheet.setAttribute("inert", "");
      btn.setAttribute("aria-expanded", "false");
      btn.setAttribute("aria-label", "Abrir menú");
      document.body.classList.remove("menu-open");
      if (devolverFoco !== false) btn.focus();
    }
    sheet.setAttribute("inert", "");
    btn.addEventListener("click", function () {
      if (btn.getAttribute("aria-expanded") === "true") cerrar(); else abrir();
    });
    sheet.addEventListener("click", function (e) {
      if (e.target.closest("a")) cerrar(false);
    });
    document.addEventListener("keydown", function (e) {
      if (e.key === "Escape" && btn.getAttribute("aria-expanded") === "true") cerrar();
      /* mantener el foco dentro del menú abierto */
      if (e.key === "Tab" && btn.getAttribute("aria-expanded") === "true") {
        var f = [btn].concat(Array.prototype.slice.call(sheet.querySelectorAll("a, button")));
        var idx = f.indexOf(document.activeElement);
        if (e.shiftKey && idx <= 0) { e.preventDefault(); f[f.length - 1].focus(); }
        else if (!e.shiftKey && idx === f.length - 1) { e.preventDefault(); f[0].focus(); }
      }
    });
    window.addEventListener("resize", function () {
      if (window.innerWidth >= 1200 && btn.getAttribute("aria-expanded") === "true") cerrar(false);
    });
  }

  /* --- Entrada del hero, una vez al cargar ------------------------------- */
  function entrada() {
    var els = document.querySelectorAll("[data-enter]");
    requestAnimationFrame(function () {
      requestAnimationFrame(function () {
        for (var i = 0; i < els.length; i++) els[i].classList.add("is-in");
      });
    });
  }

  /* --- Momento "picture-develops": la foto se revela al entrar en pantalla - */
  function revelar() {
    var els = document.querySelectorAll(".develop");
    if (!els.length) return;
    var reduce = window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (reduce || !("IntersectionObserver" in window)) {
      for (var i = 0; i < els.length; i++) els[i].classList.add("is-developed");
      return;
    }
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) {
        if (en.isIntersecting) { en.target.classList.add("is-developed"); io.unobserve(en.target); }
      });
    }, { threshold: 0.35 });
    for (var j = 0; j < els.length; j++) io.observe(els[j]);
  }

  /* --- Lista de tratamientos de Inicio: la foto cambia con la fila -------- */
  function peek() {
    var root = document.querySelector("[data-peek]");
    if (!root) return;
    var rows = root.querySelectorAll("[data-peek-to]");
    var imgs = root.querySelectorAll("[data-peek-for]");
    function show(key) {
      for (var i = 0; i < imgs.length; i++) imgs[i].classList.toggle("is-on", imgs[i].getAttribute("data-peek-for") === key);
      for (var j = 0; j < rows.length; j++) rows[j].classList.toggle("is-on", rows[j].getAttribute("data-peek-to") === key);
    }
    for (var k = 0; k < rows.length; k++) {
      (function (row) {
        var key = row.getAttribute("data-peek-to");
        row.addEventListener("mouseenter", function () { show(key); });
        row.addEventListener("focus", function () { show(key); });
      })(rows[k]);
    }
  }

  /* --- Comparador antes / después (Sonrisas) ---------------------------- */
  function comparadores() {
    var bas = document.querySelectorAll(".ba");
    for (var i = 0; i < bas.length; i++) {
      (function (ba) {
        var input = ba.querySelector("input[type=range]");
        if (!input) return;
        function set() {
          ba.style.setProperty("--pos", input.value + "%");
          input.setAttribute("aria-valuetext", "Se muestra " + (100 - input.value) + " % del después");
        }
        input.addEventListener("input", set);
        set();
      })(bas[i]);
    }
  }

  /* --- Año del pie ------------------------------------------------------- */
  function anio() {
    var els = document.querySelectorAll("[data-year]");
    for (var i = 0; i < els.length; i++) els[i].textContent = String(new Date().getFullYear());
  }

  /* --- El botón flotante se esconde mientras el botón de WhatsApp del hero
         está en pantalla, para no taparlo ni repetirlo ------------------- */
  function flotante() {
    var fl = document.querySelector(".wa-float");
    var heroWa = document.querySelector(".hero [data-wa]");
    if (!fl || !heroWa || !("IntersectionObserver" in window)) return;
    new IntersectionObserver(function (en) {
      var visible = en[0].isIntersecting;
      fl.classList.toggle("is-hidden", visible);
      if (visible) fl.setAttribute("tabindex", "-1"); else fl.removeAttribute("tabindex");
    }).observe(heroWa);
  }

  function init() {
    flotante();
    armarWhatsApp();
    armarMenu();
    entrada();
    revelar();
    peek();
    comparadores();
    anio();
  }
  if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", init);
  else init();
})();
