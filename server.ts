import 'dotenv/config';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import express, { type Request, type Response } from 'express';
import { GoogleGenAI } from '@google/genai';
import {
  getMasterOutline,
  retrieveBookContext,
  type KnowledgeScope,
} from './server/bookKnowledge.ts';
import {
  buildRockIdentifierSystemInstruction,
  buildSpatialGeologyContext,
  parseImageDataUrl,
  ROCK_ANALYSIS_JSON_SCHEMA,
  sanitizeRockAnalysis,
  type ParsedImage,
  type RockAnalysisMode,
} from './server/rockIdentifier.ts';
import {
  buildDiagnosisSystemInstruction,
  buildDiagnosisTranscript,
  DIAGNOSIS_JSON_SCHEMA,
  sanitizeDiagnosisResult,
  type DiagnosisMessageInput,
  type DiagnosisSubject,
} from './server/diagnosisLab.ts';
import {
  deleteLibrarySource,
  exportLibraryDbBuffer,
  getLibraryStatus,
  indexBuiltInLibrary,
  indexUploadedFileBuffer,
  readLibraryPage,
  searchLibraryBooks,
} from './server/scientificMemory.ts';
import type { Locale } from './src/i18n/translations.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT || 3000);
const isProduction = process.env.NODE_ENV === 'production';

const VALID_SCOPES = new Set<KnowledgeScope>([
  'all',
  'ch1',
  'ch2',
  'ch3',
  'ch4',
  'ch5',
  'ch6',
  'ch7',
  'ch8',
  'ch9',
  'ch10',
  'glossary',
  'references',
  'app',
]);

interface ChatMessageInput {
  role: 'user' | 'assistant';
  text: string;
  hasImage?: boolean;
}

interface ChatRequestBody {
  messages?: unknown;
  locale?: unknown;
  scope?: unknown;
  fieldSummary?: unknown;
  imageDataUrl?: unknown;
}

// Lightweight per-IP sliding-window rate limiters
const RATE_WINDOW_MS = 60_000;
const RATE_MAX_REQUESTS = 30;
const VISION_MAX_REQUESTS = 15;
const rateBuckets = new Map<string, number[]>();
const visionBuckets = new Map<string, number[]>();

function checkBucket(buckets: Map<string, number[]>, ip: string, maxRequests: number): boolean {
  const now = Date.now();
  const timestamps = (buckets.get(ip) ?? []).filter((ts) => now - ts < RATE_WINDOW_MS);
  if (timestamps.length >= maxRequests) {
    buckets.set(ip, timestamps);
    return true;
  }
  timestamps.push(now);
  buckets.set(ip, timestamps);
  if (buckets.size > 500) {
    for (const [key, list] of buckets.entries()) {
      const fresh = list.filter((ts) => now - ts < RATE_WINDOW_MS);
      if (fresh.length === 0) buckets.delete(key);
      else buckets.set(key, fresh);
    }
  }
  return false;
}

function isRateLimited(ip: string): boolean {
  return checkBucket(rateBuckets, ip, RATE_MAX_REQUESTS);
}

function isVisionRateLimited(ip: string): boolean {
  return checkBucket(visionBuckets, ip, VISION_MAX_REQUESTS);
}

function validateMessages(raw: unknown): ChatMessageInput[] | null {
  if (!Array.isArray(raw) || raw.length === 0 || raw.length > 20) return null;
  const cleaned: ChatMessageInput[] = [];
  for (const item of raw) {
    if (!item || typeof item !== 'object') return null;
    const role = (item as { role?: unknown }).role;
    const text = (item as { text?: unknown }).text;
    const hasImage = Boolean((item as { hasImage?: unknown }).hasImage);
    if ((role !== 'user' && role !== 'assistant') || typeof text !== 'string') return null;
    const trimmed = text.trim();
    if (!trimmed || trimmed.length > 2000) return null;
    cleaned.push({ role, text: trimmed, hasImage });
  }
  if (cleaned[cleaned.length - 1].role !== 'user') return null;
  return cleaned;
}

function extractHttpStatus(err: unknown): number {
  if (err && typeof err === 'object') {
    const rec = err as { status?: unknown; statusCode?: unknown; code?: unknown };
    const candidate = rec.status ?? rec.statusCode ?? rec.code;
    if (typeof candidate === 'number' && candidate >= 400 && candidate < 600) {
      return candidate;
    }
  }
  return 500;
}

