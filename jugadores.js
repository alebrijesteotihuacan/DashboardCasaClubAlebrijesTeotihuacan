// Variables globales
let jugadores = [];
let contenedor, buscador, filtroCat, countEl;
let modal, modalFoto, modalTitulo, modalDatos, modalArchivero, modalDias;
let formPago, pagoJugadorId, pagoFecha, pagosLista;
let tabBtns, tabContents, btnDarBaja;
let conceptoSelect = null;
let conceptoCustomInp = null;

const CONCEPTOS_PAGO = ["Registro", "Mensualidad", "Uniformes", "Otro"];
const CATS = ["Sub-14", "Sub-16", "Sub-18", "Alebrijes Teotihuacán", "Soles Teotihuacán"];

document.addEventListener("DOMContentLoaded", async () => {
  /* -----------------------------
     DOM refs
  ----------------------------- */
  contenedor = document.getElementById("jugadoresGrid");
  buscador = document.getElementById("buscadorJugadores");
  filtroCat = document.getElementById("filtroCategoria");
  countEl = document.getElementById("jugadoresCount");

  // Modal
  modal = document.getElementById("jugadorModal");
  modalFoto = document.getElementById("jugadorModalFoto");
  modalTitulo = document.getElementById("jugadorModalTitulo");
  modalDatos = document.getElementById("jugadorModalDatos");
  modalArchivero = document.getElementById("jugadorModalArchivero");
  modalDias = document.getElementById("diasEnClub");

  // Pagos
  formPago = document.getElementById("formRegistrarPago");
  pagoJugadorId = document.getElementById("pagoJugadorId");
  pagoFecha = document.getElementById("pagoFecha");
  pagosLista = document.getElementById("jugadorPagosLista");

  // Tabs
  tabBtns = document.querySelectorAll(".tab-btn");
  tabContents = document.querySelectorAll(".jugador-tab-content");
  btnDarBaja = document.getElementById("btnDarBaja");

  // Configurar menú
  configurarMenu();

  // FORZAR pantalla de carga SIEMPRE
  mostrarPantallaCarga(true, 'Iniciando aplicación...');
  await new Promise(resolve => setTimeout(resolve, 800));

  try {
    // Esperar Firebase y cargar datos
    mostrarPantallaCarga(true, 'Conectando a la Base de datos...');
    await waitForFirebase();
    await new Promise(resolve => setTimeout(resolve, 600));

    mostrarPantallaCarga(true, 'Cargando jugadores...');
    await new Promise(resolve => setTimeout(resolve, 500));
    jugadores = await loadJugadoresFS();

    mostrarPantallaCarga(true, 'Procesando datos...');
    await new Promise(resolve => setTimeout(resolve, 400));
    jugadores = ensureIds(jugadores);

    mostrarPantallaCarga(true, 'Preparando interfaz...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Inicializar filtros + render
    llenarFiltroCategorias(filtroCat, CATS);
    renderJugadores(jugadores, contenedor, countEl);

    mostrarPantallaCarga(true, 'Finalizando carga...');
    await new Promise(resolve => setTimeout(resolve, 600));

    // Configurar eventos
    configurarEventos();

    // Ocultar pantalla de carga
    mostrarPantallaCarga(false);

  } catch (error) {
    console.error('Error cargando jugadores:', error);
    mostrarPantallaCarga(false);
    alert('Error cargando datos de Firebase: ' + error.message);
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

// Cargar pagos de jugador de Firebase
async function loadPagosJugadorFS(jugadorId) {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, `pagos_jugador_${jugadorId}`)
    );
    
    const pagos = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.pagos && Array.isArray(data.pagos)) {
        pagos.push(...data.pagos);
      }
    });
    
    return pagos;
  } catch (error) {
    console.log(`No se encontraron pagos para jugador ${jugadorId}`);
    return [];
  }
}

// Guardar pago en Firebase
async function savePagoJugadorFS(jugadorId, nuevoPago) {
  try {
    const pagosExistentes = await loadPagosJugadorFS(jugadorId);
    pagosExistentes.push(nuevoPago);
    
    const pagoData = {
      jugador_id: jugadorId,
      pagos: pagosExistentes,
      fecha_actualizacion: new Date().toISOString(),
      timestamp: Date.now()
    };
    
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, `pagos_jugador_${jugadorId}`),
      pagoData
    );
    
    return true;
  } catch (error) {
    console.error('Error guardando pago:', error);
    return false;
  }
}

