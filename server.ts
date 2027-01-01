import 'dotenv/config';
import express, { Request, Response } from 'express';
import path from 'path';
import fs from 'fs';
import crypto from 'crypto';
import { fileURLToPath } from 'url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const IS_PROD = process.env.NODE_ENV === 'production';

// Dedicated module-scope v1beta client for Gemini 3.8 TTS
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: 'v1beta',
  httpOptions: {
    headers: {
      'User-Agent': 'aistudio-build',
    },
  },
});

// Persistent disk + bounded memory cache so generated announcements survive restarts & save API quota
const TTS_CACHE_DIR = path.resolve(__dirname, '.tts-cache');
const MAX_CACHE_ENTRIES = 160;
const ttsCache = new Map<string, Buffer>();
const inFlight = new Map<string, Promise<Buffer>>();

// Circuit-breaker state when Gemini Free Tier daily/minute quota (429) is exhausted
let rateLimitedUntilMs = 0;
let lastRateLimitMessage = '';
let lastRateLimitWarnAt = 0;

try {
  fs.mkdirSync(TTS_CACHE_DIR, { recursive: true });
} catch {
  // Ignore if filesystem is read-only; in-memory cache still applies
}

function normalizeText(text: string): string {
  return text.trim().replace(/\s+/g, ' ');
}

function getCacheKey(text: string, style: string): string {
  return crypto.createHash('sha256').update(`${style}::${text}`).digest('hex');
}

function getCacheFilePath(key: string): string {
  return path.join(TTS_CACHE_DIR, `${key}.wav`);
}

function rememberAudio(key: string, buf: Buffer): void {
  if (ttsCache.has(key)) ttsCache.delete(key);
  ttsCache.set(key, buf);
  if (ttsCache.size > MAX_CACHE_ENTRIES) {
    const oldestKey = ttsCache.keys().next().value;
    if (oldestKey) ttsCache.delete(oldestKey);
  }
}

function readCachedAudio(key: string): Buffer | null {
  const mem = ttsCache.get(key);
  if (mem) {
    rememberAudio(key, mem);
    return mem;
  }
  const filePath = getCacheFilePath(key);
  try {
    if (fs.existsSync(filePath)) {
      const diskBuf = fs.readFileSync(filePath);
      if (diskBuf.length > 44) {
        rememberAudio(key, diskBuf);
        return diskBuf;
      }
    }
  } catch {
    // Ignore disk read error
  }
  return null;
}

function writeCachedAudio(key: string, buf: Buffer): void {
  rememberAudio(key, buf);
  const filePath = getCacheFilePath(key);
  try {
    fs.writeFileSync(filePath, buf);
  } catch {
    // Ignore disk write error (read-only fs)
  }
}

function parseRetryAfterSeconds(message: string): number {
  const match = message.match(/retry in\s+(?:(\d+)h)?(?:(\d+)m)?(?:(\d+(?:\.\d+)?)s)?/i);
  if (match && (match[1] || match[2] || match[3])) {
    const h = Number(match[1] || 0);
    const m = Number(match[2] || 0);
    const s = Number(match[3] || 0);
    const total = Math.ceil(h * 3600 + m * 60 + s);
    if (total > 0) return Math.min(total, 24 * 3600);
  }
  // Safe default cooldown when a 429 doesn't include a duration
  return 600;
}

function isRateLimitError(err: unknown): boolean {
  if (typeof err === 'object' && err !== null) {
    const status = (err as { status?: unknown }).status;
    if (status === 429) return true;
    const code = (err as { code?: unknown }).code;
    if (code === 429 || code === 'RESOURCE_EXHAUSTED') return true;
  }
  const msg = err instanceof Error ? err.message : String(err ?? '');
  return /\b429\b|rate limit|resource_exhausted|quota/i.test(msg);
}

class TtsQuotaError extends Error {
  public readonly retryAfterSeconds: number;
  constructor(message: string, retryAfterSeconds: number) {
    super(message);
    this.name = 'TtsQuotaError';
    this.retryAfterSeconds = retryAfterSeconds;
  }
}

