# Mindo

Clinical management platform. Brand assets:
- `public/favicon.svg`: compact M mark for browser tabs and navigation.
- `public/mindo-logo.svg`: full mark and wordmark for light backgrounds.
- `public/mindo-logo-connection.svg`: alternative with interlocking links.
- `public/mindo-logo-balance.svg`: alternative with concentric arches and a stable base.

The mark combines two rounded arches into an M, using indigo and mint.
Navigation renders the mark beside live text to support light and dark themes.
The document title is `Mindo | Gestión clínica`.

Interior styling is centralized in the Mantine theme in `src/main.tsx` and the
shared tokens in `src/index.css`; `src/App.css` covers navigation and calendar
controls. The primary palette is `mindo` (indigo) with mint accents, rounded
surfaces, and soft shadows. Existing blue/green/red/yellow/gray palettes remain
unchanged to preserve patient and appointment status badge colors. Specialist
agenda colors and calendar event status treatments are also preserved.

Desktop navigation can collapse into an icon rail using its sidebar toggle.
Navigation and logout retain accessible labels and hover titles when collapsed.
Compact screens use the existing drawer; desktop collapse state is retained
while changing viewport size during the mounted session.

### Navegación de Configuración

El catálogo **Planes y paquetes** y el mantenimiento **Sedes y salas** están
dentro de **Configuración**, no en el menú principal. Se conservan sus permisos:
planes para administradores y asistentes, y sedes para administradores de clínica
y asistentes.
Configuración usa navegación lateral desde `sm` y un selector de sección en
móvil, con Servicios y tarifas, Planes y paquetes, Sedes y salas, Usuarios y
Seguridad según los permisos del usuario. Seguridad contiene el cambio de
contraseña de la cuenta.

La vista amplia ocupa el área de trabajo con márgenes moderados y un submenú
de 220 px en escritorio; el contenido utiliza el ancho restante. Los formularios
pequeños conservan su límite de ancho. El botón **Volver a vista centrada**
restaura el contenedor y las proporciones anteriores, sin cambiar la sección
ni desmontar sus formularios. **Probar vista amplia** permite compararlas.
La elección se mantiene mientras Configuración está abierta; al volver a
entrar se usa la vista amplia. En móvil se conserva el selector de sección.

La asignación de planes, sus pagos y el seguimiento de sesiones permanecen en
la pestaña Planes del paciente; la selección de sede/sala permanece en las citas.

### Secciones de pacientes, especialistas y disponibilidad

Las fichas de pacientes y especialistas y Mi disponibilidad usan el área de
trabajo completa con márgenes moderados. Las pestañas horizontales se sustituyen
por navegación lateral de 220 px desde `sm` y un selector en móvil, mediante
`SectionNavigation`. Se conservan las secciones visibles por permisos, las
opciones clínicas deshabilitadas hasta guardar al paciente y el desmontaje de
paneles inactivos que ya utilizaban las pestañas.

`SectionNavigation` admite un nivel de subítems. Disponibilidad dentro de la ficha
del especialista expande Calendario, Excepciones y Horario semanal en la misma
columna lateral, sin un segundo selector dentro del contenido. El padre solo
expande o contrae el grupo; el subítem seleccionado y su grupo se resaltan.
En móvil, un único selector agrupa esas opciones bajo Disponibilidad y abre el
grupo lateral correspondiente al seleccionar una opción. Mi disponibilidad
mantiene su navegación independiente. Los formularios, permisos y acciones
existentes se conservan.
Las listas principales de pacientes y especialistas no cambian su distribución.

## Planes y citas

### Usuarios de la clínica

Configuración → Usuarios muestra el título y total de registros con el mismo
formato que Sedes y salas. **Nuevo usuario** reutiliza el formulario de edición
(nombre, apellido y email), con un selector exclusivo de **Administrador de
clínica** (`TENANT_ADMIN`) o **Asistente de clínica** (`TENANT_ASSISTANT`).
Se envían credenciales temporales por correo y ambos roles deben cambiar la
contraseña al primer ingreso. El personal con estos dos roles puede cambiar
entre ellos al editar. Usuarios y especialistas históricos conservan sus roles
base y la posibilidad existente de añadir o quitar Administrador de clínica.

