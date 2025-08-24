// Variables globales
let bajas = [];
let jugadoresActivos = [];
let CATS = [];
let pendingDeleteId = null;

// Elementos DOM
let gridEl, countEl, buscadorEl, filtroCatEl;
let delModal, delInput, delBtn;

document.addEventListener("DOMContentLoaded", async () => {
  /* ---------- DOM ---------- */
  gridEl = document.getElementById("bajasGrid");
  countEl = document.getElementById("bajasCount");
  buscadorEl = document.getElementById("buscadorBajas");
  filtroCatEl = document.getElementById("filtroCategoriaBajas");

  // Delete modal
  delModal = document.getElementById("bajaDeleteModal");
  delInput = document.getElementById("bajaDelConfirmInput");
  delBtn = document.getElementById("bajaDelConfirmBtn");

  // Configurar menú
  configurarMenu();

  // FORZAR pantalla de carga SIEMPRE
  mostrarPantallaCarga(true, 'Iniciando aplicación...');
  await new Promise(resolve => setTimeout(resolve, 800));

  try {
    // Esperar Firebase y cargar datos
    mostrarPantallaCarga(true, 'Conectando a Base de Datos...');
    await waitForFirebase();
    await new Promise(resolve => setTimeout(resolve, 600));
    
    mostrarPantallaCarga(true, 'Cargando jugadores dados de baja...');
    await new Promise(resolve => setTimeout(resolve, 500));
    bajas = ensureIds(await loadBajasFS());
    
    mostrarPantallaCarga(true, 'Cargando jugadores activos...');
    await new Promise(resolve => setTimeout(resolve, 500));
    jugadoresActivos = ensureIds(await loadJugadoresFS());
    
    mostrarPantallaCarga(true, 'Preparando interfaz...');
    await new Promise(resolve => setTimeout(resolve, 400));
    CATS = buildCategoryList(bajas);

    // Render filtro
    llenarFiltroCategorias(filtroCatEl, CATS);

    mostrarPantallaCarga(true, 'Finalizando carga...');
    await new Promise(resolve => setTimeout(resolve, 600));

    // Primera carga
    renderBajas(bajas, gridEl, countEl);

    // Ocultar pantalla de carga
    mostrarPantallaCarga(false);

  } catch (error) {
    console.error('Error cargando datos:', error);
    mostrarPantallaCarga(false);
    alert('Error cargando datos de Firebase: ' + error.message);
  }

  /* ---------- Eventos búsqueda / filtro ---------- */
  buscadorEl.addEventListener("input", aplicarFiltros);
  filtroCatEl.addEventListener("change", aplicarFiltros);

  /* ---------- Delegación: acciones en tarjetas ---------- */
  gridEl.addEventListener("click", (e) => {
    const card = e.target.closest(".baja-card");
    if (!card) return;
    const id = card.dataset.id;

    if (e.target.classList.contains("btn-restaurar")) {
      restaurarJugador(id);
    } else if (e.target.classList.contains("btn-eliminar")) {
      abrirDeleteModal(id);
    }
  });

  /* ---------- Modal eliminar definitivo ---------- */
  // Habilitar botón cuando se escribe BORRAR
  delInput.addEventListener("input", () => {
    delBtn.disabled = (delInput.value.trim().toUpperCase() !== "BORRAR");
  });

  // Confirm
  delBtn.addEventListener("click", () => {
    if (pendingDeleteId && delInput.value.trim().toUpperCase() === "BORRAR") {
      eliminarDefinitivo(pendingDeleteId);
      cerrarDeleteModal();
    }
  });

  // Cerrar modal
  delModal.addEventListener("click", (e) => {
    if (
      e.target.dataset.close === "true" ||
      e.target.classList.contains("baja-del-backdrop") ||
      e.target.classList.contains("baja-del-close")
    ) {
      cerrarDeleteModal();
    }
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && delModal.classList.contains("show")) {
      cerrarDeleteModal();
    }
  });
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

// Cargar bajas de Firebase
async function loadBajasFS() {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "bajas")
    );
    
    const bajas = [];
    querySnapshot.forEach((doc) => {
      bajas.push({
        firebaseId: doc.id, // ID de Firebase
        ...doc.data()
      });
    });
    
    return bajas;
  } catch (error) {
    console.log('No se encontraron bajas en Firebase');
    return [];
  }
}

// Cargar jugadores activos de Firebase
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

// Guardar baja en Firebase
async function saveBajaFS(jugadorBaja) {
  try {
    const bajaLimpia = limpiarDatosParaFirebase(jugadorBaja);
    
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, "bajas"),
      bajaLimpia
    );
    
    return true;
  } catch (error) {
    console.error('Error guardando baja en Firebase:', error);
    return false;
  }
}

