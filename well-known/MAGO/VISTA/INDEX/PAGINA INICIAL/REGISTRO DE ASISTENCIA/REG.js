// ============ ESTUDIANTES Y DIRECTORES REALES (MagoData) ============
// Se leen los estudiantes reales registrados en Administración, filtrados
// por su campo "grupo".
const estudiantesPorGrupoCache = {};

function getEstudiantesDeGrupo(grupo) {
    if (!estudiantesPorGrupoCache[grupo]) {
        const reales = window.MagoData.findUsuariosPorRol('estudiante');
        estudiantesPorGrupoCache[grupo] = reales
            .filter(e => e.grupo === grupo)
            .map(e => ({ documento: e.documento, nombre: e.nombre }))
            .sort((a, b) => a.nombre.localeCompare(b.nombre));
    }
    return estudiantesPorGrupoCache[grupo];
}

function getDirectorDeGrupo(grupo) {
    const grupos = window.MagoData.getGrupos();
    const g = grupos.find(x => x.codigo === grupo);
    if (g && g.directorDocumento) {
        const director = window.MagoData.findUsuario(g.directorDocumento);
        if (director) return director.nombre;
    }
    return 'Sin director asignado';
}

// Variables globales
let asistenciaActual = {};
let grupoActual = null;

// Datos de la sesión activa (se completan en iniciar(), tras esperar
// window.MagoData.listo — antes de eso no hay caché ni sesión confiable).
let rolActivo = null;
let usuarioActivo = null;
let usuarioRegistrado = null;
let nombreActivo = null;
let ETIQUETAS_ROL = {};
let materiasProfesor = {};
let GRUPO_DEL_DIRECTOR = null;
let MATERIAS_DEL_PROFESOR = [];
let GRUPOS_DEL_COORDINADOR = [];

async function iniciar() {
    await window.MagoData.listo;

    /* ══════════════════════════════════════════════════════════
       GUARDIA DE SESIÓN / ACCESO POR ROL
       Acceso: Administrador, Profesor, Director de Grupo, Coordinador.
       Estudiante, Acudiente y Rector no pueden registrar asistencia.
    ══════════════════════════════════════════════════════════ */
    const ROLES_CON_ACCESO = ['administrador', 'profesor', 'director', 'coordinador'];
    const usuarioSesion = window.MagoData.getUsuarioActual();
    rolActivo = window.MagoData.getRolActivo();

    if (!usuarioSesion || !rolActivo) {
        window.location.href = '../../INDEX.html';
        return;
    }
    if (!ROLES_CON_ACCESO.includes(rolActivo)) {
        const destinoPorRol = { estudiante: '../PIE.html', acudiente: '../PIA.html', rector: '../PIS.html' };
        window.location.href = destinoPorRol[rolActivo] || '../PIS.html';
        return;
    }

    usuarioActivo = usuarioSesion.documento;
    usuarioRegistrado = usuarioSesion;
    ETIQUETAS_ROL = window.MagoData.ETIQUETAS_ROL;
    nombreActivo = usuarioRegistrado.nombre || ETIQUETAS_ROL[rolActivo];
    GRUPO_DEL_DIRECTOR = usuarioRegistrado.grupo || '11°1'; // grupo a cargo del director

    // Qué grupos ven cada materia — se gestiona desde Administración.
    materiasProfesor = window.MagoData.getMateriaGrupos();

    // Materias asignadas al profesor en sesión (Administración); si el
    // usuario no tiene ninguna asignada, no verá materias para elegir.
    MATERIAS_DEL_PROFESOR = usuarioRegistrado.materias || [];
    // Grupos asignados al coordinador en sesión (Administración); si el
    // usuario no tiene ninguno asignado, no verá grupos para elegir.
    GRUPOS_DEL_COORDINADOR = usuarioRegistrado.grupos || [];

    document.getElementById('personaNombre').textContent =
        `${nombreActivo} (Doc. ${usuarioActivo || '—'})`;
    document.getElementById('personaRolBadge').textContent = ETIQUETAS_ROL[rolActivo];

    const fechaInput = document.getElementById('fechaClase');
    if (fechaInput && !fechaInput.value) {
        fechaInput.value = new Date().toISOString().split('T')[0];
    }

    inicializarMateria();
    inicializarCorreccionMateria();
    inicializarFirma();
    await actualizarEstadisticas();
    actualizarDatosDelSistema();

    const corrFechaInput = document.getElementById('corrFecha');
    if (corrFechaInput && !corrFechaInput.value) {
        corrFechaInput.value = new Date().toISOString().split('T')[0];
    }
}