// Mover jugador a bajas en Firebase
async function moverJugadorABajasFS(jugadorId) {
  try {
    mostrarPantallaCarga(true, 'Moviendo jugador a bajas...');
    
    const jugador = jugadores.find(j => j.id === jugadorId);
    if (!jugador) {
      mostrarPantallaCarga(false);
      return false;
    }
    
    // Agregar fecha de baja
    jugador.baja_fecha = todayISO();
    jugador.fecha_baja_firebase = new Date().toISOString();
    
    // Guardar en bajas
    const bajaLimpia = limpiarDatosParaFirebase(jugador);
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, "bajas"),
      bajaLimpia
    );
    
    // Eliminar de jugadores activos
    if (jugador.firebaseId) {
      await window.firebaseDeleteDoc(
        window.firebaseDoc(window.firebaseDB, "jugadores", jugador.firebaseId)
      );
    }
    
    // Actualizar array local
    jugadores = jugadores.filter(j => j.id !== jugadorId);
    
    mostrarPantallaCarga(false);
    return true;
  } catch (error) {
    console.error('Error moviendo jugador a bajas:', error);
    mostrarPantallaCarga(false);
    return false;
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

function configurarEventos() {
  // Eventos de búsqueda / filtro
  buscador.addEventListener("input", aplicarFiltros);
  filtroCat.addEventListener("change", aplicarFiltros);

  // Click en tarjeta -> abrir modal
  contenedor.addEventListener("click", (e) => {
    const card = e.target.closest(".jugador-card");
    if (!card) return;
    const id = card.dataset.id;
    const jugador = jugadores.find(j => j.id === id);
    if (jugador) openJugadorModal(jugador);
  });

  // Modal events
  modal.addEventListener("click", (e) => {
    if (e.target.dataset.close === "true" || e.target.closest("[data-close='true']")) {
      closeModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal.classList.contains("show")) {
      closeModal();
    }
  });

  // Tabs
  tabBtns.forEach(btn => btn.addEventListener("click", () => setActiveTab(btn.dataset.tab)));

  // Campo Concepto (select + Otro)
  if (formPago) {
    const conceptoField = formPago.querySelector("select[name='concepto']");
    if (conceptoField) {
      conceptoSelect = conceptoField;
      conceptoCustomInp = document.createElement("input");
      conceptoCustomInp.type = "text";
      conceptoCustomInp.placeholder = "Especificar concepto...";
      conceptoCustomInp.className = "pago-concepto-custom";
      conceptoCustomInp.style.display = "none";
      conceptoField.parentNode.appendChild(conceptoCustomInp);

      conceptoSelect.addEventListener("change", () => {
        conceptoCustomInp.style.display = (conceptoSelect.value === "Otro") ? "" : "none";
        if (conceptoSelect.value !== "Otro") conceptoCustomInp.value = "";
      });
    }

    // Registrar pago
    formPago.addEventListener("submit", async (e) => {
      e.preventDefault();
      
      mostrarPantallaCarga(true, 'Registrando pago...');
      
      const fd = new FormData(formPago);
      const jugadorId = pagoJugadorId.value;
      const concepto = (fd.get("concepto") === "Otro" && conceptoCustomInp?.value)
        ? conceptoCustomInp.value.trim()
        : fd.get("concepto");
      const monto = parseFloat(fd.get("monto") || "0");
      const fecha = fd.get("fecha") || todayISO();

      if (!concepto || monto <= 0) {
        mostrarPantallaCarga(false);
        alert("Completa todos los campos de pago correctamente.");
        return;
      }

      const nuevoPago = { fecha, concepto, monto };
      
      try {
        const exito = await savePagoJugadorFS(jugadorId, nuevoPago);
        
        if (exito) {
          formPago.reset();
          pagoJugadorId.value = jugadorId;
          pagoFecha.value = todayISO();
          await renderPagos(jugadorId);
          mostrarPantallaCarga(false);
          alert("Pago registrado con éxito");
        } else {
          mostrarPantallaCarga(false);
          alert("Error al registrar el pago");
        }
      } catch (error) {
        mostrarPantallaCarga(false);
        alert("Error: " + error.message);
      }
    });
  }
}

/* =========================================================
   FUNCIONES DE INTERFAZ
========================================================= */

function aplicarFiltros() {
  const texto = sanitize(buscador.value);
  const catSel = filtroCat.value;
  const filtrados = jugadores.filter(j => {
    const full = `${j.nombres || ""} ${j.apellido_paterno || ""} ${j.apellido_materno || ""}`;
    const matchNombre = sanitize(full).includes(texto);
    const matchCat = !catSel || j.categoria === catSel;
    return matchNombre && matchCat;
  });
  renderJugadores(filtrados, contenedor, countEl, jugadores.length);
}

async function openJugadorModal(j) {
  const fullName = fullJugadorName(j);
  modalFoto.src = j.imagen || "https://via.placeholder.com/140";
  modalFoto.alt = fullName;
  modalTitulo.textContent = fullName || "Sin nombre";

  // Días en club
  modalDias.textContent = calcDiasEnClub(j.fecha_registro) + " días";

  // Rellenar Datos
  modalDatos.innerHTML = "";
  const fields = mapJugadorFields(j);
  fields.forEach(({label, value}) => {
    if (value === undefined || value === null || value === "") return;
    const div = document.createElement("div");
    div.className = "jugador-modal-dato";
    div.innerHTML = `<strong>${label}:</strong> ${escapeHtml(String(value))}`;
    modalDatos.appendChild(div);
  });

  // Archivero
  renderArchivero(j, fullName);

  // Pagos
  pagoJugadorId.value = j.id;
  pagoFecha.value = todayISO();
  await renderPagos(j.id);

  // Botón de Dar Baja
  if (btnDarBaja) {
    btnDarBaja.onclick = () => darDeBajaJugador(j.id);
  }

  // Tab inicial: datos
  setActiveTab("datos");
  showModal();
}

async function darDeBajaJugador(jugadorId) {
  const jugador = jugadores.find(j => j.id === jugadorId);
  if (!jugador) return;

  const confirmar = confirm(`¿Estás seguro de dar de baja a ${fullJugadorName(jugador)}?`);
  if (!confirmar) return;

  const exito = await moverJugadorABajasFS(jugadorId);
  
  if (exito) {
    alert(`${fullJugadorName(jugador)} ha sido movido a la sección de Bajas.`);
    renderJugadores(jugadores, contenedor, countEl);
    closeModal();
  } else {
    alert("Error al dar de baja al jugador.");
  }
}

function renderArchivero(jugador, fullName) {
  modalArchivero.innerHTML = "";
  const archivos = normalizeArchivero(jugador.archivero);
  if (!archivos.length) {
    modalArchivero.innerHTML = "<p>No hay archivos cargados.</p>";
    return;
  }
  const list = document.createElement("div");
  list.className = "archivero-list";

  archivos.forEach((file, idx) => {
    const row = document.createElement("div");
    row.className = "archivero-item";

    const label = document.createElement("span");
    label.textContent = file.name || `Archivo ${idx+1}`;

    const btnVer = document.createElement("button");
    btnVer.type = "button";
    btnVer.textContent = "Ver";
    btnVer.className = "archivero-btn ver";
    btnVer.addEventListener("click", () => window.open(file.url, "_blank", "noopener"));

    const btnDesc = document.createElement("a");
    btnDesc.textContent = "Descargar";
    btnDesc.className = "archivero-btn descargar";
    btnDesc.href = file.url;
    btnDesc.download = (slugify(fullName || "jugador") + "_" + (file.name || "archivo")).replace(/\s+/g,"_");

    row.appendChild(label);
    row.appendChild(btnVer);
    row.appendChild(btnDesc);
    list.appendChild(row);
  });

  modalArchivero.appendChild(list);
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

async function renderPagos(jugadorId) {
  let pagos = await loadPagosJugadorFS(jugadorId);
  pagosLista.innerHTML = "";

  if (pagos.length === 0) {
    pagosLista.innerHTML = `<tr><td colspan="3" class="no-pagos">No hay pagos registrados.</td></tr>`;
    return;
  }

  pagos.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));

  pagos.forEach((pago) => {
    const row = document.createElement("tr");
    row.innerHTML = `
      <td>${escapeHtml(pago.fecha)}</td>
      <td>${escapeHtml(pago.concepto)}</td>
      <td>${formatCurrency(pago.monto)}</td>
    `;
    pagosLista.appendChild(row);
  });
}

