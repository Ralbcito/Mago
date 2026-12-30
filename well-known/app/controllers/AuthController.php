<?php
class AuthController
{
    // GET auth/csrf — el front la pide una vez al cargar cualquier página.
    public function csrf(): void
    {
        json_ok(['csrf' => csrf_token()]);
    }

    // POST auth/login — { documento, password, rol }
    // El formulario ya exige elegir un rol (login clásico de MAGO), así que
    // aquí se valida que ese documento exista, tenga ese rol y la clave sea
    // correcta, igual que hacía la validación en INDEX.js contra localStorage.
    public function login(): void
    {
        $datos = cuerpo_json();
        $documento = trim($datos['documento'] ?? '');
        $password = (string) ($datos['password'] ?? '');
        $rol = trim($datos['rol'] ?? '');

        if (!$documento || !$password || !$rol) {
            json_error('Completa documento, contraseña y rol.');
        }
        if (!documento_valido($documento)) {
            json_error('El documento debe tener sólo números (6 a 15 dígitos).');
        }

        $u = Usuario::buscarPorDocumento($documento);
        // Hash de relleno para que responder "no existe" tome tiempo similar
        // a responder "clave incorrecta" (mitiga ataques de tiempo).
        $hashRelleno = '$2y$10$abcdefghijklmnopqrstuuOZJfE0pOx1w1wYQqQKXjXwZzZzZzZzO';
        $hashAVerificar = $u['password_hash'] ?? $hashRelleno;
        $claveOk = password_verify($password, $hashAVerificar);

        if (!$u || !$claveOk) {
            json_error('Documento o contraseña incorrectos.', 401);
        }
        if (!$u['activo']) {
            json_error('Esta cuenta está inactiva. Contacta al administrador.', 401);
        }
        $roles = explode(',', $u['roles']);
        if (!in_array($rol, $roles, true)) {
            json_error('Ese documento no está registrado con el rol seleccionado.', 401);
        }

        session_regenerate_id(true);
        $_SESSION['usuario'] = ['documento' => $u['documento'], 'rol_activo' => $rol];

        json_ok(['usuario' => Usuario::perfil($u['documento']), 'rolActivo' => $rol, 'csrf' => csrf_token()]);
    }

    public function logout(): void
    {
        $_SESSION = [];
        if (session_id()) session_destroy();
        json_ok();
    }

    // GET auth/me — para que cualquier página sepa quién y con qué rol
    // sigue conectado (reemplaza leer sessionStorage.mago_usuario/mago_rol).
    public function me(): void
    {
        $s = requiere_sesion();
        json_ok(['usuario' => Usuario::perfil($s['documento']), 'rolActivo' => $s['rol_activo']]);
    }
}