document.addEventListener('DOMContentLoaded', () => {
    iniciar();
});

// ============ LÓGICA DE DESPLEGABLES: MATERIA → GRUPO ============
function inicializarMateria() {
    const materiaSelect = document.getElementById('materia');
    let materiasDisponibles = window.MagoData.getMaterias();

    // El Director de Grupo también debe ver solo SUS materias asignadas
    // (su área + "Dirección de Grupo"), nunca todas las que ve su grupo —
    // antes solo se filtraba para "profesor" y el director veía de más.
    if (rolActivo === 'profesor' || rolActivo === 'director') {
        materiasDisponibles = materiasDisponibles.filter(m => MATERIAS_DEL_PROFESOR.includes(m));
    }

    if (materiasDisponibles.length === 0) {
        materiaSelect.innerHTML = '<option value="">No tienes materias asignadas</option>';
        materiaSelect.disabled = true;
        return;
    }

    materiaSelect.disabled = false;
    materiaSelect.innerHTML = '<option value="">🔽 Selecciona una materia</option>' +
        materiasDisponibles.map(m => `<option value="${m}">📖 ${m}</option>`).join('');
}

function actualizarGruposPorMateria() {
    const materia = document.getElementById('materia').value;
    const grupoSelect = document.getElementById('grupo');
    document.getElementById('studentsSection').style.display = 'none';

    if (!materia) {
        grupoSelect.disabled = true;
        grupoSelect.innerHTML = '<option value="">🔽 Primero selecciona una materia</option>';
        return;
    }

    // El Director de Grupo solo registra la asistencia de su propio
    // grupo, sin importar la materia seleccionada.
    if (rolActivo === 'director') {
        grupoSelect.innerHTML = `<option value="${GRUPO_DEL_DIRECTOR}">📚 ${GRUPO_DEL_DIRECTOR} (${getEstudiantesDeGrupo(GRUPO_DEL_DIRECTOR).length} estudiantes)</option>`;
        grupoSelect.disabled = true; // ya viene preseleccionado, no hay otra opción
        grupoActual = GRUPO_DEL_DIRECTOR;
        cargarEstudiantes(GRUPO_DEL_DIRECTOR);
        return;
    }

    // Administrador y Profesor: grupos donde se dicta esa materia.
    // Coordinador: además, solo entre los grupos que tiene asignados.
    let grupos = materiasProfesor[materia] || [];
    if (rolActivo === 'coordinador') {
        grupos = grupos.filter(g => GRUPOS_DEL_COORDINADOR.includes(g));
    }

    grupoSelect.disabled = false;
    if (grupos.length === 0) {
        grupoSelect.innerHTML = '<option value="">No tienes grupos asignados para esta materia</option>';
        return;
    }
    grupoSelect.innerHTML = '<option value="">🔽 Selecciona un grupo</option>' +
        grupos.map(g => `<option value="${g}">📚 ${g} (${getEstudiantesDeGrupo(g).length} estudiantes)</option>`).join('');
}