// Eliminar de Firebase por ID
async function deleteFromFirebaseFS(collection, firebaseId) {
  try {
    if (window.firebaseDeleteDoc && window.firebaseDoc) {
      await window.firebaseDeleteDoc(
        window.firebaseDoc(window.firebaseDB, collection, firebaseId)
      );
    }
    return true;
  } catch (error) {
    console.error(`Error eliminando de ${collection}:`, error);
    return false;
  }
}

// Guardar jugador en Firebase
async function saveJugadorFS(jugador) {
  try {
    const jugadorLimpio = limpiarDatosParaFirebase(jugador);
    
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, "jugadores"),
      jugadorLimpio
    );
    
    return true;
  } catch (error) {
    console.error('Error guardando jugador en Firebase:', error);
    return false;
  }
}

/* =========================================================
   FUNCIONES DE INTERFAZ
========================================================= */

// Configurar menú lateral (CORREGIDO)
function configurarMenu() {
  console.log('Configurando menú lateral...');
  
  const menuBtn = document.getElementById("menuToggle");
  const sidebar = document.getElementById("sidebar");
  const overlay = document.getElementById("overlay");

  console.log('Elementos del menú:', {
    menuBtn: !!menuBtn,
    sidebar: !!sidebar, 
    overlay: !!overlay
  });

  if (menuBtn && sidebar && overlay) {
    // Remover listeners previos si existen
    const newMenuBtn = menuBtn.cloneNode(true);
    menuBtn.parentNode.replaceChild(newMenuBtn, menuBtn);
    
    const newOverlay = overlay.cloneNode(true);
    overlay.parentNode.replaceChild(newOverlay, overlay);

    // Agregar nuevos listeners
    newMenuBtn.addEventListener("click", function(e) {
      e.preventDefault();
      e.stopPropagation();
      console.log('Clic en botón de menú detectado');
      
      const isOpen = sidebar.classList.toggle("show");
      newOverlay.classList.toggle("active", isOpen);
      
      console.log('Estado del menú:', isOpen ? 'abierto' : 'cerrado');
    });

    newOverlay.addEventListener("click", function(e) {
      e.preventDefault();
      console.log('Clic en overlay - cerrando menú');
      sidebar.classList.remove("show");
      newOverlay.classList.remove("active");
    });
    
    console.log('Menú configurado correctamente');
  } else {
    console.error('Error: No se encontraron elementos del menú');
  }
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

function aplicarFiltros() {
  const texto = sanitize(buscadorEl.value);
  const selCat = filtroCatEl.value;
  const list = bajas.filter(j => {
    const full = fullJugadorName(j);
    const matchNombre = sanitize(full).includes(texto);
    const matchCat = !selCat || j.categoria === selCat;
    return matchNombre && matchCat;
  });
  renderBajas(list, gridEl, countEl, bajas.length);
}

function abrirDeleteModal(jugadorId) {
  pendingDeleteId = jugadorId;
  delInput.value = "";
  delBtn.disabled = true;
  delModal.classList.add("show");
  delModal.setAttribute("aria-hidden", "false");
  delInput.focus();
}

function cerrarDeleteModal() {
  delModal.classList.remove("show");
  delModal.setAttribute("aria-hidden", "true");
  pendingDeleteId = null;
}

/* =========================================================
   FUNCIONES DE LÓGICA DE NEGOCIO
========================================================= */

async function restaurarJugador(id) {
  mostrarPantallaCarga(true, 'Iniciando restauración...');
  await new Promise(resolve => setTimeout(resolve, 600));

  try {
    const idx = bajas.findIndex(j => j.id === id);
    if (idx === -1) {
      alert('Jugador no encontrado en bajas');
      mostrarPantallaCarga(false);
      return;
    }

    const jugador = bajas[idx];

    mostrarPantallaCarga(true, 'Preparando datos del jugador...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Eliminar campo de baja
    delete jugador.baja_fecha;
    delete jugador.fecha_baja_firebase;

    mostrarPantallaCarga(true, 'Guardando en jugadores activos...');
    await new Promise(resolve => setTimeout(resolve, 700));

    // Guardar en jugadores activos en Firebase
    const guardadoExitoso = await saveJugadorFS(jugador);

    if (guardadoExitoso) {
      mostrarPantallaCarga(true, 'Eliminando de bajas...');
      await new Promise(resolve => setTimeout(resolve, 500));

      // Eliminar de bajas en Firebase
      if (jugador.firebaseId) {
        await deleteFromFirebaseFS("bajas", jugador.firebaseId);
      }

      // Actualizar arrays locales
      bajas.splice(idx, 1);

      mostrarPantallaCarga(true, 'Finalizando restauración...');
      await new Promise(resolve => setTimeout(resolve, 400));

      // Refrescar UI
      aplicarFiltros();
      mostrarPantallaCarga(false);
      alert("Jugador restaurado exitosamente");
    } else {
      mostrarPantallaCarga(false);
      alert("Error al restaurar el jugador");
    }

  } catch (error) {
    console.error('Error restaurando jugador:', error);
    mostrarPantallaCarga(false);
    alert('Error al restaurar: ' + error.message);
  }
}

async function eliminarDefinitivo(id) {
  mostrarPantallaCarga(true, 'Iniciando eliminación definitiva...');
  await new Promise(resolve => setTimeout(resolve, 600));

  try {
    const idx = bajas.findIndex(j => j.id === id);
    if (idx === -1) {
      alert('Jugador no encontrado en bajas');
      mostrarPantallaCarga(false);
      return;
    }

    const jugador = bajas[idx];

    mostrarPantallaCarga(true, 'Eliminando datos del jugador...');
    await new Promise(resolve => setTimeout(resolve, 700));

    // Eliminar de bajas en Firebase
    if (jugador.firebaseId) {
      await deleteFromFirebaseFS("bajas", jugador.firebaseId);
    }

    mostrarPantallaCarga(true, 'Eliminando pagos asociados...');
    await new Promise(resolve => setTimeout(resolve, 600));

    // Eliminar pagos del jugador de Firebase
    await eliminarPagosJugadorFS(id);

    mostrarPantallaCarga(true, 'Finalizando eliminación...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Actualizar array local
    bajas.splice(idx, 1);

    // Refrescar UI
    aplicarFiltros();
    mostrarPantallaCarga(false);
    alert(`Jugador eliminado definitivamente: ${fullJugadorName(jugador)}`);

  } catch (error) {
    console.error('Error eliminando jugador:', error);
    mostrarPantallaCarga(false);
    alert('Error al eliminar: ' + error.message);
  }
}

async function eliminarPagosJugadorFS(jugadorId) {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, `pagos_jugador_${jugadorId}`)
    );
    
    const deletePromises = [];
    querySnapshot.forEach((doc) => {
      deletePromises.push(
        window.firebaseDeleteDoc(
          window.firebaseDoc(window.firebaseDB, `pagos_jugador_${jugadorId}`, doc.id)
        )
      );
    });
    
    await Promise.all(deletePromises);
    console.log(`Pagos del jugador ${jugadorId} eliminados`);
  } catch (error) {
    console.error('Error eliminando pagos:', error);
  }
}

