// Variables globales
let jugadores = [];
let jugadorActual = null;

// Configuración
const CATS = [
  "Sub-14",
  "Sub-16", 
  "Sub-18",
  "Alebrijes Teotihuacán",
  "Soles Teotihuacán"
];

const ESTADOS = [
  { value: "", label: "Todos los estados" },
  { value: "N/A", label: "⚪ N/A" },
  { value: "Permisos", label: "🏠 Permisos" },
  { value: "Sancionados", label: "⛔ Sancionados" },
  { value: "Lesionados", label: "🏥 Lesionados" },
  { value: "Enfermos", label: "🤒 Enfermos" }
];

const EMOJIS_ESTADO = {
  "N/A": "⚪",
  "Permisos": "🏠", 
  "Sancionados": "⛔",
  "Lesionados": "🏥",
  "Enfermos": "🤒"
};

document.addEventListener("DOMContentLoaded", async () => {
  // DOM refs
  const contenedor = document.getElementById("jugadoresGrid");
  const buscador = document.getElementById("buscadorJugadores");
  const filtroCat = document.getElementById("filtroCategoria");
  const filtroEstado = document.getElementById("filtroEstado");
  const countEl = document.getElementById("jugadoresCount");

  // Modal
  const modal = document.getElementById("jugadorModal");
  const modalFoto = document.getElementById("jugadorModalFoto");
  const modalTitulo = document.getElementById("jugadorModalTitulo");
  const modalDatos = document.getElementById("jugadorModalDatos");
  const modalDias = document.getElementById("diasEnClub");

  // Tabs principales
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".jugador-tab-content");

  // Estados tabs
  const estadoTabBtns = document.querySelectorAll(".estado-tab-btn");
  const estadoContents = document.querySelectorAll(".estado-content");

  // Formularios
  const formPermisos = document.getElementById("formPermisos");
  const formSancionados = document.getElementById("formSancionados");
  const formLesionados = document.getElementById("formLesionados");
  const formEnfermos = document.getElementById("formEnfermos");

  // Status divs
  const permisoStatus = document.getElementById("permisoStatus");
  const sancionStatus = document.getElementById("sancionStatus");
  const lesionStatus = document.getElementById("lesionStatus");
  const enfermoStatus = document.getElementById("enfermoStatus");

  // Configurar menú
  configurarMenu();

  // FORZAR pantalla de carga SIEMPRE
  mostrarPantallaCarga(true, 'Iniciando aplicación...');
  await new Promise(resolve => setTimeout(resolve, 800));

  try {
    // Esperar Firebase y cargar datos
    mostrarPantallaCarga(true, 'Conectando a Base de datos...');
    await waitForFirebase();
    await new Promise(resolve => setTimeout(resolve, 600));

    mostrarPantallaCarga(true, 'Cargando jugadores...');
    await new Promise(resolve => setTimeout(resolve, 500));
    jugadores = await loadJugadoresFS();

    mostrarPantallaCarga(true, 'Procesando datos...');
    await new Promise(resolve => setTimeout(resolve, 400));
    jugadores = ensureIds(jugadores);
    jugadores = normalizeCategorias(jugadores);

    mostrarPantallaCarga(true, 'Preparando interfaz...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Inicializar
    llenarFiltroCategorias(filtroCat, CATS);
    llenarFiltroEstados(filtroEstado, ESTADOS);
    renderJugadores(jugadores, contenedor, countEl);

    mostrarPantallaCarga(true, 'Finalizando carga...');
    await new Promise(resolve => setTimeout(resolve, 600));

    // Configurar eventos
    configurarEventos();

    // Ocultar pantalla de carga
    mostrarPantallaCarga(false);

  } catch (error) {
    console.error('Error cargando casa club:', error);
    mostrarPantallaCarga(false);
    alert('Error cargando datos de Firebase: ' + error.message);
  }

  /* -----------------------------
     Funciones locales para eventos
  ----------------------------- */
  function configurarEventos() {
    // Eventos filtros
    buscador.addEventListener("input", aplicarFiltros);
    filtroCat.addEventListener("change", aplicarFiltros);
    filtroEstado.addEventListener("change", aplicarFiltros);

    // Click en tarjeta
    contenedor.addEventListener("click", (e) => {
      const card = e.target.closest(".jugador-card");
      if (!card) return;
      const id = card.dataset.id;
      const jugador = jugadores.find(j => j.id === id);
      if (jugador) openJugadorModal(jugador);
    });

    // Eventos formularios
    if (formPermisos) {
      formPermisos.addEventListener("submit", async (e) => {
        e.preventDefault();
        await manejarFormularioEstado(e, "Permisos");
      });
    }

    if (formSancionados) {
      formSancionados.addEventListener("submit", async (e) => {
        e.preventDefault();
        await manejarFormularioEstado(e, "Sancionados");
      });
    }

    if (formLesionados) {
      formLesionados.addEventListener("submit", async (e) => {
        e.preventDefault();
        await manejarFormularioEstado(e, "Lesionados");
      });
    }

    if (formEnfermos) {
      formEnfermos.addEventListener("submit", async (e) => {
        e.preventDefault();
        await manejarFormularioEstado(e, "Enfermos");
      });
    }

    // Modal y tabs
    modal.addEventListener("click", (e) => {
      // Manejar cierre del modal
      if (e.target.dataset.close === "true" || e.target.closest("[data-close='true']")) {
        closeModal();
        return;
      }

      // Manejar botones de quitar estado
      if (e.target.classList.contains('btn-quitar-estado')) {
        const tipo = e.target.textContent.replace('Quitar ', '').trim();
        if (jugadorActual && tipo) {
          quitarEstadoClick(jugadorActual.id, tipo);
        }
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("show")) {
        closeModal();
      }
    });

    // Tabs principales
    tabBtns.forEach(btn => btn.addEventListener("click", () => setActiveTab(btn.dataset.tab)));

    // Tabs de estados
    estadoTabBtns.forEach(btn => btn.addEventListener("click", () => setActiveEstadoTab(btn.dataset.estado)));
  }

  function aplicarFiltros() {
    const texto = sanitize(buscador.value);
    const catSel = filtroCat.value;
    const estadoSel = filtroEstado.value;
    
    const filtrados = jugadores.filter(j => {
      const full = `${j.nombres || ""} ${j.apellidoPaterno || j.apellido_paterno || ""} ${j.apellidoMaterno || j.apellido_materno || ""}`;
      const matchNombre = sanitize(full).includes(texto);
      const matchCat = !catSel || j.categoria === catSel;
      
      let matchEstado = true;
      if (estadoSel) {
        // Se implementará cuando carguemos los estados desde Firebase
        matchEstado = true; // Por ahora todo pasa
      }
      
      return matchNombre && matchCat && matchEstado;
    });
    
    renderJugadores(filtrados, contenedor, countEl, jugadores.length);
  }

  async function openJugadorModal(j) {
    jugadorActual = j;
    const fullName = fullJugadorName(j);
    
    modalFoto.src = j.imagen || "https://via.placeholder.com/140";
    modalFoto.alt = fullName;
    modalTitulo.textContent = fullName || "Sin nombre";
    modalDias.textContent = calcDiasEnClub(j.fechaRegistro || j.fecha_registro) + " días";

    // Rellenar datos
    modalDatos.innerHTML = "";
    const fields = mapJugadorFields(j);
    fields.forEach(({label, value}) => {
      if (value === undefined || value === null || value === "") return;
      const div = document.createElement("div");
      div.className = "jugador-modal-dato";
      div.innerHTML = `<strong>${label}:</strong> ${escapeHtml(String(value))}`;
      modalDatos.appendChild(div);
    });

    // Configurar formularios
    setupFormularios(j.id);
    
    // Actualizar estados
    await actualizarEstados(j.id);

    // Tab inicial: datos
    setActiveTab("datos");
    setActiveEstadoTab("permisos");

    showModal();
  }

  function setupFormularios(jugadorId) {
    // IDs ocultos
    document.getElementById("permisoJugadorId").value = jugadorId;
    document.getElementById("sancionJugadorId").value = jugadorId;
    document.getElementById("lesionJugadorId").value = jugadorId;
    document.getElementById("enfermoJugadorId").value = jugadorId;

    // Limpiar formularios
    if (formPermisos) formPermisos.reset();
    if (formSancionados) formSancionados.reset();
    if (formLesionados) formLesionados.reset();
    if (formEnfermos) formEnfermos.reset();

    // Fechas por defecto
    const hoy = todayISO();
    const forms = [formPermisos, formSancionados, formLesionados, formEnfermos];
    forms.forEach(form => {
      if (form) {
        const fechaInputs = form.querySelectorAll('input[type="date"]');
        fechaInputs.forEach(input => {
          if (!input.value) input.value = hoy;
        });
      }
    });
  }

  async function manejarFormularioEstado(e, tipo) {
    mostrarPantallaCarga(true, `Registrando ${tipo.toLowerCase()}...`);
    
    const form = e.target;
    const fd = new FormData(form);
    const data = {};
    
    // Convertir FormData a objeto
    fd.forEach((value, key) => {
      data[key] = value;
    });
    
    data.fecha_registro = new Date().toISOString();

    // Validar fechas según el tipo
    let fechaInicio, fechaFin;
    if (tipo === "Permisos") {
      fechaInicio = data.fecha_salida;
      fechaFin = data.fecha_regreso;
    } else {
      fechaInicio = data.fecha_inicio;
      fechaFin = data.fecha_fin;
    }

    if (!validarFechas(fechaInicio, fechaFin)) {
      mostrarPantallaCarga(false);
      return;
    }

    try {
      await guardarEstadoFS(jugadorActual.id, tipo, data);
      form.reset();
      await actualizarEstados(jugadorActual.id);
      renderJugadores(jugadores, contenedor, countEl, jugadores.length);
      
      mostrarPantallaCarga(false);
      alert(`${tipo} registrado exitosamente ✅`);
    } catch (error) {
      mostrarPantallaCarga(false);
      alert(`Error al registrar ${tipo.toLowerCase()}: ` + error.message);
    }
  }

  async function quitarEstadoClick(jugadorId, tipo) {
    if (confirm(`¿Estás seguro de quitar el estado de ${tipo}?`)) {
      mostrarPantallaCarga(true, `Eliminando ${tipo.toLowerCase()}...`);
      
      try {
        await quitarEstadoFS(jugadorId, tipo);
        await actualizarEstados(jugadorId);
        renderJugadores(jugadores, contenedor, countEl, jugadores.length);
        
        mostrarPantallaCarga(false);
        alert(`Estado de ${tipo} eliminado ✅`);
      } catch (error) {
        mostrarPantallaCarga(false);
        alert(`Error al eliminar ${tipo.toLowerCase()}: ` + error.message);
      }
    }
  }

  function showModal() {
    modal.classList.add("show");
    modal.classList.remove("closing");
    requestAnimationFrame(() => modal.classList.add("open-anim"));
    modal.setAttribute("aria-hidden", "false");
    modal.querySelector(".jugador-modal-close").focus();
  }

  function closeModal() {
    modal.classList.add("closing");
    modal.classList.remove("open-anim");
    modal.setAttribute("aria-hidden", "true");
    setTimeout(() => modal.classList.remove("show", "closing"), 300);
  }

  function setActiveTab(tabName) {
    tabBtns.forEach(b => b.classList.toggle("active", b.dataset.tab === tabName));
    tabContents.forEach(c => c.classList.toggle("active", c.id === `tab-${tabName}`));
  }

  function setActiveEstadoTab(estadoName) {
    estadoTabBtns.forEach(b => b.classList.toggle("active", b.dataset.estado === estadoName));
    estadoContents.forEach(c => c.classList.toggle("active", c.id === `estado-${estadoName}`));
  }

  async function actualizarEstados(jugadorId) {
    await actualizarEstadoSection(jugadorId, "Permisos", permisoStatus);
    await actualizarEstadoSection(jugadorId, "Sancionados", sancionStatus);
    await actualizarEstadoSection(jugadorId, "Lesionados", lesionStatus);
    await actualizarEstadoSection(jugadorId, "Enfermos", enfermoStatus);
  }

  async function actualizarEstadoSection(jugadorId, tipo, statusDiv) {
    const estado = await getEstadoJugadorFS(jugadorId, tipo);
    
    if (!estado) {
      statusDiv.innerHTML = `
        <div class="estado-status sin-estado">
          <p>No hay ${tipo.toLowerCase()} registrado</p>
        </div>
      `;
      return;
    }

    const fechaActual = new Date();
    const fechaFin = new Date(estado.fecha_fin || estado.fecha_regreso);
    const esActivo = fechaFin >= fechaActual;

    statusDiv.innerHTML = `
      <div class="estado-status ${esActivo ? 'activo' : 'inactivo'}">
        <h5>${tipo} ${esActivo ? 'Activo' : 'Finalizado'}</h5>
        ${renderEstadoInfo(tipo, estado)}
        <button type="button" class="btn-quitar-estado" data-jugador="${jugadorId}" data-tipo="${tipo}">
          Quitar ${tipo}
        </button>
      </div>
    `;
  }

  function renderEstadoInfo(tipo, estado) {
    switch(tipo) {
      case "Permisos":
        return `
          <div class="estado-info">
            <div><strong>Otorgado por:</strong> ${escapeHtml(estado.quien_otorgo)}</div>
            <div><strong>Salida:</strong> ${estado.fecha_salida}</div>
            <div><strong>Regreso:</strong> ${estado.fecha_regreso}</div>
            <div style="grid-column: 1/-1;"><strong>Motivo:</strong> ${escapeHtml(estado.motivo)}</div>
          </div>
        `;
      case "Sancionados":
        return `
          <div class="estado-info">
            <div><strong>Sanción:</strong> ${escapeHtml(estado.sancion)}</div>
            <div><strong>Sancionado por:</strong> ${escapeHtml(estado.quien_sanciono)}</div>
            <div><strong>Inicio:</strong> ${estado.fecha_inicio}</div>
            <div><strong>Fin:</strong> ${estado.fecha_fin}</div>
            <div style="grid-column: 1/-1;"><strong>Motivo:</strong> ${escapeHtml(estado.motivo)}</div>
          </div>
        `;
      case "Lesionados":
        return `
          <div class="estado-info">
            <div><strong>Lesión:</strong> ${escapeHtml(estado.lesion)}</div>
            <div><strong>Desde:</strong> ${estado.fecha_inicio}</div>
            <div><strong>Hasta:</strong> ${estado.fecha_fin}</div>
            <div style="grid-column: 1/-1;"><strong>Comentarios:</strong> ${escapeHtml(estado.comentarios)}</div>
          </div>
        `;
      case "Enfermos":
        return `
          <div class="estado-info">
            <div><strong>Enfermedad:</strong> ${escapeHtml(estado.enfermedad)}</div>
            <div><strong>Tratamiento:</strong> ${escapeHtml(estado.tratamiento)}</div>
            <div><strong>Desde:</strong> ${estado.fecha_inicio}</div>
            <div><strong>Hasta:</strong> ${estado.fecha_fin}</div>
            <div style="grid-column: 1/-1;"><strong>Comentarios:</strong> ${escapeHtml(estado.comentarios)}</div>
          </div>
        `;
      default:
        return "";
    }
  }

  function validarFechas(fechaInicio, fechaFin) {
    const inicio = new Date(fechaInicio);
    const fin = new Date(fechaFin);
    
    if (fin <= inicio) {
      alert("La fecha de fin debe ser posterior a la fecha de inicio");
      return false;
    }
    return true;
  }
});

