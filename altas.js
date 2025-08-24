// Variables globales del formulario
let form, fechaNacimientoInput, edadAniosInput, edadMesesInput, direccionTutorInput;

// Esperar a que el DOM esté listo
document.addEventListener('DOMContentLoaded', () => {
    console.log('DOM Content Loaded - Iniciando configuración...');
    
    // Inicializar variables del formulario
    form = document.getElementById("formAltaJugador");
    fechaNacimientoInput = document.getElementById("fechaNacimiento");
    edadAniosInput = document.getElementById("edadAnios");
    edadMesesInput = document.getElementById("edadMeses");
    direccionTutorInput = document.getElementById("direccionTutor");

    // CONFIGURAR MENÚ - PRIORITARIO
    configurarMenu();
    
    // Configurar formulario
    configurarFormulario();
    
    // Establecer fecha de registro automáticamente
    const fechaRegistroInput = document.querySelector('input[name="fecha_registro"]');
    if (fechaRegistroInput && !fechaRegistroInput.value) {
        const hoy = new Date().toISOString().split('T')[0];
        fechaRegistroInput.value = hoy;
    }
});

// Configurar menú lateral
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
            console.log('¡Clic en botón de menú detectado!');
            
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
        
        console.log('✅ Menú configurado correctamente');
    } else {
        console.error('❌ Error: No se encontraron elementos del menú');
    }
}

// Configurar eventos del formulario
function configurarFormulario() {
    if (!form) {
        console.error('Formulario no encontrado');
        return;
    }

    console.log('Configurando formulario...');

    // Calcular edad automáticamente
    if (fechaNacimientoInput) {
        fechaNacimientoInput.addEventListener("change", calcularEdad);
    }

    // Mostrar campo NUI
    const tieneNui = document.getElementById("tieneNui");
    const nuiField = document.getElementById("nuiField");
    const nuiInput = document.getElementById("nuiInput");

    if (tieneNui && nuiField && nuiInput) {
        tieneNui.addEventListener("change", () => {
            const show = tieneNui.value === "si";
            nuiField.style.display = show ? "block" : "none";
            nuiInput.disabled = !show;
            if (!show) nuiInput.value = "";
        });
    }

    // Evento de envío del formulario
    form.addEventListener("submit", manejarEnvioFormulario);
    
    // Validación en tiempo real
    form.addEventListener('input', (e) => {
        if (e.target.hasAttribute('required')) {
            if (e.target.value.trim()) {
                e.target.style.borderColor = '#28a745';
            } else {
                e.target.style.borderColor = '#dc3545';
            }
        }
    });
    
    console.log('✅ Formulario configurado');
}

// Calcular edad del jugador
function calcularEdad() {
    const fechaNac = new Date(fechaNacimientoInput.value);
    const hoy = new Date();

    if (fechaNac > hoy) {
        alert("La fecha de nacimiento no puede ser futura.");
        fechaNacimientoInput.value = "";
        return;
    }

    let edadAnio = hoy.getFullYear() - fechaNac.getFullYear();
    let edadMes = hoy.getMonth() - fechaNac.getMonth();
    if (edadMes < 0) {
        edadAnio--;
        edadMes += 12;
    }

    edadAniosInput.value = edadAnio;
    edadMesesInput.value = edadMes;
    direccionTutorInput.disabled = edadAnio >= 18;
}

// Mostrar/ocultar pantalla de carga completa (SIMPLIFICADA)
function mostrarPantallaCarga(mostrar, texto = 'Guardando jugador...') {
    console.log(`Pantalla de carga: ${mostrar ? 'MOSTRAR' : 'OCULTAR'} - ${texto}`);
    
    const loadingScreen = document.getElementById('loadingScreen');
    const loadingText = document.querySelector('.loading-text');
    
    if (!loadingScreen) {
        console.error('Elemento loadingScreen no encontrado');
        return;
    }
    
    if (mostrar) {
        // Actualizar texto
        if (loadingText) {
            loadingText.textContent = texto;
        }
        
        // Mostrar pantalla de carga
        loadingScreen.style.display = 'flex';
        loadingScreen.style.position = 'fixed';
        loadingScreen.style.top = '0';
        loadingScreen.style.left = '0';
        loadingScreen.style.width = '100vw';
        loadingScreen.style.height = '100vh';
        loadingScreen.style.backgroundColor = 'rgba(0, 0, 0, 0.9)';
        loadingScreen.style.zIndex = '999999';
        
        // Bloquear scroll
        document.body.style.overflow = 'hidden';
        
        console.log('Pantalla de carga MOSTRADA');
    } else {
        // Ocultar pantalla de carga
        loadingScreen.style.display = 'none';
        
        // Restaurar scroll
        document.body.style.overflow = '';
        
        console.log('Pantalla de carga OCULTADA');
    }
}

