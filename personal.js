// Variables globales
let personal = [];
let contenedor, buscador, filtroCargo, countEl;
let modal, backdrop, closeBtn, modalFoto, modalTitulo, modalDatos, modalArch, diasBadge, btnDarBaja;
let formPago, pagoIdField, pagoFechaField, pagosLista;
let tabBtns, tabContents;
let btnAlta, modalAlta, btnCerrarAlta, formAlta;
let conceptoSelect, conceptoInput;

document.addEventListener('DOMContentLoaded', async () => {
  // DOM refs
  contenedor = document.getElementById('personalGrid');
  buscador = document.getElementById('buscadorPersonal');
  filtroCargo = document.getElementById('filtroCargo');
  countEl = document.getElementById('personalCount');

  // Detail modal
  modal = document.getElementById('personalModal');
  backdrop = modal.querySelector('.jugador-modal-backdrop');
  closeBtn = modal.querySelector('.jugador-modal-close');
  modalFoto = document.getElementById('personalModalFoto');
  modalTitulo = document.getElementById('personalModalTitulo');
  modalDatos = document.getElementById('personalModalDatos');
  modalArch = document.getElementById('personalModalArchivero');
  diasBadge = document.getElementById('diasPersonalClub');
  btnDarBaja = document.getElementById('btnDarBajaPersonal');

  // Payment form inside detail modal
  formPago = document.getElementById('formRegistrarPagoPersonal');
  pagoIdField = document.getElementById('pagoPersonalId');
  pagoFechaField = document.getElementById('pagoFechaPersonal');
  pagosLista = document.getElementById('personalPagosLista');

  // Tabs
  tabBtns = modal.querySelectorAll('.tab-btn');
  tabContents = modal.querySelectorAll('.jugador-tab-content');

  // New-person modal
  btnAlta = document.getElementById('btnAbrirAltaPersonal');
  modalAlta = document.getElementById('modalAltaPersonal');
  btnCerrarAlta = document.getElementById('cerrarAltaPersonal');
  formAlta = document.getElementById('formAltaPersonal');

  // Configurar menú
  configurarMenu();

  // FORZAR pantalla de carga SIEMPRE
  mostrarPantallaCarga(true, 'Iniciando aplicación...');
  await new Promise(resolve => setTimeout(resolve, 800));

  try {
    // Esperar Firebase y cargar datos
    mostrarPantallaCarga(true, 'Conectando a Firebase...');
    await waitForFirebase();
    await new Promise(resolve => setTimeout(resolve, 600));

    mostrarPantallaCarga(true, 'Cargando personal...');
    await new Promise(resolve => setTimeout(resolve, 500));
    personal = await loadPersonalFS();

    mostrarPantallaCarga(true, 'Procesando datos...');
    await new Promise(resolve => setTimeout(resolve, 400));
    personal = ensureIds(personal);

    mostrarPantallaCarga(true, 'Preparando interfaz...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Initial render + filter options
    renderPersonal(personal);
    populateFiltro();

    mostrarPantallaCarga(true, 'Finalizando carga...');
    await new Promise(resolve => setTimeout(resolve, 600));

    // Configurar eventos
    configurarEventos();

    // Ocultar pantalla de carga
    mostrarPantallaCarga(false);

  } catch (error) {
    console.error('Error cargando personal:', error);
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

// Cargar personal de Firebase
async function loadPersonalFS() {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "personal")
    );
    
    const personal = [];
    querySnapshot.forEach((doc) => {
      personal.push({
        firebaseId: doc.id,
        ...doc.data()
      });
    });
    
    return personal;
  } catch (error) {
    console.log('No se encontró personal en Firebase');
    return [];
  }
}

// Guardar personal en Firebase
async function savePersonalFS(nuevoPersonal) {
  try {
    const personalLimpio = limpiarDatosParaFirebase(nuevoPersonal);
    
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, "personal"),
      personalLimpio
    );
    
    return true;
  } catch (error) {
    console.error('Error guardando personal:', error);
    return false;
  }
}

// Cargar pagos de personal de Firebase
async function loadPagosPersonalFS(personalId) {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, `pagos_personal_${personalId}`)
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
    console.log(`No se encontraron pagos para personal ${personalId}`);
    return [];
  }
}

