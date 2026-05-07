import cors from 'cors';
import express from 'express';
import rateLimit from 'express-rate-limit';
import helmet from 'helmet';
import morgan from 'morgan';
import { env } from './config/env.js';
import { authRoutes } from './routes/authRoutes.js';
import { houseRoutes } from './routes/houseRoutes.js';
import { notificationRoutes } from './routes/notificationRoutes.js';
import { pointRoutes } from './routes/pointRoutes.js';
import { readingRoutes } from './routes/readingRoutes.js';
import { suggestionRoutes } from './routes/suggestionRoutes.js';
import { userRoutes } from './routes/userRoutes.js';

export function createApp() {
  const app = express();
  app.use(helmet());
  app.use(cors({ origin: env.clientOrigin, credentials: true }));
  app.use(express.json());
  app.use(morgan('dev'));
  app.use(rateLimit({ windowMs: 15 * 60 * 1000, limit: 500, standardHeaders: true, legacyHeaders: false }));

  app.get('/', (req, res) =>
    res.json({
      name: 'Black Briar Points API',
      message: 'This is the backend API. Open the frontend at http://localhost:5173.',
      health: '/health'
    })
  );
  app.get('/health', (req, res) => res.json({ status: 'ok' }));
  app.use('/api/auth', authRoutes);
  app.use('/api/houses', houseRoutes);
  app.use('/api/points', pointRoutes);
  app.use('/api/suggestions', suggestionRoutes);
  app.use('/api/reading', readingRoutes);
  app.use('/api/users', userRoutes);
  app.use('/api/notifications', notificationRoutes);

  app.use((req, res) => res.status(404).json({ message: 'Not found.' }));
  app.use((error, req, res, next) => {
    const status = error.statusCode || (error.name === 'ValidationError' || error.name === 'CastError' ? 400 : error.code === 11000 ? 409 : 500);
    if (status >= 500) console.error(error);
    const transactionMessage = 'Transaction numbers are only allowed on a replica set member or mongos';
    const message =
      status >= 500 || String(error.message || '').includes(transactionMessage)
        ? 'Something went wrong while saving. Please try again.'
        : error.message || 'Unexpected server error.';
    res.status(status).json({ message });
  });

  return app;
}