// Comprimir imagen con mejor calidad y límites más altos
function comprimirImagen(file, maxWidth = 1200, quality = 0.9) {
    return new Promise((resolve) => {
        const canvas = document.createElement('canvas');
        const ctx = canvas.getContext('2d');
        const img = new Image();
        
        img.onload = function() {
            // Calcular nuevas dimensiones manteniendo proporción
            let { width, height } = img;
            
            if (width > maxWidth) {
                height = (height * maxWidth) / width;
                width = maxWidth;
            }
            
            // Para imágenes muy grandes, mantener buena resolución
            if (width < 800 && height < 800) {
                // Si la imagen es pequeña, no redimensionar tanto
                width = img.width;
                height = img.height;
            }
            
            // Redimensionar canvas
            canvas.width = width;
            canvas.height = height;
            
            // Mejor calidad de renderizado
            ctx.imageSmoothingEnabled = true;
            ctx.imageSmoothingQuality = 'high';
            
            // Dibujar imagen redimensionada
            ctx.drawImage(img, 0, 0, width, height);
            
            // Convertir a base64 con mejor calidad
            const compressedDataUrl = canvas.toDataURL('image/jpeg', quality);
            
            console.log(`Imagen comprimida: ${width}x${height}, calidad: ${quality}`);
            resolve(compressedDataUrl);
        };
        
        img.src = URL.createObjectURL(file);
    });
}

// Manejar envío del formulario (PANTALLA DE CARGA FORZADA)
async function manejarEnvioFormulario(e) {
    e.preventDefault();
    
    console.log('Formulario enviado');

    // Validar formulario
    if (!validarFormulario()) {
        alert('Por favor completa todos los campos requeridos');
        return;
    }

    // FORZAR pantalla de carga INMEDIATAMENTE
    mostrarPantallaCarga(true, 'Iniciando guardado...');
    
    // Pequeña pausa para asegurar que la pantalla aparezca
    await new Promise(resolve => setTimeout(resolve, 500));

    try {
        mostrarPantallaCarga(true, 'Conectando a Firebase...');
        
        // Esperar a que Firebase esté listo
        await waitForFirebase();
        
        console.log('Firebase confirmado, procesando datos...');
        mostrarPantallaCarga(true, 'Preparando datos del jugador...');

        const formData = new FormData(form);
        const jugador = {};

        // Convertir FormData a objeto (excluyendo archivos)
        formData.forEach((value, key) => {
            if (key !== 'imagen' && key !== 'archivero') {
                jugador[key] = value;
            }
        });

        console.log('Datos básicos del jugador:', jugador);

        // Procesar imagen de perfil con mejor calidad
        const imagenFile = formData.get("imagen");
        const archiveroFiles = formData.getAll("archivero");

        mostrarPantallaCarga(true, 'Procesando imagen de perfil...');
        await new Promise(resolve => setTimeout(resolve, 300)); // Pausa visual

        if (imagenFile && imagenFile.size > 0) {
            console.log('Procesando imagen de perfil...');
            
            // Mejor calidad para imagen de perfil
            const imagenComprimida = await comprimirImagen(imagenFile, 1200, 0.9);
            jugador.imagen = imagenComprimida;
            
            console.log('Imagen de perfil procesada');
        } else {
            jugador.imagen = "";
        }

        // Procesar archivero con mejor calidad
        await procesarArchiveroComprimido(archiveroFiles, jugador);
        
    } catch (error) {
        console.error('Error en el proceso:', error);
        mostrarPantallaCarga(false);
        showSaveStatus('❌ Error: ' + error.message, false);
    }
}

