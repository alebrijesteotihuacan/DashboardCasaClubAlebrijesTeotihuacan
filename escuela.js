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

const TIPOS_ARCHIVO = {
  'pdf': { icon: '📄', canPreview: true },
  'doc': { icon: '📝', canPreview: false },
  'docx': { icon: '📝', canPreview: false },
  'jpg': { icon: '🖼️', canPreview: true },
  'jpeg': { icon: '🖼️', canPreview: true },
  'png': { icon: '🖼️', canPreview: true },
  'gif': { icon: '🖼️', canPreview: true },
  'bmp': { icon: '🖼️', canPreview: true },
  'webp': { icon: '🖼️', canPreview: true }
};

document.addEventListener("DOMContentLoaded", async () => {
  // DOM refs
  const contenedor = document.getElementById("jugadoresGrid");
  const buscador = document.getElementById("buscadorJugadores");
  const filtroCat = document.getElementById("filtroCategoria");
  const countEl = document.getElementById("jugadoresCount");

  // Modal
  const modal = document.getElementById("jugadorModal");
  const modalFoto = document.getElementById("jugadorModalFoto");
  const modalTitulo = document.getElementById("jugadorModalTitulo");
  const modalDias = document.getElementById("diasEnClub");

  // Tabs principales
  const tabBtns = document.querySelectorAll(".tab-btn");
  const tabContents = document.querySelectorAll(".jugador-tab-content");

  // Formularios y elementos
  const formAgregarDoc = document.getElementById("formAgregarDoc");
  const selectorDoc = document.getElementById("selectorDocumento");
  const previewContainer = document.getElementById("previewContainer");
  const filtroCategoriaDocs = document.getElementById("filtroCategoriaDocs");
  const documentosLista = document.getElementById("documentosLista");
  const docsChecklist = document.getElementById("docsChecklist");
  const btnSelectAll = document.getElementById("btnSelectAll");
  const btnDeselectAll = document.getElementById("btnDeselectAll");
  const btnImprimir = document.getElementById("btnImprimir");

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
    jugadores = normalizeCategorias(jugadores);

    mostrarPantallaCarga(true, 'Preparando interfaz...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Inicializar
    llenarFiltroCategorias(filtroCat, CATS);
    renderJugadores(jugadores, contenedor, countEl);

    mostrarPantallaCarga(true, 'Finalizando carga...');
    await new Promise(resolve => setTimeout(resolve, 600));

    // Configurar eventos
    configurarEventos();

    // Ocultar pantalla de carga
    mostrarPantallaCarga(false);

  } catch (error) {
    console.error('Error cargando escuela:', error);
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

    // Click en tarjeta
    contenedor.addEventListener("click", (e) => {
      const card = e.target.closest(".jugador-card");
      if (!card) return;
      const id = card.dataset.id;
      const jugador = jugadores.find(j => j.id === id);
      if (jugador) openJugadorModal(jugador);
    });

    // Eventos formulario agregar
    if (formAgregarDoc) {
      formAgregarDoc.addEventListener("submit", async (e) => {
        e.preventDefault();
        await manejarAgregarDocumento();
      });
    }

    // Eventos selector documentos
    if (selectorDoc) {
      selectorDoc.addEventListener("change", (e) => {
        manejarSeleccionDocumento(e.target.value);
      });
    }

    // Evento filtro archivero
    if (filtroCategoriaDocs) {
      filtroCategoriaDocs.addEventListener("change", () => {
        if (jugadorActual) {
          actualizarArchivero(jugadorActual.id);
        }
      });
    }

    // Eventos botones imprimir
    if (btnSelectAll) {
      btnSelectAll.addEventListener("click", () => {
        const checkboxes = docsChecklist.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(cb => cb.checked = true);
      });
    }

    if (btnDeselectAll) {
      btnDeselectAll.addEventListener("click", () => {
        const checkboxes = docsChecklist.querySelectorAll('input[type="checkbox"]');
        checkboxes.forEach(cb => cb.checked = false);
      });
    }

    if (btnImprimir) {
      btnImprimir.addEventListener("click", () => {
        manejarImprimirDocumentos();
      });
    }

    // Modal y tabs
    modal.addEventListener("click", (e) => {
      if (e.target.dataset.close === "true" || e.target.closest("[data-close='true']")) {
        closeModal();
        return;
      }
    });

    document.addEventListener("keydown", (e) => {
      if (e.key === "Escape" && modal.classList.contains("show")) {
        closeModal();
      }
    });

    // Tabs principales
    tabBtns.forEach(btn => btn.addEventListener("click", () => setActiveTab(btn.dataset.tab)));
  }

  function aplicarFiltros() {
    const texto = sanitize(buscador.value);
    const catSel = filtroCat.value;
    
    const filtrados = jugadores.filter(j => {
      const full = `${j.nombres || ""} ${j.apellidoPaterno || j.apellido_paterno || ""} ${j.apellidoMaterno || j.apellido_materno || ""}`;
      const matchNombre = sanitize(full).includes(texto);
      const matchCat = !catSel || j.categoria === catSel;
      
      return matchNombre && matchCat;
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

    // Configurar formularios
    setupFormularios(j.id);
    
    // Actualizar todas las secciones
    await actualizarSelectorDocumentos(j.id);
    await actualizarArchivero(j.id);
    await actualizarImprimir(j.id);

    // Tab inicial: agregar
    setActiveTab("agregar");

    showModal();
  }

  function setupFormularios(jugadorId) {
    document.getElementById("docJugadorId").value = jugadorId;
    
    if (formAgregarDoc) formAgregarDoc.reset();

    // Limpiar preview
    previewContainer.innerHTML = `
      <div class="preview-placeholder">
        <div class="preview-icon">👁️</div>
        <p>Selecciona un documento para ver la vista previa</p>
      </div>
    `;
  }

  async function manejarAgregarDocumento() {
    mostrarPantallaCarga(true, 'Procesando documentos...');
    
    const fd = new FormData(formAgregarDoc);
    const fileInput = formAgregarDoc.querySelector('input[type="file"]');
    const files = fileInput.files;
    
    if (!files || files.length === 0) {
      mostrarPantallaCarga(false);
      alert("Por favor selecciona al menos un archivo");
      return;
    }

    try {
      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        const documento = {
          id: genId(),
          nombre: fd.get("nombre_doc") + (files.length > 1 ? ` - ${file.name}` : ""),
          categoria: fd.get("categoria"),
          descripcion: fd.get("descripcion") || "",
          archivo_nombre: file.name,
          archivo_tipo: file.type,
          archivo_size: file.size,
          archivo_data: await fileToBase64(file),
          fecha_subida: new Date().toISOString()
        };

        await guardarDocumentoFS(jugadorActual.id, documento);
      }

      formAgregarDoc.reset();
      await actualizarSelectorDocumentos(jugadorActual.id);
      await actualizarArchivero(jugadorActual.id);
      await actualizarImprimir(jugadorActual.id);
      renderJugadores(jugadores, contenedor, countEl, jugadores.length);
      
      mostrarPantallaCarga(false);
      alert(`${files.length} documento(s) agregado(s) exitosamente ✅`);
    } catch (error) {
      console.error("Error al procesar archivos:", error);
      mostrarPantallaCarga(false);
      alert("Error al procesar los archivos: " + error.message);
    }
  }

  async function manejarSeleccionDocumento(docId) {
    if (!docId) {
      previewContainer.innerHTML = `
        <div class="preview-placeholder">
          <div class="preview-icon">👁️</div>
          <p>Selecciona un documento para ver la vista previa</p>
        </div>
      `;
      return;
    }

    const docs = await getDocumentosJugadorFS(jugadorActual.id);
    const doc = docs.find(d => d.id === docId);
    if (doc) mostrarVistaPrevia(doc);
  }

  function manejarImprimirDocumentos() {
    const checkboxes = docsChecklist.querySelectorAll('input[type="checkbox"]:checked');
    if (checkboxes.length === 0) {
      alert("Selecciona al menos un documento para imprimir");
      return;
    }

    const docIds = Array.from(checkboxes).map(cb => cb.value);
    imprimirDocumentos(docIds);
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

  async function actualizarSelectorDocumentos(jugadorId) {
    const docs = await getDocumentosJugadorFS(jugadorId);
    selectorDoc.innerHTML = '<option value="">Seleccionar documento para previsualizar...</option>';
    
    docs.forEach(doc => {
      const option = document.createElement("option");
      option.value = doc.id;
      option.textContent = `${doc.nombre} (${doc.categoria})`;
      selectorDoc.appendChild(option);
    });
  }

  async function actualizarArchivero(jugadorId) {
    const docs = await getDocumentosJugadorFS(jugadorId);
    
    if (docs.length === 0) {
      documentosLista.innerHTML = `
        <div class="no-docs">
          <div class="no-docs-icon">📂</div>
          <p>No hay documentos disponibles</p>
        </div>
      `;
      return;
    }

    renderDocumentosArchivero(docs);
  }

  function renderDocumentosArchivero(docs) {
    const filtroCategoria = filtroCategoriaDocs.value;
    const docsFiltrados = filtroCategoria ? 
      docs.filter(doc => doc.categoria === filtroCategoria) : docs;

    if (docsFiltrados.length === 0) {
      documentosLista.innerHTML = `
        <div class="no-docs">
          <div class="no-docs-icon">📂</div>
          <p>No hay documentos en esta categoría</p>
        </div>
      `;
      return;
    }

    documentosLista.innerHTML = "";
    docsFiltrados.forEach(doc => {
      const extension = getFileExtension(doc.archivo_nombre);
      const tipoArchivo = TIPOS_ARCHIVO[extension];
      
      const docItem = document.createElement("div");
      docItem.className = "doc-item";
      docItem.innerHTML = `
        <div class="doc-icon">${tipoArchivo?.icon || '📄'}</div>
        <div class="doc-info">
          <div class="doc-name">${escapeHtml(doc.nombre)}</div>
          <div class="doc-meta">
            <span class="doc-categoria">${doc.categoria}</span>
            ${formatFileSize(doc.archivo_size)} • ${formatDate(doc.fecha_subida)}
          </div>
          ${doc.descripcion ? `<div style="font-size: 0.8rem; color: var(--gris-texto); margin-top: 5px;">${escapeHtml(doc.descripcion)}</div>` : ''}
        </div>
        <div class="doc-actions">
          <button class="doc-action-btn preview" onclick="previsualizarDoc('${doc.id}')">👁️ Ver</button>
          <button class="doc-action-btn delete" onclick="eliminarDoc('${doc.id}')">🗑️ Eliminar</button>
        </div>
      `;
      documentosLista.appendChild(docItem);
    });
  }

  async function actualizarImprimir(jugadorId) {
    const docs = await getDocumentosJugadorFS(jugadorId);
    
    if (docs.length === 0) {
      docsChecklist.innerHTML = `
        <div class="no-docs">
          <div class="no-docs-icon">🖨️</div>
          <p>No hay documentos disponibles para imprimir</p>
        </div>
      `;
      return;
    }

    docsChecklist.innerHTML = "";
    docs.forEach(doc => {
      const extension = getFileExtension(doc.archivo_nombre);
      const tipoArchivo = TIPOS_ARCHIVO[extension];
      
      const checkItem = document.createElement("div");
      checkItem.className = "doc-checkbox-item";
      checkItem.innerHTML = `
        <input type="checkbox" id="check_${doc.id}" value="${doc.id}">
        <label for="check_${doc.id}" class="doc-checkbox-info">
          <div class="doc-checkbox-name">${tipoArchivo?.icon || '📄'} ${escapeHtml(doc.nombre)}</div>
          <div class="doc-checkbox-meta">${doc.categoria} • ${formatFileSize(doc.archivo_size)}</div>
        </label>
      `;
      docsChecklist.appendChild(checkItem);
    });
  }

  function mostrarVistaPrevia(doc) {
    const extension = getFileExtension(doc.archivo_nombre);
    const tipoArchivo = TIPOS_ARCHIVO[extension];
    
    if (!tipoArchivo || !tipoArchivo.canPreview) {
      // No se puede previsualizar
      previewContainer.innerHTML = `
        <div class="download-message">
          <div class="download-icon">📥</div>
          <h5>Vista previa no disponible</h5>
          <p>Este tipo de archivo no se puede previsualizar en el navegador.</p>
          <button class="download-btn" onclick="descargarDocumento('${doc.id}')">
            📥 Descargar ${doc.nombre}
          </button>
        </div>
      `;
      return;
    }

    // Crear preview
    previewContainer.innerHTML = '<div class="preview-content"></div>';
    const previewContent = previewContainer.querySelector('.preview-content');
    
    if (extension === 'pdf') {
      const embed = document.createElement('embed');
      embed.src = doc.archivo_data;
      embed.type = 'application/pdf';
      previewContent.appendChild(embed);
    } else if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(extension)) {
      const img = document.createElement('img');
      img.src = doc.archivo_data;
      img.alt = doc.nombre;
      previewContent.appendChild(img);
    }
  }

  async function imprimirDocumentos(docIds) {
    const docs = await getDocumentosJugadorFS(jugadorActual.id);
    const docsAImprimir = docs.filter(doc => docIds.includes(doc.id));
    
    // Crear ventana de impresión
    const printWindow = window.open('', '_blank');
    const fullName = fullJugadorName(jugadorActual);
    
    let htmlContent = `
      <!DOCTYPE html>
      <html>
      <head>
        <title>Documentos - ${fullName}</title>
        <style>
          body { font-family: Arial, sans-serif; margin: 20px; }
          .header { text-align: center; margin-bottom: 30px; border-bottom: 2px solid #f26522; padding-bottom: 20px; }
          .doc-section { margin-bottom: 30px; page-break-inside: avoid; }
          .doc-title { color: #f26522; font-size: 18px; font-weight: bold; margin-bottom: 10px; }
          .doc-meta { font-size: 12px; color: #666; margin-bottom: 15px; }
          .doc-content { border: 1px solid #ddd; padding: 20px; min-height: 200px; }
          @media print { body { margin: 0; } .no-print { display: none; } }
        </style>
      </head>
      <body>
        <div class="header">
          <h1>Documentos del Jugador</h1>
          <h2>${fullName}</h2>
          <p>Fecha de impresión: ${new Date().toLocaleDateString('es-ES')}</p>
        </div>
    `;

    docsAImprimir.forEach(doc => {
      const extension = getFileExtension(doc.archivo_nombre);
      htmlContent += `
        <div class="doc-section">
          <div class="doc-title">${escapeHtml(doc.nombre)}</div>
          <div class="doc-meta">
            Categoría: ${doc.categoria} | Tamaño: ${formatFileSize(doc.archivo_size)} | 
            Fecha: ${formatDate(doc.fecha_subida)}
            ${doc.descripcion ? `<br>Descripción: ${escapeHtml(doc.descripcion)}` : ''}
          </div>
          <div class="doc-content">
      `;

      if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(extension)) {
        htmlContent += `<img src="${doc.archivo_data}" style="max-width: 100%; height: auto;">`;
      } else if (extension === 'pdf') {
        htmlContent += `<embed src="${doc.archivo_data}" type="application/pdf" style="width: 100%; height: 500px;">`;
      } else {
        htmlContent += `<p>Documento: ${doc.archivo_nombre}</p><p><em>Este tipo de archivo se debe abrir en su aplicación correspondiente.</em></p>`;
      }

      htmlContent += `</div></div>`;
    });

    htmlContent += `
        <div class="no-print" style="text-align: center; margin-top: 30px;">
          <button onclick="window.print()" style="padding: 10px 20px; background: #f26522; color: white; border: none; border-radius: 5px; cursor: pointer;">Imprimir</button>
          <button onclick="window.close()" style="padding: 10px 20px; background: #666; color: white; border: none; border-radius: 5px; cursor: pointer; margin-left: 10px;">Cerrar</button>
        </div>
      </body>
      </html>
    `;

    printWindow.document.write(htmlContent);
    printWindow.document.close();
    
    // Auto-imprimir después de cargar
    printWindow.onload = function() {
      setTimeout(() => printWindow.print(), 500);
    };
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

// Guardar documento en Firebase
async function guardarDocumentoFS(jugadorId, documento) {
  try {
    const docLimpio = limpiarDatosParaFirebase(documento);
    
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, "escuela_documentos"),
      {
        jugador_id: jugadorId,
        documento: docLimpio,
        fecha_creacion: new Date().toISOString(),
        timestamp: Date.now()
      }
    );
    
    return true;
  } catch (error) {
    console.error('Error guardando documento:', error);
    throw error;
  }
}

// Obtener documentos de un jugador desde Firebase
async function getDocumentosJugadorFS(jugadorId) {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "escuela_documentos")
    );
    
    const documentos = [];
    querySnapshot.forEach((doc) => {
      const data = doc.data();
      if (data.jugador_id === jugadorId && data.documento) {
        documentos.push({
          firebaseDocId: doc.id,
          ...data.documento
        });
      }
    });
    
    return documentos;
  } catch (error) {
    console.log(`No se encontraron documentos para jugador ${jugadorId}`);
    return [];
  }
}

