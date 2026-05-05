import dotenv from 'dotenv';

dotenv.config();

export const env = {
  port: process.env.PORT || 4001,
  mongoUri: process.env.MONGODB_URI || 'mongodb://127.0.0.1:27017/black_briar_points',
  jwtSecret: process.env.JWT_SECRET || 'dev-only-secret-change-me',
  clientOrigin: process.env.CLIENT_ORIGIN || 'http://localhost:5173'
};