// Esperar a que Firebase esté listo
function waitForFirebase() {
  return new Promise((resolve, reject) => {
    let attempts = 0;
    const maxAttempts = 50;
    
    const checkFirebase = () => {
      if (window.firebaseDB && window.firebaseAddDoc && window.firebaseCollection) {
        console.log('Firebase está listo');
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

// Mostrar estado de guardado
function showSaveStatus(message, isSuccess = true) {
  const saveStatus = document.getElementById('saveStatus');
  const saveStatusText = document.getElementById('saveStatusText');
  
  if (saveStatus && saveStatusText) {
    saveStatusText.textContent = message;
    saveStatus.className = isSuccess ? 'save-status' : 'save-status error';
    saveStatus.classList.remove('hidden');
    
    setTimeout(() => {
      saveStatus.classList.add('hidden');
    }, 3000);
  }
}

// Mostrar estado de carga en botón
function mostrarEstadoCarga(loading) {
    const btnGuardar = document.getElementById('btnGuardar');
    const btnText = document.getElementById('btnText');
    const btnLoader = document.getElementById('btnLoader');
    
    if (btnGuardar && btnText && btnLoader) {
        if (loading) {
            btnText.classList.add('hidden');
            btnLoader.classList.remove('hidden');
            btnGuardar.disabled = true;
        } else {
            btnText.classList.remove('hidden');
            btnLoader.classList.add('hidden');
            btnGuardar.disabled = false;
        }
    }
}

// Procesar archivero con estructura compatible con Firebase
async function procesarArchiveroComprimido(files, jugador) {
    console.log('Iniciando procesamiento de archivero...');
    
    // En lugar de array complejo, usar object plano
    const archivero = {
        total_archivos: 0,
        archivos_info: {}
    };

    if (files && files.length > 0 && files[0].size > 0) {
        mostrarPantallaCarga(true, `Procesando ${files.length} archivo(s)...`);
        await new Promise(resolve => setTimeout(resolve, 1000)); // Pausa forzada
        
        archivero.total_archivos = files.length;
        
        for (let i = 0; i < files.length; i++) {
            const file = files[i];
            const archivoId = `archivo_${i + 1}`;
            
            console.log(`Procesando archivo ${i + 1}: ${file.name} (${(file.size / 1024 / 1024).toFixed(2)} MB)`);
            
            mostrarPantallaCarga(true, `Procesando: ${file.name}`);
            await new Promise(resolve => setTimeout(resolve, 800)); // Pausa visual
            
            try {
                let archivoUrl = "";
                
                // Si es imagen, comprimir
                if (file.type.startsWith('image/')) {
                    console.log('Comprimiendo imagen...');
                    mostrarPantallaCarga(true, `Comprimiendo: ${file.name}`);
                    
                    archivoUrl = await comprimirImagen(file, 1200, 0.85);
                } else {
                    // Para PDFs y otros documentos
                    if (file.size > 8 * 1024 * 1024) { // 8MB límite
                        throw new Error(`El archivo ${file.name} es demasiado grande (máximo 8MB)`);
                    }
                    
                    console.log('Procesando documento...');
                    mostrarPantallaCarga(true, `Cargando: ${file.name}`);
                    
                    archivoUrl = await new Promise((resolve) => {
                        const reader = new FileReader();
                        reader.onload = (event) => resolve(event.target.result);
                        reader.readAsDataURL(file);
                    });
                }
                
                // Guardar en estructura plana compatible con Firebase
                archivero.archivos_info[archivoId] = {
                    nombre: file.name,
                    tipo: file.type,
                    tamano: file.size,
                    url: archivoUrl,
                    fecha_subida: new Date().toISOString()
                };
                
                console.log(`✅ Archivo ${file.name} procesado exitosamente`);
                
            } catch (error) {
                console.error(`❌ Error procesando archivo ${file.name}:`, error);
                mostrarPantallaCarga(false);
                showSaveStatus(`❌ Error con archivo ${file.name}: ${error.message}`, false);
                return;
            }
        }
    } else {
        archivero.total_archivos = 0;
        archivero.archivos_info = {};
    }

    // Asignar estructura simplificada
    jugador.archivero = archivero;
    
    console.log('Archivero procesado, guardando jugador...');
    await guardarJugadorFirebase(jugador);
}

// Guardar jugador en Firebase con mejor manejo de errores
async function guardarJugadorFirebase(jugador) {
    try {
        console.log('🚀 Iniciando guardado en Firebase...');
        mostrarPantallaCarga(true, 'Preparando datos finales...');
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        // Verificar que Firebase esté listo
        if (!window.firebaseDB) {
            throw new Error('Firebase no está inicializado');
        }
        
        // Generar ID único
        jugador.id = "jugador_" + Date.now() + "_" + Math.random().toString(36).substr(2, 9);
        
        // Agregar metadatos básicos (sin objetos complejos)
        jugador.fecha_creacion = new Date().toISOString();
        jugador.timestamp = Date.now();
        jugador.version = "2.1";
        
        mostrarPantallaCarga(true, 'Verificando compatibilidad...');
        await new Promise(resolve => setTimeout(resolve, 800));
        
        // Limpiar datos para Firebase (eliminar undefined, null, etc.)
        const jugadorLimpio = limpiarDatosParaFirebase(jugador);
        
        // Verificar tamaño
        const jugadorJson = JSON.stringify(jugadorLimpio);
        const sizeInBytes = new Blob([jugadorJson]).size;
        const sizeInMB = sizeInBytes / (1024 * 1024);
        
        console.log(`📊 Tamaño del documento: ${sizeInMB.toFixed(2)} MB`);
        
        if (sizeInMB > 4) {
            throw new Error(`Datos demasiado grandes: ${sizeInMB.toFixed(2)} MB (máximo 4MB)`);
        }
        
        mostrarPantallaCarga(true, 'Enviando a Firebase...');
        await new Promise(resolve => setTimeout(resolve, 1000));
        
        console.log('📤 Enviando datos a Firebase...');
        console.log('Datos finales:', jugadorLimpio);
        
        // Guardar en Firebase
        const docRef = await window.firebaseAddDoc(
            window.firebaseCollection(window.firebaseDB, "jugadores"),
            jugadorLimpio
        );

        console.log('✅ Jugador guardado con ID:', docRef.id);

        mostrarPantallaCarga(true, '¡Éxito! Finalizando...');
        await new Promise(resolve => setTimeout(resolve, 1000));

        // Ocultar pantalla de carga
        mostrarPantallaCarga(false);
        
        // Mostrar éxito
        showSaveStatus('✅ Jugador registrado exitosamente');
        
        // Limpiar formulario
        form.reset();
        
        // Crear registro de pagos
        setTimeout(() => {
            crearRegistroPagosJugador(jugador.id);
        }, 1000);
        
    } catch (error) {
        console.error('❌ Error guardando jugador:', error);
        mostrarPantallaCarga(false);
        
        let mensajeError = '❌ Error desconocido';
        
        if (error.message.includes('invalid nested entity') || error.message.includes('nested')) {
            mensajeError = '❌ Error: Estructura de datos incompatible. Intenta con archivos más pequeños.';
        } else if (error.message.includes('demasiado grandes') || error.message.includes('too large')) {
            mensajeError = '❌ Error: Archivos muy grandes. Reduce el tamaño.';
        } else if (error.message.includes('network') || error.message.includes('connection')) {
            mensajeError = '❌ Error de conexión. Revisa tu internet.';
        } else {
            mensajeError = `❌ Error: ${error.message}`;
        }
        
        showSaveStatus(mensajeError, false);
    }
}

// Limpiar datos para que sean compatibles con Firebase
function limpiarDatosParaFirebase(objeto) {
    const objetoLimpio = {};
    
    for (const [clave, valor] of Object.entries(objeto)) {
        // Saltar valores null, undefined o vacíos
        if (valor === null || valor === undefined || valor === '') {
            continue;
        }
        
        // Si es un objeto, verificar que sea plano
        if (typeof valor === 'object' && !Array.isArray(valor)) {
            const objetoAnidado = {};
            for (const [subClave, subValor] of Object.entries(valor)) {
                if (subValor !== null && subValor !== undefined && subValor !== '') {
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

// Crear registro inicial de pagos para el jugador
async function crearRegistroPagosJugador(jugadorId) {
    try {
        const pagosIniciales = {
            jugador_id: jugadorId,
            fecha_creacion: new Date().toISOString(),
            pagos: []
        };
        
        await window.firebaseAddDoc(
            window.firebaseCollection(window.firebaseDB, `pagos_jugador_${jugadorId}`),
            pagosIniciales
        );
        
        console.log(`Registro de pagos creado para jugador ${jugadorId}`);
    } catch (error) {
        console.log('Error creando registro de pagos:', error);
    }
}

// Función para validar formulario
function validarFormulario() {
    const camposRequeridos = [
        'fecha_registro',
        'apellido_paterno', 
        'apellido_materno',
        'nombres',
        'fecha_nacimiento'
    ];
    
    let valido = true;
    
    camposRequeridos.forEach(nombreCampo => {
        const campo = form.querySelector(`[name="${nombreCampo}"]`);
        if (campo && !campo.value.trim()) {
            campo.style.borderColor = '#dc3545';
            valido = false;
            console.log(`Campo requerido vacío: ${nombreCampo}`);
        } else if (campo) {
            campo.style.borderColor = '';
        }
    });
    
    return valido;
}