# Agenda de contactos

Desde proyecto, con Docker Desktop activo, ejecuta `docker compose up -d --build`.
Abre http://localhost:8080 y consulta la API en http://localhost:8000/docs.

Usa `docker compose down` para detener la aplicación. PostgreSQL conserva los datos en el volumen contactos. La opción -v elimina el volumen y sus datos.

Para desarrollar con recarga automática, arranca `docker compose up -d back` y ejecuta `npm ci` y `npm run dev` dentro de front con Node 24. Usa http://localhost:5173.

## Configuración

Nginx sirve React y redirige /api/ a FastAPI. Puedes configurar un archivo .env junto a compose.yaml con WEB_BIND (por defecto 127.0.0.1:8080), CORS_ORIGINS (orígenes separados por comas) y DB_PASSWORD (defínela antes de inicializar el volumen en un nuevo servidor).

La agenda es compartida y carece de autenticación. Para publicarla, mantenla detrás de un proxy con HTTPS y control de acceso. Cambiar DB_PASSWORD en un volumen existente requiere actualizar también la contraseña del usuario agenda en PostgreSQL.
