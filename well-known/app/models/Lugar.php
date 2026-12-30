<?php
class Lugar
{
    public static function listarTodos(): array
    {
        return Database::conexion()->query('SELECT nombre FROM lugares_permiso ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
    }

    public static function existe(string $nombre): bool
    {
        $st = Database::conexion()->prepare('SELECT 1 FROM lugares_permiso WHERE nombre = ?');
        $st->execute([$nombre]);
        return (bool) $st->fetchColumn();
    }

    public static function crear(string $nombre): void
    {
        Database::conexion()->prepare('INSERT INTO lugares_permiso (nombre) VALUES (?)')->execute([$nombre]);
    }

    public static function quitar(string $nombre): void
    {
        $pdo = Database::conexion();
        $st = $pdo->prepare('SELECT COUNT(*) FROM solicitudes_permiso sp JOIN lugares_permiso l ON l.id = sp.lugar_id WHERE l.nombre = ?');
        $st->execute([$nombre]);
        $n = (int) $st->fetchColumn();
        if ($n > 0) {
            throw new RuntimeException("No se puede quitar el lugar \"$nombre\": está usado en $n solicitud(es) de permiso.");
        }
        Database::conexion()->prepare('DELETE FROM lugares_permiso WHERE nombre = ?')->execute([$nombre]);
    }
}
