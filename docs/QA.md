# QA · Vuelta 2.0

## Pruebas ejecutadas

Node.js 24.24.0, HTTP local y SQLite temporal. Resultado de integración: 14 aprobadas, 0 fallidas.

1. Recursos estáticos y cabeceras de seguridad.
2. Búsqueda, filtros, opciones y paginación.
3. Registro ficticio, identificación y acceso restringido.
4. Detalles, favoritos e historial aislados.
5. Publicación, edición, validaciones y permisos.
6. Archivo y reactivación.
7. Reseñas, puntuaciones y prohibición de autoevaluación.
8. Conversaciones privadas y mensajes no leídos.
9. Compra, transiciones, cantidades e inventario.
10. Alquiler y devolución.
11. Competencia por unidades limitadas.
12. Cancelaciones, rechazos y privacidad de solicitudes.
13. Comprobación de origen y cierre de sesión.
14. Persistencia tras reinicio.

También se verificaron sintaxis JavaScript, IDs estáticos de HTML y estructura XML de los XAML modificados. No se dispone de navegador ejecutable ni de los SDK/servicios Windows, Android, SQL Server y .NET MAUI necesarios en este entorno, por lo que no se efectuó una prueba visual ni compilación nativa.

## Recorrido manual recomendado

1. Ejecutar npm start y abrir http://127.0.0.1:3003.
2. Comprobar en escritorio y móvil el catálogo, búsqueda, filtros y los estados de vacío.
3. Acceder como comprador y guardar un producto, ver su historial, abrir una conversación y realizar una solicitud.
4. Cambiar a vendedor, leer el mensaje y aceptar la solicitud; volver al catálogo y comprobar el inventario.
5. Para un alquiler aceptado, registrar la devolución y comprobar la restitución de unidades.
6. Crear una publicación, editarla, archivarla y reactivarla.
7. Verificar el comportamiento con teclado, tamaños de pantalla pequeños y errores de formulario.
8. Compilar y probar la app nativa por separado siguiendo NATIVE.md.
