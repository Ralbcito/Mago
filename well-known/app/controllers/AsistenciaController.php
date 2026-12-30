<?php
class AsistenciaController
{
    private const ROLES_QUE_REGISTRAN = ['profesor', 'director', 'coordinador', 'administrador'];

    // POST asistencias/guardarLote
    // { grupo, materia, sesion, fecha, firma, registros: [{estudianteDocumento, estado}] }
    public function guardarLote(): void
    {
        $s = requiere_sesion(self::ROLES_QUE_REGISTRAN);
        $datos = cuerpo_json();
        $grupo = trim($datos['grupo'] ?? '');
        $materiaNombre = trim($datos['materia'] ?? '');
        $sesion = trim($datos['sesion'] ?? '');
        $fecha = trim($datos['fecha'] ?? '');
        $registros = is_array($datos['registros'] ?? null) ? $datos['registros'] : [];

        if (!$grupo || !$materiaNombre || !$sesion || !$fecha) json_error('Faltan datos del registro de asistencia.');
        if (!preg_match('/^\d{4}-\d{2}-\d{2}$/', $fecha)) json_error('La fecha debe tener formato AAAA-MM-DD.');
        if (empty($registros)) json_error('No hay estudiantes para registrar.');

        $materiaId = Materia::idPorNombre($materiaNombre);
        if (!$materiaId) json_error('La materia indicada no existe.');

        $n = Asistencia::guardarLote($registros, $grupo, $materiaId, $sesion, $fecha, $s['documento'], $s['rol_activo'], $datos['firma'] ?? null);
        json_ok(['guardados' => $n]);
    }

    // GET asistencias/resumenHoy — cifras del día, calculadas con CURDATE()
    // en el servidor (corrige el bug de que "Resumen del día" no se
    // actualizaba por comparar formatos de fecha distintos en JS).
    public function resumenHoy(): void
    {
        requiere_sesion();
        json_ok(['resumen' => Asistencia::resumenDeHoy()]);
    }

    public function ausentesHoy(): void
    {
        requiere_sesion();
        $limite = isset($_GET['limite']) ? (int) $_GET['limite'] : 20;
        json_ok(['ausentes' => Asistencia::ausentesDeHoy($limite)]);
    }

    // GET asistencias/paraCorregir?fecha=&sesion=&materia=&grupo=
    public function paraCorregir(): void
    {
        requiere_sesion(self::ROLES_QUE_REGISTRAN);
        $fecha = trim($_GET['fecha'] ?? '');
        $sesion = trim($_GET['sesion'] ?? '');
        $materiaNombre = trim($_GET['materia'] ?? '');
        $grupo = trim($_GET['grupo'] ?? '');
        $materiaId = Materia::idPorNombre($materiaNombre);
        if (!$fecha || !$sesion || !$materiaId || !$grupo) json_error('Faltan datos para buscar los registros a corregir.');
        json_ok(['registros' => Asistencia::buscarParaCorregir($fecha, $sesion, $materiaId, $grupo)]);
    }

    // POST asistencias/corregir — { idsEstados: { "123": "Asistió", ... } }
    public function corregir(): void
    {
        $s = requiere_sesion(self::ROLES_QUE_REGISTRAN);
        $datos = cuerpo_json();
        $idsEstados = is_array($datos['idsEstados'] ?? null) ? $datos['idsEstados'] : [];
        if (empty($idsEstados)) json_error('No hay correcciones para guardar.');
        $n = Asistencia::corregir($idsEstados, $s['documento']);
        json_ok(['corregidos' => $n]);
    }

    // GET asistencias/totalesEstudiante?documento=...
    // Punto 2 de la retroalimentación: el estudiante ve sus propios totales;
    // el acudiente ve los de cada estudiante a su cargo (nunca de otros).
    public function totalesEstudiante(): void
    {
        $s = requiere_sesion();
        $documento = trim($_GET['documento'] ?? '');
        if (!$documento) json_error('Falta el documento del estudiante.');
        self::verificarPuedeConsultar($s, $documento);

        json_ok(['totales' => Asistencia::totalesDeEstudiante($documento)]);
    }

    // GET asistencias/historialSemanal?documento=... — detalle día/hora/
    // materia/docente de la SEMANA ACTUAL de un estudiante. Punto 2 de la
    // retroalimentación: el acudiente no sólo quería un total, sino este
    // detalle, y que fuera semanal.
    public function historialSemanal(): void
    {
        $s = requiere_sesion();
        $documento = trim($_GET['documento'] ?? '');
        if (!$documento) json_error('Falta el documento del estudiante.');
        self::verificarPuedeConsultar($s, $documento);

        json_ok(['registros' => Asistencia::historialSemanalDeEstudiante($documento)]);
    }

    // GET asistencias/misEstudiantes — atajo para el portal del acudiente:
    // lista de estudiantes a su cargo (puede tener varios).
    public function misEstudiantes(): void
    {
        $s = requiere_sesion(['acudiente']);
        json_ok(['estudiantes' => Usuario::buscarEstudiantesDeAcudiente($s['documento'])]);
    }

    // Un estudiante sólo puede consultarse a sí mismo; un acudiente sólo a
    // los estudiantes a su cargo (puede tener varios); el resto de roles
    // institucionales pueden consultar cualquier estudiante.
    private static function verificarPuedeConsultar(array $sesion, string $documento): void
    {
        if ($sesion['rol_activo'] === 'estudiante') {
            if ($documento !== $sesion['documento']) json_error('No puedes ver la asistencia de otro estudiante.', 403);
        } elseif ($sesion['rol_activo'] === 'acudiente') {
            $misEstudiantes = array_column(Usuario::buscarEstudiantesDeAcudiente($sesion['documento']), 'documento');
            if (!in_array($documento, $misEstudiantes, true)) {
                json_error('Ese estudiante no está a tu cargo.', 403);
            }
        }
    }
}
