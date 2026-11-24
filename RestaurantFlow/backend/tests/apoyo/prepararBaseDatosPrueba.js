// Jest globalSetup: antes de cada `npm test` recarga proyecto_db_test con schema.sql y seed.sql.
// schema.sql elimina y vuelve a crear las tablas, así que antes de cargar nada se comprueba
// que la conexión apunta a la base de pruebas y no a la de desarrollo.
const fs = require('node:fs/promises');
const path = require('node:path');
const { Client } = require('pg');

const CARPETA_DATABASE = path.join(__dirname, '..', '..', '..', 'database');

function detener(motivo) {
  throw new Error(`Protección de proyecto_db_test: ${motivo} No se cargó nada.`);
}

module.exports = async function prepararBaseDatosPrueba() {
  if (process.env.NODE_ENV !== 'test') {
    detener('las pruebas deben ejecutarse con NODE_ENV=test (npm test lo define).');
  }

  // config.js carga backend/.env y, con NODE_ENV=test, entrega DATABASE_URL_TEST.
  const config = require('../../src/config');
  const urlPrueba = config.urlBaseDatos;

  let nombreBase;
  try {
    nombreBase = decodeURIComponent(new URL(urlPrueba).pathname.replace(/^\//, ''));
  } catch {
    detener('DATABASE_URL_TEST no tiene un formato de URL válido.');
  }

  // Protección 1: el nombre de la base debe terminar en _test.
  if (!nombreBase.endsWith('_test')) {
    detener('el nombre de la base de DATABASE_URL_TEST debe terminar en _test.');
  }

  // Protección 2: DATABASE_URL_TEST no puede ser igual a DATABASE_URL.
  const urlDesarrollo = process.env.DATABASE_URL?.trim();
  if (urlDesarrollo && urlDesarrollo === urlPrueba) {
    detener('DATABASE_URL_TEST es igual a DATABASE_URL.');
  }

  const cliente = new Client({ connectionString: urlPrueba });
  await cliente.connect();
  try {
    for (const archivo of ['schema.sql', 'seed.sql']) {
      const sql = await fs.readFile(path.join(CARPETA_DATABASE, archivo), 'utf8');
      await cliente.query(sql.replace(/^﻿/, ''));
    }
  } finally {
    await cliente.end();
  }
};
