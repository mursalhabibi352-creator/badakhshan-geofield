import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type ClipboardEvent,
  type DragEvent,
  type KeyboardEvent,
  type ReactNode,
} from 'react';
import {
  ArrowUpRight,
  BookOpen,
  Check,
  Copy,
  Image as ImageIcon,
  ImagePlus,
  Loader2,
  Maximize2,
  MessageCircle,
  Minimize2,
  Minus,
  RotateCcw,
  Send,
  Sparkles,
  Square,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { useLanguage } from '../i18n/LanguageContext';
import { compressImageToDataUrl } from '../utils/photoUtils';

export type ChatScope =
  | 'all'
  | 'ch1'
  | 'ch2'
  | 'ch3'
  | 'ch4'
  | 'ch5'
  | 'ch6'
  | 'ch7'
  | 'ch8'
  | 'ch9'
  | 'ch10'
  | 'glossary'
  | 'references'
  | 'app';

interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  sources?: string[];
  createdAt: number;
  error?: boolean;
  imageDataUrl?: string;
  hasImage?: boolean;
}

interface FailedPayload {
  text: string;
  imageDataUrl?: string;
}

interface BookChatWidgetProps {
  effectiveOnline: boolean;
  poiCount: number;
  trackCount: number;
  bookOpen: boolean;
  onOpenChapter: (chapterId: string) => void;
}

const STORAGE_KEY = 'badakhshan_ai_chat_v1';

const SCOPE_OPTIONS: { id: ChatScope; labelEn: string; labelFa: string; shortEn: string; shortFa: string }[] = [
  { id: 'all', labelEn: 'All Chapters (1–10 + App)', labelFa: 'همه فصل‌ها (۱ تا ۱۰ + برنامه)', shortEn: 'All', shortFa: 'همه' },
  { id: 'ch1', labelEn: 'Ch. 1 · Geography & Map Frame', labelFa: 'فصل ۱ · جغرافیا و چارچوب نقشه', shortEn: 'Ch. 1', shortFa: 'فصل ۱' },
  { id: 'ch2', labelEn: 'Ch. 2 · Stratigraphy & Lithology', labelFa: 'فصل ۲ · چینه‌شناسی و سنگ‌شناسی', shortEn: 'Ch. 2', shortFa: 'فصل ۲' },
  { id: 'ch3', labelEn: 'Ch. 3 · Tectonics & Faults', labelFa: 'فصل ۳ · تکتونیک و گسل‌ها', shortEn: 'Ch. 3', shortFa: 'فصل ۳' },
  { id: 'ch4', labelEn: 'Ch. 4 · Mineral Deposits', labelFa: 'فصل ۴ · کانسارها و ذخایر معدنی', shortEn: 'Ch. 4', shortFa: 'فصل ۴' },
  { id: 'ch5', labelEn: 'Ch. 5 · Petrography & IUGS/QAPF', labelFa: 'فصل ۵ · پتروگرافی و رده‌بندی IUGS', shortEn: 'Ch. 5', shortFa: 'فصل ۵' },
  { id: 'ch6', labelEn: 'Ch. 6 · Structural Clinometer & RHR', labelFa: 'فصل ۶ · کلینومتر و قاعده RHR', shortEn: 'Ch. 6', shortFa: 'فصل ۶' },
  { id: 'ch7', labelEn: 'Ch. 7 · Field GPS & Offline Logs', labelFa: 'فصل ۷ · GPS و لاگ‌های میدانی', shortEn: 'Ch. 7', shortFa: 'فصل ۷' },
  { id: 'ch8', labelEn: 'Ch. 8 · Field Operations & Routes', labelFa: 'فصل ۸ · عملیات میدانی و مسیرها', shortEn: 'Ch. 8', shortFa: 'فصل ۸' },
  { id: 'ch9', labelEn: 'Ch. 9 · Rare-Metal Pegmatites', labelFa: 'فصل ۹ · پگماتیت‌های فلزات نادر', shortEn: 'Ch. 9', shortFa: 'فصل ۹' },
  { id: 'ch10', labelEn: 'Ch. 10 · Gold AOI & 34 USGS Sites', labelFa: 'فصل ۱۰ · طلا و ۳۴ محل USGS', shortEn: 'Ch. 10', shortFa: 'فصل ۱۰' },
  { id: 'glossary', labelEn: 'Glossary of Terms', labelFa: 'واژه‌نامه تخصصی', shortEn: 'Glossary', shortFa: 'واژه‌نامه' },
  { id: 'references', labelEn: 'Academic References', labelFa: 'منابع و مآخذ علمی', shortEn: 'References', shortFa: 'منابع' },
  { id: 'app', labelEn: 'App Tools & Features', labelFa: 'راهنمای ابزارهای برنامه', shortEn: 'App Guide', shortFa: 'راهنما' },
];

const QUICK_PROMPTS_FA = [
  'لاجورد سرسنگ در کدام فصل توضیح داده شده و سنگ میزبان آن چیست؟',
  'زون‌بندی پگماتیت‌های فلزات نادر در فصل ۹ را خلاصه کن',
  'مهم‌ترین اطلاعات معدن طلای ویکادور (Weka Dur) در فصل ۱۰ چیست؟',
  'تفاوت قاعده دست راست (RHR) و شیب ظاهری در فصل ۶ چیست؟',
];

const QUICK_PROMPTS_EN = [
  'Which chapter covers Sar-e-Sang lapis lazuli and its host rock?',
  'Summarize the rare-metal pegmatite zoning stages in Chapter 9',
  'What are the key facts about Weka Dur gold deposit in Chapter 10?',
  'Explain the Right-Hand Rule (RHR) and apparent dip from Chapter 6',
];

