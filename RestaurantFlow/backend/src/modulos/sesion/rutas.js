// Rutas del módulo sesion, montadas en /api/auth (API_CONTRATO.md E-01, E-02).
const express = require('express');
const { validar } = require('../../middlewares/validacion');
const { autenticar } = require('../../middlewares/autenticacion');
const { permitirRoles, TODOS_LOS_ROLES } = require('../../middlewares/autorizacion');
const { esquemaLogin } = require('./esquemas');
const servicio = require('./servicio');

const rutas = express.Router();

// E-01 · POST /auth/login · Público
rutas.post('/login', validar({ cuerpo: esquemaLogin }), async (req, res) => {
  const respuesta = await servicio.iniciarSesion(req.validado.cuerpo);
  res.status(200).json(respuesta);
});

// E-02 · POST /auth/logout · Todos los roles
rutas.post('/logout', autenticar, permitirRoles(...TODOS_LOS_ROLES), async (req, res) => {
  await servicio.cerrarSesion(req.usuario);
  res.status(200).json({ mensaje: 'Sesión cerrada' });
});

module.exports = rutas;
