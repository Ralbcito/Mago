<?php
class Materia
{
    public static function listarTodas(): array
    {
        return Database::conexion()->query('SELECT nombre FROM materias ORDER BY id')->fetchAll(PDO::FETCH_COLUMN);
    }

    public static function idPorNombre(string $nombre): ?int
    {
        $st = Database::conexion()->prepare('SELECT id FROM materias WHERE nombre = ?');
        $st->execute([$nombre]);
        $id = $st->fetchColumn();
        return $id ? (int) $id : null;
    }

    public static function existe(string $nombre): bool
    {
        $st = Database::conexion()->prepare('SELECT 1 FROM materias WHERE nombre = ?');
        $st->execute([$nombre]);
        return (bool) $st->fetchColumn();
    }

    public static function crear(string $nombre): void
    {
        Database::conexion()->prepare('INSERT INTO materias (nombre) VALUES (?)')->execute([$nombre]);
    }

    public static function quitar(string $nombre): void
    {
        $st = Database::conexion()->prepare('SELECT COUNT(*) FROM asistencias a JOIN materias m ON m.id = a.materia_id WHERE m.nombre = ?');
        $st->execute([$nombre]);
        $n = (int) $st->fetchColumn();
        if ($n > 0) {
            throw new RuntimeException("No se puede quitar la materia \"$nombre\": tiene $n registro(s) de asistencia.");
        }
        // profesor_materias y materia_grupos se limpian solas por ON DELETE CASCADE.
        Database::conexion()->prepare('DELETE FROM materias WHERE nombre = ?')->execute([$nombre]);
    }

    public static function getMateriaGrupos(): array
    {
        $filas = Database::conexion()->query(
            'SELECT m.nombre, mg.grupo_codigo FROM materia_grupos mg JOIN materias m ON m.id = mg.materia_id ORDER BY m.id'
        )->fetchAll();
        $mapa = [];
        foreach (self::listarTodas() as $m) $mapa[$m] = [];
        foreach ($filas as $f) $mapa[$f['nombre']][] = $f['grupo_codigo'];
        return $mapa;
    }

    public static function gruposDeMateria(string $nombre): array
    {
        $st = Database::conexion()->prepare(
            'SELECT mg.grupo_codigo FROM materia_grupos mg JOIN materias m ON m.id = mg.materia_id WHERE m.nombre = ?'
        );
        $st->execute([$nombre]);
        return $st->fetchAll(PDO::FETCH_COLUMN);
    }

    public static function setGruposDeMateria(string $nombre, array $grupos): void
    {
        $pdo = Database::conexion();
        $id = $pdo->prepare('SELECT id FROM materias WHERE nombre = ?');
        $id->execute([$nombre]);
        $materiaId = $id->fetchColumn();
        if (!$materiaId) return;
        $pdo->prepare('DELETE FROM materia_grupos WHERE materia_id = ?')->execute([$materiaId]);
        $ins = $pdo->prepare('INSERT INTO materia_grupos (materia_id, grupo_codigo) VALUES (?, ?)');
        foreach ($grupos as $g) $ins->execute([$materiaId, $g]);
    }
}