/* =========================================================
   FUNCIONES DE FIREBASE
========================================================= */

// Esperar a que Firebase esté listo
function waitForFirebase() {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const maxAttempts = 50;
    
    const checkFirebase = () => {
      if (window.firebaseDB && window.firebaseCollection && window.firebaseGetDocs) {
        resolve();
      } else {
        attempts++;
        if (attempts >= maxAttempts) {
          reject(new Error('Firebase no se pudo inicializar'));
        } else {
          setTimeout(checkFirebase, 100);
        }
      }
    };
    
    checkFirebase();
  });
}

// Mostrar/ocultar pantalla de carga
function mostrarPantallaCarga(mostrar, texto = 'Cargando...') {
  const loadingScreen = document.getElementById('loadingScreen');
  const loadingText = document.querySelector('.loading-text');
  
  if (!loadingScreen) return;
  
  if (mostrar) {
    if (loadingText) loadingText.textContent = texto;
    loadingScreen.style.display = 'flex';
    document.body.style.overflow = 'hidden';
  } else {
    loadingScreen.style.display = 'none';
    document.body.style.overflow = '';
  }
}

// Cargar jugadores de Firebase
async function loadJugadoresFS() {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "jugadores")
    );
    
    const jugadores = [];
    querySnapshot.forEach((doc) => {
      jugadores.push({
        firebaseId: doc.id,
        ...doc.data()
      });
    });
    
    return jugadores;
  } catch (error) {
    console.log('No se encontraron jugadores en Firebase');
    return [];
  }
}

