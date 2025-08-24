/* =========================================================
   FIREBASE STORAGE UTILS - Funciones compartidas
========================================================= */

// Esperar a que Firebase esté listo
function waitForFirebase() {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const maxAttempts = 50;
    
    const checkFirebase = () => {
      if (window.firebaseDB && window.firebaseCollection && window.firebaseGetDocs && window.firebaseAddDoc) {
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

/* ----------------- Firebase: Jugadores ----------------- */
export async function loadJugadoresFS() {
  try {
    await waitForFirebase();
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "jugadores")
    );
    
    const jugadores = [];
    querySnapshot.forEach((doc) => {
      jugadores.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return ensureIds(jugadores);
  } catch (error) {
    console.log('No se encontraron jugadores en Firebase, iniciando con array vacío');
    return [];
  }
}

export async function saveJugadorFS(jugador) {
  try {
    await waitForFirebase();
    
    if (!jugador.id) {
      jugador.id = genId();
    }
    
    // Limpiar datos para Firebase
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

export async function updateJugadorFS(jugadorId, datosActualizados) {
  try {
    await waitForFirebase();
    
    // Para actualizar, necesitamos primero eliminar y luego crear
    // o usar updateDoc si está disponible
    if (window.firebaseUpdateDoc && window.firebaseDoc) {
      await window.firebaseUpdateDoc(
        window.firebaseDoc(window.firebaseDB, "jugadores", jugadorId),
        limpiarDatosParaFirebase(datosActualizados)
      );
    } else {
      // Fallback: eliminar y crear nuevo
      await deleteJugadorFS(jugadorId);
      datosActualizados.id = jugadorId;
      await saveJugadorFS(datosActualizados);
    }
    
    return true;
  } catch (error) {
    console.error('Error actualizando jugador:', error);
    return false;
  }
}

export async function deleteJugadorFS(jugadorId) {
  try {
    await waitForFirebase();
    
    if (window.firebaseDeleteDoc && window.firebaseDoc) {
      await window.firebaseDeleteDoc(
        window.firebaseDoc(window.firebaseDB, "jugadores", jugadorId)
      );
    }
    
    return true;
  } catch (error) {
    console.error('Error eliminando jugador:', error);
    return false;
  }
}

/* ----------------- Firebase: Bajas ----------------- */
export async function loadBajasFS() {
  try {
    await waitForFirebase();
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, "bajas")
    );
    
    const bajas = [];
    querySnapshot.forEach((doc) => {
      bajas.push({
        id: doc.id,
        ...doc.data()
      });
    });
    
    return bajas;
  } catch (error) {
    console.log('No se encontraron bajas en Firebase, iniciando con array vacío');
    return [];
  }
}

export async function saveBajaFS(jugadorBaja) {
  try {
    await waitForFirebase();
    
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

/* ----------------- Mover Jugador a Bajas (Firebase) ----------------- */
export async function moverJugadorABajasFS(jugadorId, fechaBajaStr = todayISO()) {
  try {
    // Cargar jugadores de Firebase
    const jugadores = await loadJugadoresFS();
    const jugador = jugadores.find(j => j.id === jugadorId);
    
    if (!jugador) {
      console.error('Jugador no encontrado:', jugadorId);
      return false;
    }
    
    // Agregar fecha de baja
    jugador.baja_fecha = fechaBajaStr;
    jugador.fecha_baja_firebase = new Date().toISOString();
    
    // Guardar en bajas
    const bajaExitosa = await saveBajaFS(jugador);
    
    if (bajaExitosa) {
      // Eliminar de jugadores activos
      await deleteJugadorFS(jugadorId);
      
      // También eliminar sus pagos si existen
      await deletePagosJugadorFS(jugadorId);
      
      return true;
    }
    
    return false;
  } catch (error) {
    console.error('Error moviendo jugador a bajas:', error);
    return false;
  }
}

/* ----------------- Firebase: Pagos ----------------- */
export async function loadPagosJugadorFS(jugadorId) {
  try {
    await waitForFirebase();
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

export async function savePagosJugadorFS(jugadorId, pagos) {
  try {
    await waitForFirebase();
    
    const pagoData = {
      jugador_id: jugadorId,
      pagos: pagos,
      fecha_actualizacion: new Date().toISOString(),
      timestamp: Date.now()
    };
    
    await window.firebaseAddDoc(
      window.firebaseCollection(window.firebaseDB, `pagos_jugador_${jugadorId}`),
      pagoData
    );
    
    return true;
  } catch (error) {
    console.error('Error guardando pagos del jugador:', error);
    return false;
  }
}

export async function addPagoJugadorFS(jugadorId, nuevoPago) {
  try {
    const pagosExistentes = await loadPagosJugadorFS(jugadorId);
    
    if (!nuevoPago.id) {
      nuevoPago.id = genId();
    }
    
    pagosExistentes.push(nuevoPago);
    
    return await savePagosJugadorFS(jugadorId, pagosExistentes);
  } catch (error) {
    console.error('Error agregando pago:', error);
    return false;
  }
}

export async function deletePagosJugadorFS(jugadorId) {
  try {
    await waitForFirebase();
    
    // Eliminar toda la colección de pagos del jugador
    const querySnapshot = await window.firebaseGetDocs(
      window.firebaseCollection(window.firebaseDB, `pagos_jugador_${jugadorId}`)
    );
    
    const deletePromises = [];
    querySnapshot.forEach((doc) => {
      if (window.firebaseDeleteDoc && window.firebaseDoc) {
        deletePromises.push(
          window.firebaseDeleteDoc(
            window.firebaseDoc(window.firebaseDB, `pagos_jugador_${jugadorId}`, doc.id)
          )
        );
      }
    });
    
    await Promise.all(deletePromises);
    return true;
  } catch (error) {
    console.error('Error eliminando pagos del jugador:', error);
    return false;
  }
}

/* ----------------- Funciones de Compatibilidad (Mantienen API original) ----------------- */
// Estas funciones mantienen la misma interfaz que el localStorage para compatibilidad

export async function loadJugadores() {
  return await loadJugadoresFS();
}

export async function loadBajas() {
  return await loadBajasFS();
}

export async function moverJugadorABajas(jugadorId, fechaBajaStr = todayISO()) {
  return await moverJugadorABajasFS(jugadorId, fechaBajaStr);
}

export async function loadPagosJugador(jugadorId) {
  return await loadPagosJugadorFS(jugadorId);
}

export async function savePagosJugador(jugadorId, pagos) {
  return await savePagosJugadorFS(jugadorId, pagos);
}

export async function deletePagosJugador(jugadorId) {
  return await deletePagosJugadorFS(jugadorId);
}

/* ----------------- Utils Generales (Sin cambios) ----------------- */
export function genId() {
  return "id-" + Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
}

export function todayISO() {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth()+1).padStart(2,"0")}-${String(d.getDate()).padStart(2,"0")}`;
}

export function fullJugadorName(j) {
  return [j.nombres, j.apellido_paterno, j.apellido_materno]
    .filter(Boolean)
    .join(" ")
    .trim() || "Jugador";
}

export function escapeHtml(str = "") {
  return str.toString().replace(/[&<>"']/g, s => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[s]));
}

export function sanitize(str = "") {
  return str.toString()
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase()
    .trim();
}

export function ensureIds(arr) {
  let changed = false;
  arr = arr.map(j => {
    if (!j.id) { j.id = genId(); changed = true; }
    return j;
  });
  return arr;
}

export function buildCategoryList(arr) {
  const set = new Set();
  arr.forEach(j => { if (j.categoria) set.add(j.categoria); });
  return Array.from(set).sort();
}

export function llenarFiltroCategorias(selectEl, cats) {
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

/* ----------------- Funciones Helper para Firebase ----------------- */
function limpiarDatosParaFirebase(objeto) {
  const objetoLimpio = {};
  
  for (const [clave, valor] of Object.entries(objeto)) {
    // Saltar valores null, undefined
    if (valor === null || valor === undefined) {
      continue;
    }
    
    // Si es string vacío, mantenerlo
    if (valor === '') {
      objetoLimpio[clave] = valor;
      continue;
    }
    
    // Si es un objeto, verificar que sea plano
    if (typeof valor === 'object' && !Array.isArray(valor)) {
      const objetoAnidado = {};
      for (const [subClave, subValor] of Object.entries(valor)) {
        if (subValor !== null && subValor !== undefined) {
          // Solo tipos primitivos permitidos
          if (typeof subValor === 'string' || typeof subValor === 'number' || typeof subValor === 'boolean') {
            objetoAnidado[subClave] = subValor;
          }
        }
      }
      if (Object.keys(objetoAnidado).length > 0) {
        objetoLimpio[clave] = objetoAnidado;
      }
    } else {
      // Tipos primitivos directamente
      objetoLimpio[clave] = valor;
    }
  }
  
  return objetoLimpio;
}

/* ----------------- Funciones de Migración (Para desarrollo) ----------------- */
export async function migrarDatosLocalStorageAFirebase() {
  console.log('Iniciando migración de localStorage a Firebase...');
  
  try {
    // Migrar jugadores
    const jugadoresLS = JSON.parse(localStorage.getItem("jugadores")) || [];
    console.log(`Encontrados ${jugadoresLS.length} jugadores en localStorage`);
    
    for (const jugador of jugadoresLS) {
      await saveJugadorFS(jugador);
      console.log(`Jugador ${jugador.id} migrado`);
    }
    
    // Migrar bajas
    const bajasLS = JSON.parse(localStorage.getItem("bajas")) || [];
    console.log(`Encontradas ${bajasLS.length} bajas en localStorage`);
    
    for (const baja of bajasLS) {
      await saveBajaFS(baja);
      console.log(`Baja ${baja.id} migrada`);
    }
    
    // Migrar pagos
    for (const jugador of jugadoresLS) {
      const pagosLS = JSON.parse(localStorage.getItem(`pagos_${jugador.id}`)) || [];
      if (pagosLS.length > 0) {
        await savePagosJugadorFS(jugador.id, pagosLS);
        console.log(`Pagos de ${jugador.id} migrados (${pagosLS.length} pagos)`);
      }
    }
    
    console.log('Migración completada exitosamente');
    return true;
  } catch (error) {
    console.error('Error en migración:', error);
    return false;
  }
}