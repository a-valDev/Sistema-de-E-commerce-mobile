# Arquitectura de Vuelta

## Entornos

La demo usa una sola aplicación HTTP de Node.js 24, módulos ECMAScript y SQLite. La interfaz web se sirve desde el mismo origen. Es deliberadamente un entorno de demostración local sin credenciales reales ni dependencias de terceros.

| Capa | Responsabilidad |
|---|---|
| apps/web | Interfaz adaptable, navegación, formularios, estado de sesión y consultas HTTP |
| apps/api/server.js | Rutas, validación, autorización, transiciones de solicitudes, respuestas JSON |
| apps/api/store.js | Conexión SQLite, transacciones, catálogo inicial, contraseñas con scrypt |
| database/schema.sql | Tablas y relaciones de usuarios, publicaciones, reseñas, visitas, favoritos, mensajes y solicitudes |
| native | Proyecto académico .NET independiente, con tema visual actualizado |

## Flujo de solicitudes

El comprador crea una solicitud pendiente con cantidad y, para alquileres, días. En el momento de crearla se guarda el precio unitario. Solo el vendedor puede aceptarla o rechazarla. La aceptación comprueba y descuenta unidades en una transacción SQLite; una segunda solicitud que excede el inventario queda pendiente y no puede aceptarse. La venta aceptada se completa; el alquiler aceptado se devuelve y repone inventario. La cancelación del comprador solo procede en estado pendiente. Archivar o cambiar el tipo de operación está restringido cuando hay solicitudes activas.

## Seguridad y alcance

Se usan consultas parametrizadas, restricciones SQL, contraseñas derivadas con scrypt y salt, cookies HttpOnly/SameSite, comprobación de origen, límite de intentos de login y autorización según el propietario o los participantes. Los errores no exponen la traza interna. Las sesiones son volátiles y expiran tras 8 horas como máximo. El servidor se enlaza a localhost y no está configurado como servicio público. No incluye recuperación de cuenta, correo real, pagos, almacenamiento de fotos externas ni auditoría de producción.

En producción se requerirían TLS, gestión persistente de identidad y sesiones, control de abuso distribuido, almacenamiento de imágenes, moderación, backups, observabilidad y pruebas adicionales.