// ============ CARGA DE ESTUDIANTES ============
function cargarEstudiantes(grupo) {
    if (!grupo) {
        grupo = document.getElementById("grupo").value;
    }

    if (!grupo) {
        document.getElementById("studentsSection").style.display = "none";
        return;
    }

    grupoActual = grupo;
    const estudiantes = getEstudiantesDeGrupo(grupo);

    if (!asistenciaActual[grupo]) {
        asistenciaActual[grupo] = {};
        estudiantes.forEach(est => {
            asistenciaActual[grupo][est.documento] = null;
        });
    }

    document.getElementById("currentGroup").textContent = grupo;
    document.getElementById("studentCount").textContent = estudiantes.length;
    document.getElementById("currentDirector").textContent = getDirectorDeGrupo(grupo);
    document.getElementById("currentDirector").parentElement.style.display = "";

    const tbody = document.getElementById("studentsTableBody");
    if (estudiantes.length === 0) {
        tbody.innerHTML = `
            <tr>
                <td colspan="3" style="text-align:center; color: var(--text-secondary); padding: 1.2rem;">
                    Este grupo aún no tiene estudiantes registrados en Administración.
                </td>
            </tr>
        `;
    } else {
        tbody.innerHTML = estudiantes.map((estudiante, index) => {
            const estadoActual = asistenciaActual[grupo][estudiante.documento];
            return `
                <tr>
                    <td><span class="student-number">${index + 1}</span></td>
                    <td>👤 ${estudiante.nombre}</td>
                    <td>
                        <div class="attendance-buttons">
                            <button type="button" class="attendance-btn presente ${estadoActual === 'Asistió' ? 'active' : ''}"
                                    onclick="registrarEstado('${grupo}', '${estudiante.documento}', 'Asistió', this)">
                                ✅ Asistió
                            </button>
                            <button type="button" class="attendance-btn falto ${estadoActual === 'Faltó' ? 'active' : ''}"
                                    onclick="registrarEstado('${grupo}', '${estudiante.documento}', 'Faltó', this)">
                                ❌ Faltó
                            </button>
                            <button type="button" class="attendance-btn tarde ${estadoActual === 'Llegada tarde' ? 'active' : ''}"
                                    onclick="registrarEstado('${grupo}', '${estudiante.documento}', 'Llegada tarde', this)">
                                ⏰ Llegada tarde
                            </button>
                            <button type="button" class="attendance-btn excusa ${estadoActual === 'Inasistencia con excusa' ? 'active' : ''}"
                                    onclick="registrarEstado('${grupo}', '${estudiante.documento}', 'Inasistencia con excusa', this)">
                                📄 Con excusa
                            </button>
                        </div>
                    </td>
                </tr>
            `;
        }).join('');
    }

    document.getElementById("studentsSection").style.display = "block";
    actualizarProgreso(grupo);
}

function registrarEstado(grupo, documento, estado, boton) {
    asistenciaActual[grupo][documento] = estado;

    const botones = boton.parentElement.querySelectorAll('.attendance-btn');
    botones.forEach(btn => btn.classList.remove('active'));
    boton.classList.add('active');

    actualizarProgreso(grupo);
}

function actualizarProgreso(grupo) {
    if (!asistenciaActual[grupo]) return;

    const total = Object.keys(asistenciaActual[grupo]).length;
    const registrados = Object.values(asistenciaActual[grupo]).filter(v => v !== null).length;
    const porcentaje = (registrados / total) * 100;

    document.getElementById("progressFill").style.width = porcentaje + "%";
}

// ============ FIRMA REAL DEL USUARIO EN SESIÓN ============
// Ya no se dibuja ni se carga una firma en esta página: se trae la
// firma registrada en Administración para el usuario en sesión. Si
// no tiene una firma dibujada (imagen), se usa su nombre y documento
// como respaldo, igual que en Autorización de Permisos.
function inicializarFirma() {
    const contenedor = document.getElementById('signatureDisplay');
    if (!contenedor) return;
    const firmaRegistrada = usuarioRegistrado ? usuarioRegistrado.firma : null;

    if (firmaRegistrada && firmaRegistrada.startsWith('data:image')) {
        contenedor.innerHTML = `<img src="${firmaRegistrada}" alt="Firma registrada">`;
    } else {
        contenedor.innerHTML = `
            <div class="signature-fallback">
                <span class="signature-fallback-name">${nombreActivo}</span>
                <span class="signature-fallback-doc">Doc. ${usuarioActivo || '—'}</span>
            </div>
        `;
    }
}

function obtenerFirmaParaGuardar() {
    const firmaRegistrada = usuarioRegistrado ? usuarioRegistrado.firma : null;
    if (firmaRegistrada && firmaRegistrada.startsWith('data:image')) return firmaRegistrada;
    return `${nombreActivo} · Doc. ${usuarioActivo || '—'}`;
}