/* =========================================================
   FUNCIONES DE RENDER Y UTILIDADES
========================================================= */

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
      card.innerHTML = `
        <img src="${jugador.imagen || "https://via.placeholder.com/96"}" alt="${escapeHtml(fullName)}">
        <h4>${escapeHtml(fullName)}</h4>
      `;
      contenedor.appendChild(card);
    });
  }
  if (countEl) {
    const totalPlayers = total ?? lista.length;
    countEl.textContent = `Mostrando ${lista.length} de ${totalPlayers}.`;
  }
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

/* =========================================================
   FUNCIONES AUXILIARES
========================================================= */

function fullJugadorName(j) {
  return [j.nombres, j.apellido_paterno, j.apellido_materno]
    .filter(Boolean)
    .join(" ");
}

function normalizeArchivero(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw.map(normalizeSingleFile).filter(Boolean);
  if (typeof raw === "object" && raw.url) return [normalizeSingleFile(raw)];
  if (typeof raw === "string")
    return [normalizeSingleFile({ name: guessFileNameFromUrl(raw), url: raw })];
  return [];
}

function normalizeSingleFile(obj) {
  if (!obj) return null;
  let url = obj.url || obj.data || obj.src || obj;
  if (!url || typeof url !== "string") return null;
  let name = obj.name || guessFileNameFromUrl(url) || "archivo";
  return { name, url };
}

