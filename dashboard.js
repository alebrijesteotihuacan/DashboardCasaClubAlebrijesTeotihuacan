document.addEventListener("DOMContentLoaded", async () => {
  const totalJugadoresEl = document.getElementById("totalJugadores");
  const totalAdeudoEl = document.getElementById("totalAdeudo");
  const totalRecaudadoEl = document.getElementById("totalRecaudado");
  const utilidadEl = document.getElementById("utilidad");
  const utilidadCardEl = document.getElementById("utilidadCard");
  const notificacionesEl = document.getElementById("notificaciones");

  // Esperar a que Firebase esté listo
  await waitForFirebase();

  // Cargar datos de Firebase
  const jugadores = await getFirebaseData("jugadores");
  const pagos = await getFirebaseData("pagos");
  const movimientos = await getFirebaseData("movimientos");
  const personal = await getFirebaseData("personal");
  const inventario = await getFirebaseData("inventario");

  // Total de jugadores
  if (totalJugadoresEl) totalJugadoresEl.textContent = jugadores.length;

  // Calcular ingresos (pagos de jugadores)
  let totalIngresos = 0;
  
  // Sumar pagos de jugadores individuales
  for (const jugador of jugadores) {
    const documentosPagos = await getFirebaseData(`pagos_jugador_${jugador.id}`);
    
    // Extraer todos los pagos de todos los documentos
    const pagosJugador = [];
    documentosPagos.forEach(doc => {
      if (doc.pagos && Array.isArray(doc.pagos)) {
        pagosJugador.push(...doc.pagos);
      }
    });
    
    totalIngresos += pagosJugador.reduce((sum, p) => sum + (parseFloat(p.monto) || 0), 0);
  }

  // Sumar movimientos clasificados como ingresos
  totalIngresos += movimientos
    .filter(m => m.tipo === 'ingreso')
    .reduce((sum, m) => sum + (parseFloat(m.monto) || 0), 0);

  if (totalRecaudadoEl) totalRecaudadoEl.textContent = formatCurrency(totalIngresos);

  // Calcular gastos
  let totalGastos = 0;
  
  // Sumar sueldos del personal
  personal.forEach(p => {
    if (p.sueldo && !isNaN(p.sueldo)) {
      totalGastos += parseFloat(p.sueldo);
    }
  });

  // Sumar costos del inventario
  inventario.forEach(item => {
    if (item.tieneCosto && item.monto && !isNaN(item.monto)) {
      totalGastos += parseFloat(item.monto) * (parseFloat(item.cantidad) || 1);
    }
  });

  // Sumar pagos del personal (gastos adicionales)
  for (const p of personal) {
    const documentosPagos = await getFirebaseData(`pagos_personal_${p.id}`);
    
    const pagosPersonal = [];
    documentosPagos.forEach(doc => {
      if (doc.pagos && Array.isArray(doc.pagos)) {
        pagosPersonal.push(...doc.pagos);
      }
    });
    
    totalGastos += pagosPersonal.reduce((sum, pago) => sum + (parseFloat(pago.monto) || 0), 0);
  }

  // Sumar movimientos clasificados como gastos
  totalGastos += movimientos
    .filter(m => m.tipo === 'gasto')
    .reduce((sum, m) => sum + (parseFloat(m.monto) || 0), 0);

  if (totalAdeudoEl) totalAdeudoEl.textContent = formatCurrency(totalGastos);

  // Calcular utilidad
  const utilidad = totalIngresos - totalGastos;

  // Mostrar utilidad y aplicar estilos según el valor
  if (utilidadEl && utilidadCardEl) {
    if (utilidad >= 0) {
      utilidadCardEl.classList.add('utilidad-positiva');
      utilidadCardEl.classList.remove('utilidad-negativa');
      utilidadEl.textContent = '+' + formatCurrency(utilidad);
    } else {
      utilidadCardEl.classList.add('utilidad-negativa');
      utilidadCardEl.classList.remove('utilidad-positiva');
      utilidadEl.textContent = '-' + formatCurrency(Math.abs(utilidad));
    }
  }

  // Notificaciones
  let totalMovimientos = movimientos.length;
  
  // Contar pagos de jugadores
  for (const j of jugadores) {
    const documentosPagos = await getFirebaseData(`pagos_jugador_${j.id}`);
    documentosPagos.forEach(doc => {
      if (doc.pagos && Array.isArray(doc.pagos)) {
        totalMovimientos += doc.pagos.length;
      }
    });
  }
  
  // Contar pagos de personal
  for (const p of personal) {
    const documentosPagos = await getFirebaseData(`pagos_personal_${p.id}`);
    documentosPagos.forEach(doc => {
      if (doc.pagos && Array.isArray(doc.pagos)) {
        totalMovimientos += doc.pagos.length;
      }
    });
  }

  if (notificacionesEl) {
    notificacionesEl.textContent = totalMovimientos > 0 
      ? `${totalMovimientos} movimientos registrados`
      : "Sin movimientos recientes";
  }

  // Fecha y hora
  actualizarFechaHora();
  setInterval(actualizarFechaHora, 1000);

  // Llenar tablas y carousels
  await llenarTablaPagos(jugadores, personal, movimientos);
  mostrarUltimosJugadores(jugadores);

  // Configurar listeners en tiempo real
  setupRealtimeListeners();
});

