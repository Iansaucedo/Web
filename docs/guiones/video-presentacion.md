# Guion 1 · Vídeo de presentación

- **Duración objetivo:** 5–6 minutos
- **Formato:** captura de pantalla con voz en off; mostrar la aplicación, no el código.
- **Objetivo:** recorrer el ciclo de una reparación desde la reserva hasta la entrega y enseñar un recorrido satisfactorio y una situación de error o restricción para cada rol.

Las capturas anotadas están insertadas en cada recorrido de este documento para poder exportar el guion completo como un único PDF. Para grabar manualmente, levantar y sembrar el entorno aislado con `npm run demo:up` y `npm run demo:seed`; las cuentas están en el [README](../../README.md). Para regenerar las capturas automáticamente, ejecutar `node docs/guiones/capturar-flujos.mjs` con la web en `:3100` y la API en modo test en `:4100`. Ese script reinicia la base de datos de pruebas; no ejecutarlo contra una instancia con datos reales.

## Preparación de la grabación

- Grabar en un entorno de demostración con datos ficticios y una cuenta preparada para cada rol: cliente, mecánico, jefe de taller, dueño y co-dueño.
- Dejar preparada una orden de reparación de principio a fin para que el mismo caso pueda retomarse al cambiar de usuario. Para las escenas del jefe, preparar también un mecánico ausente y una asignación que se pueda enseñar como no disponible.
- Usar matrícula, nombres, correos e importes ficticios. No mostrar credenciales, datos reales ni herramientas de desarrollo.
- Entrar con el mecanismo normal de acceso de la aplicación. No usar la ruta de inicio de sesión exclusiva de pruebas.
- Si una acción requiere datos previos, preparar esos datos antes de grabar y volver al estado inicial antes de repetir la toma.

## Guion

### 0:00–0:15 · Apertura

**Pantalla:** página inicial de TallerPro y navegación general.

**Locución:**

«TallerPro ayuda a gestionar un taller de principio a fin: desde la cita del cliente hasta la reparación, la factura y la entrega del vehículo. Vamos a ver cómo participa cada perfil y qué ocurre cuando una acción no se puede completar.»

### 0:15–1:15 · Cliente: reservar y seguir una reparación

**Pantalla y acciones:**

1. Entrar como cliente y completar el perfil con un teléfono ficticio.
2. Abrir **Mis vehículos** y añadir un vehículo de demostración.
3. Ir a **Reservar cita**, seleccionar vehículo, día y franja disponibles; describir el problema y solicitar la cita.
4. Mostrar la cita pendiente en **Mis órdenes**.
5. Con la reparación ya avanzada, volver a la cuenta del cliente, revisar la solicitud de autorización y aceptar un trabajo.
6. Al final del flujo, abrir la orden entregada y mostrar el total de la factura y la línea de tiempo.

**Locución:**

«El cliente registra su vehículo y solicita una cita indicando cuándo puede llevarlo y qué problema ha detectado. Desde Mis órdenes puede seguir el estado, revisar el presupuesto y decidir qué trabajos autoriza. Cuando el vehículo está listo, consulta la factura y el historial de lo ocurrido.»

**Capturas del happy path:**

![Cliente: completar perfil](./capturas-flow-video/01-cliente-perfil.png)

![Cliente: añadir vehículo](./capturas-flow-video/02-cliente-anadir-vehiculo.png)

![Cliente: revisar reserva](./capturas-flow-video/03-cliente-revisar-reserva.png)

![Cliente: confirmar reserva](./capturas-flow-video/04-cliente-confirmar-reserva.png)

![Cliente: autorizar trabajo](./capturas-flow-video/09-cliente-aceptar-trabajo.png)

![Cliente: consultar factura e historial](./capturas-flow-video/17-cliente-factura-historial.png)

**Situación de error — baja bloqueada:**

Con un vehículo todavía en el taller, abrir **Mi perfil** y enseñar el aviso de que no es posible darse de baja hasta recogerlo; el botón **Darme de baja** aparece deshabilitado.

**Captura del error — baja bloqueada mientras el vehículo está en el taller:**

