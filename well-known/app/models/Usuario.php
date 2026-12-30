<?php
class Usuario
{
    public static function buscarPorDocumento(string $documento): ?array
    {
        $st = Database::conexion()->prepare('SELECT * FROM usuarios WHERE documento = ?');
        $st->execute([$documento]);
        $u = $st->fetch();
        return $u ?: null;
    }

    public static function existe(string $documento): bool
    {
        return self::buscarPorDocumento($documento) !== null;
    }

    // Todos los usuarios, con su grupo/grupos/materias/acudiente ya
    // ensamblados (equivalente al objeto plano que usaba MAGO-DATA.js).
    public static function listarTodos(): array
    {
        $pdo = Database::conexion();
        $usuarios = $pdo->query('SELECT * FROM usuarios ORDER BY documento')->fetchAll();

        $estudiantes = [];
        foreach ($pdo->query('SELECT * FROM estudiantes') as $e) {
            $estudiantes[$e['documento']] = $e;
        }
        $coordGrupos = [];
        foreach ($pdo->query('SELECT * FROM coordinador_grupos') as $cg) {
            $coordGrupos[$cg['coordinador_documento']][] = $cg['grupo_codigo'];
        }
        $profMaterias = [];
        foreach ($pdo->query('SELECT pm.profesor_documento, m.nombre FROM profesor_materias pm JOIN materias m ON m.id = pm.materia_id') as $pm) {
            $profMaterias[$pm['profesor_documento']][] = $pm['nombre'];
        }
        $grupoDirigido = [];
        foreach ($pdo->query('SELECT codigo, director_documento FROM grupos WHERE director_documento IS NOT NULL') as $g) {
            $grupoDirigido[$g['director_documento']] = $g['codigo'];
        }

        return array_map(function ($u) use ($estudiantes, $coordGrupos, $profMaterias, $grupoDirigido) {
            $doc = $u['documento'];
            $roles = explode(',', $u['roles']);
            $grupo = '';
            if (in_array('estudiante', $roles, true) && isset($estudiantes[$doc])) {
                $grupo = $estudiantes[$doc]['grupo_codigo'];
            } elseif (in_array('director', $roles, true) && isset($grupoDirigido[$doc])) {
                $grupo = $grupoDirigido[$doc];
            }
            return [
                'documento' => $doc,
                'nombre' => $u['nombre'],
                'roles' => $roles,
                'grupo' => $grupo,
                'grupos' => $coordGrupos[$doc] ?? [],
                'materias' => $profMaterias[$doc] ?? [],
                'acudienteDocumento' => isset($estudiantes[$doc]) ? ($estudiantes[$doc]['acudiente_documento'] ?? '') : '',
                'firma' => $u['firma'],
                'activo' => (bool) $u['activo'],
            ];
        }, $usuarios);
    }

    public static function buscarPorRol(string $rol): array
    {
        return array_values(array_filter(self::listarTodos(), fn($u) => in_array($rol, $u['roles'], true)));
    }

    // Perfil ensamblado de un solo usuario (misma forma que listarTodos()),
    // usado por auth/me y por el propio portal del usuario.
    public static function perfil(string $documento): ?array
    {
        foreach (self::listarTodos() as $u) {
            if ($u['documento'] === $documento) return $u;
        }
        return null;
    }

    // Estudiantes a cargo de un acudiente (puede tener varios) — necesario
    // para el punto 2 de la retroalimentación: el acudiente ve el total de
    // asistencia de cada uno de sus estudiantes, y sólo de ellos.
    public static function buscarEstudiantesDeAcudiente(string $acudienteDocumento): array
    {
        $st = Database::conexion()->prepare(
            'SELECT u.documento, u.nombre, e.grupo_codigo AS grupo FROM estudiantes e
             JOIN usuarios u ON u.documento = e.documento
             WHERE e.acudiente_documento = ? ORDER BY u.nombre'
        );
        $st->execute([$acudienteDocumento]);
        return $st->fetchAll();
    }

