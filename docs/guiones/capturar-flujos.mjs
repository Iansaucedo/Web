import { chromium } from '@playwright/test';
import sharp from 'sharp';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';

const BASE = 'http://localhost:3100';
const AHORA = '2026-11-09T06:00:00.000Z';
const OUT = path.join(import.meta.dirname, 'capturas-flow-video');
const capturas = [];

await mkdir(OUT, { recursive: true });

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  locale: 'es-ES',
  timezoneId: 'Europe/Madrid',
  viewport: { width: 1440, height: 1000 },
});
const page = await context.newPage();
page.setDefaultTimeout(12_000);
await page.clock.install({ time: new Date(AHORA) });

async function post(ruta, datos) {
  const respuesta = await context.request.post(`${BASE}${ruta}`, { data: datos });
  if (!respuesta.ok()) throw new Error(`POST ${ruta}: ${respuesta.status()} ${await respuesta.text()}`);
  return respuesta;
}

async function entrar(email) {
  await context.clearCookies();
  const respuesta = await post('/api/auth/test-login', { email });
  if (!respuesta.ok()) throw new Error(`No se pudo iniciar sesión como ${email}`);
  await page.goto(`${BASE}/`);
  await page.waitForLoadState('networkidle');
}

async function capturar(nombre, titulo, objetivo, textoEtiqueta = 'PULSAR AQUÍ') {
  await objetivo.waitFor({ state: 'visible' });
  await objetivo.scrollIntoViewIfNeeded();
  await page.waitForTimeout(250);
  const original = await objetivo.evaluate((elemento) => ({
    outline: elemento.style.getPropertyValue('outline'),
    outlinePriority: elemento.style.getPropertyPriority('outline'),
    outlineOffset: elemento.style.getPropertyValue('outline-offset'),
    outlineOffsetPriority: elemento.style.getPropertyPriority('outline-offset'),
  }));
  await objetivo.evaluate((elemento) => {
    elemento.style.setProperty('outline', '5px solid #e00000', 'important');
    elemento.style.setProperty('outline-offset', '4px', 'important');
  });
  const imagen = await page.screenshot({ animations: 'disabled' });
  const bounds = await objetivo.boundingBox();
  if (!bounds) throw new Error(`No se encontró el área visible para: ${titulo}`);
  const anchoEtiqueta = Math.ceil(Math.max(bounds.width + 20, textoEtiqueta.length * 10 + 20));
  const etiqueta = Buffer.from(
    `<svg width="${anchoEtiqueta}" height="34"><rect x="1" y="1" width="${anchoEtiqueta - 2}" height="32" rx="5" fill="#e00000"/><text x="10" y="23" font-family="Arial,sans-serif" font-size="16" font-weight="700" fill="#fff">${textoEtiqueta}</text></svg>`,
  );
  const archivo = `${nombre}.png`;
  const dimensiones = await sharp(imagen).metadata();
  await sharp(imagen)
    .composite([{
      input: etiqueta,
      left: Math.min(Math.max(0, Math.round(bounds.x)), (dimensiones.width ?? 1440) - anchoEtiqueta),
      top: Math.max(0, Math.round(bounds.y - 36)),
    }])
    .png()
    .toFile(path.join(OUT, archivo));
  await objetivo.evaluate((elemento, previo) => {
    if (previo.outline) elemento.style.setProperty('outline', previo.outline, previo.outlinePriority);
    else elemento.style.removeProperty('outline');
    if (previo.outlineOffset) elemento.style.setProperty('outline-offset', previo.outlineOffset, previo.outlineOffsetPriority);
    else elemento.style.removeProperty('outline-offset');
  }, original);
  capturas.push({ nombre, titulo, archivo });
}

async function comprobar(mensaje) {
  await page.getByText(mensaje, { exact: false }).first().waitFor({ state: 'visible' });
}

