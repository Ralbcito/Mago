<?php
class UsuarioController
{
    // GET usuarios/listar — cualquier usuario con sesión puede leerlo (son
    // datos de directorio sin contraseñas ni hashes, igual que en la
    // versión de localStorage, donde cualquier página los consultaba
    // libremente para mostrar nombres de director/acudiente, etc.).
    // Crear, editar y eliminar SÍ siguen restringidos a Administración.
    public function listar(): void
    {
        requiere_sesion();
        json_ok(['usuarios' => Usuario::listarTodos()]);
    }

    // GET usuarios/porRol?rol=acudiente — usado por combos (p.ej. el
    // buscador de acudiente en Administración, o listas de profesores).
    // Cualquier usuario con sesión puede consultarlo (son datos de directorio,
    // no sensibles, igual que en la versión de localStorage).
    public function porRol(): void
    {
        requiere_sesion();
        $rol = trim($_GET['rol'] ?? '');
        if (!in_array($rol, ROLES_VALIDOS, true)) {
            json_error('Rol inválido.');
        }
        json_ok(['usuarios' => Usuario::buscarPorRol($rol)]);
    }

    // POST usuarios/guardar — crea o actualiza (mismo payload que
    // MagoAdmin.guardarUsuario en ADMIN.js).
    public function guardar(): void
    {
        requiere_sesion(['administrador']);
        $datos = cuerpo_json();
        $documento = trim($datos['documento'] ?? '');
        $nombre = trim($datos['nombre'] ?? '');
        $roles = is_array($datos['roles'] ?? null) ? $datos['roles'] : [];

        if (!documento_valido($documento)) json_error('Documento inválido (6 a 15 dígitos).');
        if ($nombre === '') json_error('El nombre es obligatorio.');
        if (empty($roles) || array_diff($roles, ROLES_VALIDOS)) json_error('Selecciona al menos un rol válido.');
        if (empty($datos['password']) && !Usuario::existe($documento)) {
            json_error('La contraseña es obligatoria para un usuario nuevo.');
        }

        try {
            Usuario::guardar([
                'documento' => $documento,
                'nombre' => $nombre,
                'password' => $datos['password'] ?? '',
                'roles' => $roles,
                'grupo' => $datos['grupo'] ?? '',
                'grupos' => is_array($datos['grupos'] ?? null) ? $datos['grupos'] : [],
                'materias' => is_array($datos['materias'] ?? null) ? $datos['materias'] : [],
                'acudienteDocumento' => trim($datos['acudienteDocumento'] ?? ''),
                'firma' => $datos['firma'] ?? null,
            ]);
        } catch (Throwable $e) {
            json_error('No se pudo guardar el usuario: ' . $e->getMessage());
        }
        json_ok(['usuario' => Usuario::perfil($documento)]);
    }

    // POST usuarios/eliminar — { documento }
    public function eliminar(): void
    {
        $s = requiere_sesion(['administrador']);
        $datos = cuerpo_json();
        $documento = trim($datos['documento'] ?? '');
        if (!$documento) json_error('Falta el documento.');
        if ($documento === $s['documento']) json_error('No puedes eliminar tu propio usuario mientras tienes la sesión iniciada.');
        Usuario::eliminar($documento);
        json_ok();
    }
}
