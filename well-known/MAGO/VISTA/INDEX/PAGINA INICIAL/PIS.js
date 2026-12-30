(function () {
    /* ══════════════════════════════════════════════════════════════
       NAV ACTIVO + SCROLL SUAVE (lógica existente)
    ══════════════════════════════════════════════════════════════ */
    const navLinks = document.querySelectorAll('.nav-menu a');
    const currentPage = window.location.pathname.split('/').pop() || 'index.html';

    navLinks.forEach(link => {
        const linkHref = link.getAttribute('href').split('/').pop();
        if (linkHref === currentPage) {
            link.classList.add('active');
        } else if (currentPage !== 'index.html') {
            link.classList.remove('active');
        }
    });

    document.querySelectorAll('a[href^="#"]').forEach(anchor => {
        anchor.addEventListener('click', function (e) {
            const target = document.querySelector(this.getAttribute('href'));
            if (target) {
                e.preventDefault();
                target.scrollIntoView({ behavior: 'smooth' });
            }
        });
    });

    /* ══════════════════════════════════════════════════════════════
       INICIALIZACIÓN — espera a que MagoData tenga sesión + directorio
       cargados antes de pintar nada (patrón obligatorio del contrato).
    ══════════════════════════════════════════════════════════════ */
    document.addEventListener('DOMContentLoaded', async () => {
        await window.MagoData.listo;
        iniciar();
    });

    async function iniciar() {
    /* ══════════════════════════════════════════════════════════════
       GUARDIA DE SESIÓN
       Esta página es solo para los 5 roles "institucionales".
       Si no hay sesión activa o el rol no corresponde, se regresa
       al login. Estudiante y Acudiente tienen sus propios portales
       (PIE.html / PIA.html).
    ══════════════════════════════════════════════════════════════ */
    const ROLES_INSTITUCIONALES = ['administrador', 'profesor', 'coordinador', 'director', 'rector'];
    const usuarioRegistrado = window.MagoData.getUsuarioActual();
    const rolActivo = window.MagoData.getRolActivo();
    const usuarioActivo = usuarioRegistrado ? usuarioRegistrado.documento : null;

    if (!usuarioRegistrado || !rolActivo || !ROLES_INSTITUCIONALES.includes(rolActivo)) {
        window.location.href = '../INDEX.html';
        return;
    }

    /* ══════════════════════════════════════════════════════════════
       DATOS DE PRUEBA (sin backend todavía — reemplazar por datos
       reales de la BD cuando esté lista)
    ══════════════════════════════════════════════════════════════ */
    const DATA = {
        // Datos de ejemplo (no son cifras reales) — uno por cada uno de los
        // 24 grupos del colegio, para que el panel funcione sin importar a
        // qué grupo esté asignado el Director de Grupo que inició sesión.
        grupos: (function () {
            const codigos = [];
            ['6°', '7°', '8°', '9°', '10°', '11°'].forEach(grado => {
                ['1', '2', '3', '4'].forEach(sub => codigos.push(grado + sub));
            });
            return codigos.map((grupo, i) => ({
                grupo,
                faltasPromedio: Math.round((1.5 + (i * 37 % 50) / 10) * 10) / 10,
                asistenciaDia: 84 + (i * 7 % 15),
                asistenciaSemana: 82 + (i * 11 % 16)
            }));
        })(),
        materias: [
            { materia: 'Matemáticas', faltasPromedio: 4.5 },
            { materia: 'Español', faltasPromedio: 2.1 },
            { materia: 'Bases de Datos', faltasPromedio: 3.0 },
            { materia: 'Sistemas Operativos', faltasPromedio: 2.8 },
            { materia: 'Inglés', faltasPromedio: 3.6 },
            { materia: 'Educación Física', faltasPromedio: 1.2 }
        ],
        profesores: [
            { profesor: 'Roberto Martínez', faltasPromedio: 2.4, grupos: ['10°1', '10°2'] },
            { profesor: 'María López', faltasPromedio: 3.1, grupos: ['11°1', '11°2'] },
            { profesor: 'Carlos Osorio', faltasPromedio: 1.9, grupos: ['10°2'] },
            { profesor: 'Diana Restrepo', faltasPromedio: 4.0, grupos: ['11°1'] }
        ],
        estudiantes: [
            { nombre: 'Benítez Pérez, Santiago', grupo: '10°1', faltas: 9 },
            { nombre: 'Castro Ríos, Mateo', grupo: '11°2', faltas: 8 },
            { nombre: 'Delgado Morales, Lucía', grupo: '10°2', faltas: 7 },
            { nombre: 'Gómez Ruiz, Valentina', grupo: '11°1', faltas: 6 },
            { nombre: 'Herrera Soto, Andrés', grupo: '10°1', faltas: 6 }
        ]
    };

    // Grupo a cargo real de un Director de Grupo (si no tiene ninguno
    // asignado en Administración, se usa 11°1 como valor de respaldo).
    const GRUPO_DEL_DIRECTOR = (usuarioRegistrado && usuarioRegistrado.grupo) || '11°1';
    // Grupos asignados a un Coordinador en Administración (para filtrar
    // "profesores de sus grupos"); si no tiene ninguno, queda vacío.
    const GRUPOS_DEL_COORDINADOR = (usuarioRegistrado && Array.isArray(usuarioRegistrado.grupos)) ? usuarioRegistrado.grupos : [];

    /* ══════════════════════════════════════════════════════════════
       CONFIGURACIÓN DE DASHBOARD POR ROL
    ══════════════════════════════════════════════════════════════ */
    const ROLE_CONFIG = {
        administrador: {
            label: 'Administrador',
            badge: '🛠️ MAGO · Panel del Administrador',
            scope: 'global',
            scopeLabel: 'Institucional (todos los grupos)',
            showFaltasGrupo: true,
            showGrupoConMasFaltas: true,
            showFaltasMateria: true,
            showFaltasProfesor: 'todos',
            showAsistencia: true,
            showRegistro: true,
            showTop5: true
        },
        profesor: {
            label: 'Profesor',
            badge: '📘 MAGO · Panel del Profesor',
            scope: 'global',
            scopeLabel: 'Tus grupos',
            showFaltasGrupo: true,
            showGrupoConMasFaltas: true,
            showFaltasMateria: true,
            showFaltasProfesor: false,
            showAsistencia: false,
            showRegistro: true,
            showTop5: true
        },
        coordinador: {
            label: 'Coordinador',
            badge: '🗂️ MAGO · Panel del Coordinador',
            scope: 'global',
            scopeLabel: 'Institucional (todos los grupos)',
            showFaltasGrupo: true,
            showGrupoConMasFaltas: true,
            showFaltasMateria: true,
            showFaltasProfesor: 'asignados',
            showAsistencia: true,
            showRegistro: true,
            showTop5: true
        },
        director: {
            label: 'Director de Grupo',
            badge: '🎯 MAGO · Panel del Director de Grupo',
            scope: 'grupo',
            scopeLabel: 'Grupo ' + GRUPO_DEL_DIRECTOR,
            showFaltasGrupo: 'propio',
            showGrupoConMasFaltas: false,
            showFaltasMateria: true,
            showFaltasProfesor: 'todos',
            showAsistencia: true,
            showRegistro: true,
            showTop5: true
        },
        rector: {
            label: 'Rector',
            badge: '🏛️ MAGO · Panel del Rector',
            scope: 'global',
            scopeLabel: 'Institucional (todos los grupos)',
            showFaltasGrupo: true,
            showGrupoConMasFaltas: true,
            showFaltasMateria: true,
            showFaltasProfesor: 'todos',
            showAsistencia: true,
            showRegistro: false, // el Rector no tiene acceso al Registro de Asistencia
            showTop5: true
        }
    };

    const cfg = ROLE_CONFIG[rolActivo];
    const nombreActivo = (usuarioRegistrado && usuarioRegistrado.nombre) || cfg.label;

    /* ══════════════════════════════════════════════════════════════
       ENCABEZADO / HERO
    ══════════════════════════════════════════════════════════════ */
    document.getElementById('heroBadge').textContent = cfg.badge;
    document.getElementById('heroTitle').textContent = 'Panel del ' + cfg.label;
    document.getElementById('heroSubtitle').textContent =
        'Indicadores de asistencia y permisos correspondientes a tu rol · Alcance: ' + cfg.scopeLabel + '.';
    document.getElementById('scopeLabel').textContent = cfg.scopeLabel;

    /* ══════════════════════════════════════════════════════════════
       SIDEBAR: DATOS DE SESIÓN
    ══════════════════════════════════════════════════════════════ */
    document.getElementById('sidebarNombre').textContent = nombreActivo;
    document.getElementById('sidebarUsuario').textContent = usuarioActivo || '—';
    document.getElementById('sidebarRol').textContent = cfg.label;
    if (cfg.scope === 'grupo') {
        document.getElementById('sidebarGrupoItem').hidden = false;
        document.getElementById('sidebarGrupo').textContent = GRUPO_DEL_DIRECTOR;
    }

    /* ══════════════════════════════════════════════════════════════
       VISIBILIDAD DE ENLACES / MÓDULOS SEGÚN ROL
    ══════════════════════════════════════════════════════════════ */
    if (rolActivo === 'administrador') {
        const navAdminItem = document.getElementById('navAdminItem');
        if (navAdminItem) navAdminItem.hidden = false;
        const cardAdmin = document.getElementById('cardAdmin');
        if (cardAdmin) cardAdmin.hidden = false;
    }

    if (!cfg.showRegistro) {
        const navRegistro = document.getElementById('navRegistro');
        if (navRegistro) navRegistro.closest('li').remove();
        const heroBtnRegistro = document.getElementById('heroBtnRegistro');
        if (heroBtnRegistro) heroBtnRegistro.remove();
        const cardRegistro = document.getElementById('cardRegistro');
        if (cardRegistro) cardRegistro.remove();
    }

    /* ══════════════════════════════════════════════════════════════
       RENDER: TARJETAS KPI PRINCIPALES
    ══════════════════════════════════════════════════════════════ */
    const statsGrid = document.getElementById('statsGrid');
    const statCards = [];

    if (cfg.showAsistencia) {
        if (cfg.scope === 'grupo') {
            const g = DATA.grupos.find(x => x.grupo === GRUPO_DEL_DIRECTOR);
            statCards.push(kpiCard(g.asistenciaDia + '%', 'Asistencia Promedio del Día (su grupo)'));
            statCards.push(kpiCard(g.asistenciaSemana + '%', 'Asistencia Promedio de la Semana (su grupo)'));
        } else {
            const promDia = promedio(DATA.grupos.map(g => g.asistenciaDia));
            const promSemana = promedio(DATA.grupos.map(g => g.asistenciaSemana));
            statCards.push(kpiCard(promDia + '%', 'Asistencia Promedio del Día'));
            statCards.push(kpiCard(promSemana + '%', 'Asistencia Promedio de la Semana'));
        }
    }

    if (cfg.showGrupoConMasFaltas) {
        const peor = [...DATA.grupos].sort((a, b) => b.faltasPromedio - a.faltasPromedio)[0];
        statCards.push(kpiCard(peor.grupo, 'Grupo con Más Faltas', peor.faltasPromedio + ' faltas/prom.'));
    }

    if (cfg.showFaltasGrupo === 'propio') {
        const g = DATA.grupos.find(x => x.grupo === GRUPO_DEL_DIRECTOR);
        statCards.push(kpiCard(g.faltasPromedio, 'Promedio de Faltas del Grupo ' + GRUPO_DEL_DIRECTOR));
    }

    statsGrid.innerHTML = statCards.join('');

    /* ══════════════════════════════════════════════════════════════
       RENDER: DESGLOSES (RANKINGS) POR GRUPO / MATERIA / PROFESOR
    ══════════════════════════════════════════════════════════════ */
    const breakdownGrid = document.getElementById('breakdownGrid');
    const blocks = [];

    if (cfg.showFaltasGrupo === true) {
        blocks.push(rankingBlock(
            'Promedio de Faltas por Grupo',
            DATA.grupos.map(g => ({ label: g.grupo, value: g.faltasPromedio }))
        ));
    }

    if (cfg.showFaltasMateria) {
        const materias = cfg.scope === 'grupo' ? DATA.materias : DATA.materias; // mismas materias de prueba
        blocks.push(rankingBlock(
            'Promedio de Faltas por Materia',
            materias.map(m => ({ label: m.materia, value: m.faltasPromedio }))
        ));
    }

    if (cfg.showFaltasProfesor === 'todos') {
        blocks.push(rankingBlock(
            cfg.scope === 'grupo' ? 'Promedio de Faltas por Profesor (grupo ' + GRUPO_DEL_DIRECTOR + ')' : 'Promedio de Faltas por Profesor',
            DATA.profesores
                .filter(p => cfg.scope !== 'grupo' || p.grupos.includes(GRUPO_DEL_DIRECTOR))
                .map(p => ({ label: p.profesor, value: p.faltasPromedio }))
        ));
    } else if (cfg.showFaltasProfesor === 'asignados') {
        blocks.push(rankingBlock(
            'Promedio de Faltas por Profesor (grupos asignados: ' + (GRUPOS_DEL_COORDINADOR.length ? GRUPOS_DEL_COORDINADOR.join(', ') : 'ninguno') + ')',
            DATA.profesores
                .filter(p => p.grupos.some(g => GRUPOS_DEL_COORDINADOR.includes(g)))
                .map(p => ({ label: p.profesor, value: p.faltasPromedio }))
        ));
    }

    breakdownGrid.innerHTML = blocks.join('');
    if (blocks.length === 0) {
        document.getElementById('breakdownSection').hidden = true;
    }

    /* ══════════════════════════════════════════════════════════════
       RENDER: TOP 5 ESTUDIANTES CON MÁS FALTAS
    ══════════════════════════════════════════════════════════════ */
    if (cfg.showTop5) {
        const top5 = DATA.estudiantes
            .filter(e => cfg.scope !== 'grupo' || e.grupo === GRUPO_DEL_DIRECTOR)
            .sort((a, b) => b.faltas - a.faltas)
            .slice(0, 5);

        document.getElementById('top5Body').innerHTML = top5.map((e, i) => `
            <tr>
                <td><span class="top5-rank">${i + 1}</span></td>
                <td><strong>${e.nombre}</strong></td>
                <td>${e.grupo}</td>
                <td class="font-mono">${e.faltas}</td>
            </tr>
        `).join('');
    } else {
        document.getElementById('top5Section').hidden = true;
    }

    /* ══════════════════════════════════════════════════════════════
       FUNCIONES AUXILIARES DE RENDER
    ══════════════════════════════════════════════════════════════ */
    function promedio(valores) {
        const suma = valores.reduce((a, b) => a + b, 0);
        return Math.round((suma / valores.length) * 10) / 10;
    }

    function kpiCard(numero, etiqueta, subEtiqueta) {
        return `
            <div class="stat-card">
                <span class="stat-number${String(numero).length > 5 ? ' small' : ''}">${numero}</span>
                <span class="stat-label">${etiqueta}${subEtiqueta ? ' · ' + subEtiqueta : ''}</span>
            </div>
        `;
    }

    function rankingBlock(titulo, items) {
        const max = Math.max(...items.map(i => i.value), 1);
        const filas = items
            .sort((a, b) => b.value - a.value)
            .map(i => `
                <li>
                    <div class="ranking-row">
                        <span>${i.label}</span>
                        <span class="ranking-value">${i.value}</span>
                    </div>
                    <div class="ranking-bar"><div class="ranking-bar-fill" style="width:${(i.value / max) * 100}%;"></div></div>
                </li>
            `).join('');

        return `
            <div class="breakdown-block">
                <h4>${titulo}</h4>
                <ul class="ranking-list">${filas}</ul>
            </div>
        `;
    }
    }
})();