// Guardar estado en Firebase
async function guardarEstadoFS(jugadorId, tipo, data) {
  try {
    const estadoLimpio = limpiarDatosParaFirebase(data);
    
    await window.firebaseSetDoc(
      window.firebaseDoc(window.firebaseDB, "casaclub_estados", `${jugadorId}_${tipo}`),
      {
        jugador_id: jugadorId,
        tipo: tipo,
        estado: estadoLimpio,
        fecha_creacion: new Date().toISOString(),
        timestamp: Date.now()
      }
    );
    
    return true;
  } catch (error) {
    console.error('Error guardando estado:', error);
    throw error;
  }
}

// Obtener estado específico de un jugador desde Firebase
async function getEstadoJugadorFS(jugadorId, tipo) {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "casaclub_estados")
    );
    
    let estado = null;
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.jugador_id === jugadorId && data.tipo === tipo && data.estado) {
        estado = data.estado;
      }
    });
    
    return estado;
  } catch (error) {
    console.log(`No se encontró estado ${tipo} para jugador ${jugadorId}`);
    return null;
  }
}

// Obtener todos los estados de un jugador desde Firebase
async function getEstadosJugadorFS(jugadorId) {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "casaclub_estados")
    );
    
    const estados = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.jugador_id === jugadorId && data.tipo) {
        estados.push(data.tipo);
      }
    });
    
    return estados;
  } catch (error) {
    console.log(`No se encontraron estados para jugador ${jugadorId}`);
    return [];
  }
}