![Cliente: baja bloqueada mientras el vehículo está en el taller](./capturas-flow-video/10-cliente-baja-bloqueada.png)

**Locución:**

«La cuenta no se puede dar de baja mientras haya un vehículo en reparación. La aplicación explica el motivo y evita una operación que dejaría el servicio a medias.»

### 1:15–2:25 · Mecánico: proponer y realizar trabajos

**Pantalla y acciones:**

1. Entrar como mecánico y abrir **Mis órdenes de hoy**.
2. Abrir la orden asignada y seleccionar **Pedir autorización**.
3. Añadir un trabajo y su coste estimado; enviar la propuesta al cliente.
4. Cambiar a la cuenta del cliente y aceptar el trabajo.
5. Volver al mecánico: registrar el tiempo empleado y una pieza utilizada.
6. Marcar el trabajo como terminado y completar la orden con los kilómetros de salida correctos.
7. Mostrar la factura generada.

**Locución:**

«El mecánico trabaja sobre las órdenes que tiene asignadas. Puede explicar los trabajos propuestos y su coste, pedir autorización al cliente y, una vez aprobados, registrar el tiempo y las piezas. Al terminar, completa la orden con los kilómetros de salida.»

**Capturas del happy path:**

![Mecánico: pedir autorización](./capturas-flow-video/08-mecanico-pedir-autorizacion.png)

![Mecánico: registrar tiempo](./capturas-flow-video/12-mecanico-registrar-horas.png)

![Mecánico: registrar pieza](./capturas-flow-video/13-mecanico-registrar-pieza.png)

![Mecánico: terminar trabajo](./capturas-flow-video/14-mecanico-terminar-trabajo.png)

![Mecánico: completar orden](./capturas-flow-video/15-mecanico-completar-orden.png)

**Situación de error — trabajo sin terminar:**

Antes de marcar el trabajo como terminado, enseñar que **Marcar completada** está deshabilitado y el mensaje **Para completar: termina el trabajo en curso.** Después, continuar el recorrido normal y terminar el trabajo.

**Captura del error — completar bloqueado con trabajo pendiente:**

![Mecánico: completar bloqueado con trabajo pendiente](./capturas-flow-video/11-mecanico-completar-bloqueado.png)

**Locución:**

«No se puede cerrar una reparación si todavía queda trabajo en curso. El motivo se muestra antes de completar la orden.»

### 2:25–3:25 · Jefe de taller: recibir y entregar

**Pantalla y acciones:**

1. Entrar como jefe y abrir **Citas y recepción**.
2. Confirmar la cita del cliente y recibir el vehículo indicando kilómetros y puesto.
3. Abrir **Panel del taller** y mostrar la orden en el puesto asignado.
4. Al final del recorrido, abrir **Órdenes**, seleccionar la reparación completada y pulsar **Entregar vehículo**.
5. Confirmar los kilómetros y entregar.

**Locución:**

«El jefe organiza la recepción y los puestos de trabajo. Desde el panel puede comprobar qué vehículos están en el taller; al finalizar, confirma la entrega y deja libre el puesto.»

**Capturas del happy path:**

![Jefe de taller: confirmar cita](./capturas-flow-video/06-jefe-confirmar-cita.png)

![Jefe de taller: recibir vehículo](./capturas-flow-video/07-jefe-recibir-vehiculo.png)

![Jefe de taller: entregar vehículo](./capturas-flow-video/16-jefe-entregar-vehiculo.png)

**Situación de error — asignación no disponible:**

Abrir **Mecánicos y puestos** y desplegar la asignación del puesto preparado. Mostrar que el mecánico ausente aparece como opción deshabilitada y no puede asignarse.

**Captura del error — mecánico ausente no disponible:**

![Jefe de taller: mecánico ausente no disponible](./capturas-flow-video/05-jefe-mecanico-ausente.png)

**Locución:**

«Una persona marcada como ausente no se puede asignar a un puesto. Así la planificación refleja la capacidad real del taller.»

### 3:25–4:15 · Dueño: supervisar y configurar

**Pantalla y acciones:**

