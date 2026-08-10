import React, { useState } from 'react';
import { api } from '../lib/api';
import { User } from '../types';
import { X, Sparkles, Lock, Mail, User as UserIcon, ArrowRight, Zap } from 'lucide-react';

interface AuthModalProps {
  isOpen: boolean;
  initialMode?: 'signin' | 'register';
  onClose: () => void;
  onSuccess: (user: User) => void;
}

export const AuthModal: React.FC<AuthModalProps> = ({
  isOpen,
  initialMode = 'signin',
  onClose,
  onSuccess,
}) => {
  const [mode, setMode] = useState<'signin' | 'register'>(initialMode);
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [isLoading, setIsLoading] = useState(false);

  if (!isOpen) return null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setIsLoading(true);

    try {
      if (mode === 'register') {
        if (!displayName.trim()) {
          setError('Please provide a display name.');
          setIsLoading(false);
          return;
        }
        const user = await api.register(email, password, displayName);
        onSuccess(user);
      } else {
        const user = await api.login(email, password);
        onSuccess(user);
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Authentication failed. Please check your inputs.');
    } finally {
      setIsLoading(false);
    }
  };

  const handleDemoAccount = async () => {
    setError(null);
    setIsLoading(true);
    try {
      const demoEmail = 'demo@ringsmart.ai';
      const demoPass = 'demo123456';
      try {
        const user = await api.login(demoEmail, demoPass);
        onSuccess(user);
      } catch (e) {
        // Register demo user if not exists
        const user = await api.register(demoEmail, demoPass, 'Demo Workspace User');
        onSuccess(user);
      }
      onClose();
    } catch (err: any) {
      setError(err.message || 'Demo account sign in failed.');
    } finally {
      setIsLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-md bg-[#121212] border border-white/10 rounded-3xl shadow-2xl overflow-hidden p-6 sm:p-8 relative">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 p-1.5 rounded-full text-white/40 hover:text-white hover:bg-white/5"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="text-center mb-6">
          <div className="w-12 h-12 rounded-full border-2 border-[#F27D26] flex items-center justify-center mx-auto mb-3 shadow-lg shadow-[#F27D26]/20">
            <div className="w-6 h-6 rounded-full bg-[#F27D26]" />
          </div>
          <h2 className="text-2xl font-extrabold text-white tracking-tight">
            {mode === 'signin' ? 'Welcome Back' : 'Create Account'}
          </h2>
          <p className="text-xs text-white/40 font-medium mt-1">
            "Think smarter. Create better."
          </p>
        </div>

        {/* Tab Switcher */}
        <div className="grid grid-cols-2 p-1 rounded-xl bg-[#0A0A0A] border border-white/10 mb-6">
          <button
            type="button"
            onClick={() => {
              setMode('signin');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'signin' ? 'bg-white/10 text-white shadow' : 'text-white/40 hover:text-white'
            }`}
          >
            Sign In
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('register');
              setError(null);
            }}
            className={`py-2 text-xs font-semibold rounded-lg transition-colors ${
              mode === 'register' ? 'bg-white/10 text-white shadow' : 'text-white/40 hover:text-white'
            }`}
          >
            Register
          </button>
        </div>

        {error && (
          <div className="p-3 mb-4 rounded-xl bg-rose-500/10 border border-rose-500/30 text-rose-300 text-xs">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="space-y-3.5">
          {mode === 'register' && (
            <div>
              <label className="text-xs font-medium text-white/40 block mb-1">Display Name</label>
              <div className="relative">
                <UserIcon className="w-4 h-4 text-white/30 absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  placeholder="Alex Rivers"
                  value={displayName}
                  onChange={(e) => setDisplayName(e.target.value)}
                  required
                  className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-[#F27D26]"
                />
              </div>
            </div>
          )}

          <div>
            <label className="text-xs font-medium text-white/40 block mb-1">Email Address</label>
            <div className="relative">
              <Mail className="w-4 h-4 text-white/30 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="email"
                placeholder="alex@example.com"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                required
                className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-[#F27D26]"
              />
            </div>
          </div>

          <div>
            <label className="text-xs font-medium text-white/40 block mb-1">Password</label>
            <div className="relative">
              <Lock className="w-4 h-4 text-white/30 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="password"
                placeholder="••••••••"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                required
                className="w-full bg-[#0A0A0A] border border-white/10 rounded-xl pl-9 pr-3 py-2.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-[#F27D26]"
              />
            </div>
          </div>

          <button
            type="submit"
            disabled={isLoading}
            className="w-full py-3 rounded-xl bg-[#F27D26] hover:bg-[#ff8e3d] text-black font-bold text-xs shadow-lg shadow-[#F27D26]/20 transition-all flex items-center justify-center space-x-2 disabled:opacity-50"
          >
            <span>{isLoading ? 'Processing...' : mode === 'signin' ? 'Sign In to Workspace' : 'Create Ring-Smart Account'}</span>
            <ArrowRight className="w-4 h-4 text-black" />
          </button>
        </form>

        <div className="relative my-5 text-center">
          <div className="absolute inset-0 flex items-center">
            <div className="w-full border-t border-white/10" />
          </div>
          <span className="relative px-3 bg-[#121212] text-[10px] text-white/40 uppercase tracking-wider">
            Or quick access
          </span>
        </div>

        <button
          onClick={handleDemoAccount}
          disabled={isLoading}
          className="w-full py-2.5 rounded-xl bg-[#0A0A0A] border border-white/10 hover:border-white/20 text-white font-medium text-xs flex items-center justify-center space-x-2 transition-colors"
        >
          <Zap className="w-4 h-4 text-[#F27D26]" />
          <span>Instant Demo Account</span>
        </button>
      </div>
    </div>
  );
};
