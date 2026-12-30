/* ══════════════════════════════════════════════════════════════════
   MAGO-DATA.js
   Capa compartida de datos — AHORA respaldada por la API real (PHP +
   MySQL) en vez de localStorage. Mantiene, a propósito, los MISMOS
   nombres de función que usaba la versión de prueba (getUsuarios,
   findUsuario, guardarUsuario, getGrupos, etc.) para que el resto de
   páginas casi no tengan que cambiar: los datos se piden una vez al
   servidor al cargar la página y se guardan en una caché en memoria;
   esas funciones "get..."/"find..." siguen siendo síncronas y leen de
   esa caché. Lo único nuevo que debe hacer cada página es esperar a
   `window.MagoData.listo` antes de su primer render, y usar `await`
   en las acciones que escriben (guardar/eliminar/crear/quitar), que
   ahora sí hablan con el servidor y pueden fallar (p. ej. datos
   inválidos, sesión vencida).

   También expone las funciones nuevas de sesión (login/logout/me),
   asistencia y permisos que no existían en la versión de localStorage.
══════════════════════════════════════════════════════════════════ */
(function (global) {
    'use strict';

    // Mismo dominio: el front-end y /api/ se sirven desde mago.eduforja.com.
    const API_BASE = '/api/index.php';

    const ETIQUETAS_ROL = {
        administrador: 'Administrador',
        estudiante: 'Estudiante',
        acudiente: 'Acudiente',
        profesor: 'Profesor',
        director: 'Director de Grupo',
        coordinador: 'Coordinador',
        rector: 'Rector'
    };
    const ROLES_VALIDOS = ['estudiante', 'acudiente', 'profesor', 'director', 'coordinador', 'rector', 'administrador'];

    // ── Estado en memoria (la "caché" que reemplaza a localStorage) ──
    let csrfToken = '';
    let usuarioActual = null;   // { documento, nombre, roles, ... } | null
    let rolActivo = null;
    let cacheUsuarios = [];
    let cacheGrupos = [];
    let cacheLugares = [];
    let cacheMaterias = [];
    let cacheMateriaGrupos = {};

    // ── Llamada genérica a la API ──
    async function llamar(ruta, opciones = {}) {
        const init = {
            method: opciones.method || 'GET',
            credentials: 'same-origin',
            headers: {}
        };
        if (opciones.body !== undefined) {
            init.headers['Content-Type'] = 'application/json';
            init.body = JSON.stringify(opciones.body);
        }
        if (init.method !== 'GET') {
            init.headers['X-CSRF-Token'] = csrfToken;
        }
        let resp, datos;
        try {
            resp = await fetch(`${API_BASE}?r=${ruta}`, init);
            datos = await resp.json();
        } catch (err) {
            throw new Error('No se pudo conectar con el servidor. Revisa tu conexión e intenta de nuevo.');
        }
        if (!datos.ok) {
            throw new Error(datos.error || 'Ocurrió un error inesperado.');
        }
        return datos;
    }

    function get(ruta) { return llamar(ruta, { method: 'GET' }); }
    function post(ruta, body) { return llamar(ruta, { method: 'POST', body: body || {} }); }

    // ── Carga inicial: sesión + todo el directorio (usuarios, grupos,
    //    lugares, materias). Cada página debe esperar esta promesa antes
    //    de su primer render. Si no hay sesión activa, usuarioActual queda
    //    en null pero el directorio se sigue cargando igual (INDEX.html,
    //    que aún no tiene sesión, también necesita validar login contra
    //    datos reales). ──
    async function cargarTodo() {
        const csrf = await get('auth/csrf');
        csrfToken = csrf.csrf;

        try {
            const me = await get('auth/me');
            usuarioActual = me.usuario;
            rolActivo = me.rolActivo;
        } catch (err) {
            usuarioActual = null;
            rolActivo = null;
        }

        const [usuarios, grupos, lugares, materias] = await Promise.all([
            get('usuarios/listar').catch(() => ({ usuarios: [] })),
            get('grupos/listar').catch(() => ({ grupos: [] })),
            get('lugares/listar').catch(() => ({ lugares: [] })),
            get('materias/listar').catch(() => ({ materias: [], materiaGrupos: {} }))
        ]);
        cacheUsuarios = usuarios.usuarios || [];
        cacheGrupos = (grupos.grupos || []).map(g => ({ codigo: g.codigo, directorDocumento: g.directorDocumento || '' }));
        cacheLugares = lugares.lugares || [];
        cacheMaterias = materias.materias || [];
        cacheMateriaGrupos = materias.materiaGrupos || {};
    }

    // Vuelve a pedir todo al servidor (usada después de guardar/eliminar,
    // para que la caché en memoria quede igual de al día que antes quedaba
    // localStorage al escribir directamente en él).
    async function refrescar() {
        await cargarTodo();
    }

    const listo = cargarTodo();

    // ── SESIÓN ──
    async function login(documento, password, rol) {
        const r = await post('auth/login', { documento, password, rol });
        usuarioActual = r.usuario;
        rolActivo = r.rolActivo;
        csrfToken = r.csrf;
        return r.usuario;
    }
    async function logout() {
        try { await post('auth/logout'); } catch (err) { /* no importa si ya había expirado */ }
        usuarioActual = null;
        rolActivo = null;
    }
    function getUsuarioActual() { return usuarioActual; }
    function getRolActivo() { return rolActivo; }

    // ── USUARIOS (síncrono, lee de la caché) ──
    function getUsuarios() { return cacheUsuarios; }
    function findUsuario(documento) { return cacheUsuarios.find(u => u.documento === documento) || null; }
    function findUsuariosPorRol(rol) { return cacheUsuarios.filter(u => Array.isArray(u.roles) && u.roles.includes(rol)); }

    // Escrituras: van al servidor y, si sale bien, refrescan la caché
    // completa (un guardado de usuario puede afectar también a grupos —
    // p. ej. el director a cargo — así que se recarga todo, igual que
    // antes leer de nuevo localStorage ya reflejaba todos los cambios).
    async function guardarUsuario(usuario) {
        await post('usuarios/guardar', usuario);
        await refrescar();
    }
    async function eliminarUsuario(documento) {
        await post('usuarios/eliminar', { documento });
        await refrescar();
    }

    // ── GRUPOS ──
    function getGrupos() { return cacheGrupos; }
    async function crearGrupo(codigo) {
        await post('grupos/crear', { codigo });
        await refrescar();
    }
    async function quitarGrupo(codigo) {
        await post('grupos/quitar', { codigo });
        await refrescar();
    }
    async function getEstudiantesDeGrupo(codigo) {
        const r = await get(`grupos/estudiantes&codigo=${encodeURIComponent(codigo)}`);
        return r.estudiantes;
    }

    // ── LUGARES ──
    function getLugares() { return cacheLugares; }
    async function crearLugar(nombre) {
        await post('lugares/crear', { nombre });
        await refrescar();
    }
    async function quitarLugar(nombre) {
        await post('lugares/quitar', { nombre });
        await refrescar();
    }

    // ── MATERIAS ──
    function getMaterias() { return cacheMaterias; }
    function getMateriaGrupos() { return cacheMateriaGrupos; }
    function getGruposDeMateria(materia) { return cacheMateriaGrupos[materia] || []; }
    async function crearMateria(nombre, grupos) {
        await post('materias/crear', { nombre, grupos: grupos || [] });
        await refrescar();
    }
    async function quitarMateria(nombre) {
        await post('materias/quitar', { nombre });
        await refrescar();
    }
    async function setGruposDeMateria(nombre, grupos) {
        await post('materias/setGrupos', { nombre, grupos });
        await refrescar();
    }

    // ── ASISTENCIA (nuevo: antes no existía capa de datos para esto,
    //    cada página leía/calculaba directamente sobre mago_registros) ──
    async function guardarLoteAsistencia(datos) {
        return (await post('asistencias/guardarLote', datos)).guardados;
    }
    async function getResumenHoy() {
        return (await get('asistencias/resumenHoy')).resumen;
    }
    async function getAusentesHoy(limite) {
        return (await get(`asistencias/ausentesHoy${limite ? '&limite=' + limite : ''}`)).ausentes;
    }
    async function getParaCorregir({ fecha, sesion, materia, grupo }) {
        const qs = `&fecha=${encodeURIComponent(fecha)}&sesion=${encodeURIComponent(sesion)}&materia=${encodeURIComponent(materia)}&grupo=${encodeURIComponent(grupo)}`;
        return (await get('asistencias/paraCorregir' + qs)).registros;
    }
    async function corregirAsistencia(idsEstados) {
        return (await post('asistencias/corregir', { idsEstados })).corregidos;
    }
    // Totales (asistencias/faltas/llegadas tarde) de UN estudiante — usado
    // por el propio estudiante y por su(s) acudiente(s) (punto 2 de la
    // retroalimentación de los estudiantes).
    async function getTotalesEstudiante(documento) {
        return (await get(`asistencias/totalesEstudiante&documento=${encodeURIComponent(documento)}`)).totales;
    }
    // Detalle día/hora/materia/docente de la semana actual (lunes a hoy)
    // de un estudiante — para el portal del acudiente.
    async function getHistorialSemanalEstudiante(documento) {
        return (await get(`asistencias/historialSemanal&documento=${encodeURIComponent(documento)}`)).registros;
    }
    // Estudiantes a cargo del acudiente en sesión (puede ser más de uno).
    async function getMisEstudiantes() {
        return (await get('asistencias/misEstudiantes')).estudiantes;
    }

    // ── PERMISOS (nuevo: reemplaza el arreglo mago_requests) ──
    async function crearPermiso({ lugar, solicitadoADocumento, firma }) {
        return (await post('permisos/crear', { lugar, solicitadoADocumento, firma })).id;
    }
    // SOLO las solicitudes dirigidas a mí (enrutamiento estricto — fix #1:
    // antes cualquier rol institucional veía TODAS las solicitudes).
    async function getPermisosParaMi() {
        return (await get('permisos/paraMi')).solicitudes;
    }
    // Historial visible para el usuario en sesión (el propio si es
    // estudiante, o el de todos sus estudiantes a cargo si es acudiente).
    async function getHistorialPermisos() {
        return (await get('permisos/historial')).solicitudes;
    }
    async function decidirPermiso({ id, estado, firma }) {
        await post('permisos/decidir', { id, estado, firma });
    }

    global.MagoData = {
        listo, refrescar,
        ETIQUETAS_ROL, ROLES_VALIDOS,
        // sesión
        login, logout, getUsuarioActual, getRolActivo,
        // usuarios
        getUsuarios, findUsuario, findUsuariosPorRol, guardarUsuario, eliminarUsuario,
        // grupos
        getGrupos, crearGrupo, quitarGrupo, getEstudiantesDeGrupo,
        // lugares
        getLugares, crearLugar, quitarLugar,
        // materias
        getMaterias, getMateriaGrupos, getGruposDeMateria, crearMateria, quitarMateria, setGruposDeMateria,
        // asistencias
        guardarLoteAsistencia, getResumenHoy, getAusentesHoy, getParaCorregir, corregirAsistencia,
        getTotalesEstudiante, getHistorialSemanalEstudiante, getMisEstudiantes,
        // permisos
        crearPermiso, getPermisosParaMi, getHistorialPermisos, decidirPermiso
    };
})(window);