try {
  await post('/api/test/reiniciar', {});
  await post('/api/test/reloj', { ahora: AHORA });

  await entrar('cliente.demo@taller.test');
  await page.getByLabel('Teléfono').fill('600 111 222');
  await capturar('01-cliente-perfil', 'Cliente · completar perfil', page.getByRole('button', { name: 'Continuar' }));
  await page.getByRole('button', { name: 'Continuar' }).click();

  await page.goto(`${BASE}/vehiculos`);
  await page.getByRole('button', { name: 'Añadir vehículo' }).click();
  const dialogoVehiculo = page.getByRole('dialog', { name: 'Añadir vehículo' });
  await dialogoVehiculo.getByLabel('Matrícula').fill('1234ABC');
  await dialogoVehiculo.getByLabel('Marca').click();
  await page.getByRole('option', { name: 'Volkswagen' }).click();
  await dialogoVehiculo.getByLabel('Modelo').fill('Golf');
  await dialogoVehiculo.getByLabel('Kilómetros').fill('98500');
  await capturar('02-cliente-anadir-vehiculo', 'Cliente · añadir vehículo', dialogoVehiculo.getByRole('button', { name: 'Guardar' }));
  await dialogoVehiculo.getByRole('button', { name: 'Guardar' }).click();
  await page.getByTestId('vehiculo').waitFor({ state: 'visible' });

  await page.goto(`${BASE}/reservar`);
  await page.getByLabel('Vehículo').click();
  await page.getByRole('option', { name: /1234ABC/ }).click();
  await page.getByRole('option', { name: /lun, 9 nov/ }).click();
  await page.getByRole('button', { name: '09:00' }).click();
  await page.getByLabel('Describe el problema').fill('Ruido al frenar');
  await capturar('03-cliente-revisar-reserva', 'Cliente · revisar la reserva', page.getByRole('button', { name: 'Revisar y confirmar' }));
  await page.getByRole('button', { name: 'Revisar y confirmar' }).click();
  const confirmarCita = page.getByRole('dialog', { name: 'Confirmar la cita' });
  await capturar('04-cliente-confirmar-reserva', 'Cliente · confirmar la reserva', confirmarCita.getByRole('button', { name: 'Solicitar cita' }));
  await confirmarCita.getByRole('button', { name: 'Solicitar cita' }).click();
  await page.waitForURL(/\/ordenes$/);

  await entrar('jefe@taller.test');
  await page.goto(`${BASE}/jefe/personal`);
  const puestoUno = page.getByText('Puesto 1', { exact: true }).locator('..');
  await puestoUno.getByLabel('Mecánico').click();
  await page.getByRole('option', { name: 'Luis Pérez' }).click();
  await comprobar('Asignación guardada');
  await page.getByRole('button', { name: 'Registrar ausencia de Sara Gómez' }).click();
  const ausencia = page.getByRole('dialog', { name: 'Ausencia de Sara Gómez' });
  await ausencia.getByRole('button', { name: 'Guardar ausencia' }).click();
  await comprobar('Ausencia guardada');
  await puestoUno.getByLabel('Mecánico').click();
  const mecanicaAusente = page.getByRole('option', { name: 'Sara Gómez (ausente)' });
  await capturar('05-jefe-mecanico-ausente', 'Jefe · mecánico ausente no disponible', mecanicaAusente, 'NO DISPONIBLE');
  await page.keyboard.press('Escape');

  await page.goto(`${BASE}/jefe/citas`);
  const tarjetaCita = page.getByTestId('cita').first();
  await capturar('06-jefe-confirmar-cita', 'Jefe · confirmar cita', tarjetaCita.getByRole('button', { name: /Confirmar/ }));
  await tarjetaCita.getByRole('button', { name: /Confirmar/ }).click();
  await comprobar('Confirmada');
  await tarjetaCita.getByRole('button', { name: /Recibir/ }).click();
  const dialogoRecepcion = page.getByRole('dialog', { name: 'Recibir vehículo' });
  await dialogoRecepcion.getByLabel('Kilómetros').fill('98500');
  await dialogoRecepcion.getByLabel('Puesto').click();
  await page.getByRole('option', { name: /Puesto 1/ }).click();
  await capturar('07-jefe-recibir-vehiculo', 'Jefe · recibir vehículo', dialogoRecepcion.getByRole('button', { name: 'Abrir orden' }));
  const respuestaRecepcion = page.waitForResponse((respuesta) =>
    respuesta.url().includes('/api/citas/') && respuesta.url().endsWith('/recibir') && respuesta.request().method() === 'POST',
  );
  await dialogoRecepcion.getByRole('button', { name: 'Abrir orden' }).click();
  const ordenId = (await (await respuestaRecepcion).json()).id;
  if (!ordenId) throw new Error('La recepción no devolvió el identificador de la orden');

  await entrar('mecanico@taller.test');
  await page.goto(`${BASE}/mecanico`);
  await page.getByRole('button', { name: 'Todo el taller' }).click();
  await page.getByTestId('orden').first().click();
  await page.waitForURL(/\/mecanico\/ordenes\//);
  await page.getByRole('button', { name: 'Pedir autorización' }).click();
  const dialogoSolicitud = page.getByRole('dialog', { name: 'Pedir autorización al cliente' });
  await dialogoSolicitud.getByLabel('Trabajo 1', { exact: true }).fill('Cambiar pastillas de freno');
  await dialogoSolicitud.getByLabel('Piezas (€)').fill('56');
  await capturar('08-mecanico-pedir-autorizacion', 'Mecánico · pedir autorización', dialogoSolicitud.getByRole('button', { name: 'Enviar al cliente' }));
  await dialogoSolicitud.getByRole('button', { name: 'Enviar al cliente' }).click();
  await comprobar('Esperando la respuesta del cliente.');

  await entrar('cliente.demo@taller.test');
  await page.goto(`${BASE}/ordenes/${ordenId}`);
  const respuestaCliente = page.getByTestId('responder');
  await respuestaCliente.getByRole('group', { name: /Cambiar pastillas de freno/ }).getByRole('button', { name: 'Aceptar' }).click();
  await capturar('09-cliente-aceptar-trabajo', 'Cliente · autorizar trabajo', respuestaCliente.getByRole('button', { name: 'Enviar respuesta' }));
  await respuestaCliente.getByRole('button', { name: 'Enviar respuesta' }).click();
  await page.getByRole('dialog').getByRole('button', { name: 'Enviar' }).click();
  await comprobar('En reparación');

  await page.goto(`${BASE}/perfil`);
  await comprobar('Tienes un vehículo en el taller');
  await capturar('10-cliente-baja-bloqueada', 'Cliente · baja bloqueada mientras el vehículo está en el taller', page.getByRole('button', { name: 'Darme de baja' }), 'BLOQUEADO');

  await entrar('mecanico@taller.test');
  await page.goto(`${BASE}/mecanico/ordenes/${ordenId}`);
  await comprobar('Para completar: termina el trabajo en curso.');
  await capturar('11-mecanico-completar-bloqueado', 'Mecánico · completar bloqueado con trabajo pendiente', page.getByRole('button', { name: 'Marcar completada' }), 'BLOQUEADO');

  await page.getByRole('button', { name: /Registrar horas/ }).click();
  const dialogoHoras = page.getByRole('dialog', { name: 'Registrar horas' });
  await dialogoHoras.getByLabel('¿Qué has hecho?').fill('Cambio de pastillas delanteras');
  await capturar('12-mecanico-registrar-horas', 'Mecánico · registrar tiempo', dialogoHoras.getByRole('button', { name: 'Registrar' }));
  await dialogoHoras.getByRole('button', { name: 'Registrar' }).click();

  await page.getByRole('button', { name: /Registrar pieza/ }).click();
  const dialogoPieza = page.getByRole('dialog', { name: /Piezas/ });
  await dialogoPieza.getByLabel('Pieza').click();
  await page.getByRole('option', { name: /Pastillas de freno delanteras/ }).click();
  await capturar('13-mecanico-registrar-pieza', 'Mecánico · registrar pieza', dialogoPieza.getByRole('button', { name: 'Registrar' }));
  await dialogoPieza.getByRole('button', { name: 'Registrar' }).click();

  await page.getByRole('button', { name: /Marcar terminado/ }).click();
  const dialogoTerminar = page.getByRole('dialog', { name: '¿Marcar el trabajo como terminado?' });
  await capturar('14-mecanico-terminar-trabajo', 'Mecánico · terminar trabajo', dialogoTerminar.getByRole('button', { name: 'Terminado' }));
  await dialogoTerminar.getByRole('button', { name: 'Terminado' }).click();
  await page.getByRole('button', { name: 'Marcar completada' }).click();
  const dialogoCompletar = page.getByRole('dialog', { name: '¿Marcar la orden como completada?' });
  await dialogoCompletar.getByLabel('Kilómetros a la salida').fill('98520');
  await capturar('15-mecanico-completar-orden', 'Mecánico · completar orden', dialogoCompletar.getByRole('button', { name: 'Marcar completada' }));
  await dialogoCompletar.getByRole('button', { name: 'Marcar completada' }).click();
  await comprobar('Factura');

  await entrar('jefe@taller.test');
  await page.goto(`${BASE}/mecanico/ordenes/${ordenId}`);
  await page.getByRole('button', { name: 'Entregar vehículo' }).click();
  const dialogoEntrega = page.getByRole('dialog', { name: 'Entregar vehículo' });
  await capturar('16-jefe-entregar-vehiculo', 'Jefe · entregar vehículo', dialogoEntrega.getByRole('button', { name: 'Entregar' }));
  await dialogoEntrega.getByRole('button', { name: 'Entregar' }).click();
  await comprobar('Entregada');

  await entrar('cliente.demo@taller.test');
  await page.goto(`${BASE}/ordenes/${ordenId}`);
  await comprobar('Seguimiento');
  await capturar('17-cliente-factura-historial', 'Cliente · consultar factura e historial', page.getByRole('link', { name: 'Descargar PDF' }));

  await entrar('dueno@taller.test');
  await page.goto(`${BASE}/dueno`);
  await comprobar('Facturado (IVA incl.)');
  await capturar('18-dueno-estadisticas', 'Dueño · estadísticas del negocio', page.getByLabel('Periodo'));

  await page.goto(`${BASE}/dueno/trazabilidad`);
  await page.getByLabel('Matrícula, marca o cliente').fill('1234ABC');
  await page.getByText(/1234ABC · Volkswagen Golf/).waitFor({ state: 'visible' });
  const vehiculoTrazabilidad = page.getByText(/1234ABC · Volkswagen Golf/);
  await capturar('19-dueno-buscar-trazabilidad', 'Dueño · buscar vehículo en trazabilidad', vehiculoTrazabilidad);
  await vehiculoTrazabilidad.click();
  await page.getByRole('table', { name: 'Piezas' }).waitFor({ state: 'visible' });
  await capturar('20-dueno-historial-vehiculo', 'Dueño · revisar historial del vehículo', page.getByText('1234ABC · Volkswagen Golf', { exact: true }));

  await page.goto(`${BASE}/dueno/configuracion`);
  await page.getByLabel('IVA (%)').fill('150');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await page.locator('[role="alert"].MuiAlert-colorError').waitFor({ state: 'visible' });
  await capturar('21-dueno-error-configuracion', 'Dueño · valor de IVA no válido', page.getByRole('button', { name: 'Guardar' }));
  await page.getByLabel('IVA (%)').fill('21');
  await page.getByRole('button', { name: 'Guardar' }).click();
  await comprobar('Configuración guardada');

  await page.goto(`${BASE}/dueno/usuarios`);
  await page.getByRole('button', { name: 'Invitar' }).click();
  const dialogoInvitarDueno = page.getByRole('dialog', { name: 'Invitar personal' });
  await dialogoInvitarDueno.getByLabel('Email de Google').fill('codueno@taller.test');
  await dialogoInvitarDueno.getByLabel('Rol').click();
  await page.getByRole('option', { name: 'Co-dueño' }).click();
  await capturar('22-dueno-invitar-co-dueno', 'Dueño · invitar co-dueño', dialogoInvitarDueno.getByRole('button', { name: 'Enviar invitación' }));
  await dialogoInvitarDueno.getByRole('button', { name: 'Enviar invitación' }).click();
  await comprobar('Invitación enviada');

  await entrar('codueno@taller.test');
  await page.goto(`${BASE}/dueno`);
  await comprobar('Facturado (IVA incl.)');
  await capturar('23-co-dueno-estadisticas', 'Co-dueño · consultar estadísticas', page.getByLabel('Periodo'));

  await page.goto(`${BASE}/dueno/usuarios`);
  const filaDueno = page.getByRole('row').filter({ has: page.getByText('dueno@taller.test', { exact: true }) });
  await filaDueno.waitFor({ state: 'visible' });
  await capturar('24-co-dueno-restricciones', 'Co-dueño · dueño protegido y sin acciones de edición', filaDueno, 'SIN PERMISOS');
  await page.getByRole('button', { name: 'Invitar' }).click();
  const dialogoInvitarCoDueno = page.getByRole('dialog', { name: 'Invitar personal' });
  await dialogoInvitarCoDueno.getByLabel('Email de Google').fill('jefe.demo@taller.test');
  await capturar('25-co-dueno-invitar-jefe', 'Co-dueño · invitar jefe sin ofrecer roles restringidos', dialogoInvitarCoDueno.getByRole('button', { name: 'Enviar invitación' }));

  const indice = [
    '# Capturas del proceso · vídeo de presentación',
    '',
    'Las capturas se tomaron en la aplicación local con datos ficticios y base de datos de pruebas. El marco y la etiqueta rojos señalan dónde pulsar en cada paso.',
    '',
    ...capturas.map(({ nombre, titulo, archivo }) => `## ${titulo}\n\n![${titulo}](./${archivo})\n\n[${archivo}](./${archivo})`),
    '',
  ].join('\n');
  await writeFile(path.join(OUT, 'README.md'), indice, 'utf8');
  console.log(`Capturas guardadas: ${capturas.length} en ${OUT}`);
} finally {
  await context.close();
  await browser.close();
}