// Eliminar estado de Firebase
async function quitarEstadoFS(jugadorId, tipo) {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "casaclub_estados")
    );
    
    querySnapshot.forEach(async (doc) => {
      const data = doc.data();
      if (data.jugador_id === jugadorId && data.tipo === tipo) {
        await window.firebaseDeleteDoc(
          window.firebaseDoc(window.firebaseDB, "casaclub_estados", doc.id)
        );
      }
    });
    
    return true;
  } catch (error) {
    console.error('Error eliminando estado:', error);
    throw error;
  }
}

/* =========================================================
   CONFIGURACIÓN DE EVENTOS
========================================================= */

function configurarMenu() {
  const menuBtn = document.getElementById("menuToggle");
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("overlay");

  if (menuBtn && sidebar && overlay) {
    const newMenuBtn = menuBtn.cloneNode(true);
    menuBtn.parentNode.replaceChild(newMenuBtn, menuBtn);
    
    const newOverlay = overlay.cloneNode(true);
    overlay.parentNode.replaceChild(newOverlay, overlay);

    newMenuBtn.addEventListener("click", function(e) {
      e.preventDefault();
      e.stopPropagation();
      const isOpen = sidebar.classList.toggle("show");
      newOverlay.classList.toggle("active", isOpen);
    });

    newOverlay.addEventListener("click", function(e) {
      e.preventDefault();
      sidebar.classList.remove("show");
      newOverlay.classList.remove("active");
    });
  }
}