// Eliminar documento de Firebase
async function eliminarDocumentoFS(jugadorId, docId) {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "escuela_documentos")
    );
    
    querySnapshot.forEach(async (doc) => {
      const data = doc.data();
      if (data.jugador_id === jugadorId && data.documento && data.documento.id === docId) {
        await window.firebaseDeleteDoc(
          window.firebaseDoc(window.firebaseDB, "escuela_documentos", doc.id)
        );
      }
    });
    
    return true;
  } catch (error) {
    console.error('Error eliminando documento:', error);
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

/* =========================================================
   FUNCIONES GLOBALES PARA ONCLICK
========================================================= */

window.previsualizarDoc = async function(docId) {
  const docs = await getDocumentosJugadorFS(jugadorActual.id);
  const doc = docs.find(d => d.id === docId);
  if (doc) {
    // Cambiar al tab de vista previa
    const tabBtns = document.querySelectorAll(".tab-btn");
    const tabContents = document.querySelectorAll(".jugador-tab-content");
    tabBtns.forEach(b => b.classList.toggle("active", b.dataset.tab === "vista"));
    tabContents.forEach(c => c.classList.toggle("active", c.id === "tab-vista"));
    
    // Seleccionar el documento
    const selectorDoc = document.getElementById("selectorDocumento");
    selectorDoc.value = docId;
    
    // Mostrar vista previa
    mostrarVistaPrevia(doc);
  }
};

window.eliminarDoc = async function(docId) {
  const docs = await getDocumentosJugadorFS(jugadorActual.id);
  const doc = docs.find(d => d.id === docId);
  if (!doc) return;

  if (confirm(`¿Estás seguro de eliminar "${doc.nombre}"?`)) {
    mostrarPantallaCarga(true, 'Eliminando documento...');
    
    const exito = await eliminarDocumentoFS(jugadorActual.id, docId);
    
    if (exito) {
      await actualizarSelectorDocumentos(jugadorActual.id);
      await actualizarArchivero(jugadorActual.id);
      await actualizarImprimir(jugadorActual.id);
      
      const contenedor = document.getElementById("jugadoresGrid");
      const countEl = document.getElementById("jugadoresCount");
      renderJugadores(jugadores, contenedor, countEl, jugadores.length);
      
      mostrarPantallaCarga(false);
      alert("Documento eliminado ✅");
    } else {
      mostrarPantallaCarga(false);
      alert("Error al eliminar el documento");
    }
  }
};

window.descargarDocumento = async function(docId) {
  const docs = await getDocumentosJugadorFS(jugadorActual.id);
  const doc = docs.find(d => d.id === docId);
  if (doc) {
    const link = document.createElement('a');
    link.href = doc.archivo_data;
    link.download = doc.archivo_nombre;
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  }
};

/* =========================================================
   FUNCIONES AUXILIARES
========================================================= */

async function fileToBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(reader.result);
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });
}