/* ---- FUNCIONES DE FIREBASE ---- */

// Esperar a que Firebase esté disponible
function waitForFirebase() {
  return new Promise((resolve) => {
    if (window.firebaseDB) {
      resolve();
    } else {
      setTimeout(() => waitForFirebase().then(resolve), 100);
    }
  });
}

// Obtener datos de Firebase (reemplaza localStorage.getItem)
async function getFirebaseData(collectionName) {
  try {
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, collectionName)
    );
    
    const data = [];
    querySnapshot.forEach((doc) => {
      data.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return data;
  } catch (error) {
    console.log(`No se encontraron datos para ${collectionName}, iniciando con array vacío`);
    return [];
  }
}

// Guardar datos en Firebase (reemplaza localStorage.setItem)
async function saveFirebaseData(collectionName, data, docId = null) {
  try {
    if (docId) {
      // Actualizar documento existente
      await window.firebaseSetDoc(
        window.firebaseDoc(window.firebaseDB, collectionName, docId),
        data
      );
    } else {
      // Crear nuevo documento
      await window.firebaseAddDoc(
        window.firebaseCollection(window.firebaseDB, collectionName),
        data
      );
    }
    return true;
  } catch (error) {
    console.error('Error guardando en Firebase:', error);
    return false;
  }
}

// Configurar listeners en tiempo real para sincronización automática
function setupRealtimeListeners() {
  let isInitialLoad = true;
  let hasShownNotification = false;
  
  // Esperar 3 segundos después de la carga inicial antes de activar listeners
  setTimeout(() => {
    isInitialLoad = false;
  }, 3000);

  const collections = ['jugadores', 'pagos', 'movimientos', 'personal', 'inventario'];
  
  collections.forEach(collectionName => {
    window.firebaseOnSnapshot(
      window.firebaseCollection(window.firebaseDB, collectionName),
      (snapshot) => {
        // Solo mostrar notificación si NO es la carga inicial
        if (!isInitialLoad && !hasShownNotification) {
          console.log(`Datos actualizados en ${collectionName}`);
          showUpdateNotification();
          hasShownNotification = true;
        }
      }
    );
  });
}

// Mostrar notificación de actualización en el header
function showUpdateNotification() {
  const updateBtn = document.getElementById('updateNotificationBtn');
  if (updateBtn) {
    updateBtn.classList.remove('hidden');
    
    // Agregar evento de clic para recargar
    updateBtn.onclick = () => {
      location.reload();
    };
  }
}

/* ---- FUNCIONES ORIGINALES (ACTUALIZADAS PARA FIREBASE) ---- */

// Actualiza fecha y hora
function actualizarFechaHora() {
  const fechaHoraEl = document.getElementById("fechaHora");
  if (!fechaHoraEl) return;
  const ahora = new Date();
  fechaHoraEl.textContent = ahora.toLocaleString("es-MX", { dateStyle: "medium", timeStyle: "short" });
}

// Función para registrar movimientos generales (ACTUALIZADA PARA FIREBASE)
async function registrarMovimiento(tipo, concepto, monto, descripcion = "") {
  const nuevoMovimiento = {
    id: genId(),
    tipo: tipo, // 'ingreso' o 'gasto'
    concepto: concepto,
    monto: parseFloat(monto),
    descripcion: descripcion,
    fecha: new Date().toISOString().split('T')[0],
    timestamp: new Date().toISOString()
  };
  
  await saveFirebaseData('movimientos', nuevoMovimiento);
}

