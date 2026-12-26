import React, { Component, type ErrorInfo, type ReactNode } from 'react';
import { getInitialLocale, TRANSLATIONS } from '../i18n/translations';

interface Props {
  children: ReactNode;
}

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends Component<Props, State> {
  constructor(props: Props) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return {
      hasError: true,
      message: error?.message || '',
    };
  }

  componentDidCatch(error: Error, info: ErrorInfo) {
    console.error('Uncaught UI error:', error, info);
  }

  render() {
    if (this.state.hasError) {
      const locale = getInitialLocale();
      const eb = TRANSLATIONS[locale].errorBoundary;
      let displayMsg = this.state.message || eb.fallbackMsg;
      try {
        const parsed = JSON.parse(this.state.message);
        if (parsed?.error) displayMsg = `${parsed.operationType}: ${parsed.error}`;
      } catch {
        // Keep raw message
      }
      return (
        <div
          dir={locale === 'fa' ? 'rtl' : 'ltr'}
          className="flex h-screen w-screen items-center justify-center bg-[#F6F7F6] p-6"
        >
          <div className="max-w-md rounded-2xl border border-[#E5E9E8] bg-white p-6 shadow-[0_1px_3px_rgba(19,52,50,0.05),0_6px_18px_rgba(19,52,50,0.03)]">
            <h1 className="text-lg font-semibold text-[#142F2E]">{eb.title}</h1>
            <p className="mt-2 text-sm text-[#9E3F33] font-mono ltr-nums break-words">{displayMsg}</p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-4 rounded-lg bg-[#143A39] px-4 py-2 text-sm font-medium text-white hover:bg-[#0F2D2C] transition-colors cursor-pointer"
            >
              {eb.reload}
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