function getFileExtension(filename) {
  return filename.split('.').pop().toLowerCase();
}

function formatFileSize(bytes) {
  if (bytes === 0) return '0 Bytes';
  const k = 1024;
  const sizes = ['Bytes', 'KB', 'MB', 'GB'];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
}

function formatDate(isoString) {
  return new Date(isoString).toLocaleDateString('es-ES');
}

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
      
      // Crear badge placeholder para documentos (se actualizará con datos reales)
      const docsBadge = '<div class="docs-badge">⏳</div>';
      
      card.innerHTML = `
        <img src="${jugador.imagen || "https://via.placeholder.com/96"}" alt="${escapeHtml(fullName)}">
        <h4>${escapeHtml(fullName)}</h4>
        ${docsBadge}
      `;
      contenedor.appendChild(card);
      
      // Cargar cantidad de documentos de forma asíncrona
      actualizarBadgeDocumentos(jugador.id, card);
    });
  }
  
  if (countEl) {
    const totalPlayers = total ?? lista.length;
    countEl.textContent = `Mostrando ${lista.length} de ${totalPlayers}.`;
  }
}

async function actualizarBadgeDocumentos(jugadorId, card) {
  try {
    const docs = await getDocumentosJugadorFS(jugadorId);
    const badge = card.querySelector('.docs-badge');
    if (badge) {
      const cantidadDocs = docs.length;
      badge.textContent = cantidadDocs;
      badge.className = cantidadDocs > 0 ? 'docs-badge has-docs' : 'docs-badge';
    }
  } catch (error) {
    console.error('Error cargando badge de documentos:', error);
    const badge = card.querySelector('.docs-badge');
    if (badge) {
      badge.textContent = '0';
      badge.className = 'docs-badge';
    }
  }
}