// Llena tabla de últimos pagos/movimientos (ACTUALIZADA PARA FIREBASE)
async function llenarTablaPagos(jugadores, personal, movimientos) {
  const tablaPagos = document.getElementById("tablaPagos");
  if (!tablaPagos) return;

  tablaPagos.innerHTML = "";
  
  let todosMovimientos = [];

  // Agregar pagos de jugadores como ingresos
  for (const jugador of jugadores) {
    const documentosPagos = await getFirebaseData(`pagos_jugador_${jugador.id}`);
    
    // Extraer pagos de todos los documentos
    const pagosJugador = [];
    documentosPagos.forEach(doc => {
      if (doc.pagos && Array.isArray(doc.pagos)) {
        pagosJugador.push(...doc.pagos);
      }
    });
    
    pagosJugador.forEach(pago => {
      const nombreCompleto = `${jugador.nombres || ''} ${jugador.apellido_paterno || ''}`.trim();
      todosMovimientos.push({
        fecha: pago.fecha,
        fechaRegistro: new Date(pago.fecha).getTime(),
        nombre: nombreCompleto,
        concepto: pago.concepto,
        monto: pago.monto,
        tipo: 'ingreso'
      });
    });
  }

  // Agregar sueldos base del personal como gastos
  personal.forEach(p => {
    if (p.sueldo && !isNaN(p.sueldo) && parseFloat(p.sueldo) > 0) {
      const nombreCompleto = `${p.nombres || ''} ${p.apellidoPaterno || p.apellido_paterno || ''}`.trim();
      todosMovimientos.push({
        fecha: new Date().toISOString().split('T')[0],
        fechaRegistro: new Date().getTime(),
        nombre: nombreCompleto,
        concepto: 'Sueldo base',
        monto: parseFloat(p.sueldo),
        tipo: 'gasto'
      });
    }
  });

  // Agregar pagos adicionales de personal como gastos
  for (const p of personal) {
    const documentosPagos = await getFirebaseData(`pagos_personal_${p.id}`);
    
    const pagosPersonal = [];
    documentosPagos.forEach(doc => {
      if (doc.pagos && Array.isArray(doc.pagos)) {
        pagosPersonal.push(...doc.pagos);
      }
    });
    
    pagosPersonal.forEach(pago => {
      const nombreCompleto = `${p.nombres || ''} ${p.apellidoPaterno || p.apellido_paterno || ''}`.trim();
      todosMovimientos.push({
        fecha: pago.fecha,
        fechaRegistro: new Date(pago.fecha).getTime(),
        nombre: nombreCompleto,
        concepto: pago.concepto,
        monto: pago.monto,
        tipo: 'gasto'
      });
    });
  }

  // Agregar inventario con costo como gastos
  const inventario = await getFirebaseData('inventario');
  inventario.forEach(item => {
    if (item.tieneCosto && item.monto && !isNaN(item.monto)) {
      const costoTotal = parseFloat(item.monto) * (parseFloat(item.cantidad) || 1);
      todosMovimientos.push({
        fecha: item.creado || new Date().toISOString().split('T')[0],
        fechaRegistro: new Date(item.creado || new Date()).getTime(),
        nombre: item.nombre,
        concepto: 'Compra inventario',
        monto: costoTotal,
        tipo: 'gasto'
      });
    }
  });

  // Agregar movimientos generales
  movimientos.forEach(mov => {
    todosMovimientos.push({
      fecha: mov.fecha,
      fechaRegistro: new Date(mov.fecha).getTime(),
      nombre: mov.descripcion || mov.concepto,
      concepto: mov.concepto,
      monto: mov.monto,
      tipo: mov.tipo
    });
  });

  if (todosMovimientos.length === 0) {
    tablaPagos.innerHTML = `<tr><td colspan="4">No hay movimientos registrados.</td></tr>`;
    return;
  }

  // Eliminar duplicados y mostrar los últimos 10
  const movimientosUnicos = todosMovimientos.filter((movimiento, index, self) => {
    return index === self.findIndex(m => 
      m.nombre === movimiento.nombre &&
      m.concepto === movimiento.concepto &&
      m.monto === movimiento.monto &&
      m.fecha === movimiento.fecha &&
      m.tipo === movimiento.tipo
    );
  });

  movimientosUnicos
    .sort((a, b) => b.fechaRegistro - a.fechaRegistro)
    .slice(0, 10)
    .forEach(movimiento => {
      const fila = document.createElement("tr");
      const tipoClass = movimiento.tipo === 'ingreso' ? 'ingreso' : 'gasto';
      const montoFormateado = movimiento.tipo === 'ingreso' 
        ? `+${formatCurrency(movimiento.monto)}` 
        : `-${formatCurrency(movimiento.monto)}`;
      
      fila.className = tipoClass;
      fila.innerHTML = `
        <td>${escapeHtml(movimiento.nombre || 'Sin nombre')}</td>
        <td>${escapeHtml(movimiento.concepto)}</td>
        <td>${movimiento.fecha}</td>
        <td class="${tipoClass}">${montoFormateado}</td>
      `;
      tablaPagos.appendChild(fila);
    });
}

