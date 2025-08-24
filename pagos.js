// Variables globales
let jugadores = [];
let personal = [];
let chartRef = null;
let rangeInitialized = false;

document.addEventListener("DOMContentLoaded", async () => {
  // DOM refs
  const desdeInput = document.getElementById("filtroDesde");
  const hastaInput = document.getElementById("filtroHasta");
  const btnAplicar = document.getElementById("btnAplicar");
  const btnLimpiar = document.getElementById("btnLimpiar");

  const kpiTotalEl = document.getElementById("kpiTotalRecaudado");
  const kpiNumEl = document.getElementById("kpiNumPagos");
  const kpiPromEl = document.getElementById("kpiPromedio");

  const tablaBody = document.getElementById("pagosTablaBody");
  const chartCtx = document.getElementById("pagosChart").getContext("2d");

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
    await new Promise(resolve => setTimeout(resolve, 400));
    jugadores = await loadJugadoresFS();

    mostrarPantallaCarga(true, 'Cargando personal...');
    await new Promise(resolve => setTimeout(resolve, 400));
    personal = await loadPersonalFS();

    mostrarPantallaCarga(true, 'Procesando pagos...');
    await new Promise(resolve => setTimeout(resolve, 500));

    mostrarPantallaCarga(true, 'Preparando reportes...');
    await new Promise(resolve => setTimeout(resolve, 500));

    // Render inicial
    await renderAll();

    mostrarPantallaCarga(true, 'Finalizando carga...');
    await new Promise(resolve => setTimeout(resolve, 400));

    // Configurar eventos
    configurarEventos();

    // Ocultar pantalla de carga
    mostrarPantallaCarga(false);

  } catch (error) {
    console.error('Error cargando datos de pagos:', error);
    mostrarPantallaCarga(false);
    alert('Error cargando datos de Firebase: ' + error.message);
  }

  // Funciones locales para eventos
  function configurarEventos() {
    btnAplicar.addEventListener("click", renderAll);
    btnLimpiar.addEventListener("click", () => {
      desdeInput.value = "";
      hastaInput.value = "";
      rangeInitialized = false;
      renderAll();
    });

    desdeInput.addEventListener("change", renderAll);
    hastaInput.addEventListener("change", renderAll);
  }

  async function renderAll() {
    try {
      mostrarPantallaCarga(true, 'Actualizando reportes...');
      
      // Obtener todos los pagos normalizados
      const pagosAll = await getAllPagosNormalized();

      // Inicializar rango si inputs están vacíos y hay pagos
      if (!rangeInitialized && pagosAll.length) {
        const minMax = getMinMaxFechas(pagosAll);
        if (!desdeInput.value) desdeInput.value = minMax.min;
        if (!hastaInput.value) hastaInput.value = minMax.max;
        rangeInitialized = true;
      }

      const d1 = parseDate(desdeInput.value);
      const d2 = parseDate(hastaInput.value);
      const pagosFiltrados = filterByDateRange(pagosAll, d1, d2);

      // KPIs
      const total = pagosFiltrados.reduce((s, p) => s + p.monto, 0);
      const num = pagosFiltrados.length;
      const prom = num ? total / num : 0;
      kpiTotalEl.textContent = formatCurrency(total);
      kpiNumEl.textContent = num.toString();
      kpiPromEl.textContent = formatCurrency(prom);

      // Tabla
      renderTablaPagos(pagosFiltrados, tablaBody);

      // Chart
      const { labels, acumulados } = buildAcumuladosDataset(pagosFiltrados);
      if (chartRef) chartRef.destroy();
      chartRef = new Chart(chartCtx, {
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
          maintainAspectRatio: false,
          interaction: { mode: "index", intersect: false },
          scales: {
            x: {
              ticks: { autoSkip: true, maxTicksLimit: 10 }
            },
            y: {
              beginAtZero: true,
              ticks: {
                callback: v => Number(v).toLocaleString("es-MX")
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

      mostrarPantallaCarga(false);
    } catch (error) {
      console.error('Error renderizando reportes:', error);
      mostrarPantallaCarga(false);
      alert('Error procesando datos: ' + error.message);
    }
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

// Cargar pagos de jugadores desde Firebase
async function loadPagosJugadoresFS() {
  const pagos = [];
  
  for (const jugador of jugadores) {
    try {
      const querySnapshot = await window.firebaseGetDocs(
        window.firebaseCollection(window.firebaseDB, `pagos_jugador_${jugador.id}`)
      );
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.pagos && Array.isArray(data.pagos)) {
          data.pagos.forEach(pago => {
            pagos.push({
              jugador_id: jugador.id,
              personal_id: null,
              fecha: normalizeFecha(pago.fecha),
              monto: num(pago.monto),
              concepto: pago.concepto || "Pago",
              tipo: "Jugador",
              nombre_completo: fullJugadorNameShort(jugador)
            });
          });
        }
      });
    } catch (error) {
      console.log(`No se encontraron pagos para jugador ${jugador.id}`);
    }
  }
  
  return pagos;
}

// Cargar pagos de personal desde Firebase
async function loadPagosPersonalFS() {
  const pagos = [];
  
  for (const persona of personal) {
    try {
      const querySnapshot = await window.firebaseGetDocs(
        window.firebaseCollection(window.firebaseDB, `pagos_personal_${persona.id}`)
      );
      
      querySnapshot.forEach((doc) => {
        const data = doc.data();
        if (data.pagos && Array.isArray(data.pagos)) {
          data.pagos.forEach(pago => {
            pagos.push({
              jugador_id: null,
              personal_id: persona.id,
              fecha: normalizeFecha(pago.fecha),
              monto: num(pago.monto),
              concepto: pago.concepto || "Pago",
              tipo: "Personal",
              nombre_completo: fullPersonalName(persona)
            });
          });
        }
      });
    } catch (error) {
      console.log(`No se encontraron pagos para personal ${persona.id}`);
    }
  }
  
  return pagos;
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
   DATA ACCESS
========================================================= */

// Obtener todos los pagos normalizados desde Firebase
async function getAllPagosNormalized() {
  const out = [];
  
  // Cargar pagos de jugadores
  const pagosJugadores = await loadPagosJugadoresFS();
  out.push(...pagosJugadores);
  
  // Cargar pagos de personal
  const pagosPersonal = await loadPagosPersonalFS();
  out.push(...pagosPersonal);
  
  // Filtrar pagos sin fecha válida
  const filtered = out.filter(p => !!parseDate(p.fecha));
  
  // Orden asc para cálculo acumulado
  filtered.sort((a, b) => new Date(a.fecha) - new Date(b.fecha));
  
  return filtered;
}

/* =========================================================
   RENDER TABLA
========================================================= */

function renderTablaPagos(pagos, tbody) {
  tbody.innerHTML = "";
  if (!pagos.length) {
    tbody.innerHTML = `<tr><td colspan="5" class="no-pagos">No hay pagos.</td></tr>`;
    return;
  }

  // Más recientes arriba
  pagos.slice().sort((a, b) => new Date(b.fecha) - new Date(a.fecha)).forEach(p => {
    const tr = document.createElement("tr");
    tr.innerHTML = `
      <td>${escapeHtml(p.fecha)}</td>
      <td>${escapeHtml(p.nombre_completo || "—")}</td>
      <td>${escapeHtml(p.concepto)}</td>
      <td>${formatCurrency(p.monto)}</td>
      <td><span class="tipo-badge tipo-${p.tipo.toLowerCase()}">${escapeHtml(p.tipo)}</span></td>
    `;
    tbody.appendChild(tr);
  });
}

/* =========================================================
   DATASET ACUMULADO PARA GRÁFICA
========================================================= */

function buildAcumuladosDataset(pagos) {
  if (!pagos.length) return { labels: [], acumulados: [] };

  // Agrupar por fecha (ya normalizada YYYY-MM-DD)
  const map = Object.create(null);
  pagos.forEach(p => {
    map[p.fecha] = (map[p.fecha] || 0) + p.monto;
  });

  const fechas = Object.keys(map).sort((a, b) => new Date(a) - new Date(b));
  const labels = [];
  const acumulados = [];
  let running = 0;
  fechas.forEach(f => {
    running += map[f];
    labels.push(f);
    acumulados.push(running);
  });
  return { labels, acumulados };
}

/* =========================================================
   UTILIDADES
========================================================= */

function fullJugadorNameShort(j) {
  return [j.nombres, j.apellidoPaterno || j.apellido_paterno].filter(Boolean).join(" ").trim() || "Jugador";
}

function fullPersonalName(p) {
  return [p.nombres, p.apellidoPaterno || p.apellido_paterno].filter(Boolean).join(" ").trim() || "Personal";
}

function normalizeFecha(f) {
  if (!f) return null;
  // Si viene con tiempo
  if (/^\d{4}-\d{2}-\d{2}/.test(f)) return f.slice(0, 10);
  const d = new Date(f);
  return isNaN(d) ? null : toISODate(d);
}

function parseDate(s) {
  if (!s) return null;
  const d = new Date(s);
  return isNaN(d) ? null : d;
}

function toISODate(d) {
  return d.toISOString().slice(0, 10);
}

function filterByDateRange(arr, d1, d2) {
  if (!d1 && !d2) return arr.slice();
  return arr.filter(p => {
    const dp = parseDate(p.fecha);
    if (!dp) return false;
    if (d1 && dp < d1) return false;
    if (d2 && dp > d2) return false;
    return true;
  });
}

function getMinMaxFechas(pagos) {
  let min = null, max = null;
  pagos.forEach(p => {
    const d = parseDate(p.fecha);
    if (!d) return;
    if (!min || d < min) min = d;
    if (!max || d > max) max = d;
  });
  return {
    min: min ? toISODate(min) : "",
    max: max ? toISODate(max) : ""
  };
}

function num(n) {
  const x = parseFloat(n);
  return isNaN(x) ? 0 : x;
}

function formatCurrency(v) {
  return "$" + Number(v || 0).toLocaleString("es-MX", {
    minimumFractionDigits: 2,
    maximumFractionDigits: 2
  });
}

function escapeHtml(str = "") {
  return str.toString().replace(/[&<>"']/g, s => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;"
  }[s]));
}