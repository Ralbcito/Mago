<?php
class LugarController
{
    public function listar(): void
    {
        requiere_sesion();
        json_ok(['lugares' => Lugar::listarTodos()]);
    }

    public function crear(): void
    {
        requiere_sesion(['administrador']);
        $datos = cuerpo_json();
        $nombre = trim($datos['nombre'] ?? '');
        if (!$nombre) json_error('Falta el nombre del lugar.');
        if (Lugar::existe($nombre)) json_error('Ya existe un lugar con ese nombre.');
        Lugar::crear($nombre);
        json_ok();
    }

    public function quitar(): void
    {
        requiere_sesion(['administrador']);
        $datos = cuerpo_json();
        $nombre = trim($datos['nombre'] ?? '');
        if (!$nombre) json_error('Falta el nombre del lugar.');
        try {
            Lugar::quitar($nombre);
        } catch (RuntimeException $e) {
            json_error($e->getMessage());
        }
        json_ok();
    }
}
