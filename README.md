# Vuelta · Mobile Marketplace

Marketplace académico de venta y alquiler de artículos. La segunda versión del portafolio renueva la identidad visual y amplía el catálogo, las conversaciones y el flujo de solicitudes. Incluye una demostración web completa para ejecutar localmente y conserva el proyecto de aplicación móvil original en .NET MAUI.

## Demostración local

**Requisitos:** Node.js 24 o posterior y npm. No necesita SQL Server, Docker, dependencias externas ni llaves de servicios.

Desde la carpeta que contiene este README:

```powershell
npm ci
npm start
```

Abre **http://127.0.0.1:3003**. En Windows también puedes usar `Iniciar-demo.cmd`. Para detener el servidor, presiona Ctrl+C.

Se crean automáticamente la base SQLite `data/vuelta.sqlite` y 12 publicaciones de demostración. La base se conserva en reinicios. Esta versión utiliza un esquema nuevo; no migra la base de la demo anterior.

### Usuarios de prueba

| Rol | Correo | Contraseña |
|---|---|---|
| Comprador | demo@example.test | Demo1234! |
| Vendedor | tienda@example.test | Demo1234! |

También puedes crear cuentas de prueba con correos ficticios terminados en `.test`. Desde **Mi cuenta**, cierra sesión para cambiar de usuario. La pantalla de inicio de sesión incluye accesos rápidos a ambos roles.

### Funcionalidades

- Catálogo adaptable a escritorio y móvil, con búsqueda, filtros por categoría, operación, condición, provincia, rango de precio, disponibilidad, orden y paginación.
- Detalles, precio en colones, valoraciones, reseñas editables, favoritos e historial personal.
- Creación, edición, archivo y reactivación de publicaciones.
- Conversaciones privadas por publicación y contador de mensajes no leídos.
- Solicitudes de compra y alquiler por cantidad y, en alquileres, días.
- Gestión de solicitudes recibidas: aceptar, rechazar, completar ventas o registrar devoluciones.
- Inventario actualizado al aceptar solicitudes; unidades devueltas al concluir un alquiler.
- Perfil, registro ficticio, autenticación local y validación de entradas.

Los importes y las transacciones son **simulados**: no hay cobros, pasarela de pago, logística, identificación real ni conexión a una tienda en producción. Las imágenes de muestra son ilustrativas y fueron generadas para el catálogo; una publicación puede usar una imagen del catálogo o quedar sin foto. No se admiten imágenes cargadas por el usuario.

## Organización del repositorio

```text
apps/
  api/           API HTTP, autenticación y lógica de negocio
  web/           Interfaz responsive, recursos y lógica de cliente
database/
  schema.sql     Esquema SQLite para la demo nueva
native/
  Backend/       API y bibliotecas .NET Framework originales
  Frontend/      Aplicación MAUI y servicio SignalR originales
  DB/            Scripts SQL Server del proyecto académico
tests/           Pruebas de integración Node.js
docs/            Arquitectura, QA y configuración MAUI
.github/         Flujo de integración continua
.vscode/         Configuración de depuración
```

## Verificación técnica

```powershell
npm test
node --check apps/web/app.js
```

Las pruebas ejecutan HTTP real con una base SQLite temporal, sin alterar tus datos. El resultado registrado para esta entrega es 14/14 pruebas aprobadas. No se realizó una prueba visual automatizada en navegador ni una compilación MAUI en el entorno de preparación. Consulta [QA](docs/QA.md) para el alcance exacto y una guía manual.

## Aplicación nativa original

La versión original en C# conserva sus proyectos de .NET MAUI, ASP.NET Web API, SignalR y SQL Server. Se armonizaron los recursos XAML y la cabecera con la identidad Vuelta, manteniendo los manejadores de eventos y enlaces de datos. La demo Node/SQLite es independiente: las funcionalidades nuevas no se trasladaron al backend .NET ni deben confundirse con funcionalidades nativas verificadas.

Para compilar la aplicación móvil original, sigue [la guía nativa](docs/NATIVE.md). Necesita Visual Studio, los SDK pertinentes y servicios locales configurados; VS Code puede utilizarse para navegar por el código y ejecutar la demo web.

## Autor

Anyelo Valdivia Miranda · Proyecto académico y portafolio profesional.
