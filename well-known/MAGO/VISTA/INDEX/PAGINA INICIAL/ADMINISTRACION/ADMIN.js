async function iniciar() {

    /* ══════════════════════════════════════════════════════════
       GUARDIA DE SESIÓN — solo Administrador
    ══════════════════════════════════════════════════════════ */
    const usuarioSesion = window.MagoData.getUsuarioActual();
    const rolActivo = window.MagoData.getRolActivo();

    if (!usuarioSesion || !rolActivo) {
        window.location.href = '../../INDEX.html';
        return;
    }
    if (rolActivo !== 'administrador') {
        const destinoPorRol = {
            estudiante: '../PIE.html', acudiente: '../PIA.html',
            profesor: '../PIS.html', director: '../PIS.html', coordinador: '../PIS.html', rector: '../PIS.html'
        };
        window.location.href = destinoPorRol[rolActivo] || '../PIS.html';
        return;
    }

    const usuarioActivo = usuarioSesion.documento;

    const ROLES_CON_FIRMA = ['profesor', 'director', 'coordinador', 'rector', 'administrador'];
    const admin = window.MagoData.findUsuario(usuarioActivo);
    document.getElementById('personaNombre').textContent = `${(admin && admin.nombre) || 'Administrador'} (Doc. ${usuarioActivo || '—'})`;

    let documentoEnEdicion = null; // null = creando usuario nuevo

    /* ══════════════════════════════════════════════════════════
       FORMULARIO: INGRESAR / EDITAR USUARIO
    ══════════════════════════════════════════════════════════ */
    const campoNombre = document.getElementById('campoNombre');
    const campoDocumento = document.getElementById('campoDocumento');
    const listaRolesCheckbox = document.getElementById('listaRolesCheckbox');
    const campoPassword = document.getElementById('campoPassword');
    const campoGrupo = document.getElementById('campoGrupo');
    const grupoWrapper = document.getElementById('grupoWrapper');
    const grupoLabel = document.getElementById('grupoLabel');
    const campoAcudiente = document.getElementById('campoAcudiente');
    const campoAcudienteBusqueda = document.getElementById('campoAcudienteBusqueda');
    const listaAcudienteDropdown = document.getElementById('listaAcudienteDropdown');
    const acudienteWrapper = document.getElementById('acudienteWrapper');
    const gruposMultiWrapper = document.getElementById('gruposMultiWrapper');
    const listaGruposCheckbox = document.getElementById('listaGruposCheckbox');
    const materiasMultiWrapper = document.getElementById('materiasMultiWrapper');
    const listaMateriasCheckbox = document.getElementById('listaMateriasCheckbox');
    const firmaWrapper = document.getElementById('firmaWrapper');
    const formTitulo = document.getElementById('formTitulo');
    const btnCancelarEdicion = document.getElementById('btnCancelarEdicion');
    const formularioUsuarioWrapper = document.getElementById('formularioUsuarioWrapper');
    const btnAgregarUsuario = document.getElementById('btnAgregarUsuario');

    /* ══════════════════════════════════════════════════════════
       BUSCAR USUARIOS
    ══════════════════════════════════════════════════════════ */
    const filtroRol = document.getElementById('filtroRol');
    const filtroDocumento = document.getElementById('filtroDocumento');
    const filtroNombre = document.getElementById('filtroNombre');
    const avisoDocumentoExistente = document.getElementById('avisoDocumentoExistente');
    const subtituloResultados = document.getElementById('subtituloResultados');

    function normalizar(texto) {
        return (texto || '').toString().normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
    }

    function obtenerUsuariosFiltrados() {
        const rol = filtroRol.value;
        const documento = normalizar(filtroDocumento.value.trim());
        const nombre = normalizar(filtroNombre.value.trim());
        return window.MagoData.getUsuarios().filter(u => {
            if (rol && !(Array.isArray(u.roles) && u.roles.includes(rol))) return false;
            if (documento && !normalizar(u.documento).includes(documento)) return false;
            if (nombre && !normalizar(u.nombre).includes(nombre)) return false;
            return true;
        });
    }

    function etiquetasRoles(usuario) {
        const roles = Array.isArray(usuario.roles) ? usuario.roles : [];
        return roles.map(r => window.MagoData.ETIQUETAS_ROL[r] || r).join(', ') || '—';
    }

    function actualizarAvisoDocumento() {
        const documento = filtroDocumento.value.trim();
        const existente = documento ? window.MagoData.findUsuario(documento) : null;
        if (!existente) {
            avisoDocumentoExistente.style.display = 'none';
            return;
        }
        avisoDocumentoExistente.textContent = `El usuario ${existente.nombre} ya está creado (rol actual: ${etiquetasRoles(existente)}). Si quieres agregarle otro rol, dale "Editar" y marca el rol adicional.`;
        avisoDocumentoExistente.style.color = 'var(--warning)';
        avisoDocumentoExistente.style.background = 'var(--warning-bg)';
        avisoDocumentoExistente.style.display = 'block';
    }

    const TAMANO_PAGINA = 10;
    let paginaActual = 1;

    function actualizarBusqueda() {
        actualizarAvisoDocumento();
        paginaActual = 1;
        renderUsuarios();
    }

    filtroRol.addEventListener('change', actualizarBusqueda);
    filtroDocumento.addEventListener('input', actualizarBusqueda);
    filtroNombre.addEventListener('input', actualizarBusqueda);

    function mostrarFormularioUsuario() {
        formularioUsuarioWrapper.hidden = false;
        formularioUsuarioWrapper.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }

    function ocultarFormularioUsuario() {
        formularioUsuarioWrapper.hidden = true;
    }

    btnAgregarUsuario.addEventListener('click', () => {
        limpiarFormulario();
        // Si ya se escribió un documento en el buscador y no existe, se precarga.
        const documentoBuscado = filtroDocumento.value.trim();
        if (documentoBuscado && !window.MagoData.findUsuario(documentoBuscado)) {
            campoDocumento.value = documentoBuscado;
        }
        btnCancelarEdicion.hidden = false;
        btnCancelarEdicion.textContent = 'Cerrar';
        mostrarFormularioUsuario();
    });

    const ROLES_FORMULARIO = [
        ['estudiante', 'Estudiante'],
        ['acudiente', 'Acudiente / Padre de Familia'],
        ['profesor', 'Profesor'],
        ['director', 'Director de Grupo'],
        ['coordinador', 'Coordinador'],
        ['rector', 'Rector'],
        ['administrador', 'Administrador']
    ];

    function renderRolesCheckbox(seleccionados) {
        seleccionados = seleccionados || [];
        listaRolesCheckbox.innerHTML = ROLES_FORMULARIO.map(([valor, etiqueta]) => `
            <label class="checkbox-item">
                <input type="checkbox" value="${valor}" ${seleccionados.includes(valor) ? 'checked' : ''}>
                ${etiqueta}
            </label>
        `).join('');
    }

    function obtenerRolesSeleccionados() {
        return Array.from(listaRolesCheckbox.querySelectorAll('input:checked')).map(i => i.value);
    }

    listaRolesCheckbox.addEventListener('change', () => actualizarCamposSegunRol());

    function actualizarCamposSegunRol(seleccionPrevia) {
        seleccionPrevia = seleccionPrevia || {};
        const roles = obtenerRolesSeleccionados();
        const esEstudiante = roles.includes('estudiante');
        const esDirector = roles.includes('director');

        grupoWrapper.hidden = true;
        acudienteWrapper.hidden = true;
        gruposMultiWrapper.hidden = true;
        materiasMultiWrapper.hidden = true;

        if (esEstudiante || esDirector) {
            grupoWrapper.hidden = false;
            grupoLabel.textContent = esEstudiante ? 'Grado / Grupo' : 'Grupo a cargo';
            renderGrupoSelect(seleccionPrevia.grupo);
        }
        if (esEstudiante) {
            acudienteWrapper.hidden = false;
            renderAcudienteCombo(seleccionPrevia.acudienteDocumento);
        }
        if (roles.includes('coordinador')) {
            gruposMultiWrapper.hidden = false;
            renderGruposCheckbox(seleccionPrevia.grupos || []);
        }
        if (roles.includes('profesor')) {
            materiasMultiWrapper.hidden = false;
            renderMateriasCheckbox(seleccionPrevia.materias || []);
        }

        const mostrarFirma = roles.some(r => ROLES_CON_FIRMA.includes(r));
        firmaWrapper.hidden = !mostrarFirma;

        // El canvas no se puede dimensionar correctamente mientras está
        // oculto (ancho 0), así que se ajusta justo al mostrarlo.
        if (mostrarFirma) ajustarCanvas();
    }

    function renderGrupoSelect(seleccionado) {
        const grupos = window.MagoData.getGrupos();
        campoGrupo.innerHTML = '<option value="">Selecciona un grupo...</option>' +
            grupos.map(g => `<option value="${g.codigo}" ${g.codigo === seleccionado ? 'selected' : ''}>${g.codigo}</option>`).join('');
    }

    function renderAcudienteCombo(seleccionado) {
        const acudientes = window.MagoData.findUsuariosPorRol('acudiente');
        const actual = seleccionado ? acudientes.find(a => a.documento === seleccionado) : null;
        campoAcudiente.value = actual ? actual.documento : '';
        campoAcudienteBusqueda.value = actual ? `${actual.nombre} (Doc. ${actual.documento})` : '';
        listaAcudienteDropdown.innerHTML = '';
        listaAcudienteDropdown.hidden = true;
    }

    function filtrarAcudienteDropdown() {
        const texto = normalizar(campoAcudienteBusqueda.value.trim());
        const acudientes = window.MagoData.findUsuariosPorRol('acudiente');
        const coincidencias = texto
            ? acudientes.filter(a => normalizar(a.nombre).includes(texto) || a.documento.includes(texto))
            : acudientes;

        if (coincidencias.length === 0) {
            listaAcudienteDropdown.innerHTML = '<div class="combo-empty">Sin coincidencias. Créalo primero como usuario con rol Acudiente.</div>';
        } else {
            listaAcudienteDropdown.innerHTML = coincidencias.slice(0, 30).map(a => `
                <div class="combo-option" data-documento="${a.documento}">${a.nombre} <span class="combo-option-doc">Doc. ${a.documento}</span></div>
            `).join('');
        }
        listaAcudienteDropdown.hidden = false;
    }

    campoAcudienteBusqueda.addEventListener('focus', filtrarAcudienteDropdown);
    campoAcudienteBusqueda.addEventListener('input', () => {
        campoAcudiente.value = ''; // se limpia hasta que se elija una opción real de la lista
        filtrarAcudienteDropdown();
    });
    listaAcudienteDropdown.addEventListener('click', (e) => {
        const opcion = e.target.closest('.combo-option');
        if (!opcion) return;
        const documento = opcion.dataset.documento;
        const acudiente = window.MagoData.findUsuario(documento);
        campoAcudiente.value = documento;
        campoAcudienteBusqueda.value = `${acudiente.nombre} (Doc. ${documento})`;
        listaAcudienteDropdown.hidden = true;
    });
    document.addEventListener('click', (e) => {
        if (!e.target.closest('#acudienteWrapper')) listaAcudienteDropdown.hidden = true;
    });

    function renderGruposCheckbox(seleccionados) {
        seleccionados = seleccionados || [];
        const grupos = window.MagoData.getGrupos();
        listaGruposCheckbox.innerHTML = grupos.map(g => `
            <label class="checkbox-item">
                <input type="checkbox" value="${g.codigo}" ${seleccionados.includes(g.codigo) ? 'checked' : ''}>
                ${g.codigo}
            </label>
        `).join('');
    }

    function renderMateriasCheckbox(seleccionadas) {
        seleccionadas = seleccionadas || [];
        const materias = window.MagoData.getMaterias();
        listaMateriasCheckbox.innerHTML = materias.map(m => `
            <label class="checkbox-item">
                <input type="checkbox" value="${m}" ${seleccionadas.includes(m) ? 'checked' : ''}>
                ${m}
            </label>
        `).join('');
    }

    // ── Firma: lienzo para dibujar ──
    const canvas = document.getElementById('firmaCanvas');
    const ctx = canvas.getContext('2d');
    let dibujando = false;
    let firmaDibujada = false;

    function ajustarCanvas() {
        const ratio = window.devicePixelRatio || 1;
        const rect = canvas.getBoundingClientRect();
        canvas.width = rect.width * ratio;
        canvas.height = 120 * ratio;
        ctx.scale(ratio, ratio);
        ctx.strokeStyle = '#111111';
        ctx.lineWidth = 2;
        ctx.lineCap = 'round';
    }
    ajustarCanvas();

    function posicion(e) {
        const rect = canvas.getBoundingClientRect();
        const clientX = e.touches ? e.touches[0].clientX : e.clientX;
        const clientY = e.touches ? e.touches[0].clientY : e.clientY;
        return { x: clientX - rect.left, y: clientY - rect.top };
    }

    function iniciarDibujo(e) {
        e.preventDefault();
        dibujando = true;
        firmaDibujada = true;
        const p = posicion(e);
        ctx.beginPath();
        ctx.moveTo(p.x, p.y);
    }
    function dibujar(e) {
        if (!dibujando) return;
        e.preventDefault();
        const p = posicion(e);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
    }
    function terminarDibujo() { dibujando = false; }

    canvas.addEventListener('mousedown', iniciarDibujo);
    canvas.addEventListener('mousemove', dibujar);
    canvas.addEventListener('mouseup', terminarDibujo);
    canvas.addEventListener('mouseleave', terminarDibujo);
    canvas.addEventListener('touchstart', iniciarDibujo);
    canvas.addEventListener('touchmove', dibujar);
    canvas.addEventListener('touchend', terminarDibujo);

    document.getElementById('btnLimpiarFirma').addEventListener('click', () => {
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        firmaDibujada = false;
    });

    function limpiarFormulario() {
        campoNombre.value = '';
        campoDocumento.value = '';
        renderRolesCheckbox([]);
        campoPassword.value = '';
        campoPassword.placeholder = 'Mínimo 4 caracteres';
        campoGrupo.innerHTML = '<option value="">Selecciona un grupo...</option>';
        campoAcudiente.value = '';
        campoAcudienteBusqueda.value = '';
        listaAcudienteDropdown.innerHTML = '';
        listaAcudienteDropdown.hidden = true;
        ctx.clearRect(0, 0, canvas.width, canvas.height);
        firmaDibujada = false;
        grupoWrapper.hidden = true;
        acudienteWrapper.hidden = true;
        gruposMultiWrapper.hidden = true;
        materiasMultiWrapper.hidden = true;
        listaGruposCheckbox.innerHTML = '';
        listaMateriasCheckbox.innerHTML = '';
        firmaWrapper.hidden = true;
        documentoEnEdicion = null;
        formTitulo.textContent = '📝 Ingresar nuevo usuario';
        btnCancelarEdicion.hidden = true;
        campoDocumento.disabled = false;
    }

    btnCancelarEdicion.addEventListener('click', () => {
        limpiarFormulario();
        ocultarFormularioUsuario();
    });

    document.getElementById('btnGuardarUsuario').addEventListener('click', async () => {
        const nombre = campoNombre.value.trim();
        const documento = campoDocumento.value.trim();
        const roles = obtenerRolesSeleccionados();
        const password = campoPassword.value;

        if (!nombre || !documento || roles.length === 0 || (!documentoEnEdicion && !password)) {
            mostrarMensaje('mensajeUsuario', 'Completa nombre, documento, al menos un rol y contraseña.', 'error');
            return;
        }
        if (!/^\d{6,15}$/.test(documento)) {
            mostrarMensaje('mensajeUsuario', 'El documento debe tener solo números (6 a 15 dígitos).', 'error');
            return;
        }
        if (password && password.length < 4) {
            mostrarMensaje('mensajeUsuario', 'La contraseña debe tener al menos 4 caracteres.', 'error');
            return;
        }
        // Si el documento ya existe y no es el que estamos editando, bloquear
        // (para agregarle un rol a alguien que ya existe, se edita ese mismo usuario).
        const existente = window.MagoData.findUsuario(documento);
        if (existente && documento !== documentoEnEdicion) {
            mostrarMensaje('mensajeUsuario', `El usuario ${existente.nombre} ya está creado (rol actual: ${etiquetasRoles(existente)}). Dale "Editar" en la tabla para agregarle otro rol.`, 'error');
            return;
        }
        if (roles.includes('estudiante') && !campoAcudiente.value) {
            mostrarMensaje('mensajeUsuario', 'Debes asignar un acudiente a este estudiante.', 'error');
            return;
        }

        let firma = null;
        if (roles.some(r => ROLES_CON_FIRMA.includes(r))) {
            firma = firmaDibujada ? canvas.toDataURL() : null;
        }

        const grupo = !grupoWrapper.hidden ? campoGrupo.value.trim() : '';
        const grupos = !gruposMultiWrapper.hidden
            ? Array.from(listaGruposCheckbox.querySelectorAll('input:checked')).map(i => i.value)
            : [];
        const materias = !materiasMultiWrapper.hidden
            ? Array.from(listaMateriasCheckbox.querySelectorAll('input:checked')).map(i => i.value)
            : [];
        const acudienteDocumento = !acudienteWrapper.hidden ? campoAcudiente.value : '';

        const usuario = { documento, password, roles, nombre, grupo: grupo || '', grupos, materias, acudienteDocumento, firma };

        try {
            // Si estábamos editando y el documento cambió, se elimina el registro anterior
            if (documentoEnEdicion && documentoEnEdicion !== documento) {
                await window.MagoData.eliminarUsuario(documentoEnEdicion);
            }

            await window.MagoData.guardarUsuario(usuario);
            mostrarMensaje('mensajeUsuario', `Usuario ${documentoEnEdicion ? 'actualizado' : 'creado'} correctamente.`, 'success');
            limpiarFormulario();
            renderUsuarios();
            renderGrupos(); // por si se asignó o quitó un director
        } catch (err) {
            mostrarMensaje('mensajeUsuario', err.message, 'error');
        }
    });

    /* ══════════════════════════════════════════════════════════
       TABLA DE USUARIOS
    ══════════════════════════════════════════════════════════ */
    function renderUsuarios() {
        const todosFiltrados = obtenerUsuariosFiltrados();
        const totalUsuarios = window.MagoData.getUsuarios().length;
        const tbody = document.getElementById('tablaUsuarios');
        const paginacion = document.getElementById('paginacionUsuarios');
        const hayFiltro = filtroRol.value || filtroDocumento.value.trim() || filtroNombre.value.trim();

        const totalPaginas = Math.max(1, Math.ceil(todosFiltrados.length / TAMANO_PAGINA));
        if (paginaActual > totalPaginas) paginaActual = totalPaginas;
        if (paginaActual < 1) paginaActual = 1;

        const inicio = (paginaActual - 1) * TAMANO_PAGINA;
        const usuarios = todosFiltrados.slice(inicio, inicio + TAMANO_PAGINA);

        if (todosFiltrados.length === 0) {
            subtituloResultados.textContent = hayFiltro
                ? '0 usuarios coinciden con la búsqueda'
                : 'No hay usuarios registrados.';
        } else {
            const desde = inicio + 1;
            const hasta = Math.min(inicio + TAMANO_PAGINA, todosFiltrados.length);
            subtituloResultados.textContent = hayFiltro
                ? `Mostrando ${desde}–${hasta} de ${todosFiltrados.length} coincidencias (de ${totalUsuarios} en total)`
                : `Mostrando ${desde}–${hasta} de ${totalUsuarios} usuarios`;
        }

        renderPaginacionUsuarios(totalPaginas);

        if (usuarios.length === 0) {
            const texto = hayFiltro ? 'No se encontraron usuarios con esos filtros.' : 'No hay usuarios registrados.';
            tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; color: var(--text-secondary);">${texto}</td></tr>`;
            return;
        }

        tbody.innerHTML = usuarios.map(u => `
            <tr>
                <td class="font-mono">${u.documento}</td>
                <td><strong>${u.nombre}</strong></td>
                <td>${(Array.isArray(u.roles) ? u.roles : []).map(r => `<span class="role-badge">${window.MagoData.ETIQUETAS_ROL[r] || r}</span>`).join(' ')}</td>
                <td>${grupoOMateriaTexto(u)}</td>
                <td>${renderFirmaPreview(u.firma)}</td>
                <td>
                    <button class="btn-icon-text" onclick="MagoAdmin.editar('${u.documento}')">Editar</button>
                    <button class="btn-icon-text" style="color: var(--danger);" onclick="MagoAdmin.eliminar('${u.documento}')">Eliminar</button>
                </td>
            </tr>
        `).join('');
    }

    function renderPaginacionUsuarios(totalPaginas) {
        const contenedor = document.getElementById('paginacionUsuarios');

        if (totalPaginas <= 1) {
            contenedor.innerHTML = '';
            return;
        }

        let botones = `<button ${paginaActual === 1 ? 'disabled' : ''} onclick="MagoAdmin.irAPagina(${paginaActual - 1})">‹ Anterior</button>`;

        // Ventana de hasta 5 números de página alrededor de la página actual.
        let inicioVentana = Math.max(1, paginaActual - 2);
        let finVentana = Math.min(totalPaginas, inicioVentana + 4);
        inicioVentana = Math.max(1, finVentana - 4);

        if (inicioVentana > 1) {
            botones += `<button onclick="MagoAdmin.irAPagina(1)">1</button>`;
            if (inicioVentana > 2) botones += `<span style="padding: 0 0.3rem; color: var(--text-secondary);">…</span>`;
        }

        for (let p = inicioVentana; p <= finVentana; p++) {
            botones += `<button class="${p === paginaActual ? 'activa' : ''}" onclick="MagoAdmin.irAPagina(${p})">${p}</button>`;
        }

        if (finVentana < totalPaginas) {
            if (finVentana < totalPaginas - 1) botones += `<span style="padding: 0 0.3rem; color: var(--text-secondary);">…</span>`;
            botones += `<button onclick="MagoAdmin.irAPagina(${totalPaginas})">${totalPaginas}</button>`;
        }

        botones += `<button ${paginaActual === totalPaginas ? 'disabled' : ''} onclick="MagoAdmin.irAPagina(${paginaActual + 1})">Siguiente ›</button>`;

        contenedor.innerHTML = botones;
    }

    function grupoOMateriaTexto(u) {
        let texto = '—';
        if (u.grupo) texto = u.grupo;
        else if (Array.isArray(u.grupos) && u.grupos.length) texto = u.grupos.join(', ');
        else if (Array.isArray(u.materias) && u.materias.length) texto = u.materias.join(', ');

        if (Array.isArray(u.roles) && u.roles.includes('estudiante')) {
            const acudiente = u.acudienteDocumento ? window.MagoData.findUsuario(u.acudienteDocumento) : null;
            texto += acudiente ? ` · Acudiente: ${acudiente.nombre}` : ' · Sin acudiente';
        }
        return texto;
    }

    function renderFirmaPreview(firma) {
        if (!firma) return '<span style="color: var(--text-secondary);">—</span>';
        if (firma.startsWith('data:image')) return `<img src="${firma}" class="firma-preview-img" alt="Firma">`;
        return `<span class="firma-preview-text">✒ ${firma}</span>`;
    }

    window.MagoAdmin = {
        irAPagina(pagina) {
            paginaActual = pagina;
            renderUsuarios();
            document.getElementById('tablaUsuarios').closest('.form-card').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
        },
        editarMateriaGrupos(materia) {
            selectMateriaGrupos.value = materia;
            renderMateriaGruposCheckbox(materia);
            document.getElementById('selectMateriaGrupos').scrollIntoView({ behavior: 'smooth', block: 'center' });
        },
        editar(documento) {
            const usuario = window.MagoData.findUsuario(documento);
            if (!usuario) return;

            campoNombre.value = usuario.nombre;
            campoDocumento.value = usuario.documento;
            renderRolesCheckbox(usuario.roles || []);
            campoPassword.value = '';
            campoPassword.placeholder = 'Déjala en blanco para conservar la contraseña actual';
            actualizarCamposSegunRol({ grupo: usuario.grupo, grupos: usuario.grupos, materias: usuario.materias, acudienteDocumento: usuario.acudienteDocumento });

            ctx.clearRect(0, 0, canvas.width, canvas.height);
            firmaDibujada = false;
            if (usuario.firma && usuario.firma.startsWith('data:image')) {
                const img = new Image();
                img.onload = () => { ctx.drawImage(img, 0, 0, canvas.width / (window.devicePixelRatio || 1), 120); firmaDibujada = true; };
                img.src = usuario.firma;
            }

            documentoEnEdicion = usuario.documento;
            formTitulo.textContent = `✏️ Editando usuario: ${usuario.nombre}`;
            btnCancelarEdicion.hidden = false;
            btnCancelarEdicion.textContent = 'Cancelar edición';
            mostrarFormularioUsuario();
        },
        eliminar(documento) {
            const usuario = window.MagoData.findUsuario(documento);
            if (!usuario) return;
            if (usuario.documento === usuarioActivo) {
                mostrarMensaje('mensajeUsuario', 'No puedes eliminar el usuario con el que iniciaste sesión.', 'error');
                return;
            }
            confirmarAccion(`¿Eliminar a ${usuario.nombre}? Esta acción no se puede deshacer.`, async () => {
                try {
                    await window.MagoData.eliminarUsuario(documento);
                    renderUsuarios();
                    renderGrupos();
                    if (obtenerRolesSeleccionados().includes('estudiante')) renderAcudienteCombo(campoAcudiente.value === documento ? '' : campoAcudiente.value);
                } catch (err) {
                    mostrarMensaje('mensajeUsuario', err.message, 'error');
                }
            });
        },
        quitarGrupo(codigo) {
            confirmarAccion(`¿Quitar el grupo ${codigo}? También se quitará de los coordinadores que lo tengan asignado y de las materias que se dicten en él.`, async () => {
                try {
                    await window.MagoData.quitarGrupo(codigo);
                    renderGrupos();
                    renderUsuarios();
                    renderResumenMateriaGrupos();
                    const rolesForm = obtenerRolesSeleccionados();
                    if (rolesForm.includes('coordinador')) renderGruposCheckbox(Array.from(listaGruposCheckbox.querySelectorAll('input:checked')).map(i => i.value));
                    if (rolesForm.includes('estudiante') || rolesForm.includes('director')) renderGrupoSelect(campoGrupo.value === codigo ? '' : campoGrupo.value);
                    if (selectMateriaGrupos.value) renderMateriaGruposCheckbox(selectMateriaGrupos.value);
                } catch (err) {
                    mostrarMensaje('mensajeUsuario', err.message, 'error');
                }
            });
        },
        quitarLugar(nombre) {
            confirmarAccion(`¿Quitar "${nombre}" de los lugares de permiso?`, async () => {
                try {
                    await window.MagoData.quitarLugar(nombre);
                    renderLugares();
                } catch (err) {
                    mostrarMensaje('mensajeUsuario', err.message, 'error');
                }
            });
        },
        quitarMateria(nombre) {
            confirmarAccion(`¿Quitar la materia "${nombre}"? También se quitará de los profesores que la tengan asignada y de la relación materia → grupos.`, async () => {
                try {
                    await window.MagoData.quitarMateria(nombre);
                    renderMaterias();
                    renderUsuarios();
                    renderSelectMateriaGrupos();
                    renderResumenMateriaGrupos();
                    if (obtenerRolesSeleccionados().includes('profesor')) renderMateriasCheckbox(Array.from(listaMateriasCheckbox.querySelectorAll('input:checked')).map(i => i.value));
                } catch (err) {
                    mostrarMensaje('mensajeUsuario', err.message, 'error');
                }
            });
        }
    };

    /* ══════════════════════════════════════════════════════════
       GESTIÓN DE GRUPOS
    ══════════════════════════════════════════════════════════ */
    function renderGrupos() {
        const grupos = window.MagoData.getGrupos();
        const lista = document.getElementById('listaGrupos');

        lista.innerHTML = grupos.map(g => {
            const director = g.directorDocumento ? window.MagoData.findUsuario(g.directorDocumento) : null;
            const nombreDirector = director ? director.nombre : 'Sin director asignado';
            return `
                <li>
                    <span><strong>${g.codigo}</strong> — ${nombreDirector}</span>
                    <button class="quitar-btn" onclick="MagoAdmin.quitarGrupo('${g.codigo}')" title="Quitar grupo">✕</button>
                </li>
            `;
        }).join('');
    }

    document.getElementById('btnAgregarGrupo').addEventListener('click', async () => {
        const input = document.getElementById('nuevoGrupoCodigo');
        const codigo = input.value.trim();
        if (!codigo) return;

        try {
            await window.MagoData.crearGrupo(codigo);
            input.value = '';
            renderGrupos();
            const rolesFormGrupo = obtenerRolesSeleccionados();
            if (rolesFormGrupo.includes('coordinador')) renderGruposCheckbox(Array.from(listaGruposCheckbox.querySelectorAll('input:checked')).map(i => i.value));
            if (rolesFormGrupo.includes('estudiante') || rolesFormGrupo.includes('director')) renderGrupoSelect(campoGrupo.value);
            if (selectMateriaGrupos.value) renderMateriaGruposCheckbox(selectMateriaGrupos.value);
        } catch (err) {
            mostrarMensaje('mensajeUsuario', err.message, 'error');
        }
    });

    /* ══════════════════════════════════════════════════════════
       GESTIÓN DE LUGARES DE PERMISO
    ══════════════════════════════════════════════════════════ */
    function renderLugares() {
        const lugares = window.MagoData.getLugares();
        const lista = document.getElementById('listaLugares');
        lista.innerHTML = lugares.map(l => `
            <li>
                <span>${l}</span>
                <button class="quitar-btn" onclick="MagoAdmin.quitarLugar('${l.replace(/'/g, "\\'")}')" title="Quitar lugar">✕</button>
            </li>
        `).join('');
    }

    document.getElementById('btnAgregarLugar').addEventListener('click', async () => {
        const input = document.getElementById('nuevoLugar');
        const nombre = input.value.trim();
        if (!nombre) return;

        try {
            await window.MagoData.crearLugar(nombre);
            input.value = '';
            renderLugares();
        } catch (err) {
            mostrarMensaje('mensajeUsuario', err.message, 'error');
        }
    });

    /* ══════════════════════════════════════════════════════════
       GESTIÓN DE MATERIAS
    ══════════════════════════════════════════════════════════ */
    function renderMaterias() {
        const materias = window.MagoData.getMaterias();
        const lista = document.getElementById('listaMaterias');
        lista.innerHTML = materias.map(m => `
            <li>
                <span>${m}</span>
                <button class="quitar-btn" onclick="MagoAdmin.quitarMateria('${m.replace(/'/g, "\\'")}')" title="Quitar materia">✕</button>
            </li>
        `).join('');
    }

    document.getElementById('btnAgregarMateria').addEventListener('click', async () => {
        const input = document.getElementById('nuevaMateria');
        const nombre = input.value.trim();
        if (!nombre) return;

        try {
            await window.MagoData.crearMateria(nombre, []);
            input.value = '';
            renderMaterias();
            renderSelectMateriaGrupos();
            renderResumenMateriaGrupos();
            if (obtenerRolesSeleccionados().includes('profesor')) renderMateriasCheckbox(Array.from(listaMateriasCheckbox.querySelectorAll('input:checked')).map(i => i.value));
        } catch (err) {
            mostrarMensaje('mensajeUsuario', err.message, 'error');
        }
    });

    /* ══════════════════════════════════════════════════════════
       RELACIÓN: MATERIA → GRUPOS QUE LA VEN
    ══════════════════════════════════════════════════════════ */
    const selectMateriaGrupos = document.getElementById('selectMateriaGrupos');
    const materiaGruposWrapper = document.getElementById('materiaGruposWrapper');
    const listaMateriaGruposCheckbox = document.getElementById('listaMateriaGruposCheckbox');

    function renderSelectMateriaGrupos() {
        const materias = window.MagoData.getMaterias();
        const seleccionActual = selectMateriaGrupos.value;
        selectMateriaGrupos.innerHTML = '<option value="">Selecciona una materia...</option>' +
            materias.map(m => `<option value="${m}" ${m === seleccionActual ? 'selected' : ''}>${m}</option>`).join('');
        if (!materias.includes(seleccionActual)) {
            materiaGruposWrapper.hidden = true;
        }
    }

    function renderMateriaGruposCheckbox(materia) {
        if (!materia) {
            materiaGruposWrapper.hidden = true;
            listaMateriaGruposCheckbox.innerHTML = '';
            return;
        }
        materiaGruposWrapper.hidden = false;
        const grupos = window.MagoData.getGrupos();
        const gruposAsignados = window.MagoData.getGruposDeMateria(materia);
        listaMateriaGruposCheckbox.innerHTML = grupos.map(g => `
            <label class="checkbox-item">
                <input type="checkbox" value="${g.codigo}" ${gruposAsignados.includes(g.codigo) ? 'checked' : ''}>
                ${g.codigo}
            </label>
        `).join('');
    }

    function renderResumenMateriaGrupos() {
        const materias = window.MagoData.getMaterias();
        const resumen = document.getElementById('resumenMateriaGrupos');
        if (materias.length === 0) {
            resumen.innerHTML = '<li><span style="color: var(--text-secondary);">No hay materias registradas.</span></li>';
            return;
        }
        resumen.innerHTML = materias.map(m => {
            const grupos = window.MagoData.getGruposDeMateria(m);
            const texto = grupos.length ? grupos.join(', ') : 'Sin grupos asignados';
            return `
                <li>
                    <span><strong>${m}</strong> — ${texto}</span>
                    <button class="btn-icon-text" onclick="MagoAdmin.editarMateriaGrupos('${m.replace(/'/g, "\\'")}')">Editar</button>
                </li>
            `;
        }).join('');
    }

    selectMateriaGrupos.addEventListener('change', () => {
        renderMateriaGruposCheckbox(selectMateriaGrupos.value);
    });

    document.getElementById('btnGuardarMateriaGrupos').addEventListener('click', async () => {
        const materia = selectMateriaGrupos.value;
        if (!materia) return;
        const gruposSeleccionados = Array.from(listaMateriaGruposCheckbox.querySelectorAll('input:checked')).map(i => i.value);
        try {
            await window.MagoData.setGruposDeMateria(materia, gruposSeleccionados);
            mostrarMensaje('mensajeMateriaGrupos', `Grupos de "${materia}" actualizados correctamente.`, 'success');
            renderResumenMateriaGrupos();
        } catch (err) {
            mostrarMensaje('mensajeMateriaGrupos', err.message, 'error');
        }
    });

    /* ══════════════════════════════════════════════════════════
       UTILIDADES: MENSAJES Y CONFIRMACIÓN (sin alert/confirm nativos)
    ══════════════════════════════════════════════════════════ */
    let temporizadorAviso = null;
    function mostrarMensaje(id, texto, tipo) {
        // Aviso flotante: siempre visible sin importar en qué parte de la
        // página esté el usuario (grupos, lugares y materias quedan lejos
        // del recuadro del formulario de usuario).
        let el = document.getElementById('avisoFlotanteMago');
        if (!el) {
            el = document.createElement('div');
            el.id = 'avisoFlotanteMago';
            el.setAttribute('role', 'alert');
            el.style.cssText = 'position:fixed;top:80px;left:50%;transform:translateX(-50%);z-index:2000;max-width:min(92vw,520px);padding:0.85rem 1.25rem;border-radius:10px;font-weight:600;box-shadow:0 10px 30px rgba(0,0,0,0.2);';
            document.body.appendChild(el);
        }
        el.textContent = texto;
        el.style.color = tipo === 'error' ? 'var(--danger)' : 'var(--success)';
        const tinte = tipo === 'error' ? 'var(--danger-bg)' : 'var(--success-bg)';
        el.style.background = `linear-gradient(${tinte}, ${tinte}), #ffffff`;
        el.style.display = 'block';
        clearTimeout(temporizadorAviso);
        temporizadorAviso = setTimeout(() => { el.style.display = 'none'; }, 6000);
    }

    function confirmarAccion(mensaje, onConfirmar) {
        const existente = document.getElementById('cajaConfirmacion');
        if (existente) existente.remove();

        const caja = document.createElement('div');
        caja.id = 'cajaConfirmacion';
        caja.style.cssText = 'position:fixed;inset:0;background:rgba(15,23,42,0.5);display:flex;align-items:center;justify-content:center;z-index:1000;';
        caja.innerHTML = `
            <div style="background:white;border-radius:10px;padding:1.5rem;max-width:360px;width:90%;box-shadow:0 20px 40px rgba(0,0,0,0.2);">
                <p style="margin-bottom:1.25rem;font-size:0.95rem;">${mensaje}</p>
                <div style="display:flex;justify-content:flex-end;gap:0.5rem;">
                    <button id="btnCancelarConfirm" class="btn-secondary">Cancelar</button>
                    <button id="btnAceptarConfirm" class="guardar-btn" style="padding:0.5rem 1rem;">Confirmar</button>
                </div>
            </div>
        `;
        document.body.appendChild(caja);
        document.getElementById('btnCancelarConfirm').addEventListener('click', () => caja.remove());
        document.getElementById('btnAceptarConfirm').addEventListener('click', () => { caja.remove(); onConfirmar(); });
    }

    // ── Render inicial ──
    renderUsuarios();
    renderGrupos();
    renderLugares();
    renderMaterias();
    renderSelectMateriaGrupos();
    renderResumenMateriaGrupos();
}

document.addEventListener('DOMContentLoaded', async () => {
    if (!window.MagoData) {
        console.error('MAGO-DATA.js no se cargó correctamente.');
        return;
    }
    await window.MagoData.listo;
    iniciar();
});
