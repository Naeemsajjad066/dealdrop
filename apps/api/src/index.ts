import { validateEnv } from './env.js';
import { logger } from './middleware/logger.js';

// Validate environment before any other module loads.
// Static imports are hoisted and evaluated before statements, so app.ts
// (and its transitive imports) are dynamically imported after validation.
const env = validateEnv();

const { default: app } = await import('./app.js');

// Start server
app.listen(env.API_PORT, () => {
  logger.info(`API started on port ${env.API_PORT}`);
});

// Graceful shutdown
process.on('SIGTERM', () => {
  logger.info('SIGTERM received, shutting down gracefully');
  process.exit(0);
});