El asistente puede agendar y editar citas, cambiar sus estados y corregir
tarifas, pagos y costos conforme a las reglas existentes. Puede gestionar
pacientes, especialistas, agendas, remuneración, acceso de especialistas y
todas las secciones de Configuración, incluida la creación y edición de usuarios
administradores. Los permisos se aplican en la API y en la interfaz y se limitan
a la clínica actual. No se le concede acceso al dashboard ni a la historia
clínica por este rol; estos permisos conservan sus reglas anteriores.

Servicios y tarifas filtra únicamente al pulsar **Buscar** o Enter; escribir
no cambia los resultados hasta enviar la búsqueda, igual que Planes y paquetes.

### Servicios y tarifas por clínica

En **Configuración → Servicios y tarifas**, los administradores crean y editan
servicios con un nombre, moneda, estado activo y precios independientes para
virtual y presencial. Cada modalidad puede deshabilitarse. Un precio vacío es
una tarifa pendiente de configuración; cero es gratuito.

Al agendar una sesión individual se selecciona el servicio. Si solo hay uno
activo, se selecciona automáticamente y propone su precio según modalidad.
Cambiar servicio o modalidad propone el precio actual, sin modificar fechas
ni duración. El administrador puede ajustar monto y moneda para excepciones;
los especialistas usan la tarifa configurada. Si falta tarifa, se muestra una
advertencia y se exige un importe explícito, sin reemplazarlo por 120 ni cero.
Si no hay servicios activos, el administrador puede ingresar un importe manual.

Las citas guardan el nombre del servicio, importe aplicado y moneda. Cambiar el
catálogo no modifica sus precios; al editar se conserva el importe original
hasta que el usuario cambie servicio, modalidad o monto. Las citas anteriores
sin servicio pueden conservarse así. Las retroactivas proponen tarifas actuales.
Sede/sala y sus costos son independientes del precio al paciente. Los paquetes
mantienen su propia tarifa y pago, y la cita conserva el servicio del paquete.

Requiere la migración V52. Inicializa «Sesión individual» para cada clínica
con ambas modalidades habilitadas, moneda PEN y precios vacíos para que el
administrador configure sus importes. No se modifica ninguna cita anterior.

### Formulario compacto y paquetes por servicio

El formulario usa dos columnas desde el breakpoint `sm` y una sola columna en
móvil, en orden paciente/especialista, servicio/modalidad y fecha inicio/fin.
Si solo hay un servicio seleccionado disponible, se muestra como texto.
No existe un selector separado de tipo de sesión o cobro: **Paquete (opcional)**
incluye «Sin paquete — cobro por sesión». Si no hay paquetes compatibles, el
selector se oculta y se muestra «Cobro por sesión».

Los paquetes se filtran por el servicio seleccionado. Elegir uno muestra el
selector de sesión a su lado (debajo en móvil) y un resumen del importe y pago
heredados, en lugar de tarifa, moneda y switch. Las citas sin paquete muestran
tarifa con moneda en la etiqueta y el switch de pago. «Cambiar moneda» despliega
la opción para administradores; si falta moneda, se muestra abierta.
Notas y etiquetas están en **Información adicional**, cerrado inicialmente y
abierto si la cita contiene esos datos. No se agregan pasos ni duración de sesión.

En Configuración → Planes y paquetes, cada plan requiere un servicio. La asignación al paciente guarda su
ID y nombre, además de precio y sesiones; cambiar el plan no modifica paquetes
adquiridos. V53 deja los planes y paquetes existentes sin asociación, sin
adivinar su servicio. El administrador debe asociar los planes desde su edición;
en Planes del paciente puede asociar el servicio a paquetes antiguos una sola
vez, con confirmación, sin modificar citas anteriores. Hasta entonces no pueden
usarse para citas nuevas; una cita existente conserva su paquete anterior.

En el detalle de cita se muestra una acción principal y un menú «Más acciones»
para correcciones, edición y cancelación. Los administradores disponen de
**Editar importes** en citas no canceladas: tarifa al paciente, pago realizado,
costo total de sala/sede y comisión por sesión, con hasta dos decimales.
En citas de paquete, tarifa y pago permanecen bloqueados y se gestionan desde
el paquete; los costos sí son corregibles. El sueldo se informa, no se multiplica
por cita ni se edita aquí. Los cambios conservan valor anterior, nuevo, usuario
y fecha. Cambiar solo el pago no afecta los ingresos del dashboard; modificar
tarifas o costos de una cita atendida sí cambia su resultado histórico.
El formulario carga los importes desde un endpoint exclusivo para administradores,
permite reintentar errores y rechaza cambios si la cita cambió mientras se editaba.

