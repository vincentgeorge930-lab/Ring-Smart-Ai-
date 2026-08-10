import React, { useState, useEffect, useRef } from 'react';
import { User, Conversation, Message, ActiveModal, Attachment } from './types';
import { api } from './lib/api';

import { LandingPage } from './components/LandingPage';
import { Sidebar } from './components/Sidebar';
import { WelcomeScreen } from './components/WelcomeScreen';
import { ChatMessage } from './components/ChatMessage';
import { MessageComposer } from './components/MessageComposer';
import { LiveModeModal } from './components/LiveModeModal';
import { MemoryModal } from './components/MemoryModal';
import { SettingsModal } from './components/SettingsModal';
import { AuthModal } from './components/AuthModal';
import { MediaGalleryModal } from './components/MediaGalleryModal';

import { Menu, Radio, Brain, Settings as SettingsIcon, Sparkles } from 'lucide-react';

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [isInitializing, setIsInitializing] = useState(true);

  // Conversations & Chat State
  const [conversations, setConversations] = useState<Conversation[]>([]);
  const [activeConversationId, setActiveConversationId] = useState<string | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [isStreaming, setIsStreaming] = useState(false);
  const [memoryCount, setMemoryCount] = useState(0);

  // Layout & Modals
  const [isMobileSidebarOpen, setIsMobileSidebarOpen] = useState(false);
  const [activeModal, setActiveModal] = useState<ActiveModal>('none');
  const [authMode, setAuthMode] = useState<'signin' | 'register'>('signin');
  const [mediaTab, setMediaTab] = useState<'images' | 'videos' | 'audio'>('images');
  const [mediaPrompt, setMediaPrompt] = useState<string>('');

  const handleOpenMediaHub = (tab: 'images' | 'videos' | 'audio' = 'images', promptText: string = '') => {
    setMediaTab(tab);
    setMediaPrompt(promptText);
    setActiveModal('media');
  };

  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Check Session Auth on initial load
  useEffect(() => {
    async function initAuth() {
      try {
        let me = await api.getMe();
        if (!me) {
          // Auto-authenticate default guest user so workspace and live mode work out of the box
          const demoEmail = 'demo@ringsmart.ai';
          const demoPass = 'demo123456';
          try {
            me = await api.login(demoEmail, demoPass);
          } catch (e) {
            try {
              me = await api.register(demoEmail, demoPass, 'Demo Workspace User');
            } catch (regErr) {
              // Fallback to a unique session if the default demo account exists with different credentials
              const guestEmail = `guest_${Date.now()}@ringsmart.ai`;
              me = await api.register(guestEmail, demoPass, 'Guest User');
            }
          }
        }
        if (me) {
          setUser(me);
        }
      } catch (err) {
        console.warn('Session auth initialization notice:', err);
      } finally {
        setIsInitializing(false);
      }
    }
    initAuth();
  }, []);

  // Load user data (conversations, memories) when user logs in
  useEffect(() => {
    if (user) {
      loadUserData();
    }
  }, [user]);

  // Scroll to bottom when messages update
  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, isStreaming]);

  const loadUserData = async () => {
    try {
      const convs = await api.getConversations();
      setConversations(convs);
      if (convs.length > 0 && !activeConversationId) {
        selectConversation(convs[0].id);
      }

      const mems = await api.getMemories();
      setMemoryCount(mems.length);
    } catch (err) {
      console.error('Error loading user data:', err);
    }
  };

  const selectConversation = async (id: string) => {
    setActiveConversationId(id);
    try {
      const data = await api.getConversation(id);
      setMessages(data.messages);
    } catch (err) {
      console.error('Error fetching conversation messages:', err);
    }
  };

  const handleNewChat = async () => {
    try {
      const newConv = await api.createConversation('New Conversation');
      setConversations((prev) => [newConv, ...prev]);
      setActiveConversationId(newConv.id);
      setMessages([]);
    } catch (err) {
      console.error('Error creating new conversation:', err);
    }
  };

  const handleRenameConversation = async (id: string, newTitle: string) => {
    try {
      const updated = await api.renameConversation(id, newTitle);
      setConversations((prev) => prev.map((c) => (c.id === id ? updated : c)));
    } catch (err) {
      console.error('Error renaming conversation:', err);
    }
  };

  const handleDeleteConversation = async (id: string) => {
    try {
      await api.deleteConversation(id);
      setConversations((prev) => prev.filter((c) => c.id !== id));
      if (activeConversationId === id) {
        const remaining = conversations.filter((c) => c.id !== id);
        if (remaining.length > 0) {
          selectConversation(remaining[0].id);
        } else {
          setActiveConversationId(null);
          setMessages([]);
        }
      }
    } catch (err) {
      console.error('Error deleting conversation:', err);
    }
  };

  const handleSendMessage = async (text: string, attachments?: Attachment[]) => {
    let convId = activeConversationId;

    // Create a new conversation if none selected
    if (!convId) {
      try {
        const newConv = await api.createConversation('New Conversation');
        setConversations((prev) => [newConv, ...prev]);
        convId = newConv.id;
        setActiveConversationId(convId);
      } catch (err) {
        console.error('Failed to create conversation:', err);
        return;
      }
    }

    // Add user message to local state instantly
    const userMsg: Message = {
      id: `tmp_usr_${Date.now()}`,
      conversationId: convId,
      role: 'user',
      content: text || (attachments && attachments.length > 0 ? `[Sent ${attachments.length} attachment(s)]` : ''),
      attachments,
      createdAt: new Date().toISOString(),
    };

    const streamAiMsg: Message = {
      id: `tmp_ai_${Date.now()}`,
      conversationId: convId,
      role: 'model',
      content: '',
      createdAt: new Date().toISOString(),
    };

    setMessages((prev) => [...prev, userMsg, streamAiMsg]);
    setIsStreaming(true);

    let accumulatedContent = '';

    api.sendMessageStream(
      convId,
      text,
      (chunk) => {
        accumulatedContent += chunk;
        setMessages((prev) => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (lastIdx >= 0 && updated[lastIdx].role === 'model') {
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: accumulatedContent,
            };
          }
          return updated;
        });
      },
      (realAiMessageId) => {
        setIsStreaming(false);
        setMessages((prev) => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (lastIdx >= 0 && updated[lastIdx].role === 'model') {
            updated[lastIdx] = {
              ...updated[lastIdx],
              id: realAiMessageId,
            };
          }
          return updated;
        });
        // Refresh conversations list to update title / timestamp
        api.getConversations().then(setConversations).catch(console.error);
        api.getMemories().then((mems) => setMemoryCount(mems.length)).catch(console.error);
      },
      (errorMsg) => {
        setIsStreaming(false);
        setMessages((prev) => {
          const updated = [...prev];
          const lastIdx = updated.length - 1;
          if (lastIdx >= 0 && updated[lastIdx].role === 'model') {
            updated[lastIdx] = {
              ...updated[lastIdx],
              content: errorMsg || "Ring-Smart couldn't complete that response. Please try again.",
            };
          }
          return updated;
        });
      },
      attachments
    );
  };

  const handleRegenerateLast = () => {
    if (messages.length < 2 || isStreaming) return;
    const lastUserMsg = [...messages].reverse().find((m) => m.role === 'user');
    if (lastUserMsg) {
      handleSendMessage(lastUserMsg.content);
    }
  };

  const handleQuickDemoLogin = async () => {
    try {
      const demoEmail = 'demo@ringsmart.ai';
      const demoPass = 'demo123456';
      try {
        const u = await api.login(demoEmail, demoPass);
        setUser(u);
      } catch (e) {
        const u = await api.register(demoEmail, demoPass, 'Demo Workspace User');
        setUser(u);
      }
    } catch (e) {
      console.error('Quick demo login error:', e);
    }
  };

  const handleLogout = async () => {
    await api.logout();
    setUser(null);
    setConversations([]);
    setMessages([]);
    setActiveConversationId(null);
  };

  if (isInitializing) {
    return (
      <div className="min-h-screen bg-[#0A0A0A] flex flex-col items-center justify-center text-white font-sans">
        <div className="w-12 h-12 rounded-full border-2 border-[#F27D26] flex items-center justify-center shadow-lg shadow-[#F27D26]/20 mb-4">
          <div className="w-6 h-6 rounded-full bg-[#F27D26] animate-ping" />
        </div>
        <p className="text-xs font-semibold text-white/40 tracking-wider uppercase">Loading Ring-Smart AI...</p>
      </div>
    );
  }

  // Show Landing Page for Logged-out users
  if (!user) {
    return (
      <>
        <LandingPage
          onOpenAuth={(mode) => {
            setAuthMode(mode);
            setActiveModal('auth');
          }}
          onQuickDemo={handleQuickDemoLogin}
        />
        <AuthModal
          isOpen={activeModal === 'auth'}
          initialMode={authMode}
          onClose={() => setActiveModal('none')}
          onSuccess={(u) => setUser(u)}
        />
      </>
    );
  }

  const activeConvObj = conversations.find((c) => c.id === activeConversationId);

  return (
    <div className="min-h-screen bg-[#0A0A0A] text-[#E5E5E5] flex font-sans overflow-hidden selection:bg-[#F27D26] selection:text-black">
      {/* Sidebar */}
      <Sidebar
        user={user}
        conversations={conversations}
        activeConversationId={activeConversationId}
        memoryCount={memoryCount}
        isOpen={isMobileSidebarOpen}
        onCloseMobile={() => setIsMobileSidebarOpen(false)}
        onSelectConversation={selectConversation}
        onNewChat={handleNewChat}
        onRenameConversation={handleRenameConversation}
        onDeleteConversation={handleDeleteConversation}
        onOpenModal={(m) => setActiveModal(m)}
        onLogout={handleLogout}
      />

      {/* Main Area */}
      <div className="flex-1 flex flex-col h-screen overflow-hidden min-w-0">
        {/* Top Header */}
        <header className="h-16 px-6 border-b border-white/10 bg-[#0A0A0A] backdrop-blur-md flex items-center justify-between shrink-0 z-20">
          <div className="flex items-center space-x-3 truncate">
            <button
              onClick={() => setIsMobileSidebarOpen(true)}
              className="lg:hidden p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5"
            >
              <Menu className="w-5 h-5" />
            </button>

            <div className="truncate">
              <h2 className="text-sm font-semibold text-white truncate">
                {activeConvObj ? activeConvObj.title : 'Ring-Smart Workspace'}
              </h2>
            </div>
          </div>

          <div className="flex items-center space-x-3">
            <button
              onClick={() => handleOpenMediaHub('images')}
              className="hidden md:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-orange-500/10 border border-orange-500/30 text-orange-400 hover:bg-orange-500/20 text-xs font-semibold transition-colors"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Media Hub</span>
            </button>

            <button
              onClick={() => setActiveModal('memory')}
              className="hidden sm:flex items-center space-x-1.5 px-3 py-1.5 rounded-xl bg-white/5 border border-white/10 text-white/80 hover:bg-white/10 text-xs font-medium transition-colors"
            >
              <Brain className="w-3.5 h-3.5 text-[#F27D26]" />
              <span>Context ({memoryCount})</span>
            </button>

            <button
              onClick={() => setActiveModal('live')}
              className="flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-[#F27D26] text-black hover:bg-[#ff8e3d] text-xs font-bold transition-all shadow-md shadow-[#F27D26]/20"
            >
              <Radio className="w-3.5 h-3.5 text-black animate-pulse" />
              <span>LIVE</span>
            </button>

            <button
              onClick={() => setActiveModal('settings')}
              className="p-2 rounded-lg text-white/40 hover:text-white hover:bg-white/5 transition-colors"
            >
              <SettingsIcon className="w-4 h-4" />
            </button>
          </div>
        </header>

        {/* Chat Messages / Welcome Area */}
        <main className="flex-1 overflow-y-auto p-4 sm:p-6 space-y-2 scrollbar-thin scrollbar-thumb-white/10">
          {messages.length === 0 ? (
            <WelcomeScreen onSelectPrompt={handleSendMessage} />
          ) : (
            <div className="max-w-4xl mx-auto space-y-3 pb-6">
              {messages.map((msg, index) => (
                <ChatMessage
                  key={msg.id}
                  message={msg}
                  isStreaming={isStreaming && index === messages.length - 1 && msg.role === 'model'}
                  onRegenerate={index === messages.length - 1 ? handleRegenerateLast : undefined}
                  userAvatar={user.avatar}
                />
              ))}
              <div ref={messagesEndRef} />
            </div>
          )}
        </main>

        {/* Message Composer Footer */}
        <footer className="border-t border-white/10 bg-[#0A0A0A]">
          <MessageComposer
            onSendMessage={handleSendMessage}
            onOpenLiveMode={() => setActiveModal('live')}
            disabled={isStreaming}
          />
        </footer>
      </div>

      {/* Modals */}
      <LiveModeModal
        isOpen={activeModal === 'live'}
        onClose={() => setActiveModal('none')}
        onOpenMediaHub={handleOpenMediaHub}
      />
      <MediaGalleryModal
        isOpen={activeModal === 'media'}
        onClose={() => setActiveModal('none')}
        initialTab={mediaTab}
        initialPrompt={mediaPrompt}
      />
      <MemoryModal
        isOpen={activeModal === 'memory'}
        onClose={() => setActiveModal('none')}
        onMemoryUpdated={loadUserData}
      />
      <SettingsModal
        isOpen={activeModal === 'settings'}
        user={user}
        onClose={() => setActiveModal('none')}
      />
      <AuthModal
        isOpen={activeModal === 'auth'}
        initialMode={authMode}
        onClose={() => setActiveModal('none')}
        onSuccess={(u) => setUser(u)}
      />
    </div>
  );
}