1. Entrar como dueño y abrir **Estadísticas**. Cambiar el periodo y mostrar facturación, órdenes y citas.
2. Abrir **Trazabilidad** y buscar el vehículo ficticio para consultar su historial.
3. Abrir **Usuarios y jefes** para enseñar la gestión de usuarios.
4. Abrir **Configuración** e intentar guardar un IVA fuera del rango permitido, por ejemplo `150`. Mostrar el aviso de validación.
5. Corregir el valor al porcentaje acordado para la demostración y guardar correctamente.

**Locución:**

«El dueño supervisa la actividad, consulta la trazabilidad de cada vehículo y configura el taller. Si intenta guardar un valor no válido, la aplicación rechaza el cambio y permite corregirlo.»

**Capturas del happy path:**

![Dueño: estadísticas del negocio](./capturas-flow-video/18-dueno-estadisticas.png)

![Dueño: buscar vehículo en trazabilidad](./capturas-flow-video/19-dueno-buscar-trazabilidad.png)

![Dueño: revisar historial del vehículo](./capturas-flow-video/20-dueno-historial-vehiculo.png)

![Dueño: invitar co-dueño](./capturas-flow-video/22-dueno-invitar-co-dueno.png)

**Captura del error — valor de IVA no válido:**

![Dueño: valor de IVA no válido](./capturas-flow-video/21-dueno-error-configuracion.png)

### 4:15–5:05 · Co-dueño: gestionar con permisos limitados

**Pantalla y acciones:**

1. Entrar como co-dueño y abrir **Estadísticas** y **Trazabilidad**.
2. Abrir **Usuarios y jefes** y mostrar que puede gestionar usuarios permitidos, como invitar a un jefe de taller.
3. En una fila de dueño o co-dueño, mostrar que el rol aparece como texto y no hay acciones para cambiarlo o darlo de baja.
4. Abrir **Invitar** y mostrar que el formulario permite invitar a un jefe, pero no ofrece los roles de dueño o co-dueño.

**Locución:**

«El co-dueño comparte las vistas de supervisión y puede gestionar el taller. Las acciones reservadas al dueño —como modificar a otro dueño o co-dueño, o crear nuevos usuarios con esos roles— no están disponibles para este perfil.»

**Capturas del happy path:**

![Co-dueño: consultar estadísticas](./capturas-flow-video/23-co-dueno-estadisticas.png)

![Co-dueño: invitar jefe sin ofrecer roles restringidos](./capturas-flow-video/25-co-dueno-invitar-jefe.png)

**Captura de la restricción — dueño protegido y sin acciones de edición:**

![Co-dueño: dueño protegido y sin acciones de edición](./capturas-flow-video/24-co-dueno-restricciones.png)

**Nota de grabación:**

En la interfaz actual, estas operaciones se previenen ocultando los controles y las opciones de rol; no aparece un diálogo de error. Mostrar esa restricción tal como funciona, sin fingir un mensaje. Si se necesita enseñar un `403` explícito, hacerlo solo como toma adicional en un entorno de pruebas con datos ficticios, no en la navegación normal de producción.

### 5:05–5:20 · Cierre

**Pantalla:** línea de tiempo de la orden y marca TallerPro.

**Locución:**

«Desde la reserva hasta la entrega, cada persona ve las tareas que le corresponden y la información queda registrada para dar seguimiento al trabajo. Esto es TallerPro.»

## Lista rápida antes de grabar

- [ ] Se ve al menos un recorrido satisfactorio para cada uno de los cinco roles.
- [ ] Se muestra una situación de error o restricción para cada rol.
- [ ] El caso de cliente bloqueado tiene un vehículo aún en el taller.
- [ ] El caso del mecánico muestra el motivo por el que no puede completar la orden.
- [ ] El caso del jefe muestra una asignación deshabilitada por ausencia.
- [ ] El dueño corrige el dato no válido y termina guardando una configuración válida.
- [ ] En el caso del co-dueño se muestra la ausencia de acciones restringidas, sin inventar un error visual.
- [ ] No aparecen datos personales, credenciales ni pantallas exclusivas del entorno de pruebas.