Los costos se capturan automáticamente al agendar, también en citas retroactivas,
usando la configuración actual: tarifa de sala si existe o, en su defecto, de sede
(sin sumar ambas; cero es gratuito), y comisión según modalidad. Cambiar la
configuración no altera citas guardadas. Cambiar sala actualiza el costo de espacio;
cambiar modalidad/especialista actualiza la comisión; cambiar duración usa la tarifa guardada.
No se añaden pasos ni confirmaciones al registro. Requiere la migración V50.
En citas anteriores sin datos históricos suficientes, Editar importes informa
que propone los valores actuales antes de guardarlos y auditarlos.

Administradores gestionan el catálogo desde Configuración → Planes y paquetes y asignan planes activos en
la pestaña Planes del paciente. Cada asignación conserva sus condiciones y puede
repetirse; los especialistas con acceso al paciente pueden consultarlas.
Al agendar o editar, se elige una sesión disponible del paquete o una cita
individual. El importe mostrado antes de guardar es estimado: el servidor
determina el importe definitivo y valida la disponibilidad. La asignación se
realiza en línea mediante el selector de plan, el switch «Pago realizado» y
el botón «Asignar plan», sin popup ni selección de sesiones previas.
Las sesiones anteriores se registran como citas retroactivas. Las sesiones
previas ya registradas se conservan para no liberar saldo accidentalmente.
El pago del paquete se edita desde la tabla con confirmación y se refleja en sus citas no canceladas,
incluidas las atendidas y no asistidas. Las citas canceladas conservan su pago.
Las citas de paquetes anteriores conservan su asociación y monto sin migrarlos.
Los administradores pueden eliminar una asignación sin citas no canceladas, aun
si registra sesiones previas; se conserva el historial de la asignación y las
citas canceladas conservan su historial. Las citas atendidas o no asistidas
ocupan su sesión hasta que se cancelan, incluso después de su horario.
Las asignaciones activas se numeran por paciente y plan; al eliminar una
asignación, las posteriores del mismo plan se renumeran. Las citas nuevas
individuales inician con «Pago realizado» activado; las citas de un paquete
heredan su pago, que se muestra sin posibilidad de editarlo desde la cita.
Al convertir una cita de paquete en individual se conserva el último pago
heredado, que puede modificarse después.
En la vista mensual se muestran hasta tres o cuatro citas por día según el
ancho del calendario; el enlace «X más» abre todas las citas de ese día y
permite consultar cada una. Las vistas de semana y día no tienen ese límite.
El detalle de una cita virtual consulta el enlace de Google Meet y permite
reintentar si la sincronización o la creación de la sala aún está pendiente.
Las notas adicionales de la cita se incluyen en el evento de Google Calendar.

### Calendario exclusivo de Mindo

Las citas del calendario de Mi disponibilidad comparten los colores, tipografía
y estilos de Citas. Muestran hora de inicio y fin, paciente, modalidad V/P y
marcador del estado, sin su etiqueta textual; siguen siendo de solo lectura.

La sección está en **Mi disponibilidad > Google Calendar**, no en la ficha
administrativa del especialista. Solo el especialista vinculado puede gestionar
su conexión, incluido un administrador que tenga su propio perfil de especialista.

Al conectar Google Calendar, Mindo crea automáticamente un calendario con el
nombre de la clínica y del especialista. La sección muestra la cuenta, el
calendario y la última sincronización; permite sincronizar o desconectar,
sin selector de destinos ni lectura de otros calendarios.

Solo se solicita `calendar.app.created`, además de identificación básica.
Las conexiones que concedieron permisos amplios muestran un aviso para
desconectar y conectar nuevamente. Hasta entonces no se sincronizan citas.
Desconectar revoca los permisos y conserva los eventos en Google; conectar
después crea otro calendario y nuevos enlaces Meet para las citas próximas.
Reconectar una conexión original con permisos limitados conserva sus vínculos.

El usuario puede mover eventos externos desde Google Calendar si Google lo
permite. No se importan como citas ni bloquean disponibilidad en Mindo.
No se deben trasladar manualmente las citas ya sincronizadas por Mindo.
La conservación de Meet al mover eventos depende de Google.

Requiere desplegar API/frontend con V54. Retira del consentimiento de Google
Cloud los scopes `calendar.calendarlist.readonly` y `calendar.events`;
se conserva únicamente `calendar.app.created` para Calendar.

## React + TypeScript + Vite

