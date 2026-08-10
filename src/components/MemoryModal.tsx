import React, { useState, useEffect } from 'react';
import { Memory } from '../types';
import { api } from '../lib/api';
import { Brain, Plus, Trash2, X, AlertCircle, Sparkles, Check } from 'lucide-react';

interface MemoryModalProps {
  isOpen: boolean;
  onClose: () => void;
  onMemoryUpdated: () => void;
}

export const MemoryModal: React.FC<MemoryModalProps> = ({ isOpen, onClose, onMemoryUpdated }) => {
  const [memories, setMemories] = useState<Memory[]>([]);
  const [keyInput, setKeyInput] = useState('');
  const [valInput, setValInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);

  useEffect(() => {
    if (isOpen) {
      loadMemories();
    }
  }, [isOpen]);

  const loadMemories = async () => {
    try {
      setIsLoading(true);
      const data = await api.getMemories();
      setMemories(data);
    } catch (err) {
      console.error('Error loading memory:', err);
    } finally {
      setIsLoading(false);
    }
  };

  const handleAddMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!keyInput.trim() || !valInput.trim()) return;

    try {
      await api.addMemory(keyInput.trim(), valInput.trim());
      setKeyInput('');
      setValInput('');
      await loadMemories();
      onMemoryUpdated();
    } catch (err) {
      console.error('Error adding memory:', err);
    }
  };

  const handleDeleteMemory = async (id: string) => {
    try {
      await api.deleteMemory(id);
      await loadMemories();
      onMemoryUpdated();
    } catch (err) {
      console.error('Error deleting memory:', err);
    }
  };

  const handleClearAll = async () => {
    if (confirm('Are you sure you want to clear all saved memory context?')) {
      try {
        await api.clearAllMemories();
        await loadMemories();
        onMemoryUpdated();
      } catch (err) {
        console.error('Error clearing memory:', err);
      }
    }
  };

  if (!isOpen) return null;

  return (
    <div className="fixed inset-0 z-50 bg-black/80 backdrop-blur-sm flex items-center justify-center p-4">
      <div className="w-full max-w-lg bg-[#121212] border border-white/10 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[85vh]">
        {/* Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center space-x-2.5">
            <div className="p-2 rounded-xl bg-[#F27D26]/20 border border-[#F27D26]/30 text-[#F27D26]">
              <Brain className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">Memory Context</h2>
              <p className="text-xs text-white/40">Key facts Ring-Smart AI remembers about you</p>
            </div>
          </div>
          <button onClick={onClose} className="p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/5">
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Content Body */}
        <div className="p-5 flex-1 overflow-y-auto space-y-5">
          {/* Form to Add Memory */}
          <form onSubmit={handleAddMemory} className="p-3.5 rounded-xl bg-white/5 border border-white/10 space-y-3">
            <span className="text-xs font-semibold text-white/80 block">Add New Custom Fact</span>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
              <input
                type="text"
                placeholder="Topic / Key (e.g., Preferred Language)"
                value={keyInput}
                onChange={(e) => setKeyInput(e.target.value)}
                className="bg-[#0A0A0A] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-[#F27D26]"
              />
              <input
                type="text"
                placeholder="Value (e.g., TypeScript)"
                value={valInput}
                onChange={(e) => setValInput(e.target.value)}
                className="bg-[#0A0A0A] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-[#F27D26]"
              />
            </div>
            <button
              type="submit"
              disabled={!keyInput.trim() || !valInput.trim()}
              className="w-full py-2 rounded-lg bg-[#F27D26] hover:bg-[#ff8e3d] text-black font-bold text-xs flex items-center justify-center space-x-1 transition-colors disabled:opacity-50"
            >
              <Plus className="w-4 h-4" />
              <span>Save Fact</span>
            </button>
          </form>

          {/* List of Memories */}
          <div className="space-y-2">
            <div className="flex items-center justify-between px-1">
              <span className="text-xs font-semibold text-white/40">Saved Facts ({memories.length})</span>
              {memories.length > 0 && (
                <button
                  onClick={handleClearAll}
                  className="text-xs text-rose-400 hover:text-rose-300 transition-colors"
                >
                  Clear All
                </button>
              )}
            </div>

            {isLoading ? (
              <div className="p-6 text-center text-xs text-white/40">Loading memories...</div>
            ) : memories.length === 0 ? (
              <div className="p-6 text-center text-xs text-white/30 border border-dashed border-white/10 rounded-xl">
                No saved memory context yet. Share personal preferences in chat or add custom facts above.
              </div>
            ) : (
              memories.map((m) => (
                <div
                  key={m.id}
                  className="p-3 rounded-xl bg-white/5 border border-white/10 flex items-center justify-between text-xs"
                >
                  <div>
                    <span className="font-semibold text-[#F27D26]">{m.key}: </span>
                    <span className="text-white/80">{m.value}</span>
                  </div>
                  <button
                    onClick={() => handleDeleteMemory(m.id)}
                    className="p-1 rounded text-white/40 hover:text-rose-400 hover:bg-white/10"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          <div className="p-3 rounded-xl bg-white/5 border border-white/10 text-[11px] text-white/40 flex items-start space-x-2">
            <AlertCircle className="w-4 h-4 text-[#F27D26] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Ring-Smart uses saved context solely to personalize conversation responses. You maintain complete control over saved information at all times.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
