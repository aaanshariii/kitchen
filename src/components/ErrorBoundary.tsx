import React from 'react';
import { AlertTriangle, RotateCcw } from 'lucide-react';

interface State {
  hasError: boolean;
  message: string;
}

export class ErrorBoundary extends React.Component<{ children: React.ReactNode }, State> {
  constructor(props: { children: React.ReactNode }) {
    super(props);
    this.state = { hasError: false, message: '' };
  }

  static getDerivedStateFromError(error: Error): State {
    return { hasError: true, message: error.message || 'Ada gangguan teknis sebentar nih.' };
  }

  componentDidCatch(error: Error) {
    console.error('App ErrorBoundary:', error);
  }

  render() {
    if (this.state.hasError) {
      return (
        <div className="min-h-screen y2k-canvas flex items-center justify-center p-6">
          <div className="max-w-md w-full y2k-card rounded-3xl p-8 text-center">
            <div className="mx-auto w-14 h-14 rounded-2xl bg-[#ffe2ea] dark:bg-rose-950/60 text-[#9f1239] dark:text-rose-200 flex items-center justify-center mb-4">
              <AlertTriangle className="w-8 h-8" />
            </div>
            <h1 className="text-2xl font-extrabold text-[#1f1735] dark:text-[#f5f2ff]">
              Ups, tampilannya lagi nge-glitch
            </h1>
            <p className="mt-2 text-base text-[#5e527a] dark:text-[#b9afd4]">
              Santai, datamu tetap aman tersimpan kok. Tap tombol di bawah buat reload ya.
            </p>
            <button
              type="button"
              onClick={() => window.location.reload()}
              className="mt-6 w-full min-h-[52px] rounded-2xl bg-gradient-to-r from-[#5b2eff] to-[#7c3aed] hover:opacity-95 text-white font-bold text-base inline-flex items-center justify-center gap-2 transition"
            >
              <RotateCcw className="w-5 h-5" />
              Reload Aplikasi
            </button>
          </div>
        </div>
      );
    }
    return this.props.children;
  }
}