// Guardar pago de personal en Firebase
async function savePagoPersonalFS(personalId, nuevoPago) {
  try {
    const pagosExistentes = await loadPagosPersonalFS(personalId);
    pagosExistentes.push(nuevoPago);
    
    const pagoData = {
      personal_id: personalId,
      pagos: pagosExistentes,
      fecha_actualizacion: new Date().toISOString(),
      timestamp: Date.now()
    };
    
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, `pagos_personal_${personalId}`),
      pagoData
    );
    
    return true;
  } catch (error) {
    console.error('Error guardando pago de personal:', error);
    return false;
  }
}

// Mover personal a bajas en Firebase
async function moverPersonalABajasFS(personalId) {
  try {
    mostrarPantallaCarga(true, 'Moviendo personal a bajas...');
    
    const persona = personal.find(p => p.id === personalId);
    if (!persona) {
      mostrarPantallaCarga(false);
      return false;
    }
    
    // Agregar fecha de baja
    persona.baja_fecha = todayISO();
    persona.fecha_baja_firebase = new Date().toISOString();
    
    // Guardar en bajas de personal
    const bajaLimpia = limpiarDatosParaFirebase(persona);
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, "bajas_personal"),
      bajaLimpia
    );
    
    // Eliminar de personal activo
    if (persona.firebaseId) {
      await window.firebaseDeleteDoc(
        window.firebaseDoc(window.firebaseDB, "personal", persona.firebaseId)
      );
    }
    
    // Actualizar array local
    personal = personal.filter(p => p.id !== personalId);
    
    mostrarPantallaCarga(false);
    return true;
  } catch (error) {
    console.error('Error moviendo personal a bajas:', error);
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
  // Search & filter events
  buscador.addEventListener('input', applyFilters);
  filtroCargo.addEventListener('change', applyFilters);

  // Card click
  contenedor.addEventListener('click', e => {
    const card = e.target.closest('.jugador-card');
    if (!card) return;
    const id = card.dataset.id;
    const p = personal.find(x => x.id === id);
    if (p) openDetail(p);
  });

  // Close detail modal
  backdrop.addEventListener('click', closeDetail);
  closeBtn.addEventListener('click', closeDetail);
  document.addEventListener('keydown', e => e.key === 'Escape' && closeDetail());

  // Tabs
  tabBtns.forEach(b => b.onclick = () => setTab(b.dataset.tab));

  // Initialize payment form
  if (formPago) {
    conceptoSelect = formPago.querySelector("select[name='concepto']");
    conceptoInput = document.createElement('input');
    conceptoInput.type = 'text';
    conceptoInput.placeholder = 'Especificar concepto...';
    conceptoInput.className = 'pago-concepto-custom';
    conceptoInput.style.display = 'none';
    conceptoSelect.after(conceptoInput);
    conceptoSelect.addEventListener('change', () => {
      conceptoInput.style.display = conceptoSelect.value === 'Otro' ? 'block' : 'none';
    });

    formPago.addEventListener('submit', async (e) => {
      e.preventDefault();
      
      mostrarPantallaCarga(true, 'Registrando pago...');
      
      const fd = new FormData(formPago);
      let concepto = fd.get('concepto');
      if (concepto === 'Otro' && conceptoInput.value) concepto = conceptoInput.value;
      const monto = parseFloat(fd.get('monto')) || 0;
      const fecha = fd.get('fecha') || todayISO();
      
      if (!concepto || monto <= 0) {
        mostrarPantallaCarga(false);
        alert('Completa campos de pago');
        return;
      }
      
      const nuevoPago = { fecha, concepto, monto };
      
      try {
        const exito = await savePagoPersonalFS(pagoIdField.value, nuevoPago);
        
        if (exito) {
          formPago.reset();
          pagoFechaField.value = todayISO();
          await renderPayments(pagoIdField.value);
          mostrarPantallaCarga(false);
          alert('Pago registrado con éxito');
        } else {
          mostrarPantallaCarga(false);
          alert('Error al registrar el pago');
        }
      } catch (error) {
        mostrarPantallaCarga(false);
        alert('Error: ' + error.message);
      }
    });
  }

  // Abrir/Cerrar modal de alta
  btnAlta.addEventListener('click', () => {
    modalAlta.classList.add('visible');
    document.body.style.overflow = 'hidden';
  });

  btnCerrarAlta.addEventListener('click', () => {
    modalAlta.classList.remove('visible');
    document.body.style.overflow = '';
  });

  // Guardado de nuevo personal
  formAlta.addEventListener('submit', async (e) => {
    e.preventDefault();
    
    mostrarPantallaCarga(true, 'Guardando nuevo personal...');
    
    const fd = new FormData(formAlta);
    let nuevo = {};
    fd.forEach((value, key) => {
      if (key !== 'foto') nuevo[key] = value;
    });

    const file = formAlta.foto.files[0];
    if (file) {
      // Comprimir imagen antes de guardar
      try {
        const imagenComprimida = await comprimirImagen(file, 800, 0.8);
        nuevo.imagen = imagenComprimida;
        await savePersonalComplete(nuevo);
      } catch (error) {
        console.error('Error procesando imagen:', error);
        nuevo.imagen = '';
        await savePersonalComplete(nuevo);
      }
    } else {
      nuevo.imagen = '';
      await savePersonalComplete(nuevo);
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
  const cat = filtroCargo.value;
  const filtered = personal.filter(p => {
    const name = getFullName(p).toLowerCase();
    const matchName = name.includes(term);
    const matchCat = !cat || p.cargo === cat;
    return matchName && matchCat;
  });
  renderPersonal(filtered, personal.length);
}

async function openDetail(p) {
  const full = getFullName(p);
  modalFoto.src = p.imagen || 'https://via.placeholder.com/140';
  modalFoto.alt = full;
  modalTitulo.textContent = full;
  diasBadge.textContent = '';

  modalDatos.innerHTML = '';
  const campos = [
    { label: "Fecha de Registro", value: p.fechaRegistro },
    { label: "Apellido Paterno", value: p.apellidoPaterno || p.apellido_paterno },
    { label: "Apellido Materno", value: p.apellidoMaterno || p.apellido_materno },
    { label: "Nombres", value: p.nombres },
    { label: "Lugar de Nacimiento", value: p.lugarNacimiento || p.lugar_nacimiento },
    { label: "Fecha de Nacimiento", value: p.fechaNacimiento || p.fecha_nacimiento },
    { label: "Edad al ingresar", value: (p.edadAnos || 0) + " años " + (p.edadMeses || 0) + " meses" },
    { label: "Dirección", value: p.direccion },
    { label: "Teléfono", value: p.telefono },
    { label: "Fecha de Pago", value: p.fechaPago },
    { label: "Sueldo", value: p.sueldo ? formatCurrency(p.sueldo) : '' },
    { label: "Cargo", value: p.cargo }
  ];

  campos.forEach(c => {
    if (c.value) {
      const div = document.createElement('div');
      div.innerHTML = `<strong>${c.label}:</strong> ${escapeHtml(c.value)}`;
      modalDatos.appendChild(div);
    }
  });

  renderArchivero(p);
  pagoIdField.value = p.id;
  pagoFechaField.value = todayISO();
  await renderPayments(p.id);

  btnDarBaja.onclick = () => darDeBaja(p.id);
  setTab('datos');

  modal.classList.add('show');
  modal.setAttribute('aria-hidden', 'false');
}

function closeDetail() {
  modal.classList.remove('show');
  modal.setAttribute('aria-hidden', 'true');
}

async function darDeBaja(id) {
  const p = personal.find(x => x.id === id);
  if (!p || !confirm(`¿Dar de baja a ${getFullName(p)}?`)) return;
  
  const exito = await moverPersonalABajasFS(id);
  
  if (exito) {
    renderPersonal(personal);
    populateFiltro();
    closeDetail();
    alert(`${getFullName(p)} ha sido movido a bajas`);
  } else {
    alert('Error al dar de baja al personal');
  }
}

function setTab(tab) {
  tabBtns.forEach(b => b.classList.toggle('active', b.dataset.tab === tab));
  tabContents.forEach(c => c.classList.toggle('active', c.id === `tab-${tab}`));
}

async function savePersonalComplete(nuevo) {
  try {
    nuevo.id = genId();
    nuevo.fecha_creacion = new Date().toISOString();
    nuevo.timestamp = Date.now();
    
    const exito = await savePersonalFS(nuevo);
    
    if (exito) {
      personal.push(nuevo);
      modalAlta.classList.remove('visible');
      formAlta.reset();
      document.body.style.overflow = '';
      renderPersonal(personal);
      populateFiltro();
      mostrarPantallaCarga(false);
      alert('Personal registrado exitosamente');
    } else {
      mostrarPantallaCarga(false);
      alert('Error al guardar el personal');
    }
  } catch (error) {
    mostrarPantallaCarga(false);
    alert('Error: ' + error.message);
  }
}

async function renderPayments(id) {
  const pagos = await loadPagosPersonalFS(id);
  pagosLista.innerHTML = '';
  if (!pagos.length) {
    pagosLista.innerHTML = '<tr><td colspan="3" class="no-pagos">No hay pagos registrados.</td></tr>';
    return;
  }
  pagos.sort((a, b) => new Date(b.fecha) - new Date(a.fecha));
  pagos.forEach(p => {
    const tr = document.createElement('tr');
    tr.innerHTML = `<td>${escapeHtml(p.fecha)}</td>
                    <td>${escapeHtml(p.concepto)}</td>
                    <td>${formatCurrency(p.monto)}</td>`;
    pagosLista.appendChild(tr);
  });
}

function renderArchivero(p) {
  modalArch.innerHTML = '';
  const files = normalizeArchivero(p.archivero);
  if (!files.length) {
    modalArch.innerHTML = '<p>No hay archivos cargados.</p>';
    return;
  }
  files.forEach(f => {
    const row = document.createElement('div');
    row.className = 'archivero-item';
    const span = document.createElement('span');
    span.textContent = f.name;
    const btnV = document.createElement('button');
    btnV.textContent = 'Ver'; btnV.onclick = () => window.open(f.url, '_blank');
    const btnD = document.createElement('a');
    btnD.textContent = 'Descargar'; btnD.href = f.url; btnD.download = f.name;
    row.append(span, btnV, btnD);
    modalArch.appendChild(row);
  });
}

function renderPersonal(list, total = list.length) {
  contenedor.innerHTML = '';
  if (!list.length) {
    contenedor.innerHTML = '<p>No hay personal registrado.</p>';
  } else {
    list.forEach(p => {
      const card = document.createElement('div');
      card.className = 'jugador-card';
      card.dataset.id = p.id;
      card.dataset.cargo = p.cargo || "";
      card.innerHTML = `
        <img src="${p.imagen || 'https://via.placeholder.com/96'}" alt="${escapeHtml(getFullName(p))}">
        <h4>${escapeHtml(getFullName(p))}</h4>
        <p>${escapeHtml(p.cargo || '')}</p>
      `;
      contenedor.appendChild(card);
    });
  }
  countEl.textContent = `Mostrando ${list.length} de ${total}.`;
}

function populateFiltro() {
  const cargos = [...new Set(personal.map(p => p.cargo))].filter(Boolean);
  filtroCargo.innerHTML = '<option value="">Todos los cargos</option>'
    + cargos.map(c => `<option value="${c}">${c}</option>`).join('');
}

/* =========================================================
   FUNCIONES AUXILIARES
========================================================= */

function getFullName(p) {
  return [p.nombres, p.apellidoPaterno || p.apellido_paterno, p.apellidoMaterno || p.apellido_materno]
    .filter(Boolean).join(' ');
}

function normalizeArchivero(raw) {
  if (!raw) return [];
  if (Array.isArray(raw)) return raw;
  if (raw.url) return [raw];
  if (typeof raw === 'string') return [{ name: raw.split('/').pop(), url: raw }];
  return [];
}

function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
}

function formatCurrency(n) {
  return '$' + Number(n).toLocaleString('es-MX', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
}

function escapeHtml(s) {
  return String(s).replace(/[&<>"']/g, m => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[m]));
}

function genId() {
  return 'id_' + Math.random().toString(36).substr(2, 9);
}

function ensureIds(arr) {
  return arr.map(p => {
    if (!p.id) { p.id = genId(); }
    return p;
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