/* =========================================================
   FUNCIONES AUXILIARES
========================================================= */

function fullJugadorName(j) {
  return [j.nombres, j.apellidoPaterno || j.apellido_paterno, j.apellidoMaterno || j.apellido_materno]
    .filter(Boolean)
    .join(" ");
}

function genId() {
  return "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function sanitize(str = "") {
  return str
    .toString()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function llenarFiltroCategorias(selectEl, cats) {
  if (!selectEl) return;
  selectEl.innerHTML = "";
  const optAll = document.createElement("option");
  optAll.value = "";
  optAll.textContent = "Todas las categorías";
  selectEl.appendChild(optAll);
  cats.forEach((c) => {
    const o = document.createElement("option");
    o.value = c;
    o.textContent = c;
    selectEl.appendChild(o);
  });
}

function llenarFiltroEstados(selectEl, estados) {
  if (!selectEl) return;
  selectEl.innerHTML = "";
  estados.forEach(estado => {
    const option = document.createElement("option");
    option.value = estado.value;
    option.textContent = estado.label;
    selectEl.appendChild(option);
  });
}

function renderJugadores(lista, contenedor, countEl, total = null) {
  if (!contenedor) return;
  contenedor.innerHTML = "";
  
  if (lista.length === 0) {
    contenedor.innerHTML = "<p>No hay jugadores que coincidan.</p>";
  } else {
    lista.forEach((jugador) => {
      const fullName = fullJugadorName(jugador);
      const card = document.createElement("div");
      card.className = "jugador-card";
      card.dataset.id = jugador.id;
      
      // Badge placeholder que se actualizará asincrónicamente
      const estadoBadge = '<div class="estado-badge">⏳</div>';
      
      card.innerHTML = `
        <img src="${jugador.imagen || "https://via.placeholder.com/96"}" alt="${escapeHtml(fullName)}">
        <h4>${escapeHtml(fullName)}</h4>
        ${estadoBadge}
      `;
      contenedor.appendChild(card);
      
      // Actualizar badge de forma asíncrona
      actualizarBadgeEstado(jugador.id, card);
    });
  }
  
  if (countEl) {
    const totalPlayers = total ?? lista.length;
    countEl.textContent = `Mostrando ${lista.length} de ${totalPlayers}.`;
  }
}

async function actualizarBadgeEstado(jugadorId, card) {
  try {
    const estados = await getEstadosJugadorFS(jugadorId);
    const badge = card.querySelector('.estado-badge');
    if (badge) {
      if (!estados || estados.length === 0) {
        badge.textContent = '⚪';
        badge.className = 'estado-badge';
      } else if (estados.length === 1) {
        const emoji = EMOJIS_ESTADO[estados[0]] || "❓";
        badge.textContent = emoji;
        badge.className = 'estado-badge';
      } else {
        badge.textContent = '🔄';
        badge.className = 'estado-badge multiple';
      }
    }
  } catch (error) {
    console.error('Error cargando badge de estado:', error);
    const badge = card.querySelector('.estado-badge');
    if (badge) {
      badge.textContent = '⚪';
      badge.className = 'estado-badge';
    }
  }
}

function mapJugadorFields(j) {
  return [
    { label: "Fecha de registro", value: j.fechaRegistro || j.fecha_registro },
    { label: "Apellido Paterno", value: j.apellidoPaterno || j.apellido_paterno },
    { label: "Apellido Materno", value: j.apellidoMaterno || j.apellido_materno },
    { label: "Nombres", value: j.nombres },
    { label: "Lugar de nacimiento", value: j.lugarNacimiento || j.lugar_nacimiento },
    { label: "Fecha de nacimiento", value: j.fechaNacimiento || j.fecha_nacimiento },
    { label: "Edad (años)", value: j.edadAnos || j.edad_anios },
    { label: "Edad (meses)", value: j.edadMeses || j.edad_meses },
    { label: "Dirección de origen", value: j.direccionOrigen || j.direccion_origen },
    { label: "Dirección Tutor", value: j.direccionTutor || j.direccion_tutor },
    { label: "Posición", value: j.posicion },
    { label: "Lesiones", value: j.lesiones },
    { label: "Tipo de sangre", value: j.sangre },
    { label: "Certificado / Seguro", value: j.certificado },
    { label: "Celular", value: j.celularJugador || j.celular_jugador },
    { label: "Alergias", value: j.alergias },
    { label: "Enfermedad crónica", value: j.cronica },
    { label: "Última fecha de pago", value: j.fechaPago || j.fecha_pago },
    { label: "Categoría", value: j.categoria },
    { label: "Tutor Ap. Paterno", value: j.papaApellidoPaterno || j.papa_apellido_paterno },
    { label: "Tutor Ap. Materno", value: j.papaApellidoMaterno || j.papa_apellido_materno },
    { label: "Tutor Nombre(s)", value: j.papaNombres || j.papa_nombres },
    { label: "Tutor Dirección", value: j.papaDireccion || j.papa_direccion },
    { label: "Tutor Tel. Casa", value: j.papaTelCasa || j.papa_tel_casa },
    { label: "Tutor Tel. Celular", value: j.papaTelCel || j.papa_tel_cel },
  ];
}

function calcDiasEnClub(fechaStr) {
  if (!fechaStr) return "—";
  const f = new Date(fechaStr);
  if (isNaN(f)) return "—";
  return Math.max(0, Math.floor((new Date() - f) / 86400000));
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function escapeHtml(str = "") {
  return str
    .toString()
    .replace(/[&<>"']/g, (s) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[s]));
}

function ensureIds(arr) {
  return arr.map(j => {
    if (!j.id) { j.id = genId(); }
    return j;
  });
}

function normalizeCategorias(arr) {
  return arr.map(j => {
    if (j.categoria === "Milenarios Teotihuacán") {
      j.categoria = "Soles Teotihuacán";
    }
    return j;
  });
}

function limpiarDatosParaFirebase(objeto) {
  const objetoLimpio = {};
  
  for (const [clave, valor] of Object.entries(objeto)) {
    if (valor === null || valor === undefined) continue;
    
    if (valor === '') {
      objetoLimpio[clave] = valor;
      continue;
    }
    
    if (typeof valor === 'object' && !Array.isArray(valor)) {
      const objetoAnidado = {};
      for (const [subClave, subValor] of Object.entries(valor)) {
        if (subValor !== null && subValor !== undefined) {
          if (typeof subValor === 'string' || typeof subValor === 'number' || typeof subValor === 'boolean') {
            objetoAnidado[subClave] = subValor;
          }
        }
      }
      if (Object.keys(objetoAnidado).length > 0) {
        objetoLimpio[clave] = objetoAnidado;
      }
    } else {
      objetoLimpio[clave] = valor;
    }
  }
  
  return objetoLimpio;
}