async function synthesizeIndonesianFemaleVoice(text: string, style: string): Promise<Buffer> {
  const key = getCacheKey(text, style);
  const cached = readCachedAudio(key);
  if (cached) return cached;

  // Respect upstream 429 cooldown instead of repeatedly hammering Gemini API
  const now = Date.now();
  if (rateLimitedUntilMs > now) {
    const retrySec = Math.max(1, Math.ceil((rateLimitedUntilMs - now) / 1000));
    throw new TtsQuotaError(
      lastRateLimitMessage ||
        'Batas kuota harian suara pengumuman (Free Tier: 10 permintaan/hari) sedang tercapai. Tingkatkan paket API key di Settings > Secrets untuk kuota lebih besar.',
      retrySec,
    );
  }

  const pending = inFlight.get(key);
  if (pending) return pending;

  const task = (async () => {
    const interaction = await audioAi.interactions.create({
      model: 'gemini-3.8-flash-lite-tts',
      input: [
        {
          type: 'text',
          text,
          annotations: [
            {
              type: 'speech_metadata',
              style,
            },
          ],
        },
      ],
      response_format: { type: 'audio' },
      generation_config: {
        speech_config: [
          {
            language: 'id-ID',
            voice: 'Kore',
          },
        ],
      },
      store: false,
    });

    const audio = interaction.output_audio;
    if (!audio?.data) {
      throw new Error('Respons TTS tidak menyertakan data audio.');
    }
    const wavBuffer = Buffer.from(audio.data, 'base64');
    writeCachedAudio(key, wavBuffer);
    return wavBuffer;
  })();

  inFlight.set(key, task);
  try {
    return await task;
  } catch (err: unknown) {
    if (isRateLimitError(err)) {
      const rawMsg = err instanceof Error ? err.message : String(err ?? '');
      const retrySec = parseRetryAfterSeconds(rawMsg);
      rateLimitedUntilMs = Date.now() + retrySec * 1000;
      const hours = Math.floor(retrySec / 3600);
      const mins = Math.ceil((retrySec % 3600) / 60);
      const waitLabel = hours > 0 ? `${hours} jam ${mins} menit` : `${Math.max(1, mins)} menit`;
      lastRateLimitMessage = `Kuota suara pengumuman Free Tier tercapai (coba lagi dalam ±${waitLabel}, atau pilih API key berbayar di Settings > Secrets).`;
      if (Date.now() - lastRateLimitWarnAt > 60_000) {
        lastRateLimitWarnAt = Date.now();
        console.warn(`[TTS Rate Limit] Cooldown aktif ${retrySec}s: ${rawMsg}`);
      }
      throw new TtsQuotaError(lastRateLimitMessage, retrySec);
    }
    throw err;
  } finally {
    inFlight.delete(key);
  }
}

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json({ limit: '64kb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true });
  });

  app.post('/api/tts', async (req: Request, res: Response) => {
    const rawText = typeof req.body?.text === 'string' ? normalizeText(req.body.text) : '';
    if (!rawText) {
      res.status(400).json({ error: 'Teks pengumuman wajib diisi.' });
      return;
    }
    if (rawText.length > 480) {
      res.status(400).json({ error: 'Teks pengumuman terlalu panjang (maksimal 480 karakter).' });
      return;
    }
    if (!process.env.GEMINI_API_KEY) {
      res.status(503).json({ error: 'GEMINI_API_KEY belum tersedia di server.' });
      return;
    }

    const rawStyle = typeof req.body?.style === 'string' ? normalizeText(req.body.style) : '';
    const style =
      rawStyle.slice(0, 180) ||
      'Warm, natural, articulate Indonesian female LRT train station announcer voice, calm clear cadence, polite and professional, human breathing, not robotic';

    try {
      const wavBuffer = await synthesizeIndonesianFemaleVoice(rawText, style);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Cache-Control', 'private, max-age=86400');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.send(wavBuffer);
    } catch (err: unknown) {
      if (err instanceof TtsQuotaError) {
        res.setHeader('Retry-After', String(err.retryAfterSeconds));
        res.status(429).json({
          error: err.message,
          code: 'RATE_LIMITED',
          retryAfterSeconds: err.retryAfterSeconds,
        });
        return;
      }
      const message = err instanceof Error ? err.message : 'Gagal menghasilkan audio pengumuman.';
      const status =
        typeof err === 'object' && err !== null && 'status' in err && typeof (err as { status?: unknown }).status === 'number'
          ? (err as { status: number }).status
          : 502;
      console.error('[TTS Error]', message);
      res.status(status >= 400 && status < 600 ? status : 502).json({ error: message });
    }
  });

  if (!IS_PROD) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    if (fs.existsSync(distDir)) {
      app.use(express.static(distDir));
      app.get('*', (_req: Request, res: Response) => {
        res.sendFile(path.join(distDir, 'index.html'));
      });
    }
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`LRT Simulator server listening on http://0.0.0.0:${PORT}`);
  });
}

void startServer();
