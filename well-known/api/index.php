<?php
// ---------------------------------------------------------------
// Front controller de la API de MAGO. Todas las peticiones del
// front-end pasan por aquí: api/index.php?r=controlador/accion
// (mismo patrón de enrutamiento que usa Gestión de Activos, pero
// devolviendo siempre JSON en vez de renderizar vistas).
// ---------------------------------------------------------------

session_start();

require __DIR__ . '/../config/config.php';
require __DIR__ . '/../app/core/Database.php';
require __DIR__ . '/../app/core/helpers.php';

foreach (glob(__DIR__ . '/../app/models/*.php') as $archivo) require $archivo;
foreach (glob(__DIR__ . '/../app/controllers/*.php') as $archivo) require $archivo;

header('Content-Type: application/json; charset=utf-8');

// CORS solo si el front se sirve desde otro dominio/subdominio (ver config.php).
if (!empty(CORS_ORIGENES_PERMITIDOS)) {
    $origen = $_SERVER['HTTP_ORIGIN'] ?? '';
    if (in_array($origen, CORS_ORIGENES_PERMITIDOS, true)) {
        header('Access-Control-Allow-Origin: ' . $origen);
        header('Access-Control-Allow-Credentials: true');
        header('Access-Control-Allow-Headers: Content-Type, X-CSRF-Token');
        header('Access-Control-Allow-Methods: GET, POST, OPTIONS');
    }
    if ($_SERVER['REQUEST_METHOD'] === 'OPTIONS') {
        http_response_code(204);
        exit;
    }
}

$rutas = [
    'auth/csrf'    => [AuthController::class, 'csrf'],
    'auth/login'   => [AuthController::class, 'login'],
    'auth/logout'  => [AuthController::class, 'logout'],
    'auth/me'      => [AuthController::class, 'me'],

    'usuarios/listar'   => [UsuarioController::class, 'listar'],
    'usuarios/porRol'   => [UsuarioController::class, 'porRol'],
    'usuarios/guardar'  => [UsuarioController::class, 'guardar'],
    'usuarios/eliminar' => [UsuarioController::class, 'eliminar'],

    'grupos/listar'      => [GrupoController::class, 'listar'],
    'grupos/estudiantes' => [GrupoController::class, 'estudiantes'],
    'grupos/crear'       => [GrupoController::class, 'crear'],
    'grupos/quitar'      => [GrupoController::class, 'quitar'],

    'materias/listar'    => [MateriaController::class, 'listar'],
    'materias/crear'     => [MateriaController::class, 'crear'],
    'materias/quitar'    => [MateriaController::class, 'quitar'],
    'materias/setGrupos' => [MateriaController::class, 'setGrupos'],

    'lugares/listar' => [LugarController::class, 'listar'],
    'lugares/crear'  => [LugarController::class, 'crear'],
    'lugares/quitar' => [LugarController::class, 'quitar'],

    'asistencias/guardarLote'     => [AsistenciaController::class, 'guardarLote'],
    'asistencias/resumenHoy'      => [AsistenciaController::class, 'resumenHoy'],
    'asistencias/ausentesHoy'     => [AsistenciaController::class, 'ausentesHoy'],
    'asistencias/paraCorregir'    => [AsistenciaController::class, 'paraCorregir'],
    'asistencias/corregir'        => [AsistenciaController::class, 'corregir'],
    'asistencias/totalesEstudiante' => [AsistenciaController::class, 'totalesEstudiante'],
    'asistencias/historialSemanal' => [AsistenciaController::class, 'historialSemanal'],
    'asistencias/misEstudiantes'  => [AsistenciaController::class, 'misEstudiantes'],

    'permisos/crear'    => [PermisoController::class, 'crear'],
    'permisos/paraMi'   => [PermisoController::class, 'paraMi'],
    'permisos/historial'=> [PermisoController::class, 'historial'],
    'permisos/decidir'  => [PermisoController::class, 'decidir'],
];

$r = $_GET['r'] ?? '';

if (!isset($rutas[$r])) {
    json_error('Ruta de API no encontrada: ' . $r, 404);
}

csrf_requerido();

[$controlador, $accion] = $rutas[$r];

try {
    (new $controlador())->$accion();
} catch (PDOException $e) {
    error_log('MAGO API - error de base de datos en ' . $r . ': ' . $e->getMessage());
    json_error('Error de base de datos. Intenta de nuevo en unos minutos.', 500);
} catch (Throwable $e) {
    error_log('MAGO API - error en ' . $r . ': ' . $e->getMessage());
    json_error('Ocurrió un error inesperado. Intenta de nuevo.', 500);
}
