<?php
class MateriaController
{
    public function listar(): void
    {
        requiere_sesion();
        json_ok(['materias' => Materia::listarTodas(), 'materiaGrupos' => Materia::getMateriaGrupos()]);
    }

    public function crear(): void
    {
        requiere_sesion(['administrador']);
        $datos = cuerpo_json();
        $nombre = trim($datos['nombre'] ?? '');
        if (!$nombre) json_error('Falta el nombre de la materia.');
        if (Materia::existe($nombre)) json_error('Ya existe una materia con ese nombre.');
        Materia::crear($nombre);
        if (!empty($datos['grupos']) && is_array($datos['grupos'])) {
            Materia::setGruposDeMateria($nombre, $datos['grupos']);
        }
        json_ok();
    }

    public function quitar(): void
    {
        requiere_sesion(['administrador']);
        $datos = cuerpo_json();
        $nombre = trim($datos['nombre'] ?? '');
        if (!$nombre) json_error('Falta el nombre de la materia.');
        try {
            Materia::quitar($nombre);
        } catch (RuntimeException $e) {
            json_error($e->getMessage());
        }
        json_ok();
    }

    public function setGrupos(): void
    {
        requiere_sesion(['administrador']);
        $datos = cuerpo_json();
        $nombre = trim($datos['nombre'] ?? '');
        $grupos = is_array($datos['grupos'] ?? null) ? $datos['grupos'] : [];
        if (!$nombre) json_error('Falta el nombre de la materia.');
        Materia::setGruposDeMateria($nombre, $grupos);
        json_ok();
    }
}
