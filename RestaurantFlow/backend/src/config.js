// Lee y valida las variables de entorno de backend/.env.
// Los mensajes de error nombran la variable, nunca su valor (regla de seguridad 17).
const path = require('node:path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '..', '.env'), quiet: true });

// Jest define NODE_ENV=test al ejecutar las pruebas.
const esPrueba = process.env.NODE_ENV === 'test';

function leerObligatoria(nombre) {
  const valor = process.env[nombre];
  if (valor === undefined || valor.trim() === '') {
    throw new Error(`Falta la variable de entorno ${nombre} en backend/.env (ver backend/.env.example).`);
  }
  return valor.trim();
}

function cargarConfig() {
  const puerto = Number(leerObligatoria('PORT'));
  if (!Number.isInteger(puerto) || puerto < 1 || puerto > 65535) {
    throw new Error('La variable PORT debe ser un número de puerto válido (1 a 65535).');
  }

  const origenCors = leerObligatoria('CORS_ORIGIN');
  if (origenCors === '*') {
    throw new Error('La variable CORS_ORIGIN no puede ser "*": debe indicar el origen exacto del frontend (regla de seguridad 20).');
  }

  // En las pruebas se usa siempre proyecto_db_test; en desarrollo, proyecto_db.
  const urlBaseDatos = esPrueba ? leerObligatoria('DATABASE_URL_TEST') : leerObligatoria('DATABASE_URL');

  const jwtSecreto = leerObligatoria('JWT_SECRET');
  if (jwtSecreto.length < 32) {
    throw new Error('La variable JWT_SECRET debe tener al menos 32 caracteres (valor largo y aleatorio).');
  }

  // Tope absoluto del token (por ejemplo, 12h). La inactividad de 30 min la controla el servidor.
  const jwtExpiracion = leerObligatoria('JWT_EXPIRES_IN');
  if (!/^\d+[smhd]$/.test(jwtExpiracion)) {
    throw new Error('La variable JWT_EXPIRES_IN debe ser un número seguido de s, m, h o d (por ejemplo, 12h).');
  }

  return Object.freeze({ esPrueba, puerto, origenCors, urlBaseDatos, jwtSecreto, jwtExpiracion });
}

module.exports = cargarConfig();
