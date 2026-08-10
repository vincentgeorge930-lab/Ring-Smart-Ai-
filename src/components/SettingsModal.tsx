import React, { useState, useEffect } from 'react';
import { User, LiveUsage } from '../types';
import { api } from '../lib/api';
import { Settings, User as UserIcon, Palette, Brain, MessageSquare, Radio, Shield, Info, X, Check, Clock } from 'lucide-react';

interface SettingsModalProps {
  isOpen: boolean;
  user: User;
  onClose: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({ isOpen, user, onClose }) => {
  const [activeTab, setActiveTab] = useState<'account' | 'appearance' | 'chat' | 'live' | 'security' | 'about'>('account');
  const [liveUsage, setLiveUsage] = useState<LiveUsage | null>(null);

  useEffect(() => {
    if (isOpen) {
      api.getLiveUsage().then(setLiveUsage).catch(console.error);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-3xl bg-[#121212] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col md:flex-row h-[80vh] max-h-[650px]">
        {/* Sidebar Nav */}
        <div className="w-full md:w-56 bg-[#0A0A0A] border-b md:border-b-0 md:border-r border-white/10 p-4 space-y-1 shrink-0">
          <div className="flex items-center space-x-2 px-2 pb-3 mb-2 border-b border-white/10">
            <Settings className="w-5 h-5 text-[#F27D26]" />
            <span className="font-bold text-sm text-white">Settings</span>
          </div>

          <button
            onClick={() => setActiveTab('account')}
            className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center space-x-2.5 transition-colors ${
              activeTab === 'account' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white hover:bg-white/5'
            }`}
          >
            <UserIcon className="w-4 h-4 text-[#F27D26]" />
            <span>Account</span>
          </button>

          <button
            onClick={() => setActiveTab('appearance')}
            className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center space-x-2.5 transition-colors ${
              activeTab === 'appearance' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white hover:bg-white/5'
            }`}
          >
            <Palette className="w-4 h-4 text-[#F27D26]" />
            <span>Appearance</span>
          </button>

          <button
            onClick={() => setActiveTab('chat')}
            className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center space-x-2.5 transition-colors ${
              activeTab === 'chat' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white hover:bg-white/5'
            }`}
          >
            <MessageSquare className="w-4 h-4 text-[#F27D26]" />
            <span>Chat Preferences</span>
          </button>

          <button
            onClick={() => setActiveTab('live')}
            className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center space-x-2.5 transition-colors ${
              activeTab === 'live' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white hover:bg-white/5'
            }`}
          >
            <Radio className="w-4 h-4 text-[#F27D26]" />
            <span>Live Mode</span>
          </button>

          <button
            onClick={() => setActiveTab('security')}
            className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center space-x-2.5 transition-colors ${
              activeTab === 'security' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white hover:bg-white/5'
            }`}
          >
            <Shield className="w-4 h-4 text-[#F27D26]" />
            <span>Security</span>
          </button>

          <button
            onClick={() => setActiveTab('about')}
            className={`w-full px-3 py-2 rounded-xl text-xs font-medium flex items-center space-x-2.5 transition-colors ${
              activeTab === 'about' ? 'bg-white/10 text-white' : 'text-white/40 hover:text-white hover:bg-white/5'
            }`}
          >
            <Info className="w-4 h-4 text-[#F27D26]" />
            <span>About Ring-Smart</span>
          </button>
        </div>

        {/* Content Pane */}
        <div className="flex-1 p-6 overflow-y-auto flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between pb-4 border-b border-white/10 mb-6">
              <h2 className="text-lg font-bold text-white uppercase tracking-wider text-xs">
                {activeTab} Settings
              </h2>
              <button onClick={onClose} className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/5">
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* TAB: ACCOUNT */}
            {activeTab === 'account' && (
              <div className="space-y-4">
                <div className="flex items-center space-x-4 p-4 rounded-xl bg-white/5 border border-white/10">
                  <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-[#F27D26] to-[#FFB076] shrink-0" />
                  <div>
                    <h3 className="text-base font-bold text-white">{user.displayName}</h3>
                    <p className="text-xs text-white/40">{user.email}</p>
                    <span className="inline-block mt-2 px-2 py-0.5 rounded bg-[#F27D26]/20 border border-[#F27D26]/30 text-[#F27D26] text-[10px] font-semibold">
                      Pro Member Account
                    </span>
                  </div>
                </div>

                <div className="space-y-3 pt-2">
                  <div>
                    <label className="text-xs font-medium text-white/40 block mb-1">Display Name</label>
                    <input
                      type="text"
                      value={user.displayName}
                      readOnly
                      className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-3 py-2 text-xs text-white/80"
                    />
                  </div>
                  <div>
                    <label className="text-xs font-medium text-white/40 block mb-1">Email Address</label>
                    <input
                      type="text"
                      value={user.email}
                      readOnly
                      className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-3 py-2 text-xs text-white/80"
                    />
                  </div>
                </div>
              </div>
            )}

            {/* TAB: APPEARANCE */}
            {activeTab === 'appearance' && (
              <div className="space-y-4">
                <span className="text-xs font-semibold text-white/80 block">Theme Atmosphere</span>
                <div className="grid grid-cols-2 gap-3">
                  <div className="p-4 rounded-xl bg-white/5 border-2 border-[#F27D26] text-xs font-medium text-white flex items-center justify-between">
                    <span>Professional Polish</span>
                    <Check className="w-4 h-4 text-[#F27D26]" />
                  </div>
                </div>
              </div>
            )}

            {/* TAB: CHAT PREFERENCES */}
            {activeTab === 'chat' && (
              <div className="space-y-4">
                <div>
                  <label className="text-xs font-semibold text-white/80 block mb-1">Configured AI Model</label>
                  <input
                    type="text"
                    value="gemini-2.5-flash (Server-Side Integration)"
                    readOnly
                    className="w-full bg-[#0A0A0A] border border-white/10 rounded-lg px-3 py-2 text-xs text-[#F27D26] font-mono"
                  />
                </div>

                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2 text-xs">
                  <span className="font-semibold text-white/80 block">System Personality Prompt</span>
                  <p className="text-white/40 italic">
                    "You are Ring-Smart AI, an intelligent, helpful, and friendly AI workspace assistant. Tagline: Think smarter. Create better."
                  </p>
                </div>
              </div>
            )}

            {/* TAB: LIVE MODE */}
            {activeTab === 'live' && (
              <div className="space-y-4">
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-3">
                  <div className="flex items-center justify-between text-xs font-semibold">
                    <span className="text-white/80">Daily Live Usage</span>
                    <span className="text-[#F27D26]">{liveUsage ? `${liveUsage.usedMinutesToday} / ${liveUsage.dailyLimitMinutes} minutes` : 'Loading...'}</span>
                  </div>

                  {/* Usage Progress Bar */}
                  {liveUsage && (
                    <div className="w-full h-2.5 rounded-full bg-white/10 overflow-hidden">
                      <div
                        className="h-full bg-[#F27D26] transition-all duration-500"
                        style={{
                          width: `${Math.min(100, (liveUsage.usedSecondsToday / (liveUsage.dailyLimitMinutes * 60)) * 100)}%`,
                        }}
                      />
                    </div>
                  )}

                  <div className="grid grid-cols-2 gap-3 pt-2 text-xs">
                    <div className="p-3 rounded-lg bg-[#0A0A0A] border border-white/10">
                      <span className="text-[10px] text-white/40 uppercase tracking-wider block">Session Limit</span>
                      <span className="text-sm font-bold text-white">5 Minutes</span>
                    </div>
                    <div className="p-[#0A0A0A] border border-white/10 p-3 rounded-lg">
                      <span className="text-[10px] text-white/40 uppercase tracking-wider block">Remaining Today</span>
                      <span className="text-sm font-bold text-[#F27D26]">
                        {liveUsage ? `${liveUsage.remainingDailyMinutes} Mins` : '...'}
                      </span>
                    </div>
                  </div>
                </div>
              </div>
            )}

            {/* TAB: SECURITY */}
            {activeTab === 'security' && (
              <div className="space-y-4 text-xs text-white/80">
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <h3 className="font-bold text-white">Session Security</h3>
                  <p className="text-white/40">
                    Your session is protected with server-issued JWT credentials and encrypted password hashes.
                  </p>
                </div>
              </div>
            )}

            {/* TAB: ABOUT */}
            {activeTab === 'about' && (
              <div className="space-y-4 text-xs text-white/80">
                <div className="p-4 rounded-xl bg-white/5 border border-white/10 space-y-2">
                  <h3 className="font-bold text-white text-sm">RING-SMART AI v1.0.0</h3>
                  <p className="text-[#F27D26] italic font-medium">"Think smarter. Create better."</p>
                  <p className="text-white/40 pt-2 leading-relaxed">
                    Designed and engineered as a full-stack AI workspace leveraging Google Gemini API models, persistent context memory, and Ring-Smart Live Mode voice capabilities.
                  </p>
                </div>
              </div>
            )}
          </div>

          <div className="pt-4 border-t border-white/10 flex justify-end">
            <button
              onClick={onClose}
              className="px-5 py-2 rounded-full bg-white/10 text-white font-medium text-xs hover:bg-white/20 transition-colors"
            >
              Close
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
