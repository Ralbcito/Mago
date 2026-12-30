<?php
// ---------------------------------------------------------------
// Configuración general. AJUSTAR ESTOS 4 VALORES al desplegar en el
// hosting (cPanel -> Bases de datos MySQL). Ver LEEME.md.
// ---------------------------------------------------------------
define('DB_HOST', 'localhost');
define('DB_NAME', 'edufrzum_MAGO');
define('DB_USER', 'edufrzum_MAGO');
define('DB_PASS', 'VVg1OnIa@XpekfG+');

define('APP_NOMBRE', 'MAGO');
define('APP_INSTITUCION', 'IE María de los Ángeles Cano');

// Nombres visibles de los 7 roles del sistema (el valor interno es el de la BD)
const ETIQUETAS_ROL = [
    'administrador' => 'Administrador',
    'estudiante'    => 'Estudiante',
    'acudiente'     => 'Acudiente',
    'profesor'      => 'Profesor',
    'director'      => 'Director de Grupo',
    'coordinador'   => 'Coordinador',
    'rector'        => 'Rector',
];

const ROLES_VALIDOS = ['estudiante', 'acudiente', 'profesor', 'director', 'coordinador', 'rector', 'administrador'];
const ROLES_CON_FIRMA = ['profesor', 'director', 'coordinador', 'rector', 'administrador'];

// No mostrar errores de PHP en pantalla (quedan en el registro de errores del servidor)
ini_set('display_errors', '1');
ini_set('log_errors', '1');

// Hora de Colombia (UTC-5, sin horario de verano) para PHP y para MySQL
date_default_timezone_set('America/Bogota');
define('DB_ZONA_HORARIA', '-05:00');

// Origen(es) permitido(s) para peticiones fetch() desde el front-end.
// Si el front y la API se sirven desde el MISMO dominio (recomendado,
// ej. mago.eduforja.com sirviendo también /api/), esto no hace falta.
// Se deja disponible por si el front se sirve desde otro subdominio.
const CORS_ORIGENES_PERMITIDOS = [];
