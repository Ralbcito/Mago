<?php
/**
 * Genera db/2_datos_prueba.sql replicando EXACTAMENTE el mismo generador
 * que usaba MAGO-DATA.js (generarUsuariosYGruposSeed), para que la base
 * de datos de prueba tenga la misma población que tenía la versión en
 * localStorage: 24 grupos, 240 estudiantes, 220 acudientes, 29 profesores
 * (24 de ellos también directores), 3 coordinadores, 1 rector, 1 admin.
 *
 * Uso: php scripts/generar_datos_prueba.php > db/2_datos_prueba.sql
 */
declare(strict_types=1);

$GRADOS = ['6°', '7°', '8°', '9°', '10°', '11°'];
$SUBGRUPOS = ['1', '2', '3', '4'];
$CODIGOS_GRUPOS = [];
foreach ($GRADOS as $grado) {
    foreach ($SUBGRUPOS as $sub) {
        $CODIGOS_GRUPOS[] = $grado . $sub;
    }
}

$NOMBRES_SEED = [
    'Juan', 'Andrés', 'Carlos', 'Santiago', 'Sebastián', 'Nicolás', 'Daniel', 'David', 'Miguel', 'Alejandro',
    'Mateo', 'Samuel', 'Esteban', 'Julián', 'Tomás', 'Camilo', 'Cristian', 'Iván', 'Fernando', 'Jorge',
    'María', 'Ana', 'Laura', 'Valentina', 'Camila', 'Isabella', 'Sofía', 'Mariana', 'Daniela', 'Paula',
];
$APELLIDOS_SEED = [
    'Pérez', 'Gómez', 'Rodríguez', 'González', 'Ramírez', 'Torres', 'Flórez', 'Díaz', 'Martínez', 'López',
    'Hernández', 'Jiménez', 'Ruiz', 'Álvarez', 'Romero', 'Suárez', 'Rojas', 'Moreno', 'Muñoz', 'Vargas',
    'Castro', 'Ortiz', 'Restrepo', 'Uribe', 'Vélez', 'Cadavid', 'Zapata', 'Correa', 'Ospina', 'Gil',
    'Peña', 'Soto', 'Herrera', 'Cardona', 'Montoya', 'Arango', 'Giraldo', 'Marín', 'Escobar', 'Sánchez',
];

$MATERIAS_SEED = [
    'Matemáticas', 'Física', 'Química', 'Literatura', 'Historia',
    'Inglés', 'Educación Física', 'Informática',
];

$MATERIA_GRUPOS_SEED = [
    'Matemáticas' => ['6°1', '6°2', '10°1', '10°2', '11°1', '11°2'],
    'Física' => ['9°1', '9°2', '10°1', '11°1', '11°3'],
    'Química' => ['9°3', '9°4', '10°2', '11°2', '11°4'],
    'Literatura' => ['6°3', '6°4', '7°1', '7°2', '8°1', '8°2'],
    'Historia' => ['6°1', '6°2', '7°3', '7°4', '8°3', '8°4'],
    'Inglés' => ['9°1', '9°2', '10°1', '10°2', '11°1', '11°2', '11°3', '11°4'],
    'Educación Física' => ['6°1', '6°2', '6°3', '6°4', '7°1', '7°2'],
    'Informática' => ['8°1', '8°2', '9°1', '9°2', '10°1', '10°2'],
];

$LUGARES_SEED = [
    'Papelería', 'Cafetería', 'Coordinación', 'Rectoría', 'Secretaría',
    'Enfermería', 'Salida a casa (permiso de salida anticipada)', 'Otro lugar',
];

function nombreCompleto(int $indice): string
{
    global $NOMBRES_SEED, $APELLIDOS_SEED;
    $nombre = $NOMBRES_SEED[$indice % count($NOMBRES_SEED)];
    $apellido1 = $APELLIDOS_SEED[($indice * 7 + 3) % count($APELLIDOS_SEED)];
    $apellido2 = $APELLIDOS_SEED[($indice * 13 + 11) % count($APELLIDOS_SEED)];
    if ($apellido2 === $apellido1) {
        $apellido2 = $APELLIDOS_SEED[($indice * 13 + 12) % count($APELLIDOS_SEED)];
    }
    return "$nombre $apellido1 $apellido2";
}

function sqlStr(?string $v): string
{
    global $pdoQuoteFallback;
    if ($v === null) return 'NULL';
    return "'" . str_replace("'", "''", $v) . "'";
}

// Un solo hash bcrypt para todas las contraseñas de prueba ("1234"):
// generarlo una vez es determinista y evita miles de llamadas a
// password_hash (cada una ya de por sí es intencionalmente lenta).
$HASH_1234 = password_hash('1234', PASSWORD_DEFAULT);

$usuarios = [];       // documento => ['nombre','roles'=>[], 'grupo','grupos'=>[],'materias'=>[],'acudienteDocumento','firma']
$directoresPorGrupo = [];

