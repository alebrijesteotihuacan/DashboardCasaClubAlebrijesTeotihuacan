// Variables globales
let inventario = [];
let contenedor, buscador, countEl;
let modal, backdrop, closeBtn, modalFoto, modalTitulo, modalDatos, btnDarBaja;
let btnAlta, modalAlta, btnCerrarAlta, formAlta;
let tieneCostoField, montoWrap, montoField;

document.addEventListener('DOMContentLoaded', async () => {
  // DOM refs
  contenedor = document.getElementById('inventarioGrid');
  buscador = document.getElementById('buscadorInventario');
  countEl = document.getElementById('inventarioCount');

  // Detail modal
  modal = document.getElementById('inventarioModal');
  backdrop = modal.querySelector('.jugador-modal-backdrop');
  closeBtn = modal.querySelector('.jugador-modal-close');
  modalFoto = document.getElementById('inventarioModalFoto');
  modalTitulo = document.getElementById('inventarioModalTitulo');
  modalDatos = document.getElementById('inventarioModalDatos');
  btnDarBaja = document.getElementById('btnDarBajaInventario');

  // New-item modal
  btnAlta = document.getElementById('btnAbrirAltaInventario');
  modalAlta = document.getElementById('modalAltaInventario');
  btnCerrarAlta = document.getElementById('cerrarAltaInventario');
  formAlta = document.getElementById('formAltaInventario');
  tieneCostoField = document.getElementById('tieneCostoField');
  montoWrap = document.getElementById('montoWrap');
  montoField = document.getElementById('montoField');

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

    mostrarPantallaCarga(true, 'Cargando inventario...');
    await new Promise(resolve => setTimeout(resolve, 500));
    inventario = await loadInventarioFS();

    mostrarPantallaCarga(true, 'Procesando datos...');
    await new Promise(resolve => setTimeout(resolve, 400));
    inventario = ensureIds(inventario);

    mostrarPantallaCarga(true, 'Preparando interfaz...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Initial render
    renderInventario(inventario);

    mostrarPantallaCarga(true, 'Finalizando carga...');
    await new Promise(resolve => setTimeout(resolve, 600));

    // Configurar eventos
    configurarEventos();

    // Ocultar pantalla de carga
    mostrarPantallaCarga(false);

  } catch (error) {
    console.error('Error cargando inventario:', error);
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

// Cargar inventario de Firebase
async function loadInventarioFS() {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "inventario")
    );
    
    const inventario = [];
    querySnapshot.forEach((doc) => {
      inventario.push({
        firebaseId: doc.id,
        ...doc.data()
      });
    });
    
    return inventario;
  } catch (error) {
    console.log('No se encontró inventario en Firebase');
    return [];
  }
}

// Guardar item en Firebase
async function saveInventarioFS(nuevoItem) {
  try {
    const itemLimpio = limpiarDatosParaFirebase(nuevoItem);
    
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, "inventario"),
      itemLimpio
    );
    
    return true;
  } catch (error) {
    console.error('Error guardando item:', error);
    return false;
  }
}

