# MAGO — Despliegue en mago.eduforja.com

Sistema real (antes era una demo con datos falsos en el navegador). Ahora hay una base de datos MySQL de verdad y un backend en PHP que la API consulta — el front-end (las páginas que ya conocías) se ve y funciona exactamente igual, sólo que ahora los datos son reales y se guardan en el servidor, no en el navegador de cada persona.

Incluye los 3 arreglos que pediste sobre la retroalimentación de los estudiantes:
1. Cada solicitud de permiso sólo la ve la persona exacta a la que se le envió (antes la veían todos los del mismo rol).
2. El acudiente ve, para cada estudiante a su cargo, un total de asistencias/faltas/llegadas tarde.
3. "Resumen del día" y "Estudiantes ausentes (hoy)" en Registro de Asistencia ya se actualizan correctamente.

## Qué necesitas antes de empezar

- Acceso a cPanel de eduforja.com (el mismo que usaste para desplegar Gestión de Activos).
- Que el subdominio `mago.eduforja.com` ya esté creado (o créalo desde cPanel → Dominios → Subdominios, apuntando a una carpeta nueva, por ejemplo `mago.eduforja.com` dentro de `public_html`).
- PHP 8.0 o superior con la extensión `pdo_mysql` (cPanel de hosting compartido normalmente ya la trae activa).

## Paso 1 — Crear la base de datos en cPanel

1. cPanel → **Bases de datos MySQL**.
2. En "Crear una base de datos nueva", escribe un nombre, por ejemplo `mago_db` (cPanel le agregará un prefijo, algo como `usuario_mago_db` — anótalo tal cual quede).
3. Baja a "Usuarios de MySQL" y crea un usuario nuevo con una contraseña segura (anótala).
4. En "Añadir usuario a la base de datos", asocia ese usuario a la base de datos que acabas de crear, con **todos los privilegios**.

## Paso 2 — Importar las tablas y los datos de prueba

1. cPanel → **phpMyAdmin**, selecciona la base de datos que creaste.
2. Pestaña **Importar** → elige el archivo `db/1_estructura.sql` de este paquete → Continuar. Esto crea las 10 tablas (usuarios, grupos, estudiantes, asistencias, solicitudes_permiso, etc.), vacías.
3. Vuelve a **Importar** → ahora elige `db/2_datos_prueba.sql` → Continuar. Esto llena las tablas con los 494 usuarios de prueba (240 estudiantes, 220 acudientes, 29 profesores —24 de ellos también directores de grupo—, 3 coordinadores, 1 rector, 1 administrador), los 24 grupos, las 8 materias y los 8 lugares de permiso, con la contraseña `1234` para todos.

Si en el futuro quieres reemplazar estos datos de prueba por los reales del colegio, sólo necesitas volver a este mismo paso, pero importando tus propios datos en vez de `2_datos_prueba.sql` (o pídeme que te ayude a armar esa migración cuando llegue el momento).

## Paso 3 — Configurar la conexión a la base de datos

1. Abre `config/config.php` en un editor de texto (en tu computador, antes de subirlo).
2. Reemplaza estas 4 líneas con los datos reales que anotaste en el Paso 1:
   ```php
   define('DB_HOST', 'localhost');
   define('DB_NAME', 'usuario_mago_db');   // el nombre completo que te dio cPanel
   define('DB_USER', 'usuario_magouser');  // el usuario que creaste
   define('DB_PASS', 'la-contraseña-que-elegiste');
   ```
3. Guarda el archivo. (El resto de `config.php` — nombres de roles, zona horaria de Colombia, etc. — no hace falta tocarlo.)

## Paso 4 — Subir los archivos

Todo el contenido de este paquete (salvo la carpeta `db/`, que ya usaste en el Paso 2, y este mismo `LEEME.md`) debe quedar en la **raíz del subdominio** `mago.eduforja.com` — es decir, dentro de la carpeta que cPanel creó para ese subdominio (algo como `public_html/mago.eduforja.com/`), con esta forma:

```
public_html/mago.eduforja.com/
├── index.html              (redirige automáticamente al login)
├── MAGO/                   ← todo el front-end (páginas, CSS, JS)
├── api/                    ← index.php de la API
├── config/                 ← config.php (con tus datos del Paso 3)
└── app/                    ← modelos, controladores y lógica del backend
```

Puedes subirlo con el **Administrador de archivos** de cPanel (comprime esta carpeta en un .zip, subes el .zip, y usas "Extraer" ahí mismo) o por FTP, como prefieras — es el mismo mecanismo que usaste para Gestión de Activos.

**Importante:** las carpetas `config/`, `app/` y `db/` (si decides subirla también) llevan un archivo `.htaccess` que bloquea el acceso directo por navegador a esos archivos PHP internos — no lo borres.

## Paso 5 — Probar

1. Abre `https://mago.eduforja.com/` en el navegador — debería redirigir sola a la pantalla de inicio de sesión.
2. Entra con el administrador de prueba: documento `500002`, contraseña `1234`, rol **Administrador**.
3. Prueba también un estudiante (`100001` / `1234` / Estudiante), un acudiente (`200001` / `1234` / Acudiente) y un profesor (`300001` / `1234` / Profesor — este también es director de su grupo).
4. Verifica los 3 arreglos: crea una solicitud de permiso desde un estudiante dirigida a un profesor concreto, entra con OTRO profesor y confirma que NO la ve; entra con el acudiente y revisa que aparezcan los totales de asistencia de sus estudiantes a cargo; registra asistencia de hoy desde un profesor/director y confirma que "Resumen del día" se actualiza.

Si algo no carga (pantalla en blanco o error), lo más común es un dato mal copiado en `config/config.php` — revisa host/usuario/contraseña/nombre de la base de datos.

## Cuando quieras reemplazar los datos de prueba por los reales del colegio

Este backend está pensado para que ese paso, cuando llegue, sea sólo cambiar los datos (usuarios, grupos, materias reales) — la estructura de la base de datos y todo el código quedan igual. Avísame cuando quieras hacerlo y te ayudo a preparar esa carga.

## Estructura del proyecto (para referencia)

- `api/index.php` — controlador frontal de la API (`api/index.php?r=controlador/accion`), devuelve JSON.
- `config/config.php` — conexión a la base de datos, zona horaria, nombres de roles.
- `app/core/` — conexión PDO (`Database.php`) y funciones de apoyo: sesión, CSRF, helpers JSON (`helpers.php`).
- `app/models/` — una clase por tabla/entidad (`Usuario`, `Grupo`, `Materia`, `Lugar`, `Asistencia`, `Permiso`).
- `app/controllers/` — una clase por módulo, expone los métodos que el router llama.
- `db/1_estructura.sql` / `db/2_datos_prueba.sql` — esquema y datos de prueba (494 usuarios, ver Paso 2).
- `scripts/generar_datos_prueba.php` — el script que generó `2_datos_prueba.sql`; consérvalo por si necesitas regenerar el demo con otra cantidad de usuarios.

## Seguridad

Contraseñas con `password_hash`/`password_verify`, todas las consultas a la base de datos con sentencias preparadas (PDO), token CSRF verificado en cada petición que modifica datos, sesión revalidada en cada petición (si desactivas o cambias el rol de un usuario, se aplica de inmediato), y verificación de pertenencia real (no sólo de rol) antes de dejar aprobar o rechazar un permiso — mismo criterio de seguridad que ya usas en Gestión de Activos.
