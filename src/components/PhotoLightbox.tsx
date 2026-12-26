import { useEffect } from 'react';
import { X } from 'lucide-react';

interface PhotoLightboxProps {
  src: string | null;
  alt: string;
  caption?: string;
  onClose: () => void;
}

export function PhotoLightbox({ src, alt, caption, onClose }: PhotoLightboxProps) {
  useEffect(() => {
    if (!src) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [src, onClose]);

  if (!src) return null;

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={alt}
      className="fixed inset-0 z-[1400] flex flex-col items-center justify-center bg-[#0B1E1D]/90 p-4 backdrop-blur-xs"
      onClick={onClose}
    >
      <button
        type="button"
        onClick={onClose}
        aria-label="Close photo preview"
        className="absolute top-4 end-4 inline-flex h-9 w-9 items-center justify-center rounded-full bg-white/15 text-white hover:bg-white/25 cursor-pointer"
      >
        <X className="h-5 w-5" />
      </button>
      <img
        src={src}
        alt={alt}
        onClick={(e) => e.stopPropagation()}
        className="max-h-[82vh] max-w-[92vw] rounded-lg border border-white/20 object-contain shadow-2xl"
      />
      {(alt || caption) ? (
        <div
          onClick={(e) => e.stopPropagation()}
          className="mt-3 max-w-xl rounded-md border border-white/10 bg-[#133432]/90 px-3.5 py-1.5 text-center text-xs text-white"
        >
          <div className="font-semibold">{alt}</div>
          {caption ? <div className="text-[11px] text-[#CFE1DF] mt-0.5">{caption}</div> : null}
        </div>
      ) : null}
    </div>
  );
}
