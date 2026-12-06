import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import { env } from './config/env';
import { apiRateLimiter } from './middleware/rateLimiter';
import { errorHandler } from './middleware/errorHandler';
import authRoutes from './routes/authRoutes';
import adminRoutes from './routes/adminRoutes';
import academicRoutes from './routes/academicRoutes';
import applicationRoutes from './routes/applicationRoutes';
import studentRoutes from './routes/studentRoutes';
import registrationRoutes from './routes/registrationRoutes';
import financeRoutes from './routes/financeRoutes';
import documentRoutes from './routes/documentRoutes';
import notificationRoutes from './routes/notificationRoutes';
import reportRoutes from './routes/reportRoutes';

export function createApp() {
  const app = express();

  app.use(
    helmet({
      crossOriginResourcePolicy: { policy: 'cross-origin' }
    })
  );
  app.use(
    cors({
      origin: env.frontendUrl,
      credentials: true
    })
  );
  app.use(cookieParser());
  app.use(express.json({ limit: '2mb' }));
  app.use(express.urlencoded({ extended: true }));

  if (env.nodeEnv !== 'test') {
    app.use(morgan('dev'));
  }

  app.get('/api/v1/health', (_req, res) => {
    res.json({
      success: true,
      service: 'SSRMS API',
      timestamp: new Date().toISOString()
    });
  });

  app.use('/api/v1', apiRateLimiter);
  app.use('/api/v1/auth', authRoutes);
  app.use('/api/v1/admin', adminRoutes);
  app.use('/api/v1/academic', academicRoutes);
  app.use('/api/v1/applications', applicationRoutes);
  app.use('/api/v1/students', studentRoutes);
  app.use('/api/v1/registrations', registrationRoutes);
  app.use('/api/v1/finance', financeRoutes);
  app.use('/api/v1/documents', documentRoutes);
  app.use('/api/v1/notifications', notificationRoutes);
  app.use('/api/v1/reports', reportRoutes);

  app.use((_req, res) => {
    res.status(404).json({
      success: false,
      error: { code: 'ROUTE_NOT_FOUND', message: 'API endpoint not found' }
    });
  });

  app.use(errorHandler);
  return app;
}
