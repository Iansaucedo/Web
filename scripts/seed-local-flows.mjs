import { PrismaClient } from '@prisma/client';

const apiBaseUrl = new URL(process.env.API_BASE_URL ?? 'http://localhost:4100');
const apiHostsAllowed = new Set(['api', 'localhost', '127.0.0.1', '[::1]']);
const databaseUrl = process.env.DATABASE_URL;
const pruebaSecret = process.env.PRUEBAS_SECRETO;

if (!apiHostsAllowed.has(apiBaseUrl.hostname)) {
  throw new Error(`API_BASE_URL debe apuntar al API local, no a ${apiBaseUrl.hostname}`);
}

const database = databaseUrl ? new URL(databaseUrl) : null;
const databaseHostsAllowed = new Set(['db', 'localhost', '127.0.0.1', '[::1]']);

if (
  !database ||
  database.protocol !== 'postgresql:' ||
  !databaseHostsAllowed.has(database.hostname) ||
  database.pathname !== '/taller_local_test'
) {
  throw new Error('El sembrado solo se permite en la base aislada taller_local_test');
}

if (!pruebaSecret || pruebaSecret.length < 24) {
  throw new Error('PRUEBAS_SECRETO debe tener al menos 24 caracteres');
}

async function post(ruta, datos) {
  const respuesta = await fetch(new URL(ruta, apiBaseUrl), {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Pruebas-Secreto': pruebaSecret,
    },
    body: JSON.stringify(datos),
  });

  if (!respuesta.ok) {
    throw new Error(`POST ${ruta}: ${respuesta.status} ${await respuesta.text()}`);
  }

  return respuesta.json();
}

const prisma = new PrismaClient();

try {
  await post('/api/test/reiniciar', {});

  await prisma.usuario.upsert({
    where: { email: 'codueno@taller.test' },
    update: { nombre: 'David Co-dueño', rol: 'CO_DUENO', activo: true },
    create: { email: 'codueno@taller.test', nombre: 'David Co-dueño', rol: 'CO_DUENO' },
  });

  await post('/api/auth/test-login', {
    email: 'cliente.demo@taller.test',
    nombre: 'Ana Demo',
  });

  process.stdout.write([
    'Entorno de grabación manual listo.',
    'Cuentas (sin contraseña individual; iniciar sesión con cada email):',
    'Cliente: cliente.demo@taller.test (perfil sin completar)',
    'Mecánicos: mecanico@taller.test, mecanico2@taller.test',
    'Jefe: jefe@taller.test',
    'Dueño: dueno@taller.test',
    'Co-dueño: codueno@taller.test',
    `Clave de pruebas para el login: ${pruebaSecret}`,
    '',
  ].join('\n'));
} finally {
  await prisma.$disconnect();
}