// Mover item a bajas en Firebase
async function moverInventarioABajasFS(itemId) {
  try {
    mostrarPantallaCarga(true, 'Moviendo item a bajas...');
    
    const item = inventario.find(i => i.id === itemId);
    if (!item) {
      mostrarPantallaCarga(false);
      return false;
    }
    
    // Agregar fecha de baja
    item.baja_fecha = todayISO();
    item.fecha_baja_firebase = new Date().toISOString();
    
    // Guardar en bajas de inventario
    const bajaLimpia = limpiarDatosParaFirebase(item);
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, "bajas_inventario"),
      bajaLimpia
    );
    
    // Eliminar de inventario activo
    if (item.firebaseId) {
      await window.firebaseDeleteDoc(
        window.firebaseDoc(window.firebaseDB, "inventario", item.firebaseId)
      );
    }
    
    // Actualizar array local
    inventario = inventario.filter(i => i.id !== itemId);
    
    mostrarPantallaCarga(false);
    return true;
  } catch (error) {
    console.error('Error moviendo item a bajas:', error);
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
  // Search events
  buscador.addEventListener('input', applyFilters);

  // Card click
  contenedor.addEventListener('click', e => {
    const card = e.target.closest('.jugador-card');
    if (!card) return;
    const id = card.dataset.id;
    const item = inventario.find(x => x.id === id);
    if (item) openDetail(item);
  });

  // Close detail modal
  backdrop.addEventListener('click', closeDetail);
  closeBtn.addEventListener('click', closeDetail);
  document.addEventListener('keydown', e => e.key === 'Escape' && closeDetail());

  // Abrir/Cerrar modal de alta
  btnAlta.addEventListener('click', () => {
    modalAlta.classList.add('visible');
    document.body.style.overflow = 'hidden';
  });

  btnCerrarAlta.addEventListener('click', () => {
    modalAlta.classList.remove('visible');
    document.body.style.overflow = '';
  });

  // Manejo del campo "Tiene costo"
  tieneCostoField.addEventListener('change', () => {
    if (tieneCostoField.value === 'si') {
      montoWrap.style.display = '';
      montoField.required = true;
    } else {
      montoWrap.style.display = 'none';
      montoField.required = false;
      montoField.value = '';
    }
  });

  // Guardado de nuevo item
  formAlta.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    mostrarPantallaCarga(true, 'Guardando nuevo item...');
    
    const fd = new FormData(formAlta);
    let nuevo = {};
    fd.forEach((value, key) => {
      if (key !== 'foto') nuevo[key] = value;
    });

    // Validaciones básicas
    if (!nuevo.nombre || nuevo.nombre.trim() === '') {
      mostrarPantallaCarga(false);
      alert('El nombre del item es obligatorio');
      return;
    }

    const cantidad = parseInt(nuevo.cantidad || '0', 10);
    if (isNaN(cantidad) || cantidad < 0) {
      mostrarPantallaCarga(false);
      alert('Cantidad inválida');
      return;
    }
    nuevo.cantidad = cantidad;

    const tieneCosto = nuevo.tieneCosto === 'si';
    nuevo.tieneCosto = tieneCosto;

    if (tieneCosto) {
      const monto = parseFloat(nuevo.monto || 0);
      if (isNaN(monto) || monto < 0) {
        mostrarPantallaCarga(false);
        alert('Monto inválido');
        return;
      }
      nuevo.monto = monto;
    } else {
      nuevo.monto = null;
    }

    const file = formAlta.foto.files[0];
    if (file) {
      // Comprimir imagen antes de guardar
      try {
        const imagenComprimida = await comprimirImagen(file, 800, 0.8);
        nuevo.foto = imagenComprimida;
        await saveInventarioComplete(nuevo);
      } catch (error) {
        console.error('Error procesando imagen:', error);
        nuevo.foto = '';
        await saveInventarioComplete(nuevo);
      }
    } else {
      nuevo.foto = '';
      await saveInventarioComplete(nuevo);
    }
  });
}

// Comprimir imagen
function comprimirImagen(file, maxWidth = 800, quality = 0.8) {
  return new Promise((resolve) => {
    const canvas = document.createElement('canvas');
    const ctx = canvas.getContext('2d');
    const img = new Image();
    
    img.onload = function() {
      let { width, height } = img;
      
      if (width > maxWidth) {
        height = (height * maxWidth) / width;
        width = maxWidth;
      }
      
      canvas.width = width;
      canvas.height = height;
      ctx.imageSmoothingEnabled = true;
      ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(img, 0, 0, width, height);
      
      const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
      resolve(compressedDataUrl);
    };
    
    img.src = URL.createObjectURL(file);
  });
}

/* =========================================================
   FUNCIONES DE INTERFAZ
========================================================= */

function applyFilters() {
  const term = buscador.value.trim().toLowerCase();
  const filtered = inventario.filter(item => {
    const name = (item.nombre || '').toLowerCase();
    const info = (item.informacion || '').toLowerCase();
    return name.includes(term) || info.includes(term);
  });
  renderInventario(filtered, inventario.length);
}

