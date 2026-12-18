import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import { requireAuth, AuthRequest } from './middleware/auth';
import profileRouter from './routes/profile';
import readingsRouter from './routes/readings';
import reflectionsRouter from './routes/reflections';
import historyRouter from './routes/history';

const app = express();
const PORT = process.env.PORT ?? 3001;

app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.get('/health', (_req, res) => {
  res.json({ status: 'ok' });
});

// 인증이 필요한 API 라우트 — 모든 /api/* 요청에 requireAuth 적용
app.use('/api', requireAuth);

app.get('/api/ping', (req: AuthRequest, res) => {
  res.json({ userId: req.userId });
});

app.use('/api/profile', profileRouter);
app.use('/api/readings', readingsRouter);
app.use('/api/reflections', reflectionsRouter);
app.use('/api/history', historyRouter);

// 등록되지 않은 /api/* 경로 — HTML 대신 JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: '요청한 API를 찾을 수 없습니다' });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: { status?: number; message?: string }, _req: express.Request, res: express.Response, _next: express.NextFunction) => {
  res.status(err.status ?? 500).json({ error: '요청을 처리할 수 없습니다' });
});

app.listen(PORT, () => {
  console.log(`back server running on http://localhost:${PORT}`);
});
