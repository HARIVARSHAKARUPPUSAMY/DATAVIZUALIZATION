import express from 'express';
import fs from 'fs';
import path from 'path';
import { createServer as createViteServer } from 'vite';

const PORT = 3000;
const MAX_UPLOAD_BYTES = 25 * 1024 * 1024; // 25 MB limit

interface SessionDatasetRecord {
  name: string;
  csvText: string;
  sizeBytes: number;
  updatedAt: number;
}

const sessionStore = new Map<string, SessionDatasetRecord>();

function cleanupExpiredSessions() {
  const cutoff = Date.now() - 2 * 60 * 60 * 1000; // 2 hours TTL
  for (const [key, val] of sessionStore.entries()) {
    if (val.updatedAt < cutoff) {
      sessionStore.delete(key);
    }
  }
}

async function startServer() {
  const app = express();

  app.use(express.json({ limit: '26mb' }));

  // Health endpoint
  app.get('/api/health', (_req, res) => {
    res.json({ status: 'ok', service: 'insightforge' });
  });

  // Serve built-in demonstration datasets
  app.get('/api/datasets/demo/:id', (req, res) => {
    const id = req.params.id;
    let filename = '';
    if (id === 'online-retail') {
      filename = 'online_retail.csv';
    } else if (id === 'tips') {
      filename = 'tips.csv';
    } else {
      return res.status(404).json({ error: 'Unknown demonstration dataset.' });
    }

    const filePath = path.resolve(process.cwd(), 'datasets', filename);
    if (!fs.existsSync(filePath)) {
      return res.status(404).json({ error: 'Demonstration dataset file not found on server.' });
    }

    const stat = fs.statSync(filePath);
    const csvText = fs.readFileSync(filePath, 'utf-8');
    return res.json({
      id,
      name: filename,
      sizeBytes: stat.size,
      csvText,
    });
  });

  // Session-based temporary storage for uploaded/cleaned CSVs
  app.post('/api/session/dataset', (req, res) => {
    cleanupExpiredSessions();
    const { sessionId, name, csvText } = req.body ?? {};
    if (typeof sessionId !== 'string' || sessionId.length < 8 || sessionId.length > 128) {
      return res.status(400).json({ error: 'Invalid session identifier.' });
    }
    if (typeof name !== 'string' || !name.toLowerCase().endsWith('.csv')) {
      return res.status(400).json({ error: 'Only CSV filenames (.csv) are permitted.' });
    }
    if (typeof csvText !== 'string' || csvText.trim().length === 0) {
      return res.status(400).json({ error: 'Uploaded CSV content is empty.' });
    }
    const sizeBytes = Buffer.byteLength(csvText, 'utf-8');
    if (sizeBytes > MAX_UPLOAD_BYTES) {
      return res.status(413).json({ error: 'Dataset exceeds the 25 MB upload limit.' });
    }

    // Keep bounded session store size
    if (sessionStore.size > 50) {
      const oldestKey = sessionStore.keys().next().value;
      if (oldestKey) sessionStore.delete(oldestKey);
    }

    sessionStore.set(sessionId, {
      name: path.basename(name),
      csvText,
      sizeBytes,
      updatedAt: Date.now(),
    });

    return res.json({ ok: true, name: path.basename(name), sizeBytes });
  });

  app.get('/api/session/dataset/:sessionId', (req, res) => {
    const rec = sessionStore.get(req.params.sessionId);
    if (!rec) {
      return res.status(404).json({ error: 'No active session dataset.' });
    }
    return res.json(rec);
  });

  app.delete('/api/session/dataset/:sessionId', (req, res) => {
    sessionStore.delete(req.params.sessionId);
    return res.json({ ok: true });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  } else {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`InsightForge server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start InsightForge server:', err);
  process.exit(1);
});