// ── Estudiantes: 10 por cada uno de los 24 grupos = 240 ──
$docEstudiante = 100001;
$idxNombreEst = 0;
$estudiantes = []; // lista ordenada, luego se les asigna acudienteDocumento
foreach ($CODIGOS_GRUPOS as $codigoGrupo) {
    for ($i = 0; $i < 10; $i++) {
        $estudiantes[] = [
            'documento' => (string) ($docEstudiante++),
            'nombre' => nombreCompleto($idxNombreEst++),
            'grupo' => $codigoGrupo,
            'acudienteDocumento' => '',
        ];
    }
}

// ── Acudientes: 10 con 2 estudiantes, 5 con 3 estudiantes, resto 1 a 1 ──
$docAcudiente = 200001;
$idxNombreAcu = 0;
$cursor = 0;
$acudientes = [];
$crearAcudiente = function (int $cantidad) use (&$docAcudiente, &$idxNombreAcu, &$cursor, &$estudiantes, &$acudientes) {
    $documento = (string) ($docAcudiente++);
    $nombre = nombreCompleto(1000 + $idxNombreAcu++);
    for ($j = $cursor; $j < min($cursor + $cantidad, count($estudiantes)); $j++) {
        $estudiantes[$j]['acudienteDocumento'] = $documento;
    }
    $cursor += $cantidad;
    $acudientes[] = ['documento' => $documento, 'nombre' => $nombre];
};
for ($i = 0; $i < 10; $i++) $crearAcudiente(2);
for ($i = 0; $i < 5; $i++) $crearAcudiente(3);
while ($cursor < count($estudiantes)) $crearAcudiente(1);

// ── Profesores: 1 director por grupo (24) + 5 profesores adicionales ──
$docProfesor = 300001;
$idxNombreProf = 0;
$profesores = []; // documento => ['nombre','roles','grupo','materias'=>[]]
foreach ($CODIGOS_GRUPOS as $idx => $codigoGrupo) {
    $documento = (string) ($docProfesor++);
    $nombre = nombreCompleto(2000 + $idxNombreProf++);
    $profesores[$documento] = [
        'nombre' => $nombre, 'roles' => ['profesor', 'director'], 'grupo' => $codigoGrupo,
        'materias' => [$MATERIAS_SEED[$idx % count($MATERIAS_SEED)]],
    ];
    $directoresPorGrupo[$codigoGrupo] = $documento;
}
for ($i = 0; $i < 5; $i++) {
    $documento = (string) ($docProfesor++);
    $nombre = nombreCompleto(2000 + $idxNombreProf++);
    $profesores[$documento] = [
        'nombre' => $nombre, 'roles' => ['profesor'], 'grupo' => '',
        'materias' => [$MATERIAS_SEED[(count($CODIGOS_GRUPOS) + $i) % count($MATERIAS_SEED)]],
    ];
}

// ── Coordinadores: 3, repartiendo los 24 grupos en partes iguales ──
$docCoordinador = 400001;
$gruposPorCoordinador = (int) ceil(count($CODIGOS_GRUPOS) / 3);
$coordinadores = [];
for ($i = 0; $i < 3; $i++) {
    $documento = (string) ($docCoordinador++);
    $nombre = nombreCompleto(3000 + $i);
    $gruposAsignados = array_slice($CODIGOS_GRUPOS, $i * $gruposPorCoordinador, $gruposPorCoordinador);
    $coordinadores[$documento] = ['nombre' => $nombre, 'grupos' => $gruposAsignados];
}

$nombreRector = nombreCompleto(4000);
$nombreAdmin = nombreCompleto(4001);

// ═══════════════════════════════════════════════════════════════════
// Generación del SQL
// ═══════════════════════════════════════════════════════════════════
echo "-- OPCIONAL (hosting): importar DESPUÉS de 1_estructura.sql, dentro de la misma base de datos.\n";
echo "-- Datos de prueba equivalentes a los que poblaba MAGO-DATA.js en localStorage.\n";
echo "-- Contraseña de TODOS los usuarios de prueba: 1234 (guardada ya hasheada con password_hash de PHP).\n";
echo "SET NAMES utf8mb4;\n\n";

// Grupos primero, sin director (se asigna después de crear los profesores/directores)
echo "-- 24 grupos (6° a 11°, subgrupos 1-4)\n";
echo "INSERT INTO grupos (codigo, director_documento) VALUES\n";
$filas = array_map(fn($c) => "(" . sqlStr($c) . ", NULL)", $CODIGOS_GRUPOS);
echo implode(",\n", $filas) . ";\n\n";

// Materias
echo "-- 8 materias\n";
echo "INSERT INTO materias (nombre) VALUES\n";
echo implode(",\n", array_map(fn($m) => "(" . sqlStr($m) . ")", $MATERIAS_SEED)) . ";\n\n";

// Lugares de permiso
echo "-- 8 lugares de permiso\n";
echo "INSERT INTO lugares_permiso (nombre) VALUES\n";
echo implode(",\n", array_map(fn($l) => "(" . sqlStr($l) . ")", $LUGARES_SEED)) . ";\n\n";

