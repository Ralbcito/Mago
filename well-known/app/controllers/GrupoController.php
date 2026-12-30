<?php
class GrupoController
{
    public function listar(): void
    {
        requiere_sesion();
        json_ok(['grupos' => Grupo::listarTodos()]);
    }

    public function estudiantes(): void
    {
        requiere_sesion();
        $codigo = trim($_GET['codigo'] ?? '');
        if (!$codigo) json_error('Falta el código de grupo.');
        json_ok(['estudiantes' => Grupo::estudiantesDe($codigo)]);
    }

    public function crear(): void
    {
        requiere_sesion(['administrador']);
        $datos = cuerpo_json();
        $codigo = trim($datos['codigo'] ?? '');
        if (!$codigo) json_error('Falta el código del grupo.');
        if (Grupo::existe($codigo)) json_error('Ya existe un grupo con ese código.');
        Grupo::crear($codigo);
        json_ok();
    }

    public function quitar(): void
    {
        requiere_sesion(['administrador']);
        $datos = cuerpo_json();
        $codigo = trim($datos['codigo'] ?? '');
        if (!$codigo) json_error('Falta el código del grupo.');
        try {
            Grupo::quitar($codigo);
        } catch (RuntimeException $e) {
            json_error($e->getMessage());
        }
        json_ok();
    }
}
