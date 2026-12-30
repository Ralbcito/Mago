<?php
class PermisoController
{
    private const ROLES_QUE_AUTORIZAN = ['profesor', 'director', 'coordinador', 'rector', 'administrador'];

    // POST permisos/crear — { lugar, solicitadoADocumento }
    // El estudiante elige a UNA persona concreta (no un rol genérico): eso
    // es lo que permite el enrutamiento estricto más adelante.
    public function crear(): void
    {
        $s = requiere_sesion(['estudiante']);
        $datos = cuerpo_json();
        $lugar = trim($datos['lugar'] ?? '');
        $solicitadoA = trim($datos['solicitadoADocumento'] ?? '');
        if (!$lugar || !$solicitadoA) json_error('Falta el lugar o la persona a quien se solicita el permiso.');

        $destino = Usuario::buscarPorDocumento($solicitadoA);
        if (!$destino || !$destino['activo']) json_error('La persona seleccionada no existe o no está activa.');
        $rolesDestino = array_intersect(explode(',', $destino['roles']), self::ROLES_QUE_AUTORIZAN);
        if (empty($rolesDestino)) json_error('Esa persona no tiene un rol que pueda autorizar permisos.');
        $rolDestino = reset($rolesDestino);

        try {
            $id = Permiso::crear($s['documento'], $lugar, $solicitadoA, $rolDestino, $datos['firma'] ?? null);
        } catch (InvalidArgumentException $e) {
            json_error($e->getMessage());
        }
        json_ok(['id' => $id]);
    }

    // GET permisos/paraMi — SOLO las solicitudes dirigidas a MÍ (documento de
    // la sesión), nunca todas las de mi rol. Este es el fix del punto 1:
    // antes, cualquier profesor/coordinador/rector/administrador veía TODAS
    // las solicitudes sin importar a quién se le habían enviado.
    public function paraMi(): void
    {
        $s = requiere_sesion(self::ROLES_QUE_AUTORIZAN);
        json_ok(['solicitudes' => Permiso::listarParaUsuario($s['documento'])]);
    }

    // GET permisos/historial — historial de permisos que puede ver el
    // usuario en sesión: el propio si es estudiante, o el de sus estudiantes
    // a cargo si es acudiente.
    public function historial(): void
    {
        $s = requiere_sesion(['estudiante', 'acudiente']);
        if ($s['rol_activo'] === 'estudiante') {
            $documentos = [$s['documento']];
        } else {
            $documentos = array_column(Usuario::buscarEstudiantesDeAcudiente($s['documento']), 'documento');
        }
        json_ok(['solicitudes' => Permiso::historialDeEstudiantes($documentos)]);
    }

    // POST permisos/decidir — { id, estado: aprobado|rechazado, firma }
    // Verifica pertenencia real (no sólo rol): sólo quien recibió la
    // solicitud puede decidirla.
    public function decidir(): void
    {
        $s = requiere_sesion(self::ROLES_QUE_AUTORIZAN);
        $datos = cuerpo_json();
        $id = (int) ($datos['id'] ?? 0);
        $estado = trim($datos['estado'] ?? '');
        if (!$id || !in_array($estado, ['aprobado', 'rechazado'], true)) {
            json_error('Datos de decisión inválidos.');
        }

        $solicitud = Permiso::buscarPorId($id);
        if (!$solicitud) json_error('La solicitud no existe.', 404);
        if ($solicitud['solicitado_a_documento'] !== $s['documento']) {
            json_error('Esta solicitud no fue dirigida a ti.', 403);
        }
        if ($solicitud['estado'] !== 'pendiente') {
            json_error('Esta solicitud ya fue decidida anteriormente.');
        }

        Permiso::decidir($id, $estado, $s['documento'], $s['rol_activo'], $datos['firma'] ?? null);
        json_ok();
    }
}
