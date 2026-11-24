// Rutas del módulo pedidos, montadas en /api (API_CONTRATO.md §4.4).
// Primer corte sin PIN: E-10, E-11, E-12, E-13, E-14, E-15 y E-18.
// Pendientes: E-16 y E-17 (PIN y anulación de líneas), E-19 (traslado) y E-20 (anulación del pedido).
const express = require('express');
const { autenticar } = require('../../middlewares/autenticacion');
const { permitirRoles } = require('../../middlewares/autorizacion');
const { validar } = require('../../middlewares/validacion');
const esquemas = require('./esquemas');
const servicio = require('./servicio');

const rutas = express.Router();

const ADM_MES = ['administrador', 'mesero'];
const ADM_CAJ_MES = ['administrador', 'cajero', 'mesero'];

// E-10 · GET /productos?categoria=&activo= · Adm, Mes · RF-01
rutas.get(
  '/productos',
  autenticar,
  permitirRoles(...ADM_MES),
  validar({ consulta: esquemas.esquemaConsultaProductos }),
  async (req, res) => {
    res.json(await servicio.listarProductos(req.validado.consulta));
  },
);

// E-11 · GET /pedidos?estado=&mesa_id= · Adm, Caj, Mes (propios) · RF-02
rutas.get(
  '/pedidos',
  autenticar,
  permitirRoles(...ADM_CAJ_MES),
  validar({ consulta: esquemas.esquemaConsultaPedidos }),
  async (req, res) => {
    res.json(await servicio.listarPedidos(req.usuario, req.validado.consulta));
  },
);

// E-12 · GET /pedidos/{id} · Adm, Caj, Mes (propios) · RF-02
rutas.get(
  '/pedidos/:id',
  autenticar,
  permitirRoles(...ADM_CAJ_MES),
  validar({ parametros: esquemas.esquemaParametroId }),
  async (req, res) => {
    res.json(await servicio.obtenerPedido(req.usuario, req.validado.parametros.id));
  },
);

// E-13 · POST /pedidos · Adm, Mes · RF-01, D-03
rutas.post(
  '/pedidos',
  autenticar,
  permitirRoles(...ADM_MES),
  validar({ cuerpo: esquemas.esquemaCrearPedido }),
  async (req, res) => {
    res.status(201).json(await servicio.crearPedido(req.usuario, req.validado.cuerpo));
  },
);

// E-14 · POST /pedidos/{id}/detalles · Adm, Mes (propios) · RF-03, D-19
rutas.post(
  '/pedidos/:id/detalles',
  autenticar,
  permitirRoles(...ADM_MES),
  validar({ parametros: esquemas.esquemaParametroId, cuerpo: esquemas.esquemaLinea }),
  async (req, res) => {
    const { parametros, cuerpo } = req.validado;
    res.status(201).json(await servicio.agregarDetalle(req.usuario, parametros.id, cuerpo));
  },
);

// E-15 · PATCH /detalles-pedido/{id} (cantidad y observación, línea registrado) · Adm, Mes (propios) · RF-03
// Nota: E-22 y E-23 (módulo preparacion) usarán esta misma ruta con "estado"; habrá que despachar según el cuerpo.
rutas.patch(
  '/detalles-pedido/:id',
  autenticar,
  permitirRoles(...ADM_MES),
  validar({ parametros: esquemas.esquemaParametroId, cuerpo: esquemas.esquemaModificarLinea }),
  async (req, res) => {
    const { parametros, cuerpo } = req.validado;
    const cambios = { cantidad: cuerpo.cantidad, observacion: cuerpo.observacion };
    res.json(await servicio.modificarDetalle(req.usuario, parametros.id, cambios));
  },
);

// E-18 · POST /pedidos/{id}/envios-cocina · Adm, Mes (propios) · RF-08
rutas.post(
  '/pedidos/:id/envios-cocina',
  autenticar,
  permitirRoles(...ADM_MES),
  validar({ parametros: esquemas.esquemaParametroId }),
  async (req, res) => {
    res.status(201).json(await servicio.enviarACocina(req.usuario, req.validado.parametros.id));
  },
);

module.exports = rutas;
