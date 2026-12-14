/* =====================================================================
   CERRO CLARO · DATOS DE LA CLÍNICA
   ---------------------------------------------------------------------
   TODO LO DE ESTE ARCHIVO ES DE EJEMPLO. Sustitúyelo por los datos
   reales: nombre, dirección, teléfonos, horario, servicios y precios.
   La reserva (js/reserva.js) y la página (js/main.js) leen de aquí.
   ===================================================================== */

window.CerroClaro = window.CerroClaro || {};

window.CerroClaro.datos = {
  /* --- Identidad y contacto (DATOS DE EJEMPLO) --- */
  clinica: {
    nombre: "Cerro Claro Odontología",
    direccion: "Río Guadalquivir 318 Ote., Col. Del Valle",
    ciudad: "San Pedro Garza García, N.L.",
    codigoPostal: "66220",
    telefono: "81 8335 0142",
    telefonoEnlace: "+528183350142",
    whatsapp: "528183350142",
    email: "hola@cerroclarodental.mx"
  },

  /* --- Zona horaria: hora del Centro de México (Monterrey) ---
     México ya no aplica horario de verano (desde 2022). */
  zonaHoraria: "America/Monterrey",
  etiquetaZona: "Hora de Monterrey (hora del Centro de México)",

  /* --- Horario de citas ------------------------------------------
     1 = lunes ... 6 = sábado. 0 (domingo) cerrado.
     Cada tramo es [primera cita, última cita], cada 30 minutos. */
  horario: {
    1: [["09:00", "13:30"], ["15:00", "19:00"]],
    2: [["09:00", "13:30"], ["15:00", "19:00"]],
    3: [["09:00", "13:30"], ["15:00", "19:00"]],
    4: [["09:00", "13:30"], ["15:00", "19:00"]],
    5: [["09:00", "13:30"], ["15:00", "19:00"]],
    6: [["09:00", "13:30"]]
  },

  /* Cuántas semanas hacia adelante se pueden reservar */
  semanasReserva: 5,
  /* Minutos mínimos de anticipación para una cita del mismo día */
  anticipacionMinutos: 60,
  /* Proporción aproximada de horas que aparecen ocupadas (demo) */
  proporcionOcupadas: 0.33,

  /* Días que la clínica cierra además de los festivos oficiales
     (formato MM-DD). Ajusta según tu calendario real. */
  cierresClinica: {
    "12-24": "Nochebuena · cierre de la clínica",
    "12-31": "Fin de año · cierre de la clínica"
  },

  /* --- Servicios con precio "desde" en MXN (PRECIOS DE EJEMPLO) --- */
  servicios: [
    { id: "valoracion", nombre: "Valoración y primera consulta", desde: 450, duracion: "45 min" },
    { id: "general", nombre: "Odontología general y familiar", desde: 650, duracion: "45 min" },
    { id: "endodoncia", nombre: "Endodoncia (tratamiento de conductos)", desde: 3200, duracion: "60–90 min" },
    { id: "carillas", nombre: "Carillas y diseño de sonrisa", desde: 5500, duracion: "60 min" },
    { id: "protesis", nombre: "Prótesis y coronas", desde: 6800, duracion: "60 min" },
    { id: "muelas", nombre: "Cirugía de muelas del juicio", desde: 2800, duracion: "60 min" },
    { id: "periodoncia", nombre: "Periodoncia (encías)", desde: 1900, duracion: "60 min" },
    { id: "urgencia", nombre: "Urgencia dental", desde: 600, duracion: "30–45 min" }
  ]
};
