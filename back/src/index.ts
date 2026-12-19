import 'dotenv/config';
import path from 'path';
import express from 'express';
import cors from 'cors';
import { requireAuth, AuthRequest } from './middleware/auth';
import profileRouter from './routes/profile';
import readingsRouter from './routes/readings';
import reflectionsRouter from './routes/reflections';
import historyRouter from './routes/history';
import accountRouter from './routes/account';
import { checkDbOnStartup } from './lib/db';
import { logError } from './lib/log';

const app = express();
app.disable('x-powered-by');
const PORT = process.env.PORT ?? 3001;
const CORS_ORIGIN = process.env.CORS_ORIGIN ?? 'http://localhost:5173';

app.use(cors({ origin: CORS_ORIGIN }));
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
app.use('/api/account', accountRouter);

// 등록되지 않은 /api/* 경로 — HTML 대신 JSON 404
app.use('/api', (_req, res) => {
  res.status(404).json({ error: '요청한 API를 찾을 수 없습니다' });
});

// eslint-disable-next-line @typescript-eslint/no-unused-vars
app.use((err: { status?: number; message?: string }, req: express.Request, res: express.Response, _next: express.NextFunction) => {
  logError(`${req.method} ${req.path} (error handler)`, err);
  res.status(err.status ?? 500).json({ error: '요청을 처리할 수 없습니다' });
});

// 프론트 빌드 결과 정적 파일 서빙 (배포용)
const distPath = path.join(__dirname, '..', '..', 'front', 'dist');
app.use(express.static(distPath));

// SPA 새로고침 — 화면 경로(/today, /history 등)만 index.html로.
// 없는 정적 파일(/assets/… 또는 확장자가 있는 요청)은 HTML 대신 404.
app.get('*', (req, res) => {
  if (req.path.startsWith('/assets/') || path.extname(req.path) !== '') {
    res.status(404).type('text/plain').send('Not Found');
    return;
  }
  res.sendFile(path.join(distPath, 'index.html'));
});

app.listen(Number(PORT), '0.0.0.0', () => {
  console.log(`back server running on port ${PORT}`);
  void checkDbOnStartup();
});