function calcDiasEnClub(fechaStr) {
  if (!fechaStr) return "—";
  const f = new Date(fechaStr);
  if (isNaN(f)) return "—";
  return Math.max(0, Math.floor((new Date() - f) / 86400000));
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

// Función auxiliar para mostrar vista previa (necesita estar disponible globalmente)
function mostrarVistaPrevia(doc) {
  const previewContainer = document.getElementById("previewContainer");
  const extension = getFileExtension(doc.archivo_nombre);
  const tipoArchivo = TIPOS_ARCHIVO[extension];
  
  if (!tipoArchivo || !tipoArchivo.canPreview) {
    // No se puede previsualizar
    previewContainer.innerHTML = `
      <div class="download-message">
        <div class="download-icon">📥</div>
        <h5>Vista previa no disponible</h5>
        <p>Este tipo de archivo no se puede previsualizar en el navegador.</p>
        <button class="download-btn" onclick="descargarDocumento('${doc.id}')">
          📥 Descargar ${doc.nombre}
        </button>
      </div>
    `;
    return;
  }

  // Crear preview
  previewContainer.innerHTML = '<div class="preview-content"></div>';
  const previewContent = previewContainer.querySelector('.preview-content');
  
  if (extension === 'pdf') {
    const embed = document.createElement('embed');
    embed.src = doc.archivo_data;
    embed.type = 'application/pdf';
    previewContent.appendChild(embed);
  } else if (['jpg', 'jpeg', 'png', 'gif', 'bmp', 'webp'].includes(extension)) {
    const img = document.createElement('img');
    img.src = doc.archivo_data;
    img.alt = doc.nombre;
    previewContent.appendChild(img);
  }
}