// ============ GUARDAR ASISTENCIA ============
async function guardarAsistencia() {
    const grupo = grupoActual;
    const materia = document.getElementById("materia").value;
    const sesion = document.getElementById("sesionClase").value;
    const fechaClase = document.getElementById("fechaClase").value;
    const firma = obtenerFirmaParaGuardar();

    if (!materia) {
        mostrarMensaje("⚠️ Selecciona la materia", "error");
        return;
    }
    if (!grupo) {
        mostrarMensaje("⚠️ Selecciona un grupo", "error");
        return;
    }

    const estudiantesGrupo = getEstudiantesDeGrupo(grupo);
    if (estudiantesGrupo.length === 0) {
        mostrarMensaje("⚠️ Este grupo no tiene estudiantes registrados en Administración", "error");
        return;
    }
    const estudiantesSinRegistro = Object.entries(asistenciaActual[grupo] || {})
        .filter(([_, estado]) => estado === null)
        .map(([documento]) => documento);

    if (estudiantesSinRegistro.length > 0) {
        mostrarMensaje(`⚠️ Falta registrar ${estudiantesSinRegistro.length} estudiantes`, "error");
        return;
    }

    if (!fechaClase) {
        mostrarMensaje("⚠️ Selecciona la fecha de la clase", "error");
        return;
    }

    const registros = Object.entries(asistenciaActual[grupo]).map(([documento, estado]) => ({
        estudianteDocumento: documento,
        estado: estado
    }));

    try {
        const guardados = await window.MagoData.guardarLoteAsistencia({
            grupo, materia, sesion, fecha: fechaClase, firma, registros
        });

        asistenciaActual[grupo] = {};
        cargarEstudiantes(grupo);

        mostrarMensaje(`✅ Asistencia de ${grupo} registrada (${guardados} estudiantes)`, "success");

        // Fix #3: "Resumen del día" y "Ausentes hoy" se refrescan con los
        // totales ya calculados en el servidor contra la fecha real de hoy.
        await actualizarEstadisticas();
    } catch (err) {
        mostrarMensaje("⚠️ No se pudo guardar la asistencia: " + err.message, "error");
    }
}

// ============ DATOS REALES DEL SISTEMA (panel lateral / pie) ============
function actualizarDatosDelSistema() {
    const grupos = window.MagoData.getGrupos();
    const totalEstudiantes = window.MagoData.findUsuariosPorRol('estudiante').length;
    const totalDirectores = grupos.filter(g => g.directorDocumento).length;

    ['statGrupos', 'statGruposFooter'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = grupos.length;
    });
    ['statDirectores', 'statDirectoresFooter'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = totalDirectores;
    });
    ['statEstudiantes', 'statEstudiantesFooter'].forEach(id => {
        const el = document.getElementById(id);
        if (el) el.textContent = totalEstudiantes;
    });
}

// ============ ESTADÍSTICAS ============
// Fix #3: antes "Resumen del día" y "Estudiantes ausentes (hoy)" se
// calculaban comparando new Date().toLocaleDateString('es-CO') (formato
// D/M/AAAA) contra fechas guardadas en formato ISO en localStorage, así
// que nunca coincidían. Ahora se piden ya calculados al servidor, que
// compara contra la fecha real de hoy (CURDATE()).
async function actualizarEstadisticas() {
    try {
        const resumen = await window.MagoData.getResumenHoy();
        document.getElementById("totalHoy").textContent = resumen.total;
        document.getElementById("presentesHoy").textContent = resumen.presentes;
        document.getElementById("ausentesHoy").textContent = resumen.ausentes;
        document.getElementById("tardanzasHoy").textContent = resumen.tardanzas;
    } catch (err) {
        mostrarMensaje("⚠️ No se pudo cargar el resumen del día: " + err.message, "error");
    }

    await mostrarAusentesHoy();
}

async function mostrarAusentesHoy() {
    const container = document.getElementById("ausentesList");
    let ausentesHoy;
    try {
        ausentesHoy = await window.MagoData.getAusentesHoy(20);
    } catch (err) {
        container.innerHTML = `<p class="muted">No se pudieron cargar los ausentes de hoy: ${err.message}</p>`;
        return;
    }

    if (ausentesHoy.length === 0) {
        container.innerHTML = '<p class="muted">✅ No hay ausentes registrados hoy</p>';
        return;
    }

    container.innerHTML = ausentesHoy.map(r => `
        <div class="ausente-item">
            <div class="ausente-nombre">${r.nombre}</div>
            <div class="ausente-info">
                <span class="curso-badge">${r.grupo}</span>
                <span class="motivo-badge">${r.estado}</span>
            </div>
        </div>
    `).join('');
}

