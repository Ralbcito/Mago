<?php
class Grupo
{
    public static function listarTodos(): array
    {
        return Database::conexion()->query('SELECT codigo, director_documento AS directorDocumento FROM grupos ORDER BY codigo')->fetchAll();
    }

    public static function existe(string $codigo): bool
    {
        $st = Database::conexion()->prepare('SELECT 1 FROM grupos WHERE codigo = ?');
        $st->execute([$codigo]);
        return (bool) $st->fetchColumn();
    }

    public static function crear(string $codigo): void
    {
        Database::conexion()->prepare('INSERT INTO grupos (codigo, director_documento) VALUES (?, NULL)')->execute([$codigo]);
    }

    // Quita un grupo y limpia sus referencias (equivalente a
    // MagoAdmin.quitarGrupo en ADMIN.js): coordinadores que lo tenían,
    // materia_grupos, y deja huérfanos (grupo vacío) a los estudiantes
    // que estaban en él -- igual que hacía la versión en localStorage,
    // que tampoco reasignaba estudiantes automáticamente.
    public static function quitar(string $codigo): void
    {
        // Bloquea el borrado si todavía hay estudiantes en el grupo (deben
        // reasignarse a mano primero desde Administración). coordinador_grupos
        // y materia_grupos sí se limpian solas por ON DELETE CASCADE.
        if (self::tieneEstudiantes($codigo)) {
            throw new RuntimeException('No se puede eliminar el grupo: todavía tiene estudiantes matriculados.');
        }
        Database::conexion()->prepare('DELETE FROM grupos WHERE codigo = ?')->execute([$codigo]);
    }

    public static function tieneEstudiantes(string $codigo): bool
    {
        $st = Database::conexion()->prepare('SELECT COUNT(*) FROM estudiantes WHERE grupo_codigo = ?');
        $st->execute([$codigo]);
        return ((int) $st->fetchColumn()) > 0;
    }

    public static function estudiantesDe(string $codigo): array
    {
        $st = Database::conexion()->prepare(
            'SELECT u.documento, u.nombre FROM estudiantes e JOIN usuarios u ON u.documento = e.documento
             WHERE e.grupo_codigo = ? ORDER BY u.nombre'
        );
        $st->execute([$codigo]);
        return $st->fetchAll();
    }

    public static function directorDe(string $codigo): ?string
    {
        $st = Database::conexion()->prepare('SELECT director_documento FROM grupos WHERE codigo = ?');
        $st->execute([$codigo]);
        $doc = $st->fetchColumn();
        return $doc ?: null;
    }
}