/* =========================================================
   RENDER BAJAS
========================================================= */
function renderBajas(lista, contenedor, countEl, total = null) {
  if (!contenedor) return;
  contenedor.innerHTML = "";

  if (!lista.length) {
    contenedor.innerHTML = `<p class="bajas-empty">No hay jugadores en la papelera.</p>`;
  } else {
    lista.forEach(j => {
      const fullName = fullJugadorName(j);
      const foto = j.imagen || "https://via.placeholder.com/96";
      const fecha = j.baja_fecha || "—";
      const card = document.createElement("div");
      card.className = "baja-card";
      card.dataset.id = j.id;
      card.innerHTML = `
        <img src="${foto}" alt="${escapeHtml(fullName)}">
        <h4>${escapeHtml(fullName)}</h4>
        <div class="baja-fecha">Baja: ${escapeHtml(fecha)}</div>
        <div class="baja-card-actions">
          <button type="button" class="btn-restaurar">Restaurar</button>
          <button type="button" class="btn-eliminar">Eliminar</button>
        </div>
      `;
      contenedor.appendChild(card);
    });
  }

  if (countEl) {
    const totalPlayers = total ?? lista.length;
    countEl.textContent = `Mostrando ${lista.length} de ${totalPlayers} en papelera.`;
  }
}

/* =========================================================
   UTILIDADES
========================================================= */
function buildCategoryList(arr) {
  const set = new Set();
  arr.forEach(j => { if (j.categoria) set.add(j.categoria); });
  return Array.from(set).sort();
}

function llenarFiltroCategorias(selectEl, cats) {
  if (!selectEl) return;
  selectEl.innerHTML = "";
  const optAll = document.createElement("option");
  optAll.value = "";
  optAll.textContent = "Todas las categorías";
  selectEl.appendChild(optAll);
  cats.forEach(c => {
    const o = document.createElement("option");
    o.value = c;
    o.textContent = c;
    selectEl.appendChild(o);
  });
}

function fullJugadorName(j) {
  return [j.nombres, j.apellido_paterno, j.apellido_materno].filter(Boolean).join(" ").trim() || "Jugador";
}

function ensureIds(arr) {
  return arr.map(j => {
    if (!j.id) { j.id = genId(); }
    return j;
  });
}

function sanitize(str="") {
  return str.toString()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

function genId() {
  return "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

function escapeHtml(str="") {
  return str.toString().replace(/[&<>"']/g, s => ({
    "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"
  }[s]));
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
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