// ============ CORREGIR ASISTENCIA YA REGISTRADA ============
let registrosEnEdicion = [];
let cambiosPendientes = {};

function inicializarCorreccionMateria() {
    const sel = document.getElementById('corrMateria');
    if (!sel) return;
    let materiasDisponibles = window.MagoData.getMaterias();

    // El Director de Grupo también debe ver solo SUS materias asignadas
    // (su área + "Dirección de Grupo"), nunca todas las que ve su grupo —
    // antes solo se filtraba para "profesor" y el director veía de más.
    if (rolActivo === 'profesor' || rolActivo === 'director') {
        materiasDisponibles = materiasDisponibles.filter(m => MATERIAS_DEL_PROFESOR.includes(m));
    }

    if (materiasDisponibles.length === 0) {
        sel.innerHTML = '<option value="">No tienes materias asignadas</option>';
        sel.disabled = true;
        return;
    }

    sel.disabled = false;
    sel.innerHTML = '<option value="">🔽 Selecciona una materia</option>' +
        materiasDisponibles.map(m => `<option value="${m}">📖 ${m}</option>`).join('');
}

function actualizarCorreccionGrupos() {
    const materia = document.getElementById('corrMateria').value;
    const grupoSelect = document.getElementById('corrGrupo');
    document.getElementById('correccionResultado').style.display = 'none';
    document.getElementById('correccionSinResultados').style.display = 'none';

    if (!materia) {
        grupoSelect.disabled = true;
        grupoSelect.innerHTML = '<option value="">🔽 Primero selecciona una materia</option>';
        return;
    }

    // Igual que en el registro: el Director solo corrige su propio grupo,
    // y el Coordinador solo entre los grupos que tiene asignados.
    if (rolActivo === 'director') {
        grupoSelect.innerHTML = `<option value="${GRUPO_DEL_DIRECTOR}">📚 ${GRUPO_DEL_DIRECTOR}</option>`;
        grupoSelect.disabled = true;
        return;
    }

    let grupos = materiasProfesor[materia] || [];
    if (rolActivo === 'coordinador') {
        grupos = grupos.filter(g => GRUPOS_DEL_COORDINADOR.includes(g));
    }

    grupoSelect.disabled = false;
    if (grupos.length === 0) {
        grupoSelect.innerHTML = '<option value="">No tienes grupos asignados para esta materia</option>';
        return;
    }
    grupoSelect.innerHTML = '<option value="">🔽 Selecciona un grupo</option>' +
        grupos.map(g => `<option value="${g}">📚 ${g}</option>`).join('');
}

async function buscarRegistrosParaCorregir() {
    const fecha = document.getElementById('corrFecha').value;
    const sesion = document.getElementById('corrSesion').value;
    const materia = document.getElementById('corrMateria').value;
    const grupo = document.getElementById('corrGrupo').value;

    const resultadoDiv = document.getElementById('correccionResultado');
    const sinResultadosDiv = document.getElementById('correccionSinResultados');

    if (!fecha || !materia || !grupo) {
        resultadoDiv.style.display = 'none';
        sinResultadosDiv.style.display = 'none';
        mostrarMensajeCorreccion('⚠️ Selecciona fecha, materia y grupo', 'error');
        return;
    }

    try {
        registrosEnEdicion = await window.MagoData.getParaCorregir({ fecha, sesion, materia, grupo });
    } catch (err) {
        resultadoDiv.style.display = 'none';
        sinResultadosDiv.style.display = 'none';
        mostrarMensajeCorreccion('⚠️ No se pudieron buscar los registros: ' + err.message, 'error');
        return;
    }
    cambiosPendientes = {};

    if (registrosEnEdicion.length === 0) {
        resultadoDiv.style.display = 'none';
        sinResultadosDiv.style.display = 'block';
        return;
    }

    sinResultadosDiv.style.display = 'none';
    resultadoDiv.style.display = 'block';
    renderCorreccionTabla();
}

