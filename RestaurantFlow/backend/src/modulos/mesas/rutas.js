// Rutas del módulo mesas, montadas en /api/mesas (API_CONTRATO.md §4.3).
const express = require('express');
const { autenticar } = require('../../middlewares/autenticacion');
const { permitirRoles } = require('../../middlewares/autorizacion');
const { validar } = require('../../middlewares/validacion');
const { esquemaConsultaMesas } = require('./esquemas');
const servicio = require('./servicio');

const rutas = express.Router();

// E-07 · GET /mesas?estado= · Adm, Mes · RF-04
rutas.get(
  '/',
  autenticar,
  permitirRoles('administrador', 'mesero'),
  validar({ consulta: esquemaConsultaMesas }),
  async (req, res) => {
    res.json(await servicio.listarMesas(req.validado.consulta));
  },
);

module.exports = rutas;
