<?php
class Permiso
{
    // Crea una solicitud de permiso. $solicitadoA debe ser un usuario real
    // (documento + rol) — esto es lo que permite el enrutamiento estricto:
    // la solicitud queda ligada a UNA sola persona, no a "todos los que
    // tengan ese rol" como pasaba con localStorage.
    public static function crear(
        string $estudianteDocumento,
        string $lugarNombre,
        string $solicitadoADocumento,
        string $solicitadoARol,
        ?string $firmaEstudiante
    ): int {
        $pdo = Database::conexion();

        $lg = $pdo->prepare('SELECT id FROM lugares_permiso WHERE nombre = ?');
        $lg->execute([$lugarNombre]);
        $lugarId = $lg->fetchColumn();
        if (!$lugarId) {
            throw new InvalidArgumentException('El lugar de permiso indicado no existe.');
        }

        $st = $pdo->prepare(
            'INSERT INTO solicitudes_permiso
                (estudiante_documento, lugar_id, solicitado_a_documento, solicitado_a_rol, estado, fecha_solicitud, hora_solicitud, firma_decision)
             VALUES (?, ?, ?, ?, "pendiente", CURDATE(), CURTIME(), ?)'
        );
        $st->execute([$estudianteDocumento, $lugarId, $solicitadoADocumento, $solicitadoARol, $firmaEstudiante]);
        return (int) $pdo->lastInsertId();
    }

    // Solicitudes dirigidas a UN documento concreto (enrutamiento estricto,
    // punto 1 de la retroalimentación de los estudiantes: "Estricta" —
    // cada solicitud sólo debe verla la persona a la que fue enviada).
    public static function listarParaUsuario(string $documento): array
    {
        $st = Database::conexion()->prepare(
            'SELECT sp.id, sp.estudiante_documento, ue.nombre AS estudiante_nombre,
                    lp.nombre AS lugar, sp.estado,
                    sp.fecha_solicitud, sp.hora_solicitud,
                    sp.solicitado_a_documento, sp.solicitado_a_rol,
                    sp.decidido_por_documento, ud.nombre AS decidido_por_nombre, sp.rol_decisor,
                    sp.fecha_decision, sp.hora_decision
             FROM solicitudes_permiso sp
             JOIN usuarios ue ON ue.documento = sp.estudiante_documento
             JOIN lugares_permiso lp ON lp.id = sp.lugar_id
             LEFT JOIN usuarios ud ON ud.documento = sp.decidido_por_documento
             WHERE sp.solicitado_a_documento = ?
             ORDER BY sp.fecha_solicitud DESC, sp.hora_solicitud DESC'
        );
        $st->execute([$documento]);
        return $st->fetchAll();
    }

    // Historial de permisos de uno o varios estudiantes (portal del propio
    // estudiante, o del acudiente — que puede tener varios a cargo).
    public static function historialDeEstudiantes(array $documentos): array
    {
        if (empty($documentos)) return [];
        $marcadores = implode(',', array_fill(0, count($documentos), '?'));
        $st = Database::conexion()->prepare(
            "SELECT sp.id, sp.estudiante_documento, ue.nombre AS estudiante_nombre,
                    lp.nombre AS lugar, sp.estado,
                    sp.fecha_solicitud, sp.hora_solicitud,
                    sp.solicitado_a_documento, us.nombre AS solicitado_a_nombre, sp.solicitado_a_rol,
                    sp.decidido_por_documento, ud.nombre AS decidido_por_nombre, sp.rol_decisor,
                    sp.fecha_decision, sp.hora_decision
             FROM solicitudes_permiso sp
             JOIN usuarios ue ON ue.documento = sp.estudiante_documento
             JOIN lugares_permiso lp ON lp.id = sp.lugar_id
             LEFT JOIN usuarios us ON us.documento = sp.solicitado_a_documento
             LEFT JOIN usuarios ud ON ud.documento = sp.decidido_por_documento
             WHERE sp.estudiante_documento IN ($marcadores)
             ORDER BY sp.fecha_solicitud DESC, sp.hora_solicitud DESC"
        );
        $st->execute($documentos);
        return $st->fetchAll();
    }

    public static function buscarPorId(int $id): ?array
    {
        $st = Database::conexion()->prepare('SELECT * FROM solicitudes_permiso WHERE id = ?');
        $st->execute([$id]);
        $f = $st->fetch();
        return $f ?: null;
    }

    // Aprueba o rechaza. Sólo debe llamarse si quien decide es realmente
    // el "solicitado_a_documento" de esa solicitud (verificación de
    // pertenencia, no sólo de rol) — eso se valida en el endpoint de la API,
    // que es quien conoce al usuario en sesión.
    public static function decidir(int $id, string $estado, string $decididoPorDocumento, string $rolDecisor, ?string $firma): void
    {
        if (!in_array($estado, ['aprobado', 'rechazado'], true)) {
            throw new InvalidArgumentException('Estado de decisión inválido.');
        }
        $st = Database::conexion()->prepare(
            'UPDATE solicitudes_permiso
             SET estado = ?, decidido_por_documento = ?, rol_decisor = ?,
                 fecha_decision = CURDATE(), hora_decision = CURTIME(), firma_decision = ?
             WHERE id = ? AND estado = "pendiente"'
        );
        $st->execute([$estado, $decididoPorDocumento, $rolDecisor, $firma, $id]);
    }
}