function guessFileNameFromUrl(u) {
  if (!u) return "";
  if (u.startsWith("data:")) {
    const m = u.match(/^data:([^;]+)/);
    const ext = mimeToExt(m ? m[1] : "");
    return `archivo.${ext || "dat"}`;
  }
  try {
    const parts = u.split("/");
    return parts[parts.length - 1] || "archivo";
  } catch {
    return "archivo";
  }
}

function mimeToExt(mime) {
  if (!mime) return "";
  if (mime.includes("pdf")) return "pdf";
  if (mime.includes("image/jpeg")) return "jpg";
  if (mime.includes("image/png")) return "png";
  if (mime.includes("image/")) return "img";
  return "";
}

function mapJugadorFields(j) {
  return [
    { label: "Fecha de registro", value: j.fecha_registro },
    { label: "Apellido Paterno", value: j.apellido_paterno },
    { label: "Apellido Materno", value: j.apellido_materno },
    { label: "Nombres", value: j.nombres },
    { label: "Lugar de nacimiento", value: j.lugar_nacimiento },
    { label: "Fecha de nacimiento", value: j.fecha_nacimiento },
    { label: "Edad (años)", value: j.edad_anios },
    { label: "Edad (meses)", value: j.edad_meses },
    { label: "Dirección de origen", value: j.direccion_origen },
    { label: "Dirección Tutor", value: j.direccion_tutor },
    { label: "Posición", value: j.posicion },
    { label: "Lesiones", value: j.lesiones },
    { label: "Tipo de sangre", value: j.sangre },
    { label: "Certificado / Seguro", value: j.certificado },
    { label: "Celular", value: j.celular_jugador },
    { label: "Alergias", value: j.alergias },
    { label: "Enfermedad crónica", value: j.cronica },
    { label: "Última fecha de pago", value: j.fecha_pago },
    { label: "Categoría", value: j.categoria },
    { label: "Tutor Ap. Paterno", value: j.papa_apellido_paterno },
    { label: "Tutor Ap. Materno", value: j.papa_apellido_materno },
    { label: "Tutor Nombre(s)", value: j.papa_nombres },
    { label: "Tutor Dirección", value: j.papa_direccion },
    { label: "Tutor Tel. Casa", value: j.papa_tel_casa },
    { label: "Tutor Tel. Celular", value: j.papa_tel_cel }
  ];
}

function calcDiasEnClub(fechaStr) {
  if (!fechaStr) return "—";
  const f = new Date(fechaStr);
  if (isNaN(f)) return "—";
  return Math.max(0, Math.floor((new Date() - f) / 86400000));
}

function formatCurrency(num) {
  if (isNaN(num)) return "$0.00";
  return "$" + Number(num).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
  });
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(
    d.getDate()
  ).padStart(2, "0")}`;
}

function slugify(str = "") {
  return (
    str
      .normalize("NFD")
      .replace(/\p{Diacritic}/gu, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-+|-+$/g, "") || "archivo"
  );
}

function escapeHtml(str = "") {
  return str
    .toString()
    .replace(/[&<>"']/g, (s) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[s]));
}

function sanitize(str = "") {
  return str
    .toString()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function ensureIds(arr) {
  return arr.map(j => {
    if (!j.id) { j.id = genId(); }
    return j;
  });
}

function genId() {
  return "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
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