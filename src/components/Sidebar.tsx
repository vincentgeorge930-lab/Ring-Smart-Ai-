import React, { useState } from 'react';
import { Conversation, User, ActiveModal } from '../types';
import {
  Plus,
  Search,
  MessageSquare,
  Radio,
  Brain,
  Settings,
  LogOut,
  Trash2,
  Edit2,
  Check,
  X,
  ChevronRight,
  Sparkles,
} from 'lucide-react';

interface SidebarProps {
  user: User;
  conversations: Conversation[];
  activeConversationId: string | null;
  memoryCount: number;
  isOpen: boolean;
  onCloseMobile: () => void;
  onSelectConversation: (id: string) => void;
  onNewChat: () => void;
  onRenameConversation: (id: string, newTitle: string) => void;
  onDeleteConversation: (id: string) => void;
  onOpenModal: (modal: ActiveModal) => void;
  onLogout: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  user,
  conversations,
  activeConversationId,
  memoryCount,
  isOpen,
  onCloseMobile,
  onSelectConversation,
  onNewChat,
  onRenameConversation,
  onDeleteConversation,
  onOpenModal,
  onLogout,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editingTitle, setEditingTitle] = useState('');

  const filteredConversations = conversations.filter((c) =>
    c.title.toLowerCase().includes(searchQuery.toLowerCase())
  );

  const startRename = (c: Conversation, e: React.MouseEvent) => {
    e.stopPropagation();
    setEditingId(c.id);
    setEditingTitle(c.title);
  };

  const saveRename = (id: string, e: React.FormEvent) => {
    e.preventDefault();
    if (editingTitle.trim()) {
      onRenameConversation(id, editingTitle.trim());
    }
    setEditingId(null);
  };

  const cancelRename = () => {
    setEditingId(null);
  };

  return (
    <>
      {/* Mobile Backdrop Overlay */}
      {isOpen && (
        <div
          className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm z-40 lg:hidden"
          onClick={onCloseMobile}
        />
      )}

      {/* Sidebar Drawer Container */}
      <aside
        className={`fixed lg:static top-0 left-0 bottom-0 z-50 w-[260px] bg-[#121212] border-r border-white/10 flex flex-col transform transition-transform duration-300 ease-in-out ${
          isOpen ? 'translate-x-0' : '-translate-x-full lg:translate-x-0'
        }`}
      >
        {/* Brand Header */}
        <div className="p-5 border-b border-white/10 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-8 h-8 rounded-full border-2 border-[#F27D26] flex items-center justify-center shadow-lg shadow-[#F27D26]/20">
              <div className="w-4 h-4 rounded-full bg-[#F27D26]" />
            </div>
            <div>
              <h1 className="text-lg font-semibold tracking-tight text-white leading-none">
                Ring-Smart<span className="text-[#F27D26] ml-1">AI</span>
              </h1>
              <p className="text-[10px] text-white/40 font-medium tracking-wide mt-1">
                Think smarter. Create better.
              </p>
            </div>
          </div>

          <button
            onClick={onCloseMobile}
            className="lg:hidden p-1.5 rounded-lg text-white/40 hover:text-white hover:bg-white/5"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Action: New Chat */}
        <div className="p-4">
          <button
            onClick={() => {
              onNewChat();
              onCloseMobile();
            }}
            className="w-full py-3 px-4 rounded-xl border border-white/10 bg-white/5 hover:bg-white/10 text-white text-sm font-medium flex items-center justify-center space-x-2 transition-colors"
          >
            <Plus className="w-4 h-4 text-[#F27D26]" />
            <span>New Chat</span>
          </button>
        </div>

        {/* Live Mode & Quick Features */}
        <div className="px-4 pb-3 space-y-1.5 border-b border-white/10">
          <button
            onClick={() => {
              onOpenModal('live');
              onCloseMobile();
            }}
            className="w-full py-2 px-3 rounded-lg hover:bg-white/5 text-white/70 hover:text-white font-medium text-xs flex items-center justify-between transition-colors group"
          >
            <div className="flex items-center space-x-2">
              <Radio className="w-4 h-4 text-[#F27D26] animate-pulse" />
              <span>Live Mode</span>
            </div>
            <span className="px-1.5 py-0.5 rounded-md bg-[#F27D26]/20 text-[#F27D26] text-[10px] font-bold tracking-wider uppercase">
              LIVE
            </span>
          </button>

          <button
            onClick={() => {
              onOpenModal('media');
              onCloseMobile();
            }}
            className="w-full py-2 px-3 rounded-lg hover:bg-white/5 text-white/70 hover:text-white font-medium text-xs flex items-center justify-between transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Sparkles className="w-4 h-4 text-orange-400" />
              <span>Media Hub (Imagen/Veo)</span>
            </div>
            <span className="px-1.5 py-0.5 rounded-md bg-orange-500/20 text-orange-400 text-[10px] font-semibold">
              NEW
            </span>
          </button>

          <button
            onClick={() => {
              onOpenModal('memory');
              onCloseMobile();
            }}
            className="w-full py-2 px-3 rounded-lg hover:bg-white/5 text-white/70 hover:text-white font-medium text-xs flex items-center justify-between transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Brain className="w-4 h-4 text-[#F27D26]" />
              <span>Memory Context</span>
            </div>
            {memoryCount > 0 && (
              <span className="px-1.5 py-0.5 rounded-md bg-[#F27D26]/20 text-[#F27D26] text-[10px] font-semibold">
                {memoryCount}
              </span>
            )}
          </button>
        </div>

        {/* Search Conversations */}
        <div className="p-3">
          <div className="relative">
            <Search className="w-3.5 h-3.5 absolute left-3 top-1/2 -translate-y-1/2 text-white/30" />
            <input
              type="text"
              placeholder="Search conversations..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full bg-white/5 border border-white/10 rounded-lg pl-8 pr-3 py-1.5 text-xs text-white placeholder-white/20 focus:outline-none focus:border-[#F27D26]/60"
            />
          </div>
        </div>

        {/* Conversations History List */}
        <div className="flex-1 overflow-y-auto px-3 space-y-1 scrollbar-thin scrollbar-thumb-white/10">
          <div className="text-[10px] uppercase tracking-widest text-white/30 px-2 py-1 mb-1 font-semibold">
            Recent Conversations ({filteredConversations.length})
          </div>

          {filteredConversations.length === 0 ? (
            <div className="p-4 text-center text-xs text-white/30">
              {searchQuery ? 'No matching chats found.' : 'No saved conversations yet.'}
            </div>
          ) : (
            filteredConversations.map((c) => {
              const isActive = c.id === activeConversationId;
              const isEditing = editingId === c.id;

              return (
                <div
                  key={c.id}
                  onClick={() => {
                    onSelectConversation(c.id);
                    onCloseMobile();
                  }}
                  className={`group relative flex items-center justify-between py-2 px-3 rounded-lg text-sm transition-colors cursor-pointer ${
                    isActive
                      ? 'bg-white/10 text-white font-medium'
                      : 'text-white/60 hover:bg-white/5 hover:text-white'
                  }`}
                >
                  <div className="flex items-center space-x-2.5 truncate flex-1 mr-2">
                    <MessageSquare className={`w-3.5 h-3.5 shrink-0 ${isActive ? 'text-[#F27D26]' : 'text-white/30'}`} />
                    {isEditing ? (
                      <form onSubmit={(e) => saveRename(c.id, e)} className="flex items-center space-x-1 flex-1">
                        <input
                          type="text"
                          value={editingTitle}
                          onChange={(e) => setEditingTitle(e.target.value)}
                          autoFocus
                          onClick={(e) => e.stopPropagation()}
                          className="bg-[#0A0A0A] border border-white/20 rounded px-1.5 py-0.5 text-xs text-white w-full focus:outline-none focus:border-[#F27D26]"
                        />
                        <button type="submit" className="p-1 text-[#F27D26] hover:text-[#ff8e3d]">
                          <Check className="w-3 h-3" />
                        </button>
                        <button type="button" onClick={cancelRename} className="p-1 text-white/40 hover:text-white">
                          <X className="w-3 h-3" />
                        </button>
                      </form>
                    ) : (
                      <span className="truncate">{c.title}</span>
                    )}
                  </div>

                  {!isEditing && (
                    <div className="hidden group-hover:flex items-center space-x-1 shrink-0">
                      <button
                        onClick={(e) => startRename(c, e)}
                        title="Rename"
                        className="p-1 rounded text-white/40 hover:text-[#F27D26] hover:bg-white/10"
                      >
                        <Edit2 className="w-3 h-3" />
                      </button>
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          onDeleteConversation(c.id);
                        }}
                        title="Delete"
                        className="p-1 rounded text-white/40 hover:text-rose-400 hover:bg-white/10"
                      >
                        <Trash2 className="w-3 h-3" />
                      </button>
                    </div>
                  )}
                </div>
              );
            })
          )}
        </div>

        {/* Footer User Info & Settings */}
        <div className="p-3 border-t border-white/10 bg-[#0F0F0F] space-y-2">
          <button
            onClick={() => {
              onOpenModal('settings');
              onCloseMobile();
            }}
            className="w-full py-1.5 px-2.5 rounded-lg text-white/60 hover:text-white hover:bg-white/5 text-xs font-medium flex items-center justify-between transition-colors"
          >
            <div className="flex items-center space-x-2">
              <Settings className="w-4 h-4 text-white/40" />
              <span>Settings</span>
            </div>
            <ChevronRight className="w-3.5 h-3.5 text-white/20" />
          </button>

          <div className="pt-2 border-t border-white/10 flex items-center justify-between">
            <div className="flex items-center space-x-2.5 overflow-hidden">
              <div className="w-8 h-8 rounded-full bg-gradient-to-tr from-[#F27D26] to-[#FFB076] shrink-0" />
              <div className="truncate">
                <p className="text-xs font-medium text-white truncate">{user.displayName}</p>
                <p className="text-[10px] text-white/40 truncate">{user.email}</p>
              </div>
            </div>

            <button
              onClick={onLogout}
              title="Sign Out"
              className="p-2 text-white/40 hover:text-rose-400 hover:bg-white/5 rounded-lg transition-colors"
            >
              <LogOut className="w-4 h-4" />
            </button>
          </div>
        </div>
      </aside>
    </>
  );
};
