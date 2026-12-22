# Configuración de la aplicación nativa

## Proyectos originales

- Backend/BackendMovil/BackendMovil.sln: bibliotecas y API ASP.NET Web API (.NET Framework 4.8.1).
- Frontend/FrontendMovil/FrontendMovil.sln: aplicación .NET MAUI (targets .NET 8 originales).
- Frontend/ServidorSignalR/ServidorSignalR.csproj: servidor ASP.NET Core SignalR (.NET 8).

Se preservaron los targets y las dependencias originales. No se pretende convertir la app nativa en un sitio web: la demostración Node.js es una alternativa independiente. La aplicación nativa requiere Visual Studio, workloads .NET MAUI, SDK Android o Windows según plataforma y SQL Server configurados.

## Base de datos

Revisa y ejecuta el script V2 de native/DB en una base vacía denominada QUERY_MOVIL_V2 con SQL Server Management Studio. El script original usa USE y requiere que la base exista. El script V3 se conserva como referencia independiente: no ejecutes ambos sobre una misma base existente ni asumas que son migraciones consecutivas.

La conexión por defecto se ha normalizado a localhost con autenticación integrada. La variable de entorno ECOMMERCE_SQL_CONNECTION permite configurar otra cadena sin modificar los archivos. Se admite la configuración original de app.config si se necesita.

## Configuración centralizada

En native/Frontend/FrontendMovil/Utilitarios/ApiConfiguration.cs se pueden ajustar los valores locales. Las variables del proceso son:

| Variable | Uso |
|---|---|
| ECOMMERCE_SQL_CONNECTION | Cadena SQL Server para la API original |
| ECOMMERCE_API_URL | URL base del backend original, por defecto https://localhost:44396/ |
| ECOMMERCE_CHAT_URL | URL base del SignalR original, por defecto https://localhost:7085/ |
| ECOMMERCE_SMTP_USER | Remitente de correo de verificación |
| ECOMMERCE_SMTP_PASSWORD | Contraseña de aplicación del remitente |
| ECOMMERCE_ALGOLIA_APP_ID | ID de aplicación de Algolia |
| ECOMMERCE_ALGOLIA_API_KEY | Clave de Algolia |

En Windows se pueden establecer las variables en el entorno que inicia Visual Studio. Para Android, configura la URL accesible desde el emulador o dispositivo en ApiConfiguration.cs; localhost en el teléfono apunta al propio teléfono. Utiliza un certificado válido y no deshabilites la validación TLS. El manifiesto Android mantiene un marcador para Google Maps; requiere una clave válida si se reactiva la integración.

Arranca la API Web en IIS Express, inicia ServidorSignalR con el perfil HTTPS y después ejecuta FrontendMovil en la plataforma elegida. Restaura los paquetes requeridos.

## Cambios y límites

- Se eliminaron perfiles de publicación históricos y direcciones cloud fijas.
- Las llamadas REST del cliente usan URL centralizada y una instancia reutilizable de HttpClient con timeout.
- Los fallos de transporte finalizan el flujo y las respuestas HTTP se liberan después de usarse.
- El chat detiene su conexión al abandonar la vista.
- SMTP utiliza variables de entorno y responde con un fallo si no está configurado o el envío falla.
- Algolia queda configurable, no se verificó la funcionalidad del proveedor.
- La base SQL y las dependencias .NET originales no han sido actualizadas de versión.
- El chat nativo original es una sala general; no ofrece autorización de conversaciones privadas. Los mapas y recomendaciones externas eran experimentales.
- No se ha ejecutado una compilación de los proyectos .NET ni se han validado sus servicios externos en este entorno.

La demostración local no llama a esos servicios, ni es compatible directamente con sus DTO. Para producción, revisa autenticación/autorización, privacidad, manejo de errores, CORS, servicios de correo y almacenamiento; no uses cuentas reales sin esa revisión.

## Actualización de presentación Vuelta

Los archivos XAML incluyen una paleta marfil, verde oscuro y terracota, junto con una cabecera de inicio renovada. Se mantuvieron los nombres de controles, eventos y enlaces de datos para minimizar cambios incompatibles. Esta actualización es visual y no incorpora las nuevas rutas de la demo Node.js al backend original. Se validó XML, pero se requiere compilar y probar en un entorno MAUI real.