// Usuarios: estudiantes, acudientes, profesores/directores, coordinadores, rector, admin
echo "-- Usuarios: 240 estudiantes\n";
echo "INSERT INTO usuarios (documento, nombre, password_hash, roles, firma) VALUES\n";
$filas = [];
foreach ($estudiantes as $e) {
    $filas[] = "(" . sqlStr($e['documento']) . ", " . sqlStr($e['nombre']) . ", " . sqlStr($HASH_1234) . ", 'estudiante', NULL)";
}
echo implode(",\n", $filas) . ";\n\n";

echo "-- Usuarios: 220 acudientes\n";
echo "INSERT INTO usuarios (documento, nombre, password_hash, roles, firma) VALUES\n";
$filas = [];
foreach ($acudientes as $a) {
    $filas[] = "(" . sqlStr($a['documento']) . ", " . sqlStr($a['nombre']) . ", " . sqlStr($HASH_1234) . ", 'acudiente', NULL)";
}
echo implode(",\n", $filas) . ";\n\n";

echo "-- Usuarios: 29 profesores (24 de ellos también Director de Grupo)\n";
echo "INSERT INTO usuarios (documento, nombre, password_hash, roles, firma) VALUES\n";
$filas = [];
foreach ($profesores as $doc => $p) {
    $rolesStr = implode(',', $p['roles']);
    $filas[] = "(" . sqlStr((string)$doc) . ", " . sqlStr($p['nombre']) . ", " . sqlStr($HASH_1234) . ", " . sqlStr($rolesStr) . ", " . sqlStr($p['nombre']) . ")";
}
echo implode(",\n", $filas) . ";\n\n";

echo "-- Usuarios: 3 coordinadores\n";
echo "INSERT INTO usuarios (documento, nombre, password_hash, roles, firma) VALUES\n";
$filas = [];
foreach ($coordinadores as $doc => $c) {
    $filas[] = "(" . sqlStr((string)$doc) . ", " . sqlStr($c['nombre']) . ", " . sqlStr($HASH_1234) . ", 'coordinador', " . sqlStr($c['nombre']) . ")";
}
echo implode(",\n", $filas) . ";\n\n";

echo "-- Usuarios: Rector y Administrador\n";
echo "INSERT INTO usuarios (documento, nombre, password_hash, roles, firma) VALUES\n";
echo "('500001', " . sqlStr($nombreRector) . ", " . sqlStr($HASH_1234) . ", 'rector', " . sqlStr($nombreRector) . "),\n";
echo "('500002', " . sqlStr($nombreAdmin) . ", " . sqlStr($HASH_1234) . ", 'administrador', " . sqlStr($nombreAdmin) . ");\n\n";

// Ahora sí, directores de grupo (ya existen los usuarios)
echo "-- Directores de grupo\n";
foreach ($directoresPorGrupo as $codigo => $doc) {
    echo "UPDATE grupos SET director_documento = " . sqlStr((string)$doc) . " WHERE codigo = " . sqlStr($codigo) . ";\n";
}
echo "\n";

// Estudiantes: grupo + acudiente
echo "-- Estudiantes: grupo y acudiente asignado\n";
echo "INSERT INTO estudiantes (documento, grupo_codigo, acudiente_documento) VALUES\n";
$filas = [];
foreach ($estudiantes as $e) {
    $filas[] = "(" . sqlStr($e['documento']) . ", " . sqlStr($e['grupo']) . ", " . sqlStr($e['acudienteDocumento'] ?: null) . ")";
}
echo implode(",\n", $filas) . ";\n\n";

// Coordinador_grupos
echo "-- Coordinador_grupos: 8 grupos por coordinador\n";
echo "INSERT INTO coordinador_grupos (coordinador_documento, grupo_codigo) VALUES\n";
$filas = [];
foreach ($coordinadores as $doc => $c) {
    foreach ($c['grupos'] as $g) {
        $filas[] = "(" . sqlStr((string)$doc) . ", " . sqlStr($g) . ")";
    }
}
echo implode(",\n", $filas) . ";\n\n";

// Profesor_materias
echo "-- Profesor_materias\n";
echo "INSERT INTO profesor_materias (profesor_documento, materia_id) VALUES\n";
$filas = [];
foreach ($profesores as $doc => $p) {
    foreach ($p['materias'] as $m) {
        $filas[] = "(" . sqlStr((string)$doc) . ", (SELECT id FROM materias WHERE nombre = " . sqlStr($m) . "))";
    }
}
echo implode(",\n", $filas) . ";\n\n";

// Materia_grupos
echo "-- Materia_grupos: qué grupos ven cada materia\n";
echo "INSERT INTO materia_grupos (materia_id, grupo_codigo) VALUES\n";
$filas = [];
foreach ($MATERIA_GRUPOS_SEED as $materia => $grupos) {
    foreach ($grupos as $g) {
        $filas[] = "((SELECT id FROM materias WHERE nombre = " . sqlStr($materia) . "), " . sqlStr($g) . ")";
    }
}
echo implode(",\n", $filas) . ";\n\n";

echo "-- asistencias y solicitudes_permiso quedan vacías: son datos transaccionales.\n";

fwrite(STDERR, "OK: " . count($estudiantes) . " estudiantes, " . count($acudientes) . " acudientes, " . count($profesores) . " profesores, " . count($coordinadores) . " coordinadores.\n");