// Muestra los últimos jugadores
function mostrarUltimosJugadores(jugadores) {
  const contenedor = document.getElementById("jugadoresCarousel");
  if (!contenedor) return;

  contenedor.innerHTML = "";
  jugadores.slice(-5).forEach(j => {
    const fullName = `${j.nombres} ${j.apellido_paterno}`;
    const foto = j.imagen || "https://via.placeholder.com/100";
    const card = document.createElement("div");
    card.classList.add("jugador-card");
    card.innerHTML = `
      <img src="${foto}" alt="${fullName}">
      <h4>${fullName}</h4>
    `;
    contenedor.appendChild(card);
  });
}

/* ---- FUNCIONES AUXILIARES ---- */

// Formato de moneda
function formatCurrency(num) {
  return "$" + Number(num || 0).toLocaleString("es-MX", { minimumFractionDigits: 2 });
}

// Generar ID único
function genId() {
  return 'id_' + Math.random().toString(36).substr(2, 9);
}

// Escape HTML para evitar inyección de código
function escapeHtml(str) {
  if (!str) return '';
  return String(str).replace(/[&<>"']/g, function(match) {
    const entities = {
      '&': '&amp;',
      '<': '&lt;',
      '>': '&gt;',
      '"': '&quot;',
      "'": '&#39;'
    };
    return entities[match];
  });
}

// Función para mostrar/ocultar pantalla de carga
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

// Ejecutar pantalla de carga al cargar la página
document.addEventListener("DOMContentLoaded", async () => {
  // Mostrar pantalla de carga con secuencia de tiempos
  mostrarPantallaCarga(true, 'Iniciando dashboard...');
  await new Promise(resolve => setTimeout(resolve, 800));

  mostrarPantallaCarga(true, 'Conectando a la Base de datos...');
  await new Promise(resolve => setTimeout(resolve, 600));

  mostrarPantallaCarga(true, 'Cargando datos de jugadores...');
  await new Promise(resolve => setTimeout(resolve, 500));

  mostrarPantallaCarga(true, 'Cargando pagos...');
  await new Promise(resolve => setTimeout(resolve, 400));

  mostrarPantallaCarga(true, 'Cargando movimientos...');
  await new Promise(resolve => setTimeout(resolve, 400));

  mostrarPantallaCarga(true, 'Cargando personal...');
  await new Promise(resolve => setTimeout(resolve, 400));

  mostrarPantallaCarga(true, 'Cargando inventario...');
  await new Promise(resolve => setTimeout(resolve, 400));

  mostrarPantallaCarga(true, 'Calculando estadísticas...');
  await new Promise(resolve => setTimeout(resolve, 600));

  mostrarPantallaCarga(true, 'Calculando gastos...');
  await new Promise(resolve => setTimeout(resolve, 500));

  mostrarPantallaCarga(true, 'Generando reportes...');
  await new Promise(resolve => setTimeout(resolve, 500));

  mostrarPantallaCarga(true, 'Finalizando dashboard...');
  await new Promise(resolve => setTimeout(resolve, 600));

  // Ocultar pantalla de carga
  mostrarPantallaCarga(false);
});