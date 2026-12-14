/* =====================================================================
   DATOS DE LA CLÍNICA
   ---------------------------------------------------------------------
   Este archivo solo contiene datos, nada de interfaz. Todo lo que hay
   aquí es DE EJEMPLO: sustitúyelo por los datos reales de la clínica.
   La reserva (js/reservas.js) y la cabecera (js/main.js) leen de aquí.
   ===================================================================== */

window.Olmo = window.Olmo || {};

window.Olmo.datos = {
  /* --- Identidad y contacto (DATOS DE EJEMPLO) --- */
  clinica: {
    nombre: "Clínica Dental Olmo",
    direccion: "Calle de Fernández de los Ríos, 47, 1.º",
    codigoPostal: "28015",
    ciudad: "Madrid",
    barrio: "Chamberí",
    telefono: "910 123 456",
    telefonoEnlace: "+34910123456",
    email: "hola@clinicaolmo.es"
  },

  /* --- Zona horaria: todo el horario es hora peninsular de Madrid --- */
  zonaHoraria: "Europe/Madrid",
  etiquetaZona: "Horario de Madrid (hora peninsular)",

  /* --- Horario de apertura ---------------------------------------
     Claves: 1 = lunes ... 6 = sábado (0 = domingo, cerrado).
     Cada tramo es [inicio, fin]; la última cita empieza 30 min antes
     del fin. */
  horario: {
    1: [["09:00", "14:00"], ["16:00", "20:00"]],
    2: [["09:00", "14:00"], ["16:00", "20:00"]],
    3: [["09:00", "14:00"], ["16:00", "20:00"]],
    4: [["09:00", "14:00"], ["16:00", "20:00"]],
    5: [["09:00", "14:00"], ["16:00", "20:00"]],
    6: [["10:00", "14:00"]]
  },

  /* Duración de cada hueco, en minutos */
  intervaloMinutos: 30,

  /* No se puede reservar una hora que empiece dentro de este margen */
  antelacionMinimaMinutos: 60,

  /* Cuántas semanas se muestran en el calendario (desde la actual) */
  semanasVisibles: 5,

  /* --- Festivos (clínica cerrada) --------------------------------
     Nacionales, de la Comunidad de Madrid y locales de Madrid capital.
     REVISA cada año el calendario laboral oficial publicado en el BOCM. */
  festivos: {
    "2026-12-25": "Navidad",
    "2027-01-01": "Año Nuevo",
    "2027-01-06": "Epifanía del Señor",
    "2027-03-19": "San José",
    "2027-03-25": "Jueves Santo",
    "2027-03-26": "Viernes Santo",
    "2027-05-01": "Fiesta del Trabajo",
    "2027-05-03": "Fiesta de la Comunidad de Madrid",
    "2027-05-15": "San Isidro",
    "2027-08-16": "Asunción de la Virgen (trasladado)",
    "2027-10-12": "Fiesta Nacional de España",
    "2027-11-01": "Todos los Santos",
    "2027-11-09": "Nuestra Señora de la Almudena",
    "2027-12-06": "Día de la Constitución",
    "2027-12-08": "Inmaculada Concepción",
    "2027-12-25": "Navidad"
  },

  /* Días con horario especial: solo se abre el primer tramo (mañana) */
  soloManana: {
    "2026-12-24": "Nochebuena",
    "2026-12-31": "Nochevieja"
  },

  /* --- Huecos ocupados --------------------------------------------
     En una clínica real vendrían de la agenda. Aquí se generan de forma
     fija a partir de la fecha y la hora (ver reservas.js, horaOcupada),
     así no cambian al recargar ni al volver al mismo día.
     Proporción aproximada de horas ocupadas: */
  proporcionOcupada: 0.38,

  /* --- Tratamientos que se pueden reservar --- */
  tratamientos: [
    { id: "primera-visita", nombre: "Revisión y primera visita", detalle: "Exploración completa y plan por escrito" },
    { id: "brackets", nombre: "Ortodoncia con brackets", detalle: "Primera consulta de ortodoncia" },
    { id: "alineadores", nombre: "Alineadores invisibles", detalle: "Estudio y escáner de tu sonrisa" },
    { id: "implantes", nombre: "Implantes", detalle: "Valoración y estudio del hueso" },
    { id: "blanqueamiento", nombre: "Blanqueamiento", detalle: "Revisión previa y elección de técnica" },
    { id: "limpieza", nombre: "Limpieza e higiene", detalle: "Limpieza profesional y revisión de encías" },
    { id: "odontopediatria", nombre: "Odontopediatría", detalle: "Revisión para niños y niñas" }
  ]
};