    // Crea o actualiza un usuario (misma forma que guardarUsuario() en
    // MAGO-DATA.js). $password ya viene sin hashear; si viene vacío al
    // editar, se conserva la contraseña actual.
    public static function guardar(array $datos): void
    {
        $pdo = Database::conexion();
        $documento = $datos['documento'];
        $rolesStr = implode(',', $datos['roles']);
        $existente = self::buscarPorDocumento($documento);

        if ($existente) {
            $hash = !empty($datos['password']) ? password_hash($datos['password'], PASSWORD_DEFAULT) : $existente['password_hash'];
            $st = $pdo->prepare('UPDATE usuarios SET nombre = ?, password_hash = ?, roles = ?, firma = ? WHERE documento = ?');
            $st->execute([$datos['nombre'], $hash, $rolesStr, $datos['firma'] ?? null, $documento]);
        } else {
            $hash = password_hash($datos['password'], PASSWORD_DEFAULT);
            $st = $pdo->prepare('INSERT INTO usuarios (documento, nombre, password_hash, roles, firma) VALUES (?, ?, ?, ?, ?)');
            $st->execute([$documento, $datos['nombre'], $hash, $rolesStr, $datos['firma'] ?? null]);
        }

        $roles = $datos['roles'];

        // ---- estudiante: grupo + acudiente ----
        if (in_array('estudiante', $roles, true)) {
            $st = $pdo->prepare('SELECT documento FROM estudiantes WHERE documento = ?');
            $st->execute([$documento]);
            $acudiente = $datos['acudienteDocumento'] !== '' ? $datos['acudienteDocumento'] : null;
            if ($st->fetch()) {
                $pdo->prepare('UPDATE estudiantes SET grupo_codigo = ?, acudiente_documento = ? WHERE documento = ?')
                    ->execute([$datos['grupo'], $acudiente, $documento]);
            } else {
                $pdo->prepare('INSERT INTO estudiantes (documento, grupo_codigo, acudiente_documento) VALUES (?, ?, ?)')
                    ->execute([$documento, $datos['grupo'], $acudiente]);
            }
        } else {
            $pdo->prepare('DELETE FROM estudiantes WHERE documento = ?')->execute([$documento]);
        }

        // ---- director: grupo a cargo (sincroniza tabla grupos) ----
        // Limpia cualquier grupo que este documento dirigiera antes.
        $pdo->prepare('UPDATE grupos SET director_documento = NULL WHERE director_documento = ?')->execute([$documento]);
        if (in_array('director', $roles, true) && !empty($datos['grupo'])) {
            $pdo->prepare('UPDATE grupos SET director_documento = ? WHERE codigo = ?')->execute([$documento, $datos['grupo']]);
        }

        // ---- coordinador: grupos a cargo (N:M) ----
        $pdo->prepare('DELETE FROM coordinador_grupos WHERE coordinador_documento = ?')->execute([$documento]);
        if (in_array('coordinador', $roles, true) && !empty($datos['grupos'])) {
            $ins = $pdo->prepare('INSERT INTO coordinador_grupos (coordinador_documento, grupo_codigo) VALUES (?, ?)');
            foreach ($datos['grupos'] as $g) $ins->execute([$documento, $g]);
        }

        // ---- profesor: materias que dicta (N:M) ----
        $pdo->prepare('DELETE FROM profesor_materias WHERE profesor_documento = ?')->execute([$documento]);
        if (in_array('profesor', $roles, true) && !empty($datos['materias'])) {
            $ins = $pdo->prepare('INSERT INTO profesor_materias (profesor_documento, materia_id) SELECT ?, id FROM materias WHERE nombre = ?');
            foreach ($datos['materias'] as $m) $ins->execute([$documento, $m]);
        }

        // ---- si dejó de ser acudiente, se le quita de cualquier estudiante ----
        if (!in_array('acudiente', $roles, true)) {
            $pdo->prepare('UPDATE estudiantes SET acudiente_documento = NULL WHERE acudiente_documento = ?')->execute([$documento]);
        }
    }

    public static function eliminar(string $documento): void
    {
        // Las FK con ON DELETE CASCADE/SET NULL se encargan de
        // estudiantes, coordinador_grupos, profesor_materias, y de
        // limpiar director_documento / acudiente_documento donde aplique.
        Database::conexion()->prepare('DELETE FROM usuarios WHERE documento = ?')->execute([$documento]);
    }
}