This template provides a minimal setup to get React working in Vite with HMR and some ESLint rules.

Currently, two official plugins are available:

- [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react) uses [Oxc](https://oxc.rs)
- [@vitejs/plugin-react-swc](https://github.com/vitejs/vite-plugin-react/blob/main/packages/plugin-react-swc) uses [SWC](https://swc.rs/)

## React Compiler

The React Compiler is not enabled on this template because of its impact on dev & build performances. To add it, see [this documentation](https://react.dev/learn/react-compiler/installation).

## Expanding the ESLint configuration

If you are developing a production application, we recommend updating the configuration to enable type-aware lint rules:

```js
export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...

      // Remove tseslint.configs.recommended and replace with this
      tseslint.configs.recommendedTypeChecked,
      // Alternatively, use this for stricter rules
      tseslint.configs.strictTypeChecked,
      // Optionally, add this for stylistic rules
      tseslint.configs.stylisticTypeChecked,

      // Other configs...
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```

You can also install [eslint-plugin-react-x](https://npmx.dev/package/eslint-plugin-react-x) and [eslint-plugin-react-dom](https://npmx.dev/package/eslint-plugin-react-dom) for React-specific lint rules:

```js
// eslint.config.js
import reactX from 'eslint-plugin-react-x'
import reactDom from 'eslint-plugin-react-dom'

export default defineConfig([
  globalIgnores(['dist']),
  {
    files: ['**/*.{ts,tsx}'],
    extends: [
      // Other configs...
      // Enable lint rules for React
      reactX.configs['recommended-typescript'],
      // Enable lint rules for React DOM
      reactDom.configs.recommended,
    ],
    languageOptions: {
      parserOptions: {
        project: ['./tsconfig.node.json', './tsconfig.app.json'],
        tsconfigRootDir: import.meta.dirname,
      },
      // other options...
    },
  },
])

```
# clinical-frontend

## Formularios, notificaciones y confirmaciones

### Estados de citas

- El calendario conserva el color de la agenda del especialista. El estado se
  distingue por etiqueta, símbolo y estilo: Agendada (borde discontinuo), Confirmada
  (check), Atendida (atenuada), No asistió (rayado), Cancelada (tachada).
- Las canceladas se consideran eliminadas y se ocultan por defecto. Pueden consultarse
  seleccionando Cancelada en el filtro Estados; no se pueden restaurar ni editar.
- El detalle muestra las acciones autorizadas por el servidor, un resumen del último
  cambio y el historial de estados con fecha, usuario y motivo.
- Cancelar exige motivo y solicitante; Otro exige una nota. Las correcciones entre
  Atendida y No asistió no tienen plazo, pero requieren una explicación.
- Las citas del período visible cuyo horario terminó y siguen pendientes aparecen
  en Citas por cerrar. Resolver cita abre el detalle para registrar el resultado.
- El calendario actualiza los permisos temporales y estados cada minuto.
- Cambiar horario o especialista de una cita confirmada requiere nueva confirmación.

### Componentes compartidos

- Todo envío deja su botón en estado `loading` (bloqueado con indicador) y el handler ignora reenvíos mientras está en curso.
- Los avisos se muestran con `useToast()` (`src/components/feedback/feedbackContext.ts`): abajo al centro, con un solo diseño. Los de éxito se cierran solos a los 4 s; los de advertencia y error, a los 7 s. Todos tienen botón X y se pausan al pasar el mouse encima.
- Las confirmaciones usan `useConfirm()` (nunca `window.confirm`). Si la acción va en `onConfirm`, el modal muestra la carga, no se puede cerrar mientras procesa y, si falla, sigue abierto y aparece un toast de error.
- Los modales heredan del tema el centrado, el borde redondeado, el overlay y el estilo del título. Sus pies usan `ModalActions`: Cancelar a la izquierda y la acción principal al final.

## Dashboard administrativo

El menú Dashboard está disponible para administradores. Permite seleccionar
un mes y moneda y consultar cuatro indicadores: ingresos por citas atendidas,
remuneraciones, costos de sala y resultado operativo. El gráfico por especialista
permite filtrar una persona y la evolución muestra 3, 6 o 12 meses hasta el mes
seleccionado, inclusive. Incluye citas pagadas y pendientes de pago; no
convierte monedas ni considera otros gastos. El mes en curso es provisional.
La rentabilidad usa costos guardados en citas y un sueldo por especialista/mes,
incluso sin citas atendidas. Cambiar el sueldo actualiza el mes en curso, no los
anteriores. Los cálculos con datos insuficientes se marcan como incompletos.
Los cambios de estado o de importes de citas pueden alterar el resultado.

## Registro y acceso de especialistas

En **Editar especialista > Pago al especialista**, los administradores pueden
registrar una comisión por sesión con importes independientes para modalidad
virtual y presencial, un sueldo mensual o un sueldo por quincena, con moneda
PEN, USD o EUR. Las comisiones anteriores sin modalidad se muestran como
referencia hasta que se registren ambos importes. Los especialistas existentes permanecen sin
configuración hasta que se registre; esta opción no calcula ni ejecuta pagos.

- En el inicio de sesion, **Registrar mi clinica** permite crear la cuenta y la
  clinica. **Tambien atendere pacientes como especialista en esta clinica**
  crea el perfil profesional con la misma cuenta y ambos roles, sin repetir
  correo ni contrasena.
- Los administradores de clinica pueden usar **Activar mi perfil de especialista**
  desde Especialistas. La accion reutiliza su cuenta, conserva sus permisos y
  actualiza la sesion. No crea otro perfil si ya existe uno vinculado.
- Al crear un especialista, **Acceso al sistema** ofrece **Sin acceso por ahora**
  o **Brindar acceso al sistema**. Al editar se muestran únicamente
  **Brindar acceso al sistema** o **Revocar acceso**, según corresponda.
- Se utiliza el correo guardado del especialista, sin solicitar otro correo ni
  enviar invitaciones. Las cuentas nuevas reciben contraseña temporal y deben
  cambiarla al entrar. Si ese correo ya tiene cuenta en la misma clínica,
  conserva su contraseña y sus otros roles.
- Revocar requiere confirmación. Se elimina la cuenta si no tiene otros roles;
  de lo contrario solo se retira SPECIALIST y se desvincula el perfil. Se
  conservan citas, historia y autores de auditorías. Los vínculos históricos
  a correos diferentes no se corrigen ni fusionan automáticamente: deben
  revocarse explícitamente antes de brindar acceso al correo del especialista.
- Usuarios no permite dar de baja a quienes tienen rol SPECIALIST; se usa
  Revocar acceso desde su perfil. Dar de baja a personal administrativo elimina
  la cuenta y sus roles en vez de marcarla inactiva. No se permite autoeliminarse.
- Un correo puede tener cuentas diferentes en distintas clínicas, pero no
  duplicadas dentro de la misma. Login y recuperación de contraseña permiten
  seleccionar la clínica antes de validar sus credenciales. Cuentas multiclínica
  anteriores se conservan; quitar una membresía no elimina las de otras clínicas.
- Requiere desplegar API/frontend con V55 y V56. Se reutiliza el proveedor de correo.

## Calendario de citas

- Las citas usan la misma fuente, tamano y peso que los bloques Disponible/Bloqueado.
- Cada cita muestra el rango horario, el paciente y la modalidad: V (virtual) o P (presencial).
- En Especialistas > Editar > Configuracion, selecciona el color de la agenda y pulsa
  **Guardar color de agenda**. Se conserva en la API y se aplica al calendario.
- En Citas, la disponibilidad usa un tono tenue del color de cada especialista,
  con su nombre corto (o nombre completo), horario y estado. Los bloqueos se
  distinguen por el rayado. La leyenda muestra los nombres y colores de las
  especialistas filtradas (todas si no hay filtro).
- Cuando se muestra disponibilidad, los bloques coincidentes se distribuyen en
  paralelo en las vistas de dia/semana, sin mezclar los fondos. Siguen permitiendo
  seleccionar horarios; no abren detalles de citas ni se pueden arrastrar.
- Para editar una cita, abre sus detalles y pulsa **Editar**. Puedes cambiar el
  especialista, horario, modalidad, ubicacion, tarifa, moneda, pago y notas; el
  paciente permanece asociado a la misma cita. Los errores de horario se muestran
  sin cerrar el formulario ni perder los cambios.
- Requiere la API con `PUT /appointments/{id}`, `PATCH /specialists/{id}/agenda-color`
  y las migraciones V33/V34 aplicadas. El calendario sigue sujeto al flag `VITE_FEATURE_SCHEDULING`.

## Sedes

- El Administrador de Clinica (`TENANT_ADMIN`) y el Asistente (`TENANT_ASSISTANT`)
  acceden a Configuración → Sedes y salas y pueden
  consultar su mantenimiento, registrar, editar y dar de baja sedes de su clinica.
- El listado usa paginas de 10 registros, busqueda por nombre/oficina/direccion,
  filtro de estado y confirmaciones con el mismo estilo visual de Pacientes.
- Los campos obligatorios son nombre representativo, direccion completa y al
  menos una oficina o sala. En el formulario puedes agregar, renombrar y retirar
  salas; sus nombres no pueden estar vacios ni repetirse dentro de la sede.
  Cada sala tiene un combo de modalidad: Virtual o Presencial.
  La ultima sala no se puede retirar. La seleccion en mapas y la captura de coordenadas quedan
  pendientes; no se requiere clave ni proveedor de mapas.
- La baja es logica (`ACTIVE`/`INACTIVE`): no elimina sedes ni citas existentes.
  Los selectores de citas y disponibilidad usan el catalogo minimo de salas y sedes
  activas, mostrando `sede - sala (Virtual/Presencial)`. Al crear o editar una cita,
  sede y sala son opcionales para ambas modalidades y se pueden limpiar del selector.
  Se permite elegir cualquier sala sin filtrar por modalidad ni cambiar la modalidad
  de la cita. Con sala se guarda su costo; sin sala, el costo de espacio es cero.
  El detalle y Google Calendar muestran la sala también para sesiones virtuales.
  Al editar una cita existente se conserva
  su sala aunque haya sido retirada o su sede dada de baja; no se ofrece para nuevas citas.
- Requiere desplegar API y frontend juntos y aplicar V34: los antiguos `hallName`
  se migran a `location_hall` sin perder las citas ni los horarios existentes.
  V51 agrega la modalidad de sala e inicializa las existentes como presenciales.
- Si cambia la direccion, se limpian coordenadas y enlace de mapa anteriores para
  no conservar una geolocalizacion incorrecta.

## Navegacion responsive

- Desde 1024 px (64 em con tamano de fuente base de 16 px), la barra lateral
  permanece visible y permite desplazamiento vertical en pantallas bajas.
- En movil y tablet, una cabecera muestra la seccion actual y abre un drawer
  lateral con las mismas opciones autorizadas y el cierre de sesion.
- El drawer se cierra al elegir una seccion, pulsar Escape, tocar el fondo o
  usar el boton de cierre. Al pasar a escritorio se descarta su estado abierto.
- Mantine controla el foco y bloquea el desplazamiento del fondo. Los controles
  principales tienen al menos 44 px de alto y foco visible.
- El enlace "Saltar al contenido" permite evitar la navegacion con teclado.

## Historia clinica del paciente

La pantalla de edicion separa **Datos generales**, **Anamnesis** y **Evolucion**.
Primero se guarda el paciente; las pestanas clinicas se habilitan al editarlo.
Los datos generales incluyen documento, nombre preferido, direccion, idioma e
identidad de genero opcional. Las notas administrativas no sustituyen la historia
clinica.

- `TENANT_ADMIN` consulta la historia clinica de pacientes de su tenant.
- `SPECIALIST` consulta y escribe solamente la de pacientes asignados.
- `ADMIN` y `USER` por si solos no ven las pestanas clinicas.
- Los permisos efectivos por paciente vienen de
  `GET /patients/{patientId}/clinical-access`; el backend vuelve a validarlos en
  cada operacion. Tener acceso administrativo no concede escritura clinica.

La anamnesis se guarda independientemente como borrador, conserva versiones y se
puede finalizar. Una enmienda genera otro borrador vinculado, sin sobrescribir el
registro finalizado. Un conflicto de version (HTTP 409) exige recargar el registro;
no se reintenta ni se reemplazan cambios automaticamente.

Las notas de evolucion usan apartados subjetivo, objetivo, evaluacion y plan.
Se vinculan a una cita y se registran definitivamente; una correccion agrega otra
nota enlazada a la original. No se eliminan desde esta pantalla.
La lista de citas permite cargar paginas adicionales.

El formulario clinico no usa almacenamiento local para guardar su contenido.
Los campos vacios significan "no registrado", no ausencia del antecedente.
Un HTTP 401 o 403 en rutas protegidas limpia la sesion y muestra el login.
En el login, un HTTP 401 o 403 muestra "Credenciales incorrectas" sin reiniciar
el formulario. Otros errores conservan su mensaje y no se interpretan como
una contraseña incorrecta.