function openDetail(item) {
  modalFoto.src = item.foto || 'https://via.placeholder.com/140';
  modalFoto.alt = item.nombre || 'Item';
  modalTitulo.textContent = item.nombre || 'Item';

  modalDatos.innerHTML = '';
  addFieldToModal('Cantidad', item.cantidad);
  addFieldToModal('Información', item.informacion);
  if (item.tieneCosto) {
    addFieldToModal('Costo', formatCurrency(item.monto));
  }
  addFieldToModal('Fecha agregado', item.creado || item.fechaRegistro);

  btnDarBaja.onclick = () => darDeBaja(item.id);

  modal.classList.add('show');
  modal.setAttribute('aria-hidden', 'false');
}

function closeDetail() {
  modal.classList.remove('show');
  modal.setAttribute('aria-hidden', 'true');
}

function addFieldToModal(label, value) {
  if (value === undefined || value === null || String(value).trim() === '') return;
  const div = document.createElement('div');
  div.innerHTML = `<strong>${escapeHtml(label)}:</strong> ${escapeHtml(String(value))}`;
  modalDatos.appendChild(div);
}

async function darDeBaja(id) {
  const item = inventario.find(x => x.id === id);
  if (!item || !confirm(`¿Dar de baja al item "${item.nombre}"?`)) return;
  
  const exito = await moverInventarioABajasFS(id);
  
  if (exito) {
    renderInventario(inventario);
    closeDetail();
    alert(`${item.nombre} ha sido movido a bajas`);
  } else {
    alert('Error al dar de baja el item');
  }
}

async function saveInventarioComplete(nuevo) {
  try {
    nuevo.id = genId();
    nuevo.creado = todayISO();
    nuevo.fecha_creacion = new Date().toISOString();
    nuevo.timestamp = Date.now();
    
    const exito = await saveInventarioFS(nuevo);
    
    if (exito) {
      inventario.push(nuevo);
      modalAlta.classList.remove('visible');
      formAlta.reset();
      montoWrap.style.display = 'none';
      montoField.required = false;
      document.body.style.overflow = '';
      renderInventario(inventario);
      mostrarPantallaCarga(false);
      alert('Item registrado exitosamente');
    } else {
      mostrarPantallaCarga(false);
      alert('Error al guardar el item');
    }
  } catch (error) {
    mostrarPantallaCarga(false);
    alert('Error: ' + error.message);
  }
}

function renderInventario(list, total = list.length) {
  contenedor.innerHTML = '';
  if (!list.length) {
    contenedor.innerHTML = '<p>No hay items en el inventario.</p>';
  } else {
    list.forEach(item => {
      const card = document.createElement('div');
      card.className = 'jugador-card';
      card.dataset.id = item.id;
      
      const costoLine = item.tieneCosto ? 
        `<p class="card-costo">${formatCurrency(item.monto)}</p>` : '';
      
      card.innerHTML = `
        <img src="${item.foto || 'https://via.placeholder.com/96'}" alt="${escapeHtml(item.nombre || 'Item')}" />
        <h4>${escapeHtml(item.nombre || 'Item')} — ${escapeHtml(String(item.cantidad || 0))}</h4>
        <p class="card-info">${escapeHtml(truncate(String(item.informacion || ''), 80))}</p>
        ${costoLine}
      `;
      contenedor.appendChild(card);
    });
  }
  countEl.textContent = `Mostrando ${list.length} de ${total}.`;
}

/* =========================================================
   FUNCIONES AUXILIARES
========================================================= */

function truncate(s, n) {
  return s.length > n ? s.slice(0, n - 1) + '…' : s;
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatCurrency(n) {
  if (n === null || n === undefined) return '';
  return '$' + Number(n).toLocaleString('es-MX', { 
    minimumFractionDigits: 2, 
    maximumFractionDigits: 2 
  });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({ 
    '&': '&amp;', 
    '<': '&lt;', 
    '>': '&gt;', 
    '"': '&quot;', 
    "'": '&#39;' 
  }[m]));
}

function genId() {
  return 'id_' + Math.random().toString(36).substr(2, 9);
}

function ensureIds(arr) {
  return arr.map(item => {
    if (!item.id) { item.id = genId(); }
    return item;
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