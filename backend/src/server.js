require('dotenv').config();

const app = require('./app');

const PORT = Number(process.env.PORT) || 5001;

const server = app.listen(PORT, () => {
  console.log(`Elora backend server running on http://localhost:${PORT} (${process.env.NODE_ENV || 'development'})`);
});

// Gracefully close HTTP server on termination signals
function shutdown(signal) {
  console.log(`\n${signal} received. Shutting down Elora backend server...`);
  server.close(() => {
    console.log('HTTP server closed.');
    process.exit(0);
  });
}

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));
