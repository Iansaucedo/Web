import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { LUNES_7, clienteListo, entrarComo, fijarHora, madrid, reiniciar } from './ayudas';

// Revisión automática con axe (WCAG 2.2 A/AA) de todas las pantallas por rol,
// y pruebas manuales automatizadas de teclado. Una puntuación automática no sustituye la revisión manual
// (ver docs/decisiones.md, «Accesibilidad»), pero impide que se cuelen regresiones.

async function sinViolaciones(page: Page, ruta: string) {
  await page.goto(ruta);
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.waitForLoadState('networkidle');
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const graves = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} × ${v.nodes[0]?.target.join(' ')}`);
  expect(graves, `${ruta}\n${graves.join('\n')}`).toEqual([]);
}

async function dialogoSinViolaciones(page: Page, contexto: string) {
  await expect(page.getByRole('dialog')).toBeVisible();
  await expect(page.locator('.MuiDialog-container')).toHaveCSS('opacity', '1');
  const r = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  const graves = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} × ${v.nodes[0]?.target.join(' ')}`);
  expect(graves, `${contexto}\n${graves.join('\n')}`).toEqual([]);
}

test.beforeEach(async ({ page, request }) => {
  await reiniciar(request);
  await fijarHora(page, LUNES_7);
});

test('pantallas del cliente sin violaciones WCAG', async ({ page }) => {
  const vehiculoId = await clienteListo(page);
  await page.request.post('/api/citas', { data: { vehiculoId, inicio: madrid('2026-11-11', '10:00'), descripcionProblema: 'Ruido' } });
  for (const ruta of ['/ordenes', '/reservar', '/vehiculos', '/perfil', '/notificaciones']) await sinViolaciones(page, ruta);
});

test('pantallas del taller y del dueño sin violaciones WCAG', async ({ page }) => {
  await entrarComo(page, 'mecanico@taller.test');
  for (const ruta of ['/mecanico', '/mecanico/jornada', '/mecanico/historial', '/mecanico/piezas']) await sinViolaciones(page, ruta);
  await entrarComo(page, 'dueno@taller.test');
  for (const ruta of ['/jefe', '/jefe/citas', '/jefe/ordenes', '/jefe/pedidos', '/jefe/piezas', '/jefe/personal', '/jefe/jornadas', '/jefe/empresas', '/dueno', '/dueno/usuarios', '/dueno/configuracion', '/dueno/trazabilidad', '/dueno/constancias']) {
    await sinViolaciones(page, ruta);
  }
});

test('login sin violaciones WCAG e idioma declarado', async ({ page }) => {
  await page.goto('/login');
  expect(await page.getAttribute('html', 'lang')).toBe('es');
  const r = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag22aa']).analyze();
  expect(r.violations.map((v) => v.id)).toEqual([]);
});

test('un diálogo abierto también es accesible (foco atrapado, etiquetas)', async ({ page }) => {
  await clienteListo(page);
  await page.goto('/vehiculos');
  await page.getByRole('button', { name: 'Añadir vehículo' }).first().click();
  await expect(page.getByRole('dialog')).toBeVisible();
  // Axe calcula el contraste con los colores que ve: hay que esperar a que acabe la animación de aparición
  // (el fundido de MUI), o da falsos positivos en equipos lentos.
  await expect(page.locator('.MuiDialog-container')).toHaveCSS('opacity', '1');
  const r = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa']).analyze();
  const graves = r.violations.map((v) => `${v.id} (${v.impact}): ${v.nodes.length} × ${v.nodes[0]?.target.join(' ')}`);
  expect(graves, graves.join('\n')).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
});