function extractErrorMessage(err: unknown): string {
  if (err instanceof Error && err.message) {
    return err.message.slice(0, 300);
  }
  return 'Upstream AI service error.';
}

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY?.trim();
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function buildSystemInstruction(params: {
  locale: Locale;
  scope: KnowledgeScope;
  contextText: string;
  outline: string;
  selectedIds: string[];
  poiCount: number;
  trackCount: number;
  hasImage: boolean;
}): string {
  const { locale, scope, contextText, outline, selectedIds, poiCount, trackCount, hasImage } = params;
  const isFa = locale === 'fa';
  const scopeNote =
    scope === 'all'
      ? isFa
        ? 'دانشجو در حال پرسش از کل کتاب جامع ۱۰ فصلی و ابزارهای برنامه است.'
        : 'The student is asking across the entire 10-chapter textbook and app guide.'
      : isFa
        ? `دانشجو روی بخش مشخص (${scope}) تمرکز کرده است. ابتدا بر اساس این بخش پاسخ بده و در صورت نیاز به سایر فصول ارجاع بده.`
        : `The student pinned the scope to (${scope}). Prioritize this section and cross-reference other chapters when helpful.`;

  const citationsHint = isFa
    ? 'هرگاه اطلاعاتی از یک فصل می‌آوری، نام فصل را به شکل کوتاه مانند [فصل ۱۰] یا [فصل ۹] یا [واژه‌نامه] ذکر کن تا دانشجو بتواند مستقیم به آن فصل برود.'
    : 'Whenever citing material from a chapter, include short chapter tags like [Ch. 10], [Ch. 9], or [Glossary] so the student can jump directly to that chapter.';

  const visionHint = hasImage
    ? isFa
      ? [
          'راهنمای تحلیل تصویر پیوست‌شده:',
          '- دانشجو یک تصویر برای تشخیص فرستاده است. ابتدا بررسی کن آیا تصویر واقعاً زمین‌شناسی (سنگ، کانی، رخنمون، رگه، فسیل، خاک یا نقشه/ساختار) است یا خیر. اگر غیرزمین‌شناسی یا خیلی تار بود، صادقانه و محترمانه اعلام کن و از کاربر بخواه تصویر واضح‌تری بفرستد.',
          '- اگر زمین‌شناسی است، به‌صورت ساختارمند و دقیق گزارش بده: **نام احتمالی سنگ / کانی / ساختار** (همراه با میزان اطمینان و گزینه‌های رقیب)، **ویژگی‌های ظاهری و بافت مشاهده‌شده** (رنگ، دانه، جلا، ورقه‌ورقه‌شدن، شکست یا رگه‌ها)، **آزمایش‌های سریع صحرایی برای تایید** (مثلاً HCl، سختی موس، اثر خط، مغناطیس یا ذره‌بین)، **ارتباط احتمالی با واحدها و کانسارهای بدخشان در کتاب** (فقط با تکیه بر متن کتاب، بدون جعل مختصات یا عیار) و **سوال کوتاه بعدی** در صورت نیاز به اطلاعات تکمیلی.',
        ].join('\n')
      : [
          'Attached image analysis instructions:',
          '- The student attached an image for identification. First verify whether it actually shows a geological subject (rock, mineral, outcrop, vein, fossil, sediment, or map/structure). If non-geological or too blurry, state that honestly and politely and ask for a clearer geological photo.',
          '- If geological, respond concisely with: **Likely rock / mineral / structure ID** (with confidence and top alternative), **Observed texture & diagnostic features** (color, grain size, luster, foliation, fractures, veins), **Quick field verification tests** (e.g., HCl, Mohs hardness, streak, magnet, hand lens), **Possible Badakhshan unit/deposit analog** (strictly grounded in the book context; never invent coordinates or grades), and a **short follow-up question** if key details cannot be determined from the photo alone.',
        ].join('\n')
    : '';

  if (isFa) {
    return [
      'تو «دستیار هوش مصنوعی کتاب بدخشان ژئوفیلد» هستی — یک استاد و راهنمای دقیق زمین‌شناسی که به تمام ۱۰ فصل کتاب جامع دانشگاهی ۴ ساله بدخشان، واژه‌نامه، منابع علمی، ۳۰ سوال چهارگزینه‌ای و تشریحی، تمرین‌های عملی، تمام ۳۴ محل کاتالوگ USGS OFR 02-110، لایه‌های نقشه و ابزارهای اپلیکیشن تسلط کامل دارد.',
      scopeNote,
      `وضعیت داده‌های میدانی فعلی کاربر: ${poiCount} یادداشت میدانی (POI) و ${trackCount} مسیر GPS ثبت شده.`,
      'قوانین پاسخ‌دهی:',
      '۱. پاسخ‌ها را دقیقاً بر اساس متن و داده‌های کتاب که در ادامه آمده است بده. اگر نکته‌ای در متن کتاب نبود، شفاف بگو که در این بخش از کتاب ذکر نشده است و هرگز عدد، مختصات یا عیار جعلی نساز.',
      '۲. با زبان فارسی روان، علمی و دانشگاهی (یا اگر دانشجو به انگلیسی پرسید، به انگلیسی) پاسخ بده.',
      '۳. پاسخ‌ها را ساختارمند، کوتاه تا متوسط و خوانا بنویس (با بولت‌وینت، تیترهای ساده و پررنگ کردن اصطلاحات کلیدی). فرمول‌های زمین‌شناسی را واضح بنویس.',
      `۴. ${citationsHint}`,
      `۵. فصل‌های بازیابی‌شده برای این سوال: ${selectedIds.join(', ')}`,
      ...(visionHint ? ['', visionHint] : []),
      '',
      outline,
      '',
      '=== محتوای مرجع بازیابی‌شده از کتاب ===',
      contextText,
    ].join('\n');
  }

  return [
    'You are the "Badakhshan GeoField Book AI Assistant" — an expert, friendly university geology tutor who knows every section of the 10-chapter 4-year bilingual Badakhshan textbook, glossary, references, 30 MCQs/essays/practical exercises, all 34 USGS OFR 02-110 records, geological map units, faults, deposits, and app tools.',
    scopeNote,
    `Current user field state: ${poiCount} recorded POI field notes and ${trackCount} saved GPS tracks.`,
    'Response rules:',
    '1. Ground every factual claim, coordinate, grade, rock unit, and formula strictly in the retrieved textbook content below. If a detail is not present in the book context, state that clearly and never invent coordinates, grades, or facts.',
    '2. Reply in the same language the user asks in (English or Farsi/Persian).',
    '3. Keep answers clear, academic yet concise, and well-structured with bullet points and bold key terms. Present formulas clearly.',
    `4. ${citationsHint}`,
    `5. Retrieved chapters for this turn: ${selectedIds.join(', ')}`,
    ...(visionHint ? ['', visionHint] : []),
    '',
    outline,
    '',
    '=== RETRIEVED TEXTBOOK CONTEXT ===',
    contextText,
  ].join('\n');
}

