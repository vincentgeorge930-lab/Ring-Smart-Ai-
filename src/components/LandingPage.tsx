import React from 'react';
import { Sparkles, MessageSquare, Mic, Brain, ShieldCheck, Smartphone, ArrowRight, Zap } from 'lucide-react';

interface LandingPageProps {
  onOpenAuth: (mode: 'signin' | 'register') => void;
  onQuickDemo: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({ onOpenAuth, onQuickDemo }) => {
  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#E5E5E5] flex flex-col font-sans selection:bg-[#F27D26] selection:text-black">
      {/* Background Subtle Gradient & Grid overlay */}
      <div className="fixed inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-[#F27D26]/10 via-[#0A0A0A] to-[#0A0A0A] pointer-events-none" />
      <div className="fixed inset-0 bg-[linear-gradient(to_right,#ffffff05_1px,transparent_1px),linear-gradient(to_bottom,#ffffff05_1px,transparent_1px)] bg-[size:4rem_4rem] pointer-events-none" />

      {/* Navigation */}
      <header className="relative z-10 w-full max-w-7xl mx-auto px-6 py-6 flex items-center justify-between">
        <div className="flex items-center space-x-3">
          <div className="w-8 h-8 rounded-full border-2 border-[#F27D26] flex items-center justify-center shadow-lg shadow-[#F27D26]/20">
            <div className="w-4 h-4 rounded-full bg-[#F27D26]" />
          </div>
          <div>
            <span className="text-xl font-semibold tracking-tight text-white">
              Ring-Smart<span className="text-[#F27D26] ml-1">AI</span>
            </span>
          </div>
        </div>

        <div className="flex items-center space-x-3">
          <button
            onClick={() => onOpenAuth('signin')}
            className="px-4 py-2 text-sm font-medium text-white/70 hover:text-white transition-colors"
          >
            Sign In
          </button>
          <button
            onClick={() => onOpenAuth('register')}
            className="px-5 py-2.5 text-sm font-semibold rounded-xl bg-[#F27D26] text-black shadow-lg shadow-[#F27D26]/20 hover:bg-[#ff8e3d] hover:scale-[1.02] active:scale-[0.98] transition-all"
          >
            Get Started
          </button>
        </div>
      </header>

      {/* Hero Section */}
      <main className="relative z-10 flex-1 flex flex-col items-center justify-center px-6 text-center max-w-5xl mx-auto pt-12 pb-20">
        <div className="inline-flex items-center space-x-2 px-3.5 py-1.5 rounded-full bg-white/5 border border-white/10 text-[#F27D26] text-xs font-medium tracking-wide mb-8">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Powered by Gemini 3.6 Flash</span>
        </div>

        <h1 className="text-4xl sm:text-6xl md:text-7xl font-bold tracking-tight text-white mb-4 leading-[1.1]">
          Welcome to Ring-Smart
        </h1>

        <p className="text-xl sm:text-2xl font-light text-white/50 tracking-wide mb-6">
          "Think smarter. Create better."
        </p>

        <p className="text-white/60 text-base sm:text-lg max-w-2xl mb-10 leading-relaxed font-normal">
          Your intelligent workspace for thinking, creating, and learning. Featuring persistent context memory, streaming AI chat, and Ring-Smart Live Voice mode.
        </p>

        <div className="flex flex-col sm:flex-row items-center justify-center gap-4 w-full max-w-md">
          <button
            onClick={() => onOpenAuth('register')}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-[#F27D26] text-black font-bold text-base shadow-xl shadow-[#F27D26]/20 hover:bg-[#ff8e3d] hover:scale-[1.02] active:scale-[0.98] transition-all flex items-center justify-center space-x-2"
          >
            <span>Start Using Ring-Smart</span>
            <ArrowRight className="w-5 h-5" />
          </button>

          <button
            onClick={onQuickDemo}
            className="w-full sm:w-auto px-8 py-4 rounded-xl bg-white/5 border border-white/10 text-white font-semibold text-base hover:bg-white/10 transition-all flex items-center justify-center space-x-2"
          >
            <Zap className="w-4 h-4 text-[#F27D26]" />
            <span>Try Instant Demo</span>
          </button>
        </div>

        {/* Feature Cards Grid */}
        <section className="mt-20 grid grid-cols-1 md:grid-cols-3 gap-5 text-left w-full">
          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-[#F27D26]/50 transition-all group">
            <div className="w-10 h-10 rounded-xl bg-[#F27D26]/10 border border-[#F27D26]/20 flex items-center justify-center text-[#F27D26] mb-4">
              <MessageSquare className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-1.5 group-hover:text-[#F27D26] transition-colors">AI Chat Engine</h3>
            <p className="text-white/40 text-xs leading-relaxed">
              Real-time streaming responses powered by Gemini. Supports markdown syntax, code block copying, and instant regeneration.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-[#F27D26]/50 transition-all group">
            <div className="w-10 h-10 rounded-xl bg-[#F27D26]/10 border border-[#F27D26]/20 flex items-center justify-center text-[#F27D26] mb-4">
              <Mic className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-1.5 group-hover:text-[#F27D26] transition-colors">Ring-Smart Live Voice</h3>
            <p className="text-white/40 text-xs leading-relaxed">
              Low-latency voice interactions with real-time audio visualization, session tracking, and server-enforced usage controls.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-[#F27D26]/50 transition-all group">
            <div className="w-10 h-10 rounded-xl bg-[#F27D26]/10 border border-[#F27D26]/20 flex items-center justify-center text-[#F27D26] mb-4">
              <Brain className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-1.5 group-hover:text-[#F27D26] transition-colors">Persistent Memory</h3>
            <p className="text-white/40 text-xs leading-relaxed">
              Remembers key details, preferences, and project context across conversations with full user control to view or delete.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-[#F27D26]/50 transition-all group">
            <div className="w-10 h-10 rounded-xl bg-[#F27D26]/10 border border-[#F27D26]/20 flex items-center justify-center text-[#F27D26] mb-4">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-1.5 group-hover:text-[#F27D26] transition-colors">Secure Accounts</h3>
            <p className="text-white/40 text-xs leading-relaxed">
              Encrypted session management and strict user data isolation ensure your private conversations and memories stay safe.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-[#F27D26]/50 transition-all group">
            <div className="w-10 h-10 rounded-xl bg-[#F27D26]/10 border border-[#F27D26]/20 flex items-center justify-center text-[#F27D26] mb-4">
              <Smartphone className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-1.5 group-hover:text-[#F27D26] transition-colors">Responsive Workspace</h3>
            <p className="text-white/40 text-xs leading-relaxed">
              Designed for touch mobile screens and widescreen desktop displays with zero compromise on speed or density.
            </p>
          </div>

          <div className="p-6 rounded-2xl bg-white/5 border border-white/10 hover:border-[#F27D26]/50 transition-all group">
            <div className="w-10 h-10 rounded-xl bg-[#F27D26]/10 border border-[#F27D26]/20 flex items-center justify-center text-[#F27D26] mb-4">
              <Sparkles className="w-5 h-5" />
            </div>
            <h3 className="text-base font-semibold text-white mb-1.5 group-hover:text-[#F27D26] transition-colors">Smart Context</h3>
            <p className="text-white/40 text-xs leading-relaxed">
              Automatic conversation titling, history search, and instant context lookup keep your ideas organized effortlessly.
            </p>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="relative z-10 w-full border-t border-white/10 py-6 px-6 text-center text-xs text-white/40">
        <p>© 2026 Ring-Smart. All rights reserved. "Think smarter. Create better."</p>
      </footer>
    </div>
  );
};