test('teclado: saltar al contenido y reservar una cita sin ratón', async ({ page }) => {
  await clienteListo(page);
  await page.goto('/reservar');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  await page.keyboard.press('Tab');
  const salto = page.getByRole('link', { name: 'Saltar al contenido' });
  await expect(salto).toBeFocused();
  await expect(salto).toBeInViewport();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#contenido$/);

  // Vehículo (select de MUI): se abre con Enter y se elige con flechas.
  const vehiculo = page.getByRole('combobox', { name: /Vehículo/ });
  await vehiculo.focus();
  await page.keyboard.press('Enter');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await expect(vehiculo).toContainText('1234ABC');
  // Día y franja: se alcanzan con Tab y se activan con Enter.
  const dia = page.getByRole('option', { name: /lun, 9 nov/ });
  await dia.focus();
  await page.keyboard.press('Enter');
  const franja = page.getByRole('button', { name: '09:00' });
  await franja.focus();
  // El foco se ve: hay un contorno distinto de «none».
  expect(await franja.evaluate((e) => getComputedStyle(e).outlineStyle)).not.toBe('none');
  await page.keyboard.press('Enter');
  await page.getByLabel('Describe el problema').focus();
  await page.keyboard.type('Ruido al frenar');
  await page.getByRole('button', { name: 'Revisar y confirmar' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('dialog')).toBeVisible();
  // El foco queda dentro del diálogo.
  await page.keyboard.press('Tab');
  expect(await page.evaluate(() => Boolean(document.activeElement?.closest('[role="dialog"]')))).toBe(true);
  await page.getByRole('dialog').getByRole('button', { name: 'Solicitar cita' }).focus();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/\/ordenes$/);
  // El resultado se anuncia a las tecnologías de apoyo (role=alert del aviso).
  await expect(page.getByRole('alert').filter({ hasText: 'Cita solicitada' })).toBeVisible();
});

test('los estados no dependen solo del color: cada chip tiene texto e icono', async ({ page }) => {
  const vehiculoId = await clienteListo(page);
  await page.request.post('/api/citas', { data: { vehiculoId, inicio: madrid('2026-11-11', '10:00'), descripcionProblema: 'Ruido' } });
  await page.goto('/ordenes');
  const chip = page.getByTestId('cita').locator('.MuiChip-root');
  await expect(chip).toHaveText('Pendiente de confirmar');
  await expect(chip.locator('svg')).toHaveCount(1);
});

test('un único h1 por página y sin saltos de nivel', async ({ page }) => {
  await entrarComo(page, 'dueno@taller.test');
  for (const ruta of ['/dueno', '/jefe', '/jefe/personal']) {
    await page.goto(ruta);
    await expect(page.getByRole('heading', { level: 1 })).toHaveCount(1);
    const niveles = await page.$$eval('h1,h2,h3,h4,h5,h6', (hs) => hs.map((h) => Number(h.tagName[1])));
    for (let i = 1; i < niveles.length; i++) expect(niveles[i] - niveles[i - 1], `${ruta}: ${niveles.join(',')}`).toBeLessThanOrEqual(1);
  }
});

test('menú lateral plegado es inerte y la barra fija no tapa el foco (WCAG 2.4.11)', async ({ page }) => {
  await clienteListo(page);
  await page.goto('/ordenes');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
  const scrollPadding = await page.evaluate(() => getComputedStyle(document.documentElement).scrollPaddingTop);
  expect(parseInt(scrollPadding, 10)).toBeGreaterThanOrEqual(64);
  await page.getByRole('button', { name: 'Ocultar menú lateral' }).click();
  await expect(page.getByRole('button', { name: 'Mostrar menú lateral' })).toBeVisible();
  const navInerte = await page.locator('.MuiDrawer-docked .MuiDrawer-paper').evaluate((el) => el.hasAttribute('inert'));
  expect(navInerte).toBe(true);
});

