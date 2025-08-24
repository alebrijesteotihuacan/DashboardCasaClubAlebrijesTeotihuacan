document.addEventListener("DOMContentLoaded", async () => {
  // DOM Elements
  const tipoReporte = document.getElementById("tipoReporte");
  const fechaDesde = document.getElementById("fechaDesde");
  const fechaHasta = document.getElementById("fechaHasta");
  const btnVistaPrevia = document.getElementById("btnVistaPrevia");
  const btnExportar = document.getElementById("btnExportar");
  const vistaPreviaSection = document.getElementById("vistaPreviaSection");
  const previewLoading = document.getElementById("previewLoading");
  const previewContent = document.getElementById("previewContent");
  const reportTemplate = document.getElementById("reportTemplate");

  // Configurar menú
  configurarMenu();

  // FORZAR pantalla de carga SIEMPRE
  mostrarPantallaCarga(true, 'Iniciando aplicación...');
  await new Promise(resolve => setTimeout(resolve, 800));

  try {
    // Esperar Firebase
    mostrarPantallaCarga(true, 'Conectando a la Base de datos...');
    await waitForFirebase();
    await new Promise(resolve => setTimeout(resolve, 600));

    mostrarPantallaCarga(true, 'Preparando reportes...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Inicializar fechas por defecto (último mes)
    const hoy = new Date();
    const haceUnMes = new Date(hoy.getFullYear(), hoy.getMonth() - 1, hoy.getDate());
    fechaDesde.value = haceUnMes.toISOString().split('T')[0];
    fechaHasta.value = hoy.toISOString().split('T')[0];

    mostrarPantallaCarga(true, 'Configurando interfaz...');
    await new Promise(resolve => setTimeout(resolve, 400));

    // Event listeners
    btnVistaPrevia.addEventListener("click", generarVistaPrevia);
    btnExportar.addEventListener("click", exportarPDF);

    mostrarPantallaCarga(false);

  } catch (error) {
    console.error('Error inicializando exportar:', error);
    mostrarPantallaCarga(false);
    alert('Error cargando datos de Firebase: ' + error.message);
  }

  // Generar vista previa
  async function generarVistaPrevia() {
    vistaPreviaSection.classList.add("show");
    previewLoading.style.display = "flex";
    previewContent.classList.remove("show");

    // Simular un pequeño delay para mostrar el loading
    setTimeout(async () => {
      await generarReporte();
      previewLoading.style.display = "none";
      previewContent.classList.add("show");
      
      // Clonar el template para la vista previa
      const reportClone = reportTemplate.cloneNode(true);
      reportClone.style.display = "block";
      reportClone.id = "reportPreview";
      previewContent.innerHTML = "";
      previewContent.appendChild(reportClone);
    }, 1000);
  }

  // Exportar PDF
  async function exportarPDF() {
    btnExportar.disabled = true;
    btnExportar.innerHTML = '<div class="loading-spinner"></div>Generando PDF...';

    try {
      // Generar el reporte si no existe vista previa
      if (!previewContent.classList.contains("show")) {
        await generarReporte();
      }

      // Preparar elemento temporal para PDF
      const tempDiv = document.createElement("div");
      tempDiv.style.position = "absolute";
      tempDiv.style.left = "-9999px";
      tempDiv.style.width = "800px";
      tempDiv.style.background = "#ffffff";
      
      const reportForPDF = reportTemplate.cloneNode(true);
      reportForPDF.style.display = "block";
      tempDiv.appendChild(reportForPDF);
      document.body.appendChild(tempDiv);

      // Esperar a que la gráfica se renderice completamente
      if (document.getElementById('reportChart')) {
        await new Promise(resolve => setTimeout(resolve, 1500));
      }

      // Generar PDF con jsPDF y html2canvas
      const canvas = await html2canvas(reportForPDF, {
        scale: 2,
        useCORS: true,
        backgroundColor: "#ffffff"
      });

      const { jsPDF } = window.jspdf;
      const pdf = new jsPDF('p', 'mm', 'a4');
      
      const imgWidth = 210; // A4 width in mm
      const pageHeight = 295; // A4 height in mm
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      // Agregar primera página
      pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      // Agregar páginas adicionales si es necesario
      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(canvas.toDataURL('image/png'), 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      // Descargar PDF
      const fecha = new Date().toISOString().split('T')[0];
      const tipo = tipoReporte.value;
      pdf.save(`Reporte_Alebrijes_${tipo}_${fecha}.pdf`);

      // Limpiar
      document.body.removeChild(tempDiv);

    } catch (error) {
      console.error("Error generando PDF:", error);
      alert("Error al generar el PDF. Por favor, intenta de nuevo.");
    } finally {
      btnExportar.disabled = false;
      btnExportar.innerHTML = '<span>📄</span>Descargar PDF';
    }
  }

  // Generar contenido del reporte
  async function generarReporte() {
    const tipo = tipoReporte.value;
    const desde = fechaDesde.value;
    const hasta = fechaHasta.value;

    // Fecha del reporte
    document.getElementById("fechaReporte").textContent = `Periodo: ${desde || 'Inicio'} - ${hasta || 'Hoy'}`;
    document.getElementById("fechaGeneracion").textContent = new Date().toLocaleString('es-MX');

    // Mostrar/ocultar secciones según tipo
    document.getElementById("sectionDashboard").style.display = 
      (tipo === "completo" || tipo === "dashboard") ? "block" : "none";
    document.getElementById("sectionJugadores").style.display = 
      (tipo === "completo" || tipo === "dashboard") ? "block" : "none";
    document.getElementById("sectionMovimientos").style.display = 
      (tipo === "completo" || tipo === "dashboard") ? "block" : "none";
    document.getElementById("sectionPagos").style.display = 
      (tipo === "completo" || tipo === "pagos") ? "block" : "none";
    document.getElementById("sectionGrafica").style.display = 
      (tipo === "completo" || tipo === "pagos") ? "block" : "none";

    // Cargar datos
    if (tipo === "completo" || tipo === "dashboard") {
      await cargarDatosDashboard();
    }
    if (tipo === "completo" || tipo === "pagos") {
      await cargarDatosPagos(desde, hasta);
      await generarGraficaPagos(desde, hasta);
    }
  }

  // Cargar datos del dashboard
  async function cargarDatosDashboard() {
    try {
      // Cargar datos de Firebase
      const jugadores = await getFirebaseData("jugadores");
      const movimientos = await getFirebaseData("movimientos");
      const personal = await getFirebaseData("personal");
      const inventario = await getFirebaseData("inventario");

      // Calcular métricas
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

      totalIngresos += movimientos
        .filter(m => m.tipo === 'ingreso')
        .reduce((sum, m) => sum + (parseFloat(m.monto) || 0), 0);

      let totalGastos = 0;
      personal.forEach(p => {
        if (p.sueldo && !isNaN(p.sueldo)) {
          totalGastos += parseFloat(p.sueldo);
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

      inventario.forEach(item => {
        if (item.tieneCosto && item.monto && !isNaN(item.monto)) {
          totalGastos += parseFloat(item.monto) * (parseFloat(item.cantidad) || 1);
        }
      });
      
      totalGastos += movimientos
        .filter(m => m.tipo === 'gasto')
        .reduce((sum, m) => sum + (parseFloat(m.monto) || 0), 0);

      // Contar movimientos totales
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

      // Llenar métricas
      const metricsContainer = document.getElementById("reportMetrics");
      metricsContainer.innerHTML = `
        <div class="metric-card">
          <h3>Jugadores Registrados</h3>
          <div class="value">${jugadores.length}</div>
        </div>
        <div class="metric-card">
          <h3>Total Ingresos</h3>
          <div class="value">${formatCurrency(totalIngresos)}</div>
        </div>
        <div class="metric-card">
          <h3>Total Gastos</h3>
          <div class="value">${formatCurrency(totalGastos)}</div>
        </div>
        <div class="metric-card">
          <h3>Movimientos</h3>
          <div class="value">${totalMovimientos}</div>
        </div>
      `;

      // Llenar jugadores (últimos 10)
      const jugadoresContainer = document.getElementById("reportJugadores");
      jugadoresContainer.innerHTML = "";
      jugadores.slice(-10).forEach(j => {
        const fullName = `${j.nombres || ''} ${j.apellidoPaterno || j.apellido_paterno || ''}`.trim();
        const foto = j.imagen || "https://via.placeholder.com/60";
        jugadoresContainer.innerHTML += `
          <div class="jugador-mini">
            <img src="${foto}" alt="${escapeHtml(fullName)}">
            <h4>${escapeHtml(fullName)}</h4>
          </div>
        `;
      });

      // Llenar últimos movimientos
      await llenarUltimosMovimientos(jugadores, personal, movimientos);
      
    } catch (error) {
      console.error('Error cargando datos del dashboard:', error);
    }
  }

  // Llenar últimos movimientos
  async function llenarUltimosMovimientos(jugadores, personal, movimientos) {
    const tablaBody = document.querySelector("#reportMovimientos tbody");
    tablaBody.innerHTML = "";
    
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
        const nombreCompleto = `${jugador.nombres || ''} ${jugador.apellidoPaterno || jugador.apellido_paterno || ''}`.trim();
        todosMovimientos.push({
          fecha: pago.fecha,
          fechaRegistro: new Date(pago.fecha).getTime(),
          nombre: nombreCompleto,
          concepto: `Pago: ${pago.concepto}`,
          monto: pago.monto,
          tipo: 'ingreso'
        });
      });
    }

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

    // Ordenar y tomar últimos 15
    todosMovimientos
      .sort((a, b) => b.fechaRegistro - a.fechaRegistro)
      .slice(0, 15)
      .forEach(movimiento => {
        const tipoClass = movimiento.tipo === 'ingreso' ? 'text-ingreso' : 'text-gasto';
        const montoFormateado = movimiento.tipo === 'ingreso' 
          ? `+${formatCurrency(movimiento.monto)}` 
          : `-${formatCurrency(movimiento.monto)}`;
        
        tablaBody.innerHTML += `
          <tr>
            <td>${escapeHtml(movimiento.nombre || 'Sin nombre')}</td>
            <td>${escapeHtml(movimiento.concepto)}</td>
            <td>${movimiento.fecha}</td>
            <td class="${tipoClass}">${montoFormateado}</td>
          </tr>
        `;
      });
  }

  // Cargar datos de pagos
  async function cargarDatosPagos(desde, hasta) {
    const jugadores = await getFirebaseData("jugadores");
    const todosLosPagos = await getAllPagosNormalizados();
    
    // Filtrar por fechas
    let pagosFiltrados = todosLosPagos;
    if (desde || hasta) {
      pagosFiltrados = todosLosPagos.filter(pago => {
        const fechaPago = new Date(pago.fecha);
        const fechaDesde = desde ? new Date(desde) : null;
        const fechaHasta = hasta ? new Date(hasta) : null;
        
        if (fechaDesde && fechaPago < fechaDesde) return false;
        if (fechaHasta && fechaPago > fechaHasta) return false;
        return true;
      });
    }

    // Calcular métricas de pagos
    const totalRecaudado = pagosFiltrados.reduce((sum, p) => sum + p.monto, 0);
    const numPagos = pagosFiltrados.length;
    const promedio = numPagos > 0 ? totalRecaudado / numPagos : 0;

    // Llenar métricas de pagos
    const pagosMetricsContainer = document.getElementById("reportPagosMetrics");
    pagosMetricsContainer.innerHTML = `
      <div class="metric-card">
        <h3>Total Recaudado</h3>
        <div class="value">${formatCurrency(totalRecaudado)}</div>
      </div>
      <div class="metric-card">
        <h3>Número de Pagos</h3>
        <div class="value">${numPagos}</div>
      </div>
      <div class="metric-card">
        <h3>Promedio por Pago</h3>
        <div class="value">${formatCurrency(promedio)}</div>
      </div>
    `;

    // Llenar tabla de pagos
    const pagosTablaBody = document.querySelector("#reportPagosTabla tbody");
    pagosTablaBody.innerHTML = "";
    
    if (pagosFiltrados.length === 0) {
      pagosTablaBody.innerHTML = '<tr><td colspan="4" style="text-align: center; color: #666;">No hay pagos en el periodo seleccionado</td></tr>';
      return;
    }

    // Mapear jugadores por ID
    const jugadoresMap = {};
    jugadores.forEach(j => { jugadoresMap[j.id] = j; });

    // Ordenar pagos por fecha descendente y mostrar máximo 50
    pagosFiltrados
      .sort((a, b) => new Date(b.fecha) - new Date(a.fecha))
      .slice(0, 50)
      .forEach(pago => {
        const jugador = jugadoresMap[pago.jugador_id];
        const nombreJugador = jugador ? 
          `${jugador.nombres || ''} ${jugador.apellidoPaterno || jugador.apellido_paterno || ''}`.trim() : 
          'Jugador no encontrado';
        
        pagosTablaBody.innerHTML += `
          <tr>
            <td>${pago.fecha}</td>
            <td>${escapeHtml(nombreJugador)}</td>
            <td>${escapeHtml(pago.concepto)}</td>
            <td>${formatCurrency(pago.monto)}</td>
          </tr>
        `;
      });
  }

  // Generar gráfica de pagos acumulados
  async function generarGraficaPagos(desde, hasta) {
    const todosLosPagos = await getAllPagosNormalizados();
    
    // Filtrar por fechas
    let pagosFiltrados = todosLosPagos;
    if (desde || hasta) {
      pagosFiltrados = todosLosPagos.filter(pago => {
        const fechaPago = new Date(pago.fecha);
        const fechaDesde = desde ? new Date(desde) : null;
        const fechaHasta = hasta ? new Date(hasta) : null;
        
        if (fechaDesde && fechaPago < fechaDesde) return false;
        if (fechaHasta && fechaPago > fechaHasta) return false;
        return true;
      });
    }

    // Construir dataset acumulado
    const { labels, acumulados } = buildAcumuladosDataset(pagosFiltrados);
    
    const ctx = document.getElementById('reportChart');
    if (ctx) {
      // Destruir gráfica existente si existe
      if (window.reportChartInstance) {
        window.reportChartInstance.destroy();
      }
      
      window.reportChartInstance = new Chart(ctx, {
        type: "line",
        data: {
          labels,
          datasets: [{
            label: "Pagos acumulados",
            data: acumulados,
            fill: false,
            borderColor: "#f26522",
            backgroundColor: "#f26522",
            tension: 0.25,
            pointRadius: 3,
            pointHoverRadius: 5
          }]
        },
        options: {
          responsive: true,
          maintainAspectRatio: true,
          interaction: { mode: "index", intersect: false },
          scales: {
            x: {
              ticks: { autoSkip: true, maxTicksLimit: 10 }
            },
            y: {
              beginAtZero: true,
              ticks: {
                callback: v => formatCurrency(v)
              }
            }
          },
          plugins: {
            tooltip: {
              callbacks: {
                label: ctx => " " + formatCurrency(ctx.parsed.y)
              }
            },
            legend: { display: false }
          }
        }
      });
    }
  }

  // Función para construir dataset acumulado
  function buildAcumuladosDataset(pagos) {
    if (!pagos.length) return {labels: [], acumulados: []};

    // Agrupar por fecha (ya normalizada YYYY-MM-DD)
    const map = Object.create(null);
    pagos.forEach(p => {
      map[p.fecha] = (map[p.fecha] || 0) + p.monto;
    });

    const fechas = Object.keys(map).sort((a,b)=>new Date(a)-new Date(b));
    const labels = [];
    const acumulados = [];
    let running = 0;
    fechas.forEach(f => {
      running += map[f];
      labels.push(f);
      acumulados.push(running);
    });
    return {labels, acumulados};
  }

  // Obtener todos los pagos normalizados desde Firebase
  async function getAllPagosNormalizados() {
    const pagos = [];
    
    try {
      const jugadores = await getFirebaseData("jugadores");
      
      // Pagos por jugador desde Firebase
      for (const jugador of jugadores) {
        const documentosPagos = await getFirebaseData(`pagos_jugador_${jugador.id}`);
        
        // Extraer todos los pagos de todos los documentos
        documentosPagos.forEach(doc => {
          if (doc.pagos && Array.isArray(doc.pagos)) {
            doc.pagos.forEach(p => {
              pagos.push({
                jugador_id: jugador.id,
                fecha: normalizarFecha(p.fecha),
                monto: parseFloat(p.monto) || 0,
                concepto: p.concepto || "Pago"
              });
            });
          }
        });
      }
    } catch (error) {
      console.error('Error cargando pagos normalizados:', error);
    }

    // Filtrar pagos con fecha válida y ordenar
    return pagos
      .filter(p => !!p.fecha)
      .sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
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

// Obtener datos de Firebase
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

// Configurar menú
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

// Utilidades
function normalizarFecha(fecha) {
  if (!fecha) return null;
  if (/^\d{4}-\d{2}-\d{2}/.test(fecha)) return fecha.slice(0, 10);
  const d = new Date(fecha);
  return isNaN(d) ? null : d.toISOString().slice(0, 10);
}

function formatCurrency(num) {
  return "$" + Number(num || 0).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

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