function getSourceLabel(id: string, isFa: boolean): string {
  const found = SCOPE_OPTIONS.find((o) => o.id === id);
  if (!found) return id;
  return isFa ? found.shortFa : found.shortEn;
}

function loadStoredMessages(): ChatMessage[] {
  try {
    const raw = window.localStorage.getItem(STORAGE_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (m): m is ChatMessage =>
          m &&
          typeof m === 'object' &&
          typeof m.id === 'string' &&
          (m.role === 'user' || m.role === 'assistant') &&
          typeof m.text === 'string'
      )
      .slice(-40);
  } catch {
    return [];
  }
}

function saveStoredMessages(messages: ChatMessage[]): void {
  try {
    // Strip base64 photo payloads so localStorage stays lightweight; retain hasImage indicator.
    const clean = messages
      .filter((m) => !m.error)
      .slice(-40)
      .map(({ imageDataUrl, hasImage, ...rest }) => ({
        ...rest,
        ...(hasImage || imageDataUrl ? { hasImage: true } : {}),
      }));
    window.localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
  } catch {
    // Ignore storage quota errors
  }
}

// Safe inline markdown renderer (no dangerouslySetInnerHTML)
function renderInline(text: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern = /(\*\*[^*]+\*\*|\*[^*\n]+\*|`[^`\n]+`)/g;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }
    const token = match[0];
    if (token.startsWith('**') && token.endsWith('**')) {
      nodes.push(
        <strong key={key++} className="font-semibold text-[#142F2E]">
          {token.slice(2, -2)}
        </strong>
      );
    } else if (token.startsWith('*') && token.endsWith('*')) {
      nodes.push(
        <em key={key++} className="italic">
          {token.slice(1, -1)}
        </em>
      );
    } else if (token.startsWith('`') && token.endsWith('`')) {
      nodes.push(
        <code
          key={key++}
          className="rounded bg-[#F3F5F4] px-1 py-0.5 font-mono text-[11px] text-[#133432]"
        >
          {token.slice(1, -1)}
        </code>
      );
    }
    lastIndex = match.index + token.length;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }
  return nodes;
}

function SafeMarkdown({ text }: { text: string }) {
  const lines = text.split('\n');
  const blocks: ReactNode[] = [];
  let listItems: { ordered: boolean; content: string }[] = [];
  let key = 0;

  const flushList = () => {
    if (listItems.length === 0) return;
    const isOrdered = listItems[0].ordered;
    const Tag = isOrdered ? 'ol' : 'ul';
    blocks.push(
      <Tag
        key={key++}
        className={`my-1.5 space-y-1 ps-4 ${isOrdered ? 'list-decimal' : 'list-disc'}`}
      >
        {listItems.map((item, idx) => (
          <li key={idx} className="leading-relaxed">
            {renderInline(item.content)}
          </li>
        ))}
      </Tag>
    );
    listItems = [];
  };

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) {
      flushList();
      continue;
    }

    const headingMatch = line.match(/^(#{1,4})\s+(.*)$/);
    if (headingMatch) {
      flushList();
      blocks.push(
        <p key={key++} className="mt-2 mb-1 text-[13px] font-bold text-[#133432]">
          {renderInline(headingMatch[2])}
        </p>
      );
      continue;
    }

    const bulletMatch = line.match(/^[-*•]\s+(.*)$/);
    if (bulletMatch) {
      if (listItems.length > 0 && listItems[0].ordered) flushList();
      listItems.push({ ordered: false, content: bulletMatch[1] });
      continue;
    }

    const orderedMatch = line.match(/^(\d+|[۰-۹]+)[.)]\s+(.*)$/);
    if (orderedMatch) {
      if (listItems.length > 0 && !listItems[0].ordered) flushList();
      listItems.push({ ordered: true, content: orderedMatch[2] });
      continue;
    }

    flushList();
    blocks.push(
      <p key={key++} className="my-1 leading-relaxed">
        {renderInline(line)}
      </p>
    );
  }
  flushList();

  return <div className="space-y-0.5 text-[12.5px] leading-relaxed">{blocks}</div>;
}

export function BookChatWidget({
  effectiveOnline,
  poiCount,
  trackCount,
  bookOpen,
  onOpenChapter,
}: BookChatWidgetProps) {
  const { locale } = useLanguage();
  const isFa = locale === 'fa';

  const [open, setOpen] = useState(false);
  const [expanded, setExpanded] = useState(false);
  const [scope, setScope] = useState<ChatScope>('all');
  const [messages, setMessages] = useState<ChatMessage[]>(() => loadStoredMessages());
  const [input, setInput] = useState('');
  const [isStreaming, setIsStreaming] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [unreadDot, setUnreadDot] = useState(false);
  const [lastFailedPayload, setLastFailedPayload] = useState<FailedPayload | null>(null);
  const [pendingImage, setPendingImage] = useState<string | null>(null);
  const [isCompressingImage, setIsCompressingImage] = useState(false);
  const [imageError, setImageError] = useState<string | null>(null);
  const [isDragOver, setIsDragOver] = useState(false);
  const [lightboxImage, setLightboxImage] = useState<string | null>(null);

  const abortRef = useRef<AbortController | null>(null);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    saveStoredMessages(messages);
  }, [messages]);

  useEffect(() => {
    if (open) {
      setUnreadDot(false);
      endRef.current?.scrollIntoView({ behavior: 'smooth' });
    }
  }, [open, messages, isStreaming]);

  useEffect(() => {
    if (open) {
      const timer = window.setTimeout(() => textareaRef.current?.focus(), 80);
      return () => window.clearTimeout(timer);
    }
  }, [open]);

  useEffect(() => {
    return () => {
      abortRef.current?.abort();
    };
  }, []);

  const stopStreaming = useCallback(() => {
    abortRef.current?.abort();
    abortRef.current = null;
    setIsStreaming(false);
  }, []);

  const handlePickImage = useCallback(
    async (file: File | null | undefined) => {
      if (!file) return;
      const looksLikeImage =
        file.type.startsWith('image/') ||
        (!file.type && /\.(jpe?g|png|webp|gif|bmp)$/i.test(file.name));
      if (!looksLikeImage) {
        setImageError(
          isFa
            ? 'لطفاً فقط فایل تصویری (JPEG، PNG یا WebP) انتخاب کنید.'
            : 'Please select an image file (JPEG, PNG, or WebP).'
        );
        return;
      }
      setImageError(null);
      setIsCompressingImage(true);
      try {
        const compressed = await compressImageToDataUrl(file, 1024, 0.78);
        setPendingImage(compressed.dataUrl);
        window.setTimeout(() => textareaRef.current?.focus(), 40);
      } catch {
        setImageError(
          isFa
            ? 'بارگذاری یا فشرده‌سازی تصویر ناموفق بود. تصویر دیگری (JPG یا PNG) امتحان کنید.'
            : 'Could not read or compress this image. Please try another JPG or PNG photo.'
        );
      } finally {
        setIsCompressingImage(false);
        if (fileInputRef.current) fileInputRef.current.value = '';
      }
    },
    [isFa]
  );

  const sendPrompt = useCallback(
    async (rawText: string, overrideImage?: string | null) => {
      const imageToSend = overrideImage !== undefined ? overrideImage : pendingImage;
      const trimmed = rawText.trim();
      const effectiveText =
        trimmed ||
        (imageToSend
          ? isFa
            ? 'لطفاً این تصویر سنگ، کانی یا رخنمون را شناسایی و تحلیل کن و فصل مرتبط کتاب را معرفی کن.'
            : 'Please identify and analyze this rock, mineral, outcrop, or vein photo and cite the relevant textbook chapter.'
          : '');
      if (!effectiveText || isStreaming || isCompressingImage) return;

      const clearComposer = () => {
        setInput('');
        if (overrideImage === undefined) setPendingImage(null);
        setImageError(null);
      };

      if (!effectiveOnline) {
        setLastFailedPayload({ text: effectiveText, imageDataUrl: imageToSend || undefined });
        setMessages((prev) => [
          ...prev,
          {
            id: `u-${Date.now()}`,
            role: 'user',
            text: effectiveText,
            imageDataUrl: imageToSend || undefined,
            hasImage: Boolean(imageToSend),
            createdAt: Date.now(),
          },
          {
            id: `e-${Date.now() + 1}`,
            role: 'assistant',
            text: isFa
              ? 'در حال حاضر آفلاین هستید. برای پرسش یا تشخیص تصویر با هوش مصنوعی، اتصال اینترنت را وصل کنید. مطالعه تمام ۱۰ فصل کتاب همچنان به‌صورت آفلاین در دسترس است.'
              : 'You are currently offline. Reconnect to the internet to ask questions or analyze photos. All 10 textbook chapters remain available offline.',
            createdAt: Date.now() + 1,
            error: true,
          },
        ]);
        clearComposer();
        return;
      }

      setLastFailedPayload(null);
      const userMsg: ChatMessage = {
        id: `u-${Date.now()}`,
        role: 'user',
        text: effectiveText,
        imageDataUrl: imageToSend || undefined,
        hasImage: Boolean(imageToSend),
        createdAt: Date.now(),
      };
      const assistantId = `a-${Date.now() + 1}`;
      const assistantPlaceholder: ChatMessage = {
        id: assistantId,
        role: 'assistant',
        text: '',
        sources: [],
        createdAt: Date.now() + 1,
      };

      const historyPayload = [
        ...messages.filter((m) => !m.error && m.text.trim().length > 0).slice(-14),
        userMsg,
      ].map((m) => ({
        role: m.role,
        text: m.text.slice(0, 2000),
        ...(m.hasImage || m.imageDataUrl ? { hasImage: true } : {}),
      }));

      setMessages((prev) => [...prev, userMsg, assistantPlaceholder]);
      clearComposer();
      setIsStreaming(true);

      const controller = new AbortController();
      abortRef.current = controller;
      let timedOut = false;
      const timeoutId = window.setTimeout(() => {
        timedOut = true;
        controller.abort();
      }, 45_000);

      try {
        const res = await fetch('/api/chat', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            messages: historyPayload,
            locale,
            scope,
            fieldSummary: { poiCount, trackCount },
            ...(imageToSend ? { imageDataUrl: imageToSend } : {}),
          }),
          signal: controller.signal,
        });

        if (!res.ok) {
          let errMsg = isFa
            ? `خطای سرور (${res.status}). لطفاً دوباره تلاش کنید.`
            : `Server error (${res.status}). Please try again.`;
          try {
            const errJson = (await res.json()) as { error?: string };
            if (errJson?.error) errMsg = errJson.error;
          } catch {
            // Keep default message
          }
          setLastFailedPayload({ text: effectiveText, imageDataUrl: imageToSend || undefined });
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, text: errMsg, error: true } : m
            )
          );
          return;
        }

        const reader = res.body?.getReader();
        if (!reader) {
          throw new Error(isFa ? 'پاسخ جریانی در دسترس نیست.' : 'Streaming response unavailable.');
        }

        const decoder = new TextDecoder();
        let buffer = '';
        let accumulated = '';
        let sources: string[] = [];
        let sawStreamError = false;

        const processChunk = (chunk: string) => {
          const dataLine = chunk
            .split(/\r?\n/)
            .find((l) => l.startsWith('data: '));
          if (!dataLine) return;

          let event: { type?: string; text?: string; sources?: string[]; message?: string };
          try {
            event = JSON.parse(dataLine.slice(6));
          } catch {
            return;
          }

          if (event.type === 'meta' && Array.isArray(event.sources)) {
            sources = event.sources;
            setMessages((prev) =>
              prev.map((m) => (m.id === assistantId ? { ...m, sources } : m))
            );
          } else if (event.type === 'delta' && typeof event.text === 'string') {
            accumulated += event.text;
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId ? { ...m, text: accumulated, sources } : m
              )
            );
          } else if (event.type === 'error') {
            sawStreamError = true;
            const errText =
              event.message || (isFa ? 'خطا در تولید پاسخ.' : 'Failed to generate answer.');
            setLastFailedPayload({ text: effectiveText, imageDataUrl: imageToSend || undefined });
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId
                  ? {
                      ...m,
                      text: accumulated ? `${accumulated}\n\n(${errText})` : errText,
                      error: !accumulated,
                    }
                  : m
              )
            );
          }
        };

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          buffer += decoder.decode(value, { stream: true });

          const parts = buffer.split(/\r?\n\r?\n/);
          buffer = parts.pop() ?? '';
          for (const chunk of parts) {
            processChunk(chunk);
          }
        }
        buffer += decoder.decode();
        if (buffer.trim()) {
          processChunk(buffer);
        }

        // Never leave the assistant bubble stuck showing infinite loading dots
        if (!accumulated.trim() && !sawStreamError) {
          setLastFailedPayload({ text: effectiveText, imageDataUrl: imageToSend || undefined });
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId
                ? {
                    ...m,
                    text: isFa
                      ? 'پاسخ خالی از سرور دریافت شد. لطفاً روی «تلاش دوباره» بزنید.'
                      : 'No response was received from the server. Please tap Retry.',
                    error: true,
                  }
                : m
            )
          );
        }

        if (!open) setUnreadDot(true);
      } catch (err) {
        if (controller.signal.aborted) {
          if (timedOut) {
            setLastFailedPayload({ text: effectiveText, imageDataUrl: imageToSend || undefined });
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId && !m.text
                  ? {
                      ...m,
                      text: isFa
                        ? 'زمان انتظار برای پاسخ تمام شد. لطفاً دوباره تلاش کنید.'
                        : 'The request timed out. Please try again.',
                      error: true,
                    }
                  : m
              )
            );
          } else {
            setMessages((prev) =>
              prev.map((m) =>
                m.id === assistantId && !m.text
                  ? {
                      ...m,
                      text: isFa ? 'پاسخ متوقف شد.' : 'Response stopped.',
                    }
                  : m
              )
            );
          }
        } else {
          const msg =
            err instanceof Error
              ? err.message
              : isFa
                ? 'ارتباط با سرور هوش مصنوعی برقرار نشد.'
                : 'Could not reach the AI server.';
          setLastFailedPayload({ text: effectiveText, imageDataUrl: imageToSend || undefined });
          setMessages((prev) =>
            prev.map((m) =>
              m.id === assistantId ? { ...m, text: msg, error: true } : m
            )
          );
        }
      } finally {
        window.clearTimeout(timeoutId);
        setIsStreaming(false);
        if (abortRef.current === controller) {
          abortRef.current = null;
        }
      }
    },
    [
      effectiveOnline,
      isCompressingImage,
      isFa,
      isStreaming,
      locale,
      messages,
      open,
      pendingImage,
      poiCount,
      scope,
      trackCount,
    ]
  );

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      sendPrompt(input);
    }
  };

  const handlePaste = (e: ClipboardEvent<HTMLTextAreaElement>) => {
    const items = Array.from(e.clipboardData?.items ?? []);
    const imgItem = items.find((item) => item.type.startsWith('image/'));
    if (imgItem) {
      const file = imgItem.getAsFile();
      if (file) {
        e.preventDefault();
        void handlePickImage(file);
      }
    }
  };

  const handleDragOver = (e: DragEvent<HTMLElement>) => {
    if (Array.from(e.dataTransfer?.types ?? []).includes('Files')) {
      e.preventDefault();
      setIsDragOver(true);
    }
  };

  const handleDragLeave = (e: DragEvent<HTMLElement>) => {
    if (e.currentTarget === e.target) {
      setIsDragOver(false);
    }
  };

  const handleDrop = (e: DragEvent<HTMLElement>) => {
    e.preventDefault();
    setIsDragOver(false);
    const file = e.dataTransfer?.files?.[0];
    if (file) void handlePickImage(file);
  };

  const handleCopy = async (id: string, text: string) => {
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(id);
      window.setTimeout(() => setCopiedId((prev) => (prev === id ? null : prev)), 1600);
    } catch {
      // Ignore clipboard failure
    }
  };

  const handleClearChat = () => {
    stopStreaming();
    setMessages([]);
    setLastFailedPayload(null);
    setPendingImage(null);
    setImageError(null);
    saveStoredMessages([]);
  };

  const quickPrompts = isFa ? QUICK_PROMPTS_FA : QUICK_PROMPTS_EN;

  // Position cleanly in the bottom corner opposite the scale bar and clear of the 32px bottom map bar
  const positionClass = bookOpen
    ? 'bottom-4 end-4'
    : 'bottom-12 end-4 sm:bottom-12 sm:end-4';

  return (
    <div
      className={`no-print fixed ${positionClass} z-[1300] flex flex-col items-end`}
      data-testid="book-chat-root"
    >
      {/* Floating Messenger-style Chat Window */}
      {open ? (
        <section
          role="dialog"
          aria-label={isFa ? 'دستیار هوش مصنوعی کتاب' : 'Book AI Assistant'}
          data-testid="book-chat-panel"
          onDragOver={handleDragOver}
          onDragLeave={handleDragLeave}
          onDrop={handleDrop}
          className={`relative mb-3 flex flex-col overflow-hidden rounded-2xl border bg-white shadow-2xl shadow-[#133432]/20 transition-all duration-200 ${
            isDragOver ? 'border-[#C89B3C] ring-2 ring-[#C89B3C]/50' : 'border-[#E5E9E8]'
          } ${
            expanded
              ? 'h-[680px] max-h-[calc(100dvh-5rem)] w-[560px] max-w-[calc(100vw-1.5rem)]'
              : 'h-[530px] max-h-[calc(100dvh-5.5rem)] w-[372px] max-w-[calc(100vw-1.5rem)]'
          }`}
        >
          {isDragOver ? (
            <div className="pointer-events-none absolute inset-0 z-20 flex flex-col items-center justify-center gap-2 bg-[#133432]/92 text-white backdrop-blur-[2px]">
              <ImagePlus className="h-9 w-9 text-[#C89B3C]" />
              <span className="text-sm font-bold">
                {isFa ? 'تصویر را اینجا رها کنید تا تشخیص شود' : 'Drop image here to identify'}
              </span>
            </div>
          ) : null}
          {/* Messenger Header */}
          <header className="flex shrink-0 items-center justify-between gap-2 border-b border-white/10 bg-[#133432] px-3.5 py-2.5 text-white">
            <div className="flex min-w-0 items-center gap-2.5">
              <div className="relative flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-[#19403E] ring-1 ring-white/15">
                <BookOpen className="h-4 w-4 text-[#C89B3C]" />
                <span
                  className={`absolute -bottom-0.5 -end-0.5 h-2.5 w-2.5 rounded-full border-2 border-[#133432] ${
                    effectiveOnline ? 'bg-[#2E7D5B]' : 'bg-[#C89B3C]'
                  }`}
                />
              </div>
              <div className="min-w-0">
                <div className="flex items-center gap-1 text-[13px] font-bold leading-tight truncate">
                  <span className="truncate">
                    {isFa ? 'دستیار هوشمند کتاب' : 'Book AI Assistant'}
                  </span>
                  <Sparkles className="h-3 w-3 shrink-0 text-[#C89B3C]" />
                </div>
                <div className="truncate text-[11px] text-[#CFE1DF]">
                  {effectiveOnline
                    ? isFa
                      ? 'مسلط به تمام ۱۰ فصل + USGS'
                      : 'All 10 chapters + USGS catalog'
                    : isFa
                      ? 'آفلاین — نیازمند اینترنت برای پاسخ'
                      : 'Offline — reconnect for AI replies'}
                </div>
              </div>
            </div>

            <div className="flex shrink-0 items-center gap-0.5">
              <button
                type="button"
                onClick={() => setExpanded((v) => !v)}
                aria-label={expanded ? (isFa ? 'کوچک‌کردن پنجره' : 'Shrink chat') : (isFa ? 'بزرگ‌کردن پنجره' : 'Expand chat')}
                title={expanded ? (isFa ? 'کوچک‌کردن' : 'Shrink') : (isFa ? 'بزرگ‌کردن' : 'Expand')}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#CFE1DF] hover:bg-white/10 hover:text-white"
              >
                {expanded ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
              </button>
              {messages.length > 0 ? (
                <button
                  type="button"
                  onClick={handleClearChat}
                  aria-label={isFa ? 'گفتگوی جدید' : 'New chat'}
                  title={isFa ? 'گفتگوی جدید' : 'Clear chat'}
                  className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#CFE1DF] hover:bg-white/10 hover:text-white"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              ) : null}
              <button
                type="button"
                onClick={() => setOpen(false)}
                aria-label={isFa ? 'بستن پنجره گفتگو' : 'Minimize chat'}
                title={isFa ? 'کوچک کردن' : 'Minimize'}
                className="flex h-7 w-7 cursor-pointer items-center justify-center rounded-full text-[#CFE1DF] hover:bg-white/10 hover:text-white"
              >
                <Minus className="h-4 w-4" />
              </button>
            </div>
          </header>

          {/* Chapter Scope Selector */}
          <div className="flex shrink-0 items-center gap-2 border-b border-[#E5E9E8] bg-[#F6F7F6] px-3 py-2">
            <label
              htmlFor="book-chat-scope"
              className="shrink-0 text-[11px] font-semibold text-[#617372]"
            >
              {isFa ? 'دامنه پاسخ:' : 'Scope:'}
            </label>
            <select
              id="book-chat-scope"
              value={scope}
              onChange={(e) => setScope(e.target.value as ChatScope)}
              className="min-w-0 flex-1 cursor-pointer rounded-md border border-[#E5E9E8] bg-white px-2 py-1 text-[11.5px] font-medium text-[#142F2E] focus:border-[#143A39] focus:outline-none"
            >
              {SCOPE_OPTIONS.map((opt) => (
                <option key={opt.id} value={opt.id}>
                  {isFa ? opt.labelFa : opt.labelEn}
                </option>
              ))}
            </select>
          </div>

          {/* Offline Notice */}
          {!effectiveOnline ? (
            <div className="flex shrink-0 items-center gap-2 border-b border-[#C89B3C]/30 bg-[#C89B3C]/12 px-3 py-1.5 text-[11px] text-[#7D5E18]">
              <WifiOff className="h-3.5 w-3.5 shrink-0 text-[#A67C22]" />
              <span>
                {isFa
                  ? 'حالت آفلاین: برای دریافت پاسخ هوشمند نیاز به اینترنت است.'
                  : 'Offline mode: internet is required for live AI replies.'}
              </span>
            </div>
          ) : null}

          {/* Messages Feed */}
          <div className="field-scroll flex-1 overflow-y-auto bg-[#F6F7F6] px-3 py-3 space-y-3">
            {messages.length === 0 ? (
              <div className="flex h-full flex-col justify-center py-2">
                <div className="mx-auto mb-2.5 flex h-12 w-12 items-center justify-center rounded-full bg-[#133432] text-[#C89B3C] shadow-md ring-2 ring-[#C89B3C]/30">
                  <Sparkles className="h-5 w-5" />
                </div>
                <h3 className="text-center text-sm font-bold text-[#142F2E]">
                  {isFa
                    ? 'سلام! از هر بخش کتاب بپرسید'
                    : 'Hi! Ask anything from the textbook'}
                </h3>
                <p className="mx-auto mt-1 max-w-[300px] text-center text-[11.5px] leading-relaxed text-[#617372]">
                  {isFa
                    ? 'من تمام ۱۰ فصل دانشگاهی، ۳۰ سوال چهارگزینه‌ای، تمرین‌های عملی، ۳۴ محل USGS و ابزارهای نقشه را بلدم.'
                    : 'I know all 10 university chapters, 30 MCQs, practical problems, 34 USGS sites, and app tools.'}
                </p>

                  <button
                    type="button"
                    onClick={() => fileInputRef.current?.click()}
                    className="mt-3 flex w-full cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#C89B3C]/65 bg-[#C89B3C]/12 px-3 py-2 text-[12px] font-semibold text-[#133432] transition-colors hover:border-[#C89B3C] hover:bg-[#C89B3C]/20"
                  >
                    <ImagePlus className="h-4 w-4 shrink-0 text-[#A67C22]" />
                    <span>
                      {isFa
                        ? 'آپلود عکس سنگ، کانی یا رخنمون برای تشخیص'
                        : 'Upload a rock, mineral, or outcrop photo'}
                    </span>
                  </button>

                  <div className="mt-3 space-y-1.5">
                  <div className="px-1 text-[10.5px] font-semibold uppercase tracking-wide text-[#809190]">
                    {isFa ? 'پرسش‌های پیشنهادی' : 'Suggested questions'}
                  </div>
                  {quickPrompts.map((prompt) => (
                    <button
                      key={prompt}
                      type="button"
                      onClick={() => sendPrompt(prompt)}
                      className="flex w-full cursor-pointer items-center justify-between gap-2 rounded-xl border border-[#E5E9E8] bg-white px-3 py-2 text-start text-[12px] text-[#142F2E] shadow-2xs transition-colors hover:border-[#143A39]/40 hover:bg-[#F3F5F4] hover:text-[#133432]"
                    >
                      <span className="leading-snug">{prompt}</span>
                      <ArrowUpRight className="h-3.5 w-3.5 shrink-0 text-[#143A39]" />
                    </button>
                  ))}
                </div>
              </div>
            ) : (
              messages.map((msg) => {
                const isUser = msg.role === 'user';
                const uniqueSources = Array.from(new Set(msg.sources ?? []));
                return (
                  <div
                    key={msg.id}
                    className={`flex flex-col ${isUser ? 'items-end' : 'items-start'}`}
                  >
                    <div
                      className={`group relative max-w-[88%] px-3 py-2 ${
                        isUser
                          ? 'rounded-2xl rounded-ee-sm bg-[#143A39] text-white shadow-xs'
                          : msg.error
                            ? 'rounded-2xl rounded-es-sm border border-[#9E3F33]/35 bg-[#9E3F33]/10 text-[#7D3127]'
                            : 'rounded-2xl rounded-es-sm border border-[#E5E9E8] bg-white text-[#142F2E] shadow-2xs'
                      }`}
                    >
                      {isUser && msg.imageDataUrl ? (
                        <button
                          type="button"
                          onClick={() => setLightboxImage(msg.imageDataUrl ?? null)}
                          className="mb-1.5 block w-full cursor-zoom-in overflow-hidden rounded-lg border border-white/25 bg-[#0D2220]/25"
                          title={isFa ? 'بزرگ‌نمایی تصویر' : 'View full image'}
                        >
                          <img
                            src={msg.imageDataUrl}
                            alt={isFa ? 'تصویر آپلودشده' : 'Uploaded geological photo'}
                            className="max-h-40 w-full object-cover"
                          />
                        </button>
                      ) : isUser && msg.hasImage ? (
                        <div className="mb-1.5 inline-flex items-center gap-1 rounded-md bg-white/15 px-2 py-0.5 text-[10.5px] font-medium text-[#CFE1DF]">
                          <ImageIcon className="h-3 w-3 shrink-0" />
                          <span>
                            {isFa ? 'تصویر ارسال‌شده (جلسه قبلی)' : 'Attached photo (prior session)'}
                          </span>
                        </div>
                      ) : null}

                      {isUser ? (
                        <p className="whitespace-pre-wrap text-[12.5px] leading-relaxed">
                          {msg.text}
                        </p>
                      ) : msg.text ? (
                        <SafeMarkdown text={msg.text} />
                      ) : (
                        <div className="flex items-center gap-1.5 py-1 text-[12px] text-[#617372]">
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#143A39] [animation-delay:-0.2s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#143A39] [animation-delay:-0.1s]" />
                          <span className="h-1.5 w-1.5 animate-bounce rounded-full bg-[#143A39]" />
                          <span className="ms-1 text-[11px]">
                            {isFa ? 'در حال تحلیل و پاسخ...' : 'Analyzing & searching textbook...'}
                          </span>
                        </div>
                      )}

                      {!isUser && msg.text && !msg.error ? (
                        <div className="mt-2 flex flex-wrap items-center justify-between gap-2 border-t border-[#E5E9E8] pt-1.5">
                          <div className="flex flex-wrap items-center gap-1">
                            {uniqueSources
                              .filter((s) => s !== 'app')
                              .slice(0, 4)
                              .map((srcId) => (
                                <button
                                  key={srcId}
                                  type="button"
                                  onClick={() => onOpenChapter(srcId)}
                                  className="inline-flex cursor-pointer items-center gap-0.5 rounded border border-[#E5E9E8] bg-[#F3F5F4] px-1.5 py-0.5 text-[10px] font-semibold text-[#133432] hover:bg-[#143A39]/10"
                                  title={
                                    isFa
                                      ? `باز کردن ${getSourceLabel(srcId, true)} در کتاب`
                                      : `Open ${getSourceLabel(srcId, false)} in textbook`
                                  }
                                >
                                  <span>{getSourceLabel(srcId, isFa)}</span>
                                  <ArrowUpRight className="h-2.5 w-2.5" />
                                </button>
                              ))}
                          </div>
                          <button
                            type="button"
                            onClick={() => handleCopy(msg.id, msg.text)}
                            aria-label={isFa ? 'کپی پاسخ' : 'Copy answer'}
                            className="inline-flex cursor-pointer items-center gap-1 rounded px-1.5 py-0.5 text-[10px] text-[#809190] hover:bg-[#F3F5F4] hover:text-[#142F2E]"
                          >
                            {copiedId === msg.id ? (
                              <>
                                <Check className="h-3 w-3 text-[#2E7D5B]" />
                                <span className="text-[#2E7D5B]">
                                  {isFa ? 'کپی شد' : 'Copied'}
                                </span>
                              </>
                            ) : (
                              <>
                                <Copy className="h-3 w-3" />
                                <span>{isFa ? 'کپی' : 'Copy'}</span>
                              </>
                            )}
                          </button>
                        </div>
                      ) : null}

                      {msg.error && lastFailedPayload ? (
                        <button
                          type="button"
                          onClick={() =>
                            sendPrompt(lastFailedPayload.text, lastFailedPayload.imageDataUrl ?? null)
                          }
                          className="mt-2 inline-flex cursor-pointer items-center gap-1 rounded-md border border-[#9E3F33]/35 bg-white px-2 py-1 text-[11px] font-semibold text-[#9E3F33] hover:bg-[#9E3F33]/10"
                        >
                          <RotateCcw className="h-3 w-3" />
                          <span>{isFa ? 'تلاش دوباره' : 'Retry'}</span>
                        </button>
                      ) : null}
                    </div>
                  </div>
                );
              })
            )}
            <div ref={endRef} />
          </div>

          {/* Messenger Composer */}
          <footer className="shrink-0 border-t border-[#E5E9E8] bg-white p-2.5">
            <input
              ref={fileInputRef}
              type="file"
              accept="image/*"
              className="hidden"
              data-testid="book-chat-image-input"
              onChange={(e) => {
                void handlePickImage(e.target.files?.[0]);
              }}
            />

            {imageError ? (
              <div className="mb-2 flex items-center justify-between gap-2 rounded-lg border border-[#9E3F33]/30 bg-[#9E3F33]/10 px-2.5 py-1.5 text-[11px] text-[#7D3127]">
                <span>{imageError}</span>
                <button
                  type="button"
                  onClick={() => setImageError(null)}
                  className="shrink-0 cursor-pointer text-[#9E3F33] hover:text-[#7D3127]"
                  aria-label={isFa ? 'بستن پیام خطا' : 'Dismiss error'}
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            ) : null}

            {pendingImage ? (
              <div className="mb-2 flex items-center gap-2.5 rounded-xl border border-[#C89B3C]/40 bg-[#C89B3C]/10 p-1.5">
                <div className="relative h-12 w-12 shrink-0 overflow-hidden rounded-lg border border-[#C89B3C]/40 bg-white">
                  <img
                    src={pendingImage}
                    alt={isFa ? 'پیش‌نمایش تصویر' : 'Image preview'}
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="min-w-0 flex-1">
                  <div className="text-[11.5px] font-semibold text-[#133432]">
                    {isFa ? 'تصویر آماده تشخیص است' : 'Photo ready for analysis'}
                  </div>
                  <div className="truncate text-[10.5px] text-[#617372]">
                    {isFa
                      ? 'سوالی بنویسید یا مستقیم دکمه ارسال را بزنید'
                      : 'Add a question or tap Send'}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => setPendingImage(null)}
                  aria-label={isFa ? 'حذف تصویر' : 'Remove image'}
                  title={isFa ? 'حذف تصویر' : 'Remove image'}
                  className="flex h-7 w-7 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#133432] hover:bg-[#C89B3C]/25"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ) : null}

            <div className="flex items-end gap-1.5 rounded-2xl border border-[#E5E9E8] bg-[#F6F7F6] px-2 py-1.5 focus-within:border-[#143A39] focus-within:bg-white focus-within:ring-2 focus-within:ring-[#143A39]/15">
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                disabled={isStreaming || isCompressingImage}
                data-testid="book-chat-image-upload"
                aria-label={isFa ? 'آپلود تصویر برای تشخیص' : 'Upload image to identify'}
                title={isFa ? 'آپلود تصویر سنگ یا رخنمون' : 'Upload photo (or paste / drop)'}
                className="mb-0.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full text-[#617372] transition-colors hover:bg-[#143A39]/10 hover:text-[#143A39] disabled:cursor-not-allowed disabled:opacity-50"
              >
                {isCompressingImage ? (
                  <Loader2 className="h-4 w-4 animate-spin text-[#143A39]" />
                ) : (
                  <ImagePlus className="h-4 w-4" />
                )}
              </button>
              <textarea
                ref={textareaRef}
                rows={1}
                value={input}
                onChange={(e) => setInput(e.target.value)}
                onKeyDown={handleKeyDown}
                onPaste={handlePaste}
                maxLength={2000}
                placeholder={
                  pendingImage
                    ? isFa
                      ? 'توضیح اضافه یا سوال درباره عکس (اختیاری)...'
                      : 'Optional note or question about the photo...'
                    : isFa
                      ? 'سوال بپرسید یا عکس سنگ آپلود کنید...'
                      : 'Ask a question or upload a rock photo...'
                }
                className="max-h-24 min-h-[28px] flex-1 resize-none bg-transparent py-1 text-[12.5px] leading-snug text-[#142F2E] placeholder:text-[#809190] focus:outline-none"
              />
              {isStreaming ? (
                <button
                  type="button"
                  onClick={stopStreaming}
                  aria-label={isFa ? 'توقف پاسخ' : 'Stop streaming'}
                  title={isFa ? 'توقف' : 'Stop'}
                  className="mb-0.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#133432] text-white hover:bg-[#0D2220]"
                >
                  <Square className="h-3 w-3 fill-current" />
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => sendPrompt(input)}
                  disabled={(!input.trim() && !pendingImage) || isCompressingImage}
                  aria-label={isFa ? 'ارسال پیام' : 'Send message'}
                  title={isFa ? 'ارسال' : 'Send'}
                  className="mb-0.5 flex h-8 w-8 shrink-0 cursor-pointer items-center justify-center rounded-full bg-[#143A39] text-white transition-colors hover:bg-[#0F2D2C] disabled:cursor-not-allowed disabled:bg-[#DCE2E0]"
                >
                  <Send className={`h-3.5 w-3.5 ${isFa ? '-scale-x-100' : ''}`} />
                </button>
              )}
            </div>
          </footer>
        </section>
      ) : null}

      {lightboxImage ? (
        <div
          role="dialog"
          aria-label={isFa ? 'نمایش کامل تصویر' : 'Full-size image preview'}
          className="fixed inset-0 z-[1500] flex items-center justify-center bg-[#0B1E1D]/90 p-4 backdrop-blur-xs"
          onClick={() => setLightboxImage(null)}
        >
          <button
            type="button"
            onClick={() => setLightboxImage(null)}
            aria-label={isFa ? 'بستن پیش‌نمایش' : 'Close preview'}
            className="absolute top-4 end-4 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25"
          >
            <X className="h-5 w-5" />
          </button>
          <img
            src={lightboxImage}
            alt={isFa ? 'تصویر کامل' : 'Full-size uploaded photo'}
            className="max-h-[88vh] max-w-[92vw] rounded-xl object-contain shadow-2xl"
            onClick={(e) => e.stopPropagation()}
          />
        </div>
      ) : null}

      {/* Floating Corner Launcher Bubble */}
      <button
        type="button"
        onClick={() => setOpen((v) => !v)}
        aria-label={
          open
            ? isFa
              ? 'بستن دستیار هوش مصنوعی'
              : 'Close AI assistant'
            : isFa
              ? 'باز کردن دستیار هوش مصنوعی کتاب'
              : 'Open Book AI Assistant'
        }
        aria-expanded={open}
        data-testid="book-chat-launcher"
        title={isFa ? 'دستیار هوش مصنوعی کتاب' : 'Book AI Assistant'}
        className="group relative flex h-13 w-13 cursor-pointer items-center justify-center rounded-full bg-[#133432] text-[#C89B3C] shadow-lg shadow-[#133432]/35 ring-2 ring-[#C89B3C]/50 transition-all duration-150 hover:scale-105 hover:bg-[#1B4543] active:scale-95"
      >
        {open ? (
          <X className="h-5 w-5 text-white" />
        ) : (
          <MessageCircle className="h-6 w-6 fill-[#C89B3C]/15" />
        )}
        <span
          className={`absolute top-0.5 end-0.5 h-3 w-3 rounded-full border-2 border-white ${
            unreadDot
              ? 'bg-[#C89B3C]'
              : effectiveOnline
                ? 'bg-[#2E7D5B]'
                : 'bg-[#C89B3C]'
          }`}
        />
      </button>
    </div>
  );
}