function renderCorreccionTabla() {
    const tbody = document.getElementById('correccionTableBody');
    tbody.innerHTML = registrosEnEdicion.map((r, index) => {
        const estadoActual = cambiosPendientes.hasOwnProperty(r.id) ? cambiosPendientes[r.id] : r.estado;
        return `
            <tr>
                <td><span class="student-number">${index + 1}</span></td>
                <td>👤 ${r.nombre}</td>
                <td>
                    <div class="attendance-buttons">
                        <button type="button" class="attendance-btn presente ${estadoActual === 'Asistió' ? 'active' : ''}"
                                onclick="corregirEstado('${r.id}', 'Asistió', this)">✅ Asistió</button>
                        <button type="button" class="attendance-btn falto ${estadoActual === 'Faltó' ? 'active' : ''}"
                                onclick="corregirEstado('${r.id}', 'Faltó', this)">❌ Faltó</button>
                        <button type="button" class="attendance-btn tarde ${estadoActual === 'Llegada tarde' ? 'active' : ''}"
                                onclick="corregirEstado('${r.id}', 'Llegada tarde', this)">⏰ Llegada tarde</button>
                        <button type="button" class="attendance-btn excusa ${estadoActual === 'Inasistencia con excusa' ? 'active' : ''}"
                                onclick="corregirEstado('${r.id}', 'Inasistencia con excusa', this)">📄 Con excusa</button>
                    </div>
                </td>
            </tr>
        `;
    }).join('');
}

function corregirEstado(id, nuevoEstado, boton) {
    cambiosPendientes[id] = nuevoEstado;
    const botones = boton.parentElement.querySelectorAll('.attendance-btn');
    botones.forEach(btn => btn.classList.remove('active'));
    boton.classList.add('active');
}

async function guardarCorrecciones() {
    const idsCambiados = Object.keys(cambiosPendientes);
    if (idsCambiados.length === 0) {
        mostrarMensajeCorreccion('⚠️ No hay cambios para guardar', 'error');
        return;
    }

    try {
        await window.MagoData.corregirAsistencia(cambiosPendientes);
    } catch (err) {
        mostrarMensajeCorreccion('⚠️ No se pudieron guardar las correcciones: ' + err.message, 'error');
        return;
    }

    registrosEnEdicion = registrosEnEdicion.map(r =>
        cambiosPendientes.hasOwnProperty(String(r.id))
            ? Object.assign({}, r, { estado: cambiosPendientes[String(r.id)] })
            : r
    );
    cambiosPendientes = {};
    renderCorreccionTabla();

    mostrarMensajeCorreccion(`✅ Correcciones guardadas (${idsCambiados.length} estudiante(s))`, 'success');

    // Fix #3: las correcciones también pueden afectar el resumen/ausentes
    // de hoy, así que se refrescan igual que al guardar un registro nuevo.
    await actualizarEstadisticas();
}

function mostrarMensajeCorreccion(texto, tipo) {
    const mensajeDiv = document.getElementById('mensajeCorreccion') || document.getElementById('correccionSinResultados');
    if (!mensajeDiv) return;
    mensajeDiv.textContent = texto;
    mensajeDiv.style.display = 'block';
    if (mensajeDiv.id === 'mensajeCorreccion') {
        mensajeDiv.style.color = tipo === 'error' ? 'var(--danger)' : 'var(--success)';
        mensajeDiv.style.background = tipo === 'error' ? 'var(--danger-bg)' : 'var(--success-bg)';
        setTimeout(() => { mensajeDiv.style.display = 'none'; }, 4000);
    }
}

function mostrarMensaje(texto, tipo) {
    const mensajeDiv = document.getElementById("mensaje");
    mensajeDiv.textContent = texto;
    mensajeDiv.style.color = tipo === "error" ? "var(--danger)" : "var(--success)";
    mensajeDiv.style.background = tipo === "error" ? "var(--danger-bg)" : "var(--success-bg)";
    mensajeDiv.style.display = "block";

    setTimeout(() => {
        mensajeDiv.style.display = "none";
    }, 4000);
}
