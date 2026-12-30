document.addEventListener('DOMContentLoaded', async () => {
    await window.MagoData.listo;

    /* ══════════════════════════════════════════════════════════
       GUARDIA DE SESIÓN — esta página es SOLO para estudiantes
    ══════════════════════════════════════════════════════════ */
    const usuarioSesion = window.MagoData.getUsuarioActual();
    const rolActivo = window.MagoData.getRolActivo();

    if (!usuarioSesion || !rolActivo) {
        window.location.href = '../../INDEX.html';
        return;
    }
    if (rolActivo !== 'estudiante') {
        const destinoPorRol = {
            acudiente: '../PIA.html',
            administrador: '../PIS.html',
            profesor: '../PIS.html',
            director: '../PIS.html',
            coordinador: '../PIS.html',
            rector: '../PIS.html'
        };
        window.location.href = destinoPorRol[rolActivo] || '../PIS.html';
        return;
    }

    /* ══════════════════════════════════════════════════════════
       DATOS DEL ESTUDIANTE — tomados del usuario registrado en
       Administración; si no existe (ej. usuario nuevo sin perfil
       completo), se usan valores genéricos.
    ══════════════════════════════════════════════════════════ */
    const usuarioActivo = usuarioSesion.documento;
    const ESTUDIANTE = {
        nombre: usuarioSesion.nombre || 'Estudiante',
        grado: usuarioSesion.grupo || 'Sin grado asignado'
    };
    document.getElementById('personaNombre').textContent =
        `${ESTUDIANTE.nombre} — Grado ${ESTUDIANTE.grado} (Doc. ${usuarioActivo || '—'})`;

    /* ══════════════════════════════════════════════════════════
       "SOLICITADO A" — el enrutamiento ahora es estricto por
       PERSONA (no por rol genérico), así que el estudiante elige
       una persona concreta del personal institucional registrado
       en Administración (Profesor, Director, Coordinador, Rector,
       Administrador). Se envía su documento como
       solicitadoADocumento.
    ══════════════════════════════════════════════════════════ */
    const targetSelect = document.getElementById('targetPerson');
    const ROLES_DESTINATARIO = ['profesor', 'director', 'coordinador', 'rector', 'administrador'];
    const personal = window.MagoData.getUsuarios().filter(u => Array.isArray(u.roles) && u.roles.some(r => ROLES_DESTINATARIO.includes(r)));

    // Cada persona aparece UNA sola vez en la lista (una opción por
    // documento), mostrando su nombre y, entre paréntesis, su(s) rol(es)
    // institucional(es) — el estudiante elige a la persona, no a un rol.
    personal.forEach(p => {
        const rolesInstitucionales = p.roles.filter(r => ROLES_DESTINATARIO.includes(r));
        const etiquetas = rolesInstitucionales.map(rol =>
            (window.MagoData.ETIQUETAS_ROL[rol] || rol) + (rol === 'director' && p.grupo ? ' ' + p.grupo : '')
        );
        const option = document.createElement('option');
        option.value = p.documento;
        option.textContent = `${p.nombre} (${etiquetas.join(', ')})`;
        targetSelect.appendChild(option);
    });

    /* ══════════════════════════════════════════════════════════
       "LUGAR DE DESTINO" — lista configurable desde Administración
    ══════════════════════════════════════════════════════════ */
    const destinationSelect = document.getElementById('destination');
    const lugares = window.MagoData.getLugares();
    lugares.forEach(lugar => {
        const option = document.createElement('option');
        option.value = lugar;
        option.textContent = lugar;
        destinationSelect.appendChild(option);
    });

    /* ══════════════════════════════════════════════════════════
       RELOJ EN TIEMPO REAL PARA LA HORA DE SOLICITUD
    ══════════════════════════════════════════════════════════ */
    const timestampElem = document.getElementById('autoTimestamp');
    function updateClock() {
        const now = new Date();
        const timeString = now.toLocaleTimeString('es-CO', {
            hour: '2-digit',
            minute: '2-digit',
            second: '2-digit',
            hour12: true
        });
        if (timestampElem) timestampElem.textContent = timeString;
    }
    setInterval(updateClock, 1000);
    updateClock();

    /* ══════════════════════════════════════════════════════════
       ENVÍO DE SOLICITUD — ahora habla con la API real
    ══════════════════════════════════════════════════════════ */
    const form = document.getElementById('permissionForm');
    form.addEventListener('submit', async (e) => {
        e.preventDefault();

        const destinoTexto = document.getElementById('destination').selectedOptions[0].textContent;
        const solicitadoATexto = targetSelect.selectedOptions[0].textContent;
        const lugar = document.getElementById('destination').value;
        const solicitadoADocumento = targetSelect.value;

        try {
            await window.MagoData.crearPermiso({ lugar, solicitadoADocumento });
        } catch (err) {
            mostrarConfirmacion('Error: ' + err.message, true);
            return;
        }

        mostrarConfirmacion('Solicitud enviada correctamente a ' + solicitadoATexto + '.');
        form.reset();
        updateClock();
        await renderHistorial();
    });

    /* ══════════════════════════════════════════════════════════
       HISTORIAL DE SOLICITUDES DEL ESTUDIANTE ACTIVO
    ══════════════════════════════════════════════════════════ */
    async function renderHistorial() {
        const tbody = document.getElementById('historialBody');
        let requests;
        try {
            requests = await window.MagoData.getHistorialPermisos();
        } catch (err) {
            tbody.innerHTML = `<tr><td colspan="4" class="muted">Error al cargar el historial: ${err.message}</td></tr>`;
            return;
        }

        if (requests.length === 0) {
            tbody.innerHTML = '<tr><td colspan="4" class="muted">Aún no tienes solicitudes registradas.</td></tr>';
            return;
        }

        tbody.innerHTML = requests.map(r => `
            <tr>
                <td class="font-mono">${r.fecha_solicitud || ''} · ${r.hora_solicitud || ''}</td>
                <td>${r.lugar || ''}</td>
                <td>${r.solicitado_a_nombre || r.solicitado_a_documento || ''}</td>
                <td><span class="status-pill ${r.estado}">${capitalizar(r.estado)}</span></td>
            </tr>
        `).join('');
    }

    function capitalizar(texto) {
        return texto ? texto.charAt(0).toUpperCase() + texto.slice(1) : texto;
    }

    function mostrarConfirmacion(mensaje, esError) {
        // Reemplaza el alert() original por un mensaje no bloqueante
        let aviso = document.getElementById('avisoEnvio');
        if (!aviso) {
            aviso = document.createElement('div');
            aviso.id = 'avisoEnvio';
            form.appendChild(aviso);
        }
        aviso.style.cssText = esError
            ? 'margin-top:1rem;padding:0.75rem;border-radius:8px;font-size:0.85rem;font-weight:600;text-align:center;background:rgba(198,40,40,0.12);color:#c62828;'
            : 'margin-top:1rem;padding:0.75rem;border-radius:8px;font-size:0.85rem;font-weight:600;text-align:center;background:rgba(22,163,74,0.12);color:#16a34a;';
        aviso.textContent = (esError ? '⚠️ ' : '✅ ') + mensaje;
        aviso.style.display = 'block';
        setTimeout(() => { aviso.style.display = 'none'; }, 4000);
    }

    await renderHistorial();
});
