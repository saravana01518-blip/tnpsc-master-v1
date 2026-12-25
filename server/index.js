import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express from 'express';
import cors from 'cors';
import connectDB from './config/db.js';
import { errorHandler, notFound } from './middleware/errorMiddleware.js';
import adminRoutes from './routes/adminRoutes.js';
import authRoutes from './routes/authRoutes.js';
import contentRoutes from './routes/contentRoutes.js';
import healthRoutes from './routes/healthRoutes.js';
import meRoutes from './routes/meRoutes.js';
import quizRoutes from './routes/quizRoutes.js';
import { initMemoryStore } from './utils/inMemoryStore.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const appDistPath = path.resolve(__dirname, '../app/dist');

const app = express();
const PORT = Number(process.env.PORT) || 3000;
const clientOrigin = process.env.CLIENT_URL
  ? process.env.CLIENT_URL.replace(/\/+$/, '')
  : true;

await initMemoryStore();
connectDB();

app.use(
  cors({
    origin: clientOrigin,
    credentials: true,
  })
);
app.use(express.json({ limit: '10mb' }));

app.use('/api/health', healthRoutes);
app.use('/api/auth', authRoutes);
app.use('/api', contentRoutes);
app.use('/api/quiz', quizRoutes);
app.use('/api/me', meRoutes);
app.use('/api/admin', adminRoutes);

app.use(express.static(appDistPath));
app.get(/^\/(?!api).*/, (req, res) => {
  res.sendFile(path.join(appDistPath, 'index.html'));
});

app.use(notFound);
app.use(errorHandler);

app.listen(PORT, '0.0.0.0', () => {
  console.log(`Server running on http://0.0.0.0:${PORT}`);
});