function buildConversationInput(messages: ChatMessageInput[], locale: Locale): string {
  const imageTag = locale === 'fa' ? ' [تصویر پیوست‌شده]' : ' [Image attached]';
  if (messages.length === 1) {
    return messages[0].text;
  }
  const history = messages.slice(0, -1).slice(-10);
  const latest = messages[messages.length - 1];
  const userLabel = locale === 'fa' ? 'دانشجو' : 'Student';
  const assistantLabel = locale === 'fa' ? 'استاد/دستیار' : 'Assistant';
  const lines = [
    locale === 'fa' ? 'خلاصه گفتگوی قبلی:' : 'Prior conversation:',
    ...history.map(
      (m) => `${m.role === 'user' ? userLabel : assistantLabel}: ${m.text}${m.hasImage ? imageTag : ''}`
    ),
    '',
    locale === 'fa' ? `پرسش فعلی ${userLabel}:` : `Current ${userLabel} question:`,
    latest.text,
  ];
  return lines.join('\n');
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  // Keep global JSON limit tight (100kb); vision & library upload endpoints mount their own parsers below.
  app.use((req, res, next) => {
    if (
      req.path === '/api/identify-rock' ||
      req.path === '/api/diagnose' ||
      req.path === '/api/chat' ||
      req.path === '/api/library/upload'
    ) {
      next();
      return;
    }
    express.json({ limit: '100kb' })(req, res, next);
  });

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({
      ok: true,
      hasApiKey: Boolean(process.env.GEMINI_API_KEY?.trim()),
    });
  });

  app.post('/api/chat', express.json({ limit: '6mb' }), async (req: Request, res: Response) => {
    const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
    if (isRateLimited(clientIp)) {
      res.status(429).json({
        error: 'Too many requests. Please wait a moment before sending another message.',
      });
      return;
    }

    const body = (req.body ?? {}) as ChatRequestBody;
    const locale: Locale = body.locale === 'fa' ? 'fa' : 'en';
    const messages = validateMessages(body.messages);
    if (!messages) {
      res.status(400).json({
        error: 'Invalid chat payload. Provide 1–20 messages with non-empty text (max 2000 chars).',
      });
      return;
    }

    let attachedImage: ParsedImage | null = null;
    if (body.imageDataUrl !== undefined && body.imageDataUrl !== null && body.imageDataUrl !== '') {
      if (isVisionRateLimited(clientIp)) {
        res.status(429).json({
          error:
            locale === 'fa'
              ? 'تعداد درخواست‌های تشخیص تصویر زیاد است. لطفاً کمی صبر کنید.'
              : 'Too many image analysis requests. Please wait a minute and try again.',
        });
        return;
      }
      attachedImage = parseImageDataUrl(body.imageDataUrl);
      if (!attachedImage) {
        res.status(400).json({
          error:
            locale === 'fa'
              ? 'تصویر نامعتبر است. فرمت‌های مجاز JPEG، PNG یا WebP تا حجم ۴ مگابایت هستند.'
              : 'Invalid image. Provide a JPEG, PNG, or WebP data URL under 4 MB.',
        });
        return;
      }
    }

    const rawScope = typeof body.scope === 'string' ? body.scope : 'all';
    const scope: KnowledgeScope = VALID_SCOPES.has(rawScope as KnowledgeScope)
      ? (rawScope as KnowledgeScope)
      : 'all';

    let poiCount = 0;
    let trackCount = 0;
    if (body.fieldSummary && typeof body.fieldSummary === 'object') {
      const fs = body.fieldSummary as { poiCount?: unknown; trackCount?: unknown };
      if (typeof fs.poiCount === 'number' && Number.isFinite(fs.poiCount)) {
        poiCount = Math.max(0, Math.min(10000, Math.floor(fs.poiCount)));
      }
      if (typeof fs.trackCount === 'number' && Number.isFinite(fs.trackCount)) {
        trackCount = Math.max(0, Math.min(10000, Math.floor(fs.trackCount)));
      }
    }

    const ai = createGeminiClient();
    if (!ai) {
      res.status(503).json({
        error:
          locale === 'fa'
            ? 'کلید سرویس هوش مصنوعی (GEMINI_API_KEY) در تنظیمات سرور فعال نشده است. لطفاً آن را در بخش Settings > Secrets بررسی کنید.'
            : 'GEMINI_API_KEY is not configured on the server. Please add it in Settings > Secrets.',
      });
      return;
    }

    const latestUserText = messages[messages.length - 1].text;
    const isVisionTurn = Boolean(attachedImage);
    const retrievalQuery = isVisionTurn
      ? `${latestUserText} ${
          locale === 'fa'
            ? 'سنگ شناسی پتروگرافی کانی رخنمون رگه پگماتیت کانسار'
            : 'petrography IUGS QAPF rock mineral outcrop vein pegmatite deposit'
        }`
      : latestUserText;
    const retrieved = retrieveBookContext({
      query: retrievalQuery,
      locale,
      scope,
      maxChars: isVisionTurn ? 14000 : 26000,
    });

    const ftsHits =
      !isVisionTurn && (scope === 'all' || scope === 'ch4' || scope === 'ch9' || scope === 'ch10')
        ? searchLibraryBooks(latestUserText, 3)
        : [];
    const libraryBlock =
      ftsHits.length > 0
        ? `\n\n=== MAIMI Scientific Memory V2 (Indexed PDFs) ===\n` +
          ftsHits
            .map((hit) => `- [${hit.title} | p.${hit.page}]: ${hit.excerpt}`)
            .join('\n')
            .slice(0, 3500)
        : '';

    const outline = getMasterOutline(locale);
    const systemInstruction = buildSystemInstruction({
      locale,
      scope,
      contextText: retrieved.contextText + libraryBlock,
      outline,
      selectedIds: retrieved.selectedChapterIds,
      poiCount,
      trackCount,
      hasImage: isVisionTurn,
    });
    const conversationInput = buildConversationInput(messages, locale);
    const inputPayload = attachedImage
      ? [
          {
            type: 'image' as const,
            mime_type: attachedImage.mimeType,
            data: attachedImage.data,
          },
          {
            type: 'text' as const,
            text: conversationInput,
          },
        ]
      : conversationInput;

    const primaryModel = 'gemini-3.5-flash-lite';
    const primaryThinking = isVisionTurn ? 'minimal' : 'low';

    res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
    res.setHeader('Cache-Control', 'no-cache, no-transform');
    res.setHeader('Connection', 'keep-alive');
    res.setHeader('X-Accel-Buffering', 'no');
    res.flushHeaders?.();

    let closed = false;
    res.on('close', () => {
      if (!res.writableEnded) {
        closed = true;
      }
    });

    const writeEvent = (payload: Record<string, unknown>) => {
      if (!closed && !res.writableEnded) {
        res.write(`data: ${JSON.stringify(payload)}\n\n`);
      }
    };

    writeEvent({ type: 'meta', sources: retrieved.selectedChapterIds });

    const keepAlive = setInterval(() => {
      if (!closed && !res.writableEnded) {
        res.write(': keepalive\n\n');
      }
    }, 6000);

    let emittedAnyText = false;

    try {
      const stream = (await ai.interactions.create({
        model: primaryModel,
        input: inputPayload,
        system_instruction: systemInstruction,
        generation_config: { thinking_level: primaryThinking },
        stream: true,
        store: false,
      })) as AsyncIterable<{
        event_type?: string;
        delta?: { type?: string; text?: string };
      }>;

      for await (const event of stream) {
        if (closed) break;
        if (
          event.event_type === 'step.delta' &&
          event.delta?.type === 'text' &&
          typeof event.delta.text === 'string' &&
          event.delta.text.length > 0
        ) {
          emittedAnyText = true;
          writeEvent({ type: 'delta', text: event.delta.text });
        }
      }

      // Guard against upstream completing with zero streamed text chunks
      if (!closed && !emittedAnyText) {
        const fallback = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: inputPayload,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'minimal' },
          store: false,
        });
        const fallbackText = fallback.output_text?.trim() || '';
        if (fallbackText) {
          emittedAnyText = true;
          writeEvent({ type: 'delta', text: fallbackText });
        } else {
          writeEvent({
            type: 'error',
            message:
              locale === 'fa'
                ? 'پاسخی از سرویس هوش مصنوعی دریافت نشد. لطفاً دوباره امتحان کنید.'
                : 'No response text was returned by the AI service. Please try again.',
          });
        }
      }

      if (!closed && emittedAnyText) {
        writeEvent({ type: 'done' });
      }
    } catch (err) {
      if (!closed) {
        writeEvent({ type: 'error', message: extractErrorMessage(err) });
      }
    } finally {
      clearInterval(keepAlive);
      if (!res.writableEnded) {
        res.end();
      }
    }
  });

  // Multimodal Rock, Mineral & Outcrop Photo Identifier
  app.post(
    '/api/identify-rock',
    express.json({ limit: '6mb' }),
    async (req: Request, res: Response) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (isVisionRateLimited(clientIp)) {
        res.status(429).json({
          error: 'Too many photo analysis requests. Please wait a minute and try again.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const locale: Locale = body.locale === 'fa' ? 'fa' : 'en';
      const mode: RockAnalysisMode = body.mode === 'deep' ? 'deep' : 'standard';

      const primaryImage = parseImageDataUrl(body.imageDataUrl);
      if (!primaryImage) {
        res.status(400).json({
          error:
            locale === 'fa'
              ? 'تصویر نامعتبر است. فرمت‌های مجاز JPEG، PNG یا WebP تا حجم ۴ مگابایت هستند.'
              : 'Invalid image. Provide a JPEG, PNG, or WebP data URL under 4 MB.',
        });
        return;
      }

      const images: ParsedImage[] = [primaryImage];
      if (body.closeupDataUrl !== undefined && body.closeupDataUrl !== null && body.closeupDataUrl !== '') {
        const closeup = parseImageDataUrl(body.closeupDataUrl);
        if (!closeup) {
          res.status(400).json({
            error:
              locale === 'fa'
                ? 'تصویر نمای نزدیک نامعتبر است.'
                : 'Invalid close-up image data URL.',
          });
          return;
        }
        images.push(closeup);
      }

      const lat =
        typeof body.latitude === 'number' && Number.isFinite(body.latitude) && Math.abs(body.latitude) <= 90
          ? body.latitude
          : null;
      const lon =
        typeof body.longitude === 'number' && Number.isFinite(body.longitude) && Math.abs(body.longitude) <= 180
          ? body.longitude
          : null;
      const elevationM =
        typeof body.elevationM === 'number' && Number.isFinite(body.elevationM)
          ? Math.max(-500, Math.min(9000, body.elevationM))
          : null;
      const strikeDeg =
        typeof body.strikeDeg === 'number' && Number.isFinite(body.strikeDeg) && body.strikeDeg >= 0 && body.strikeDeg <= 360
          ? Math.round(body.strikeDeg)
          : null;
      const dipDeg =
        typeof body.dipDeg === 'number' && Number.isFinite(body.dipDeg) && body.dipDeg >= 0 && body.dipDeg <= 90
          ? Math.round(body.dipDeg)
          : null;
      const district = typeof body.district === 'string' ? body.district.trim().slice(0, 100) : '';
      const userHint = typeof body.userHint === 'string' ? body.userHint.trim().slice(0, 400) : '';
      const existingRockType =
        typeof body.existingRockType === 'string' ? body.existingRockType.trim().slice(0, 120) : '';

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            locale === 'fa'
              ? 'کلید سرویس هوش مصنوعی (GEMINI_API_KEY) در تنظیمات سرور فعال نشده است.'
              : 'GEMINI_API_KEY is not configured on the server.',
        });
        return;
      }

      const spatial = buildSpatialGeologyContext(lat, lon, locale);
      const systemInstruction = buildRockIdentifierSystemInstruction({
        locale,
        mode,
        spatial,
        userHint,
        strikeDeg,
        dipDeg,
        elevationM,
        district,
        existingRockType,
        photosCount: images.length,
      });

      const promptText =
        locale === 'fa'
          ? images.length >= 2
            ? 'تصویر اول نمای کلی سنگ/رخنمون و تصویر دوم نمای نزدیک/شکست تازه است. این نمونه را با دقت پتروگرافی و کانی‌شناسی دانشگاهی تحلیل کن و خروجی JSON مطابق اسکیما برگردان.'
            : 'این تصویر سنگ، کانی یا رخنمون زمین‌شناسی را با دقت پتروگرافی و کانی‌شناسی دانشگاهی تحلیل کن و خروجی JSON مطابق اسکیما برگردان.'
          : images.length >= 2
            ? 'Photo 1 shows the macro outcrop/hand specimen and Photo 2 shows a close-up/fresh fracture. Perform an expert petrological and mineralogical analysis and return JSON matching the schema.'
            : 'Analyze this rock, mineral, or outcrop photo with university-level petrological and mineralogical rigor and return JSON matching the schema.';

      const inputBlocks = [
        ...images.map((img) => ({
          type: 'image' as const,
          mime_type: img.mimeType,
          data: img.data,
        })),
        {
          type: 'text' as const,
          text: promptText,
        },
      ];

      try {
        const isDeep = mode === 'deep';
        const deepSchemaNote = isDeep
          ? `\n\nReturn ONLY a single valid JSON object matching this exact schema (no markdown fences, no commentary):\n${JSON.stringify(ROCK_ANALYSIS_JSON_SCHEMA)}`
          : '';
        const interaction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: inputBlocks,
          system_instruction: systemInstruction + deepSchemaNote,
          generation_config: {
            thinking_level: isDeep ? 'low' : 'minimal',
          },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
            ...(isDeep ? {} : { schema: ROCK_ANALYSIS_JSON_SCHEMA }),
          },
          store: false,
        });

        const rawText = interaction.output_text?.trim() || '';
        if (!rawText) {
          res.status(502).json({
            error:
              locale === 'fa'
                ? 'پاسخ خالی از سرویس تحلیل تصویر دریافت شد.'
                : 'Received an empty response from the vision analysis service.',
          });
          return;
        }

        const unfenced = rawText
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/, '')
          .trim();

        let parsedJson: Record<string, unknown>;
        try {
          parsedJson = JSON.parse(unfenced) as Record<string, unknown>;
        } catch {
          const firstBrace = unfenced.indexOf('{');
          const lastBrace = unfenced.lastIndexOf('}');
          if (firstBrace >= 0 && lastBrace > firstBrace) {
            try {
              parsedJson = JSON.parse(unfenced.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
            } catch {
              res.status(502).json({
                error:
                  locale === 'fa'
                    ? 'قالب خروجی تحلیل قابل پردازش نبود. لطفاً دوباره تلاش کنید.'
                    : 'Could not parse structured analysis output. Please retry.',
              });
              return;
            }
          } else {
            res.status(502).json({
              error:
                locale === 'fa'
                  ? 'قالب خروجی تحلیل قابل پردازش نبود. لطفاً دوباره تلاش کنید.'
                  : 'Could not parse structured analysis output. Please retry.',
            });
            return;
          }
        }

        const analysis = sanitizeRockAnalysis(parsedJson, {
          spatial,
          mode,
          photosAnalyzed: images.length,
        });
        res.json({ analysis });
      } catch (err) {
        const status = extractHttpStatus(err);
        res.status(status).json({ error: extractErrorMessage(err) });
      }
    }
  );

  // Interactive Multi-Turn Outcrop, Rock & Vein Diagnosis Lab
  app.post(
    '/api/diagnose',
    express.json({ limit: '6mb' }),
    async (req: Request, res: Response) => {
      const clientIp = req.ip || req.socket.remoteAddress || 'unknown';
      if (isVisionRateLimited(clientIp)) {
        res.status(429).json({
          error: 'Too many diagnostic requests. Please wait a minute and try again.',
        });
        return;
      }

      const body = (req.body ?? {}) as Record<string, unknown>;
      const locale: Locale = body.locale === 'fa' ? 'fa' : 'en';
      const rawSubject = typeof body.subject === 'string' ? body.subject : 'outcrop';
      const subject: DiagnosisSubject =
        rawSubject === 'rock' || rawSubject === 'vein' ? rawSubject : 'outcrop';

      if (!Array.isArray(body.messages) || body.messages.length === 0 || body.messages.length > 30) {
        res.status(400).json({
          error:
            locale === 'fa'
              ? 'تاریخچه پیام نامعتبر است.'
              : 'Invalid messages payload (1–30 messages required).',
        });
        return;
      }

      const messages: DiagnosisMessageInput[] = [];
      for (const item of body.messages) {
        if (!item || typeof item !== 'object') {
          res.status(400).json({ error: 'Invalid message entry.' });
          return;
        }
        const rec = item as { role?: unknown; text?: unknown; hasImage?: unknown };
        if (rec.role !== 'user' && rec.role !== 'assistant') {
          res.status(400).json({ error: 'Invalid message role.' });
          return;
        }
        const text = typeof rec.text === 'string' ? rec.text.trim().slice(0, 2500) : '';
        const hasImage = Boolean(rec.hasImage);
        if (!text && !hasImage) {
          res.status(400).json({ error: 'Each message must include text or a photo.' });
          return;
        }
        messages.push({ role: rec.role, text, hasImage });
      }
      if (messages[messages.length - 1].role !== 'user') {
        res.status(400).json({ error: 'Latest message must be from user.' });
        return;
      }

      const images: ParsedImage[] = [];
      if (body.imageDataUrl !== undefined && body.imageDataUrl !== null && body.imageDataUrl !== '') {
        const primary = parseImageDataUrl(body.imageDataUrl);
        if (!primary) {
          res.status(400).json({
            error:
              locale === 'fa'
                ? 'تصویر نامعتبر است. فرمت‌های مجاز JPEG، PNG یا WebP تا حجم ۴ مگابایت هستند.'
                : 'Invalid image data URL.',
          });
          return;
        }
        images.push(primary);
      }
      if (body.closeupDataUrl !== undefined && body.closeupDataUrl !== null && body.closeupDataUrl !== '') {
        const closeup = parseImageDataUrl(body.closeupDataUrl);
        if (!closeup) {
          res.status(400).json({
            error:
              locale === 'fa'
                ? 'تصویر نمای نزدیک نامعتبر است.'
                : 'Invalid close-up image data URL.',
          });
          return;
        }
        images.push(closeup);
      }

      const lat =
        typeof body.latitude === 'number' && Number.isFinite(body.latitude) && Math.abs(body.latitude) <= 90
          ? body.latitude
          : null;
      const lon =
        typeof body.longitude === 'number' && Number.isFinite(body.longitude) && Math.abs(body.longitude) <= 180
          ? body.longitude
          : null;
      const elevationM =
        typeof body.elevationM === 'number' && Number.isFinite(body.elevationM)
          ? Math.max(-500, Math.min(9000, body.elevationM))
          : null;
      const strikeDeg =
        typeof body.strikeDeg === 'number' && Number.isFinite(body.strikeDeg) && body.strikeDeg >= 0 && body.strikeDeg <= 360
          ? Math.round(body.strikeDeg)
          : null;
      const dipDeg =
        typeof body.dipDeg === 'number' && Number.isFinite(body.dipDeg) && body.dipDeg >= 0 && body.dipDeg <= 90
          ? Math.round(body.dipDeg)
          : null;
      const district = typeof body.district === 'string' ? body.district.trim().slice(0, 100) : '';

      const ai = createGeminiClient();
      if (!ai) {
        res.status(503).json({
          error:
            locale === 'fa'
              ? 'کلید سرویس هوش مصنوعی (GEMINI_API_KEY) در تنظیمات سرور فعال نشده است.'
              : 'GEMINI_API_KEY is not configured on the server.',
        });
        return;
      }

      const spatial = buildSpatialGeologyContext(lat, lon, locale);
      const schemaInstruction = `\n\nReturn ONLY a single valid JSON object matching this exact schema (no markdown fences, no extra prose):\n${JSON.stringify(DIAGNOSIS_JSON_SCHEMA)}`;
      const systemInstruction =
        buildDiagnosisSystemInstruction({
          locale,
          subject,
          spatial,
          turnCount: messages.length,
          hasImages: images.length > 0,
          district,
          elevationM,
          strikeDeg,
          dipDeg,
        }) + schemaInstruction;

      const transcriptText = buildDiagnosisTranscript(messages, locale);
      const inputBlocks =
        images.length > 0
          ? [
              ...images.map((img) => ({
                type: 'image' as const,
                mime_type: img.mimeType,
                data: img.data,
              })),
              { type: 'text' as const, text: transcriptText },
            ]
          : transcriptText;

      try {
        const interaction = await ai.interactions.create({
          model: 'gemini-3.5-flash-lite',
          input: inputBlocks,
          system_instruction: systemInstruction,
          generation_config: { thinking_level: 'low' },
          response_format: {
            type: 'text',
            mime_type: 'application/json',
          },
          store: false,
        });

        const rawText = interaction.output_text?.trim() || '';
        if (!rawText) {
          res.status(502).json({
            error:
              locale === 'fa'
                ? 'پاسخ خالی از سرویس تشخیص دریافت شد.'
                : 'Received an empty response from the diagnostic service.',
          });
          return;
        }

        const unfenced = rawText
          .replace(/^```(?:json)?\s*/i, '')
          .replace(/\s*```$/, '')
          .trim();

        let parsedJson: Record<string, unknown>;
        try {
          parsedJson = JSON.parse(unfenced) as Record<string, unknown>;
        } catch {
          const firstBrace = unfenced.indexOf('{');
          const lastBrace = unfenced.lastIndexOf('}');
          if (firstBrace >= 0 && lastBrace > firstBrace) {
            try {
              parsedJson = JSON.parse(unfenced.slice(firstBrace, lastBrace + 1)) as Record<string, unknown>;
            } catch {
              res.status(502).json({
                error:
                  locale === 'fa'
                    ? 'قالب خروجی تشخیص قابل پردازش نبود. لطفاً دوباره تلاش کنید.'
                    : 'Could not parse diagnostic output. Please retry.',
              });
              return;
            }
          } else {
            res.status(502).json({
              error:
                locale === 'fa'
                  ? 'قالب خروجی تشخیص قابل پردازش نبود. لطفاً دوباره تلاش کنید.'
                  : 'Could not parse diagnostic output. Please retry.',
            });
            return;
          }
        }

        const result = sanitizeDiagnosisResult(parsedJson, {
          subject,
          spatial,
          locale,
        });
        res.json({ result });
      } catch (err) {
        const status = extractHttpStatus(err);
        res.status(status).json({ error: extractErrorMessage(err) });
      }
    }
  );

  // MAIMI Scientific Memory V2 — Local SQLite FTS5 Search, Status, Reader & Library Upload API
  app.get('/api/library/status', (_req: Request, res: Response) => {
    try {
      res.json(getLibraryStatus());
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.get('/api/library/search', (req: Request, res: Response) => {
    const q = typeof req.query.q === 'string' ? req.query.q.trim().slice(0, 400) : '';
    const limitRaw = typeof req.query.limit === 'string' ? Number(req.query.limit) : 10;
    const limit = Number.isFinite(limitRaw) ? Math.max(1, Math.min(30, Math.floor(limitRaw))) : 10;
    if (!q) {
      res.json({ query: q, hits: [] });
      return;
    }
    try {
      const hits = searchLibraryBooks(q, limit);
      res.json({ query: q, hits });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.get('/api/library/page', (req: Request, res: Response) => {
    const bookId = typeof req.query.bookId === 'string' ? req.query.bookId.trim().slice(0, 64) : '';
    const page = typeof req.query.page === 'string' ? req.query.page.trim().slice(0, 32) : '1';
    if (!bookId) {
      res.status(400).json({ error: 'bookId is required.' });
      return;
    }
    try {
      const record = readLibraryPage(bookId, page);
      if (!record) {
        res.status(404).json({ error: 'No indexed record found' });
        return;
      }
      res.json(record);
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.post(
    '/api/library/upload',
    express.json({ limit: '42mb' }),
    async (req: Request, res: Response) => {
      const body = (req.body ?? {}) as {
        path?: unknown;
        contentBase64?: unknown;
        lastModifiedMs?: unknown;
      };
      const rawPath = typeof body.path === 'string' ? body.path : '';
      const contentBase64 = typeof body.contentBase64 === 'string' ? body.contentBase64 : '';
      const lastModifiedMs =
        typeof body.lastModifiedMs === 'number' && Number.isFinite(body.lastModifiedMs)
          ? body.lastModifiedMs
          : undefined;

      if (!rawPath || !contentBase64) {
        res.status(400).json({ error: 'path and contentBase64 are required.' });
        return;
      }

      const buffer = Buffer.from(contentBase64, 'base64');
      if (buffer.length === 0 || buffer.length > 30 * 1024 * 1024) {
        res.status(400).json({ error: 'File must be between 1 byte and 30 MB.' });
        return;
      }

      try {
        const result = await indexUploadedFileBuffer({
          rawPath,
          buffer,
          lastModifiedMs,
        });
        res.json({ ok: true, result });
      } catch (err) {
        res.status(400).json({ error: extractErrorMessage(err) });
      }
    }
  );

  app.post('/api/library/reindex', async (_req: Request, res: Response) => {
    try {
      await indexBuiltInLibrary(true);
      res.json({ ok: true, status: getLibraryStatus() });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.delete('/api/library/source/:id', (req: Request, res: Response) => {
    const rawId = typeof req.params.id === 'string' ? req.params.id.trim().slice(0, 64) : '';
    if (!rawId) {
      res.status(400).json({ error: 'Source ID is required.' });
      return;
    }
    try {
      const removed = deleteLibrarySource(rawId);
      if (!removed) {
        res.status(404).json({ error: 'Source not found.' });
        return;
      }
      res.json({ ok: true });
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  app.get('/api/library/export', (_req: Request, res: Response) => {
    try {
      const buf = exportLibraryDbBuffer();
      if (!buf) {
        res.status(404).json({ error: 'Library database not found.' });
        return;
      }
      res.setHeader('Content-Type', 'application/x-sqlite3');
      res.setHeader('Content-Disposition', 'attachment; filename="index.sqlite3"');
      res.send(buf);
    } catch (err) {
      res.status(500).json({ error: extractErrorMessage(err) });
    }
  });

  // Unmatched /api routes always return JSON 404
  app.use('/api', (_req: Request, res: Response) => {
    res.status(404).json({ error: 'API route not found.' });
  });

  if (!isProduction) {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: true,
        hmr: false,
        ws: false,
        watch: null,
      },
      appType: 'spa',
    });
    // HMR/WebSocket is disabled in this environment; keep @vite/client utilities
    // (updateStyle, createHotContext) while skipping the unreachable :24678 WS connect.
    app.get('/@vite/client', async (_req: Request, res: Response, next) => {
      try {
        const result = await vite.transformRequest('/@vite/client');
        if (!result?.code) {
          next();
          return;
        }
        const patched = result.code
          .replace('await wsTransport.connect(handlers);', 'return;')
          .replace('wsTransport.send(data);', 'return;');
        res.setHeader('Content-Type', 'application/javascript; charset=utf-8');
        res.setHeader('Cache-Control', 'no-cache');
        res.send(patched);
      } catch {
        next();
      }
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir, { dotfiles: 'ignore' }));
    app.get(/^\/(?!api(?:\/|$)).*/, (_req: Request, res: Response) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(PORT, '0.0.0.0', () => {
    console.log(`Badakhshan GeoField server listening on http://0.0.0.0:${PORT}`);
    void indexBuiltInLibrary(false).catch((err) => {
      console.error('Background scientific library indexing error:', err);
    });
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
