<?php
// Funciones de apoyo para la API JSON de MAGO.
// Mismo espíritu de seguridad que Gestión de Activos (PDO con
// consultas preparadas, password_hash, sesión revalidada en cada
// petición, protección CSRF), adaptado a una API que responde JSON
// en vez de renderizar vistas PHP.

function json_ok($datos = [], int $code = 200): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => true] + (is_array($datos) ? $datos : ['datos' => $datos]), JSON_UNESCAPED_UNICODE);
    exit;
}

function json_error(string $mensaje, int $code = 400): void
{
    http_response_code($code);
    header('Content-Type: application/json; charset=utf-8');
    echo json_encode(['ok' => false, 'error' => $mensaje], JSON_UNESCAPED_UNICODE);
    exit;
}

// Cuerpo de la petición como arreglo asociativo (la API solo habla JSON)
function cuerpo_json(): array
{
    $raw = file_get_contents('php://input');
    if ($raw === '' || $raw === false) return [];
    $datos = json_decode($raw, true);
    return is_array($datos) ? $datos : [];
}

// ---- CSRF: token por sesión, validado en cada petición que modifica datos ----
// El front lo pide una vez (auth/csrf) al cargar y lo manda de vuelta en el
// header X-CSRF-Token en cada POST/PUT/DELETE.
function csrf_token(): string
{
    if (empty($_SESSION['csrf'])) {
        $_SESSION['csrf'] = bin2hex(random_bytes(32));
    }
    return $_SESSION['csrf'];
}

function csrf_requerido(): void
{
    $metodo = $_SERVER['REQUEST_METHOD'];
    if ($metodo === 'GET' || $metodo === 'HEAD' || $metodo === 'OPTIONS') return;
    $enviado = $_SERVER['HTTP_X_CSRF_TOKEN'] ?? '';
    if (empty($_SESSION['csrf']) || !hash_equals($_SESSION['csrf'], $enviado)) {
        json_error('Token de sesión inválido o expirado. Recarga la página.', 419);
    }
}

// ---- Sesión del usuario ----
function usuario_sesion(): ?array
{
    return $_SESSION['usuario'] ?? null;
}

// Exige sesión iniciada y, opcionalmente, uno de los roles indicados como
// rol_activo de esa sesión. Relee el usuario en cada petición: si lo
// desactivaron o le quitaron el rol, se aplica de inmediato.
function requiere_sesion(array $rolesPermitidos = []): array
{
    $s = usuario_sesion();
    if (!$s) {
        json_error('No hay una sesión activa.', 401);
    }
    $u = Usuario::buscarPorDocumento($s['documento']);
    if (!$u || !$u['activo']) {
        $_SESSION = [];
        json_error('Tu cuenta ya no está activa. Contacta al administrador.', 401);
    }
    $roles = explode(',', $u['roles']);
    if (!in_array($s['rol_activo'], $roles, true)) {
        json_error('Ese rol ya no está asignado a este usuario.', 403);
    }
    if ($rolesPermitidos && !in_array($s['rol_activo'], $rolesPermitidos, true)) {
        json_error('No tienes permiso para esta acción con el rol actual.', 403);
    }
    return ['documento' => $u['documento'], 'nombre' => $u['nombre'], 'roles' => $roles, 'rol_activo' => $s['rol_activo']];
}

function documento_valido(string $doc): bool
{
    return (bool) preg_match('/^\d{6,15}$/', $doc);
}

function hoy(): string
{
    return date('Y-m-d');
}
