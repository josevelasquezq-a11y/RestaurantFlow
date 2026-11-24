// Punto de entrada: carga la configuración y levanta el servidor HTTP.
let app;
let config;
try {
  config = require('./config');
  app = require('./app');
} catch (error) {
  // Error de configuración (por ejemplo, falta una variable en backend/.env).
  console.error(`No se pudo iniciar el backend: ${error.message}`);
  process.exit(1);
}

app.listen(config.puerto, () => {
  console.log(`Backend de RestaurantFlow escuchando en http://localhost:${config.puerto}/api`);
});