test('empresa: reserva múltiple accesible y navegable con teclado (/reservas)', async ({ page }) => {
  await clienteListo(page, 'empresa@cliente.test', '1234ABC', true);
  await page.request.post('/api/vehiculos', { data: { matricula: '5678DEF', marca: 'Seat', modelo: 'León', kilometros: 12000 } });
  await sinViolaciones(page, '/reservas');

  // Selección de vehículos y fecha preferida solo con teclado.
  const v1 = page.getByRole('checkbox', { name: /1234ABC/ });
  const v2 = page.getByRole('checkbox', { name: /5678DEF/ });
  await v1.focus();
  await page.keyboard.press('Space');
  await v2.focus();
  await page.keyboard.press('Space');

  const fechaChip = page.getByRole('group', { name: /Fechas preferidas/ }).getByRole('button').first();
  await fechaChip.focus();
  await page.keyboard.press('Enter');
  await expect(fechaChip).toHaveAttribute('aria-pressed', 'true');

  await page.getByRole('button', { name: /Enviar solicitud/ }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert').filter({ hasText: 'Solicitud enviada' })).toBeVisible();
});

test('flujo completo de reparación y sus modales sin violaciones WCAG', async ({ page }) => {
  const vehiculoId = await clienteListo(page);
  const cita = await (await page.request.post('/api/citas', { data: { vehiculoId, inicio: madrid('2026-11-09', '09:00'), descripcionProblema: 'Frenos' } })).json();

  // Jefe: asigna Puesto 1 a Luis y recibe el vehículo desde el modal accesible.
  await entrarComo(page, 'jefe@taller.test');
  const puesto = (await (await page.request.get('/api/puestos')).json()).datos.find((p: { nombre: string }) => p.nombre === 'Puesto 1');
  const luis = (await (await page.request.get('/api/mecanicos')).json()).datos.find((m: { email: string }) => m.email === 'mecanico@taller.test');
  expect((await page.request.put('/api/asignaciones', { data: { fecha: '2026-11-09', puestoId: puesto.id, empleadoId: luis.empleadoId } })).ok()).toBeTruthy();

  await page.goto('/jefe/citas');
  await page.getByRole('button', { name: /Recibir cita/ }).click();
  await dialogoSinViolaciones(page, 'jefe/citas: Recibir vehículo');
  await page.getByRole('dialog').getByLabel('Kilómetros').fill('98450');
  await page.getByRole('dialog').getByLabel('Puesto').click();
  await page.getByRole('option', { name: /Puesto 1/ }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Abrir orden' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Orden abierta' })).toBeVisible();

  // Mecánico: abre la orden, revisa WCAG y pide autorización.
  await entrarComo(page, 'mecanico@taller.test');
  await page.goto('/mecanico');
  await page.getByTestId('orden').first().click();
  await expect(page).toHaveURL(/\/mecanico\/ordenes\/.+$/);
  const rutaOrdenMecanico = new URL(page.url()).pathname;
  const ordenId = rutaOrdenMecanico.split('/').pop()!;
  await sinViolaciones(page, rutaOrdenMecanico);

  await page.getByRole('button', { name: 'Pedir autorización' }).click();
  await dialogoSinViolaciones(page, 'OrdenTaller: NuevaSolicitud');
  await page.getByRole('dialog').getByLabel('Trabajo 1', { exact: true }).fill('Cambiar pastillas');
  await page.getByRole('dialog').getByRole('button', { name: 'Enviar al cliente' }).click();
  await expect(page.getByText('Esperando la respuesta del cliente.')).toBeVisible();

  // Cliente: revisa la orden con solicitud pendiente, responde con teclado y confirma en el modal.
  await entrarComo(page, 'ana@cliente.test');
  await sinViolaciones(page, `/ordenes/${ordenId}`);
  const aceptar = page.getByRole('group', { name: /Cambiar pastillas/ }).getByRole('button', { name: 'Aceptar' });
  await aceptar.focus();
  await page.keyboard.press('Enter');
  await page.getByRole('button', { name: 'Enviar respuesta' }).focus();
  await page.keyboard.press('Enter');
  await dialogoSinViolaciones(page, 'ordenes/[id]: Confirmar respuesta');
  await page.getByRole('dialog').getByRole('button', { name: 'Enviar' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Respuesta enviada al taller' })).toBeVisible();

  // Mecánico: registra horas, abre modal de piezas (3 pestañas), termina y completa la orden.
  await entrarComo(page, 'mecanico@taller.test');
  await page.goto(rutaOrdenMecanico);
  await page.getByRole('button', { name: /Registrar horas/ }).click();
  await dialogoSinViolaciones(page, 'OrdenTaller: Registrar horas');
  await page.getByRole('dialog').getByLabel('¿Qué has hecho?').fill('Pastillas cambiadas');
  await page.getByRole('dialog').getByRole('button', { name: 'Registrar' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Horas registradas' })).toBeVisible();

  await page.getByRole('button', { name: /Registrar pieza/ }).click();
  await dialogoSinViolaciones(page, 'OrdenTaller: RegistrarPieza (Almacén)');
  await page.getByRole('dialog').getByRole('tab', { name: 'Quitada' }).click();
  await dialogoSinViolaciones(page, 'OrdenTaller: RegistrarPieza (Quitada)');
  await page.getByRole('dialog').getByRole('tab', { name: 'Pedir' }).click();
  await dialogoSinViolaciones(page, 'OrdenTaller: RegistrarPieza (Pedir)');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /Marcar terminado/ }).click();
  await dialogoSinViolaciones(page, 'OrdenTaller: Terminar trabajo');
  await page.getByRole('dialog').getByRole('button', { name: 'Terminado' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Trabajo terminado' })).toBeVisible();

  await page.getByRole('button', { name: 'Marcar completada' }).click();
  await dialogoSinViolaciones(page, 'OrdenTaller: Completar orden');
  await page.getByRole('dialog').getByLabel('Kilómetros a la salida').fill('98460');
  await page.getByRole('dialog').getByRole('button', { name: 'Marcar completada' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Orden completada' })).toBeVisible();

  // Mecánico: historial tiene enlaces semánticos dentro de la tabla.
  await sinViolaciones(page, '/mecanico/historial');
  await expect(page.getByTestId('fila-orden').first().getByRole('link')).toBeVisible();

  // Jefe: entrega el vehículo desde el modal accesible.
  await entrarComo(page, 'jefe@taller.test');
  await page.goto(rutaOrdenMecanico);
  await page.getByRole('button', { name: 'Entregar vehículo' }).click();
  await dialogoSinViolaciones(page, 'OrdenTaller: Entregar vehículo');
  await page.getByRole('dialog').getByRole('button', { name: 'Entregar' }).click();
  await expect(page.getByRole('alert').filter({ hasText: 'Vehículo entregado' })).toBeVisible();
  expect(cita.id).toBeTruthy();
});

test('campana de avisos, historial de vehículo y cuenta en baja son accesibles', async ({ page }) => {
  await clienteListo(page);
  await page.goto('/vehiculos');
  await expect(page.getByRole('heading', { level: 1 })).toBeVisible();

  // Campana (Popover role=dialog) con teclado.
  const campana = page.getByRole('button', { name: /^Avisos/ });
  await campana.focus();
  await page.keyboard.press('Enter');
  const avisosDialog = page.getByRole('dialog', { name: 'Avisos' });
  await expect(avisosDialog).toBeVisible();
  const rAvisos = await new AxeBuilder({ page }).include('[role="dialog"]').withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(rAvisos.violations).toEqual([]);
  await page.keyboard.press('Escape');
  await expect(avisosDialog).toBeHidden();

  // Modal de historial de vehículo con botón Cerrar.
  await page.getByRole('button', { name: /Historial de 1234ABC/ }).click();
  await dialogoSinViolaciones(page, 'vehiculos: Historial');
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();
  await expect(page.getByRole('dialog')).toBeHidden();

  // CuentaEnBaja: autobaja y recuperación accesible con teclado.
  await page.goto('/perfil');
  await page.getByRole('button', { name: 'Darme de baja' }).click();
  await dialogoSinViolaciones(page, 'perfil: Darme de baja');
  await page.getByRole('dialog').getByLabel(/Escribe DAR DE BAJA/).fill('DAR DE BAJA');
  await page.getByRole('dialog').getByRole('button', { name: 'Darme de baja' }).click();
  await expect(page).toHaveURL(/\/login\?baja=1/);

  await entrarComo(page, 'ana@cliente.test');
  await page.goto('/ordenes');
  await expect(page.getByRole('heading', { level: 1, name: 'Tu cuenta está dada de baja' })).toBeVisible();
  const rBaja = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(rBaja.violations).toEqual([]);
  await page.getByRole('button', { name: 'Recuperar mi cuenta' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('heading', { level: 1, name: 'Mis órdenes' })).toBeVisible();
});

test('flujos secundarios (fichaje, corrección, piezas, personal, estadísticas tabla) sin violaciones WCAG', async ({ page }) => {
  // Mecánico: fichar entrada, abrir modal de salida y modal de corrección de fichaje.
  await entrarComo(page, 'mecanico@taller.test');
  await page.goto('/mecanico/jornada');
  await page.getByRole('button', { name: 'Fichar entrada' }).focus();
  await page.keyboard.press('Enter');
  await expect(page.getByRole('alert').filter({ hasText: 'Entrada registrada' })).toBeVisible();
  await page.getByRole('button', { name: 'Fichar salida' }).click();
  await dialogoSinViolaciones(page, 'Fichar: ¿Fichar la salida?');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: 'Solicitar corrección' }).click();
  await dialogoSinViolaciones(page, 'mecanico/jornada: Solicitar corrección');
  await page.keyboard.press('Escape');

  // Jefe: modales de catálogo de piezas (Nueva pieza, menú de acciones -> Ajustar stock, Historial con Cerrar).
  await entrarComo(page, 'jefe@taller.test');
  await page.goto('/jefe/piezas');
  await page.getByRole('button', { name: 'Nueva pieza' }).click();
  await dialogoSinViolaciones(page, 'jefe/piezas: Nueva pieza');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^Acciones de / }).first().click();
  await page.getByRole('menuitem', { name: 'Ajustar stock' }).click();
  await dialogoSinViolaciones(page, 'jefe/piezas: Ajustar stock');
  await page.keyboard.press('Escape');

  await page.getByRole('button', { name: /^Acciones de / }).first().click();
  await page.getByRole('menuitem', { name: 'Historial de stock' }).click();
  await dialogoSinViolaciones(page, 'jefe/piezas: Historial de stock');
  await page.getByRole('dialog').getByRole('button', { name: 'Cerrar' }).click();

  // Jefe: modales de personal y puestos.
  await page.goto('/jefe/personal');
  await page.getByRole('button', { name: 'Nuevo puesto' }).click();
  await dialogoSinViolaciones(page, 'jefe/personal: Nuevo puesto');
  await page.keyboard.press('Escape');
  await page.getByRole('button', { name: 'Dar de alta' }).click();
  await dialogoSinViolaciones(page, 'jefe/personal: Dar de alta');
  await page.keyboard.press('Escape');

  // Dueño: vista de tabla alternativa en el gráfico de estadísticas y modal de invitar usuario.
  await entrarComo(page, 'dueno@taller.test');
  await page.goto('/dueno');
  await page.getByRole('button', { name: 'Tabla' }).focus();
  await page.keyboard.press('Enter');
  const rTabla = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'wcag22aa']).analyze();
  expect(rTabla.violations).toEqual([]);

  await page.goto('/dueno/usuarios');
  await page.getByRole('button', { name: 'Invitar' }).click();
  await dialogoSinViolaciones(page, 'dueno/usuarios: Invitar');
  await page.keyboard.press('Escape');
});
