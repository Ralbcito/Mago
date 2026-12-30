-- =====================================================================
-- MAGO (Movilidad, Asistencia y Gestión Operativa)
-- I.E. María de los Ángeles Cano — Medellín
-- Esquema MySQL / MariaDB — VERSIÓN PARA HOSTING (10 tablas)
-- Motor InnoDB, utf8mb4
-- Importar en phpMyAdmin DENTRO de la base de datos ya creada en cPanel.
-- =====================================================================

SET NAMES utf8mb4;

-- 1. USUARIOS — un usuario puede tener uno o varios roles a la vez
--    (ej. Profesor y Director de Grupo), igual que en la app actual.
CREATE TABLE usuarios (
    documento       VARCHAR(15)  PRIMARY KEY,
    nombre          VARCHAR(150) NOT NULL,
    password_hash   VARCHAR(255) NOT NULL,
    roles           SET('administrador','estudiante','acudiente','profesor','director','coordinador','rector') NOT NULL,
    firma           LONGTEXT     NULL,               -- base64 de la firma dibujada; NULL si no tiene
    activo          TINYINT(1)   NOT NULL DEFAULT 1,
    creado_en       DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP,
    actualizado_en  DATETIME     NOT NULL DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
) ENGINE=InnoDB;

-- 2. GRUPOS — cada grupo tiene a lo sumo un director de grupo
CREATE TABLE grupos (
    codigo              VARCHAR(10) PRIMARY KEY,       -- ej. '11°1'
    director_documento  VARCHAR(15) NULL,
    FOREIGN KEY (director_documento) REFERENCES usuarios(documento) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 3. ESTUDIANTES — extiende a usuarios cuando tienen el rol 'estudiante'
CREATE TABLE estudiantes (
    documento            VARCHAR(15) PRIMARY KEY,
    grupo_codigo         VARCHAR(10) NOT NULL,
    acudiente_documento  VARCHAR(15) NULL,
    FOREIGN KEY (documento) REFERENCES usuarios(documento) ON DELETE CASCADE,
    FOREIGN KEY (grupo_codigo) REFERENCES grupos(codigo),
    FOREIGN KEY (acudiente_documento) REFERENCES usuarios(documento) ON DELETE SET NULL
) ENGINE=InnoDB;

-- 4. COORDINADOR_GRUPOS — un coordinador puede tener varios grupos (N:M)
CREATE TABLE coordinador_grupos (
    coordinador_documento  VARCHAR(15) NOT NULL,
    grupo_codigo           VARCHAR(10) NOT NULL,
    PRIMARY KEY (coordinador_documento, grupo_codigo),
    FOREIGN KEY (coordinador_documento) REFERENCES usuarios(documento) ON DELETE CASCADE,
    FOREIGN KEY (grupo_codigo) REFERENCES grupos(codigo) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 5. MATERIAS
CREATE TABLE materias (
    id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre  VARCHAR(100) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- 6. PROFESOR_MATERIAS — un profesor puede dictar varias materias (N:M)
CREATE TABLE profesor_materias (
    profesor_documento  VARCHAR(15) NOT NULL,
    materia_id          INT UNSIGNED NOT NULL,
    PRIMARY KEY (profesor_documento, materia_id),
    FOREIGN KEY (profesor_documento) REFERENCES usuarios(documento) ON DELETE CASCADE,
    FOREIGN KEY (materia_id) REFERENCES materias(id) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 7. MATERIA_GRUPOS — qué grupos ven cada materia (N:M)
CREATE TABLE materia_grupos (
    materia_id    INT UNSIGNED NOT NULL,
    grupo_codigo  VARCHAR(10) NOT NULL,
    PRIMARY KEY (materia_id, grupo_codigo),
    FOREIGN KEY (materia_id) REFERENCES materias(id) ON DELETE CASCADE,
    FOREIGN KEY (grupo_codigo) REFERENCES grupos(codigo) ON DELETE CASCADE
) ENGINE=InnoDB;

-- 8. LUGARES_PERMISO
CREATE TABLE lugares_permiso (
    id      INT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    nombre  VARCHAR(150) NOT NULL UNIQUE
) ENGINE=InnoDB;

-- 9. ASISTENCIAS — un registro por estudiante/materia/sesión/fecha.
--    "fecha" es una columna DATE real (no texto formateado), para que
--    comparar contra "hoy" en el servidor sea siempre consistente
--    (esto corrige el bug de fechas que existía en la versión con
--    localStorage, donde se comparaban dos formatos distintos).
CREATE TABLE asistencias (
    id                        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    estudiante_documento      VARCHAR(15) NOT NULL,
    grupo_codigo              VARCHAR(10) NOT NULL,
    materia_id                INT UNSIGNED NOT NULL,
    sesion                    VARCHAR(50) NOT NULL,
    estado                    ENUM('Asistió','Faltó','Llegada tarde','Inasistencia con excusa') NOT NULL,
    fecha                     DATE NOT NULL,
    hora                      TIME NOT NULL,
    registrado_por_documento  VARCHAR(15) NOT NULL,
    rol_registro              ENUM('administrador','profesor','director','coordinador') NOT NULL,
    firma                     LONGTEXT NULL,
    corregido_por_documento   VARCHAR(15) NULL,
    fecha_correccion          DATETIME NULL,
    FOREIGN KEY (estudiante_documento) REFERENCES usuarios(documento),
    FOREIGN KEY (grupo_codigo) REFERENCES grupos(codigo),
    FOREIGN KEY (materia_id) REFERENCES materias(id),
    FOREIGN KEY (registrado_por_documento) REFERENCES usuarios(documento),
    FOREIGN KEY (corregido_por_documento) REFERENCES usuarios(documento) ON DELETE SET NULL,
    UNIQUE KEY registro_unico (estudiante_documento, grupo_codigo, materia_id, sesion, fecha),
    INDEX idx_fecha (fecha),
    INDEX idx_estudiante_fecha (estudiante_documento, fecha)
) ENGINE=InnoDB;

-- 10. SOLICITUDES_PERMISO — "solicitado_a_documento" es la clave del
--     enrutamiento ESTRICTO: cada solicitud queda dirigida a UNA persona
--     puntual (por documento), y solo esa persona puede verla y decidir
--     sobre ella (antes, en la versión con localStorage, cualquiera con
--     acceso al módulo veía y podía decidir sobre todas las solicitudes,
--     sin importar a quién iban dirigidas).
CREATE TABLE solicitudes_permiso (
    id                        BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
    estudiante_documento      VARCHAR(15) NOT NULL,
    lugar_id                  INT UNSIGNED NOT NULL,
    solicitado_a_documento    VARCHAR(15) NOT NULL,
    solicitado_a_rol          ENUM('administrador','profesor','director','coordinador','rector') NOT NULL,
    estado                    ENUM('pendiente','aprobado','rechazado') NOT NULL DEFAULT 'pendiente',
    fecha_solicitud           DATE NOT NULL,
    hora_solicitud            TIME NOT NULL,
    decidido_por_documento    VARCHAR(15) NULL,
    rol_decisor               ENUM('administrador','profesor','director','coordinador','rector') NULL,
    fecha_decision            DATE NULL,
    hora_decision             TIME NULL,
    firma_decision            LONGTEXT NULL,
    FOREIGN KEY (estudiante_documento) REFERENCES usuarios(documento),
    FOREIGN KEY (lugar_id) REFERENCES lugares_permiso(id),
    FOREIGN KEY (solicitado_a_documento) REFERENCES usuarios(documento),
    FOREIGN KEY (decidido_por_documento) REFERENCES usuarios(documento) ON DELETE SET NULL,
    INDEX idx_solicitado_a (solicitado_a_documento, estado),
    INDEX idx_estudiante (estudiante_documento)
) ENGINE=InnoDB;
