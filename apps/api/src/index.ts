import { validateEnv } from './env.js';
import { logger } from './middleware/index.js';
import app from './app.js';

// Validate environment variables at startup
const env = validateEnv();

// Start server
app.listen(env.API_PORT, () => {
  logger.info(`API started on port ${env.API_PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});

