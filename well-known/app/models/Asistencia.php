<?php
class Asistencia
{
    // Guarda un lote de asistencia (un grupo/materia/sesión/fecha completos
    // de una sola vez, igual que hacía guardarAsistencia() en REG.js).
    // $registros: [ ['estudianteDocumento','estado'], ... ]
    public static function guardarLote(array $registros, string $grupo, int $materiaId, string $sesion, string $fecha, string $registradoPor, string $rolRegistro, ?string $firma): int
    {
        $pdo = Database::conexion();
        $hora = date('H:i:s');
        // INSERT ... ON DUPLICATE KEY UPDATE: si ya existía un registro para
        // ese estudiante/grupo/materia/sesión/fecha (por reintento o doble
        // clic), se actualiza en vez de duplicar (la tabla tiene UNIQUE KEY
        // registro_unico para esto).
        $st = $pdo->prepare(
            'INSERT INTO asistencias (estudiante_documento, grupo_codigo, materia_id, sesion, estado, fecha, hora, registrado_por_documento, rol_registro, firma)
             VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
             ON DUPLICATE KEY UPDATE estado = VALUES(estado), hora = VALUES(hora), registrado_por_documento = VALUES(registrado_por_documento), rol_registro = VALUES(rol_registro), firma = VALUES(firma)'
        );
        $n = 0;
        foreach ($registros as $r) {
            $st->execute([$r['estudianteDocumento'], $grupo, $materiaId, $sesion, $r['estado'], $fecha, $hora, $registradoPor, $rolRegistro, $firma]);
            $n++;
        }
        return $n;
    }

    // Resumen del día: total, presentes, ausentes, tardanzas — usando
    // CURDATE() del servidor de base de datos, así que no depende de
    // ningún formato de fecha calculado en JavaScript (esto es lo que
    // corrige el bug de "Resumen del día" que nunca se actualizaba).
    public static function resumenDeHoy(): array
    {
        $pdo = Database::conexion();
        $fila = $pdo->query(
            "SELECT
                COUNT(*) AS total,
                SUM(estado = 'Asistió') AS presentes,
                SUM(estado = 'Faltó') AS ausentes,
                SUM(estado = 'Llegada tarde') AS tardanzas
             FROM asistencias WHERE fecha = CURDATE()"
        )->fetch();
        return [
            'total' => (int) $fila['total'],
            'presentes' => (int) $fila['presentes'],
            'ausentes' => (int) $fila['ausentes'],
            'tardanzas' => (int) $fila['tardanzas'],
        ];
    }

    public static function ausentesDeHoy(int $limite = 20): array
    {
        // añade el nombre desde usuarios porque asistencias no lo guarda aparte
        $limite = max(1, $limite);
        $st = Database::conexion()->prepare(
            "SELECT u.nombre, a.grupo_codigo AS grupo, a.estado FROM asistencias a
             JOIN usuarios u ON u.documento = a.estudiante_documento
             WHERE a.fecha = CURDATE() AND a.estado IN ('Faltó', 'Inasistencia con excusa')
             ORDER BY a.hora DESC LIMIT $limite"
        );
        $st->execute();
        return $st->fetchAll();
    }

    public static function buscarParaCorregir(string $fecha, string $sesion, int $materiaId, string $grupo): array
    {
        $st = Database::conexion()->prepare(
            'SELECT a.id, a.estado, u.nombre FROM asistencias a JOIN usuarios u ON u.documento = a.estudiante_documento
             WHERE a.fecha = ? AND a.sesion = ? AND a.materia_id = ? AND a.grupo_codigo = ? ORDER BY u.nombre'
        );
        $st->execute([$fecha, $sesion, $materiaId, $grupo]);
        return $st->fetchAll();
    }

    public static function corregir(array $idsEstados, string $corregidoPor): int
    {
        $pdo = Database::conexion();
        $st = $pdo->prepare('UPDATE asistencias SET estado = ?, corregido_por_documento = ?, fecha_correccion = NOW() WHERE id = ?');
        $n = 0;
        foreach ($idsEstados as $id => $estado) {
            $st->execute([$estado, $corregidoPor, $id]);
            $n++;
        }
        return $n;
    }

    // Totales de un estudiante (para su propio portal y para el del
    // acudiente): cuántas veces asistió, faltó y llegó tarde, en total.
    public static function totalesDeEstudiante(string $documento): array
    {
        $st = Database::conexion()->prepare(
            "SELECT
                SUM(estado = 'Asistió') AS asistencias,
                SUM(estado = 'Faltó') AS faltas,
                SUM(estado = 'Llegada tarde') AS tardanzas,
                SUM(estado = 'Inasistencia con excusa') AS excusas
             FROM asistencias WHERE estudiante_documento = ?"
        );
        $st->execute([$documento]);
        $f = $st->fetch();
        return [
            'asistencias' => (int) ($f['asistencias'] ?? 0),
            'faltas' => (int) ($f['faltas'] ?? 0),
            'tardanzas' => (int) ($f['tardanzas'] ?? 0),
            'excusas' => (int) ($f['excusas'] ?? 0),
        ];
    }

    // Detalle de la SEMANA ACTUAL (lunes a hoy) de un estudiante: fecha,
    // hora, materia y quién registró cada asistencia — para el portal del
    // acudiente (punto 2 de la retroalimentación de los estudiantes: no
    // sólo un total, sino día, hora y docente, por semana).
    // YEARWEEK(fecha, 1) agrupa por semana de lunes a domingo; comparar
    // contra YEARWEEK(CURDATE(), 1) trae solo los registros de esta semana
    // (nunca futuros, porque no se puede registrar asistencia a futuro).
    public static function historialSemanalDeEstudiante(string $documento): array
    {
        $st = Database::conexion()->prepare(
            "SELECT a.fecha, a.hora, a.estado, a.sesion, m.nombre AS materia,
                    u.nombre AS docente
             FROM asistencias a
             JOIN materias m ON m.id = a.materia_id
             JOIN usuarios u ON u.documento = a.registrado_por_documento
             WHERE a.estudiante_documento = ?
               AND YEARWEEK(a.fecha, 1) = YEARWEEK(CURDATE(), 1)
             ORDER BY a.fecha DESC, a.hora DESC"
        );
        $st->execute([$documento]);
        return $st->fetchAll();
    }
}
