import { User, Conversation, Message, Memory, LiveUsage, Attachment } from '../types';

export class ApiError extends Error {
  constructor(public status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = localStorage.getItem('ring_smart_token');
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    ...(options.headers as Record<string, string>),
  };

  if (token) {
    headers['Authorization'] = `Bearer ${token}`;
  }

  try {
    const res = await fetch(url, { credentials: 'same-origin', ...options, headers });

    if (!res.ok) {
      let msg = 'An unexpected error occurred.';
      try {
        const data = await res.json();
        if (data.error) msg = data.error;
      } catch (e) {
        // json parse fail
      }
      throw new ApiError(res.status, msg);
    }

    return await res.json();
  } catch (err: any) {
    if (err instanceof ApiError) {
      throw err;
    }
    throw new ApiError(0, err.message || 'Failed to connect to Ring-Smart AI server.');
  }
}

export const api = {
  // --- AUTH ---
  register: async (email: string, password: string, displayName: string, avatar?: string) => {
    const data = await request<{ token: string; user: User }>('/api/auth/register', {
      method: 'POST',
      body: JSON.stringify({ email, password, displayName, avatar }),
    });
    localStorage.setItem('ring_smart_token', data.token);
    return data.user;
  },

  login: async (email: string, password: string) => {
    const data = await request<{ token: string; user: User }>('/api/auth/login', {
      method: 'POST',
      body: JSON.stringify({ email, password }),
    });
    localStorage.setItem('ring_smart_token', data.token);
    return data.user;
  },

  logout: async () => {
    try {
      await request('/api/auth/logout', { method: 'POST' });
    } catch (e) {
      // ignore
    }
    localStorage.removeItem('ring_smart_token');
  },

  getMe: async () => {
    const token = localStorage.getItem('ring_smart_token');
    if (!token) return null;
    try {
      const data = await request<{ user: User }>('/api/auth/me');
      return data.user;
    } catch (e) {
      localStorage.removeItem('ring_smart_token');
      return null;
    }
  },

  // --- CONVERSATIONS ---
  getConversations: async () => {
    const data = await request<{ conversations: Conversation[] }>('/api/conversations');
    return data.conversations;
  },

  createConversation: async (title?: string) => {
    const data = await request<{ conversation: Conversation }>('/api/conversations', {
      method: 'POST',
      body: JSON.stringify({ title }),
    });
    return data.conversation;
  },

  getConversation: async (id: string) => {
    return request<{ conversation: Conversation; messages: Message[] }>(`/api/conversations/${id}`);
  },

  renameConversation: async (id: string, title: string) => {
    const data = await request<{ conversation: Conversation }>(`/api/conversations/${id}`, {
      method: 'PATCH',
      body: JSON.stringify({ title }),
    });
    return data.conversation;
  },

  deleteConversation: async (id: string) => {
    return request<{ success: boolean }>(`/api/conversations/${id}`, {
      method: 'DELETE',
    });
  },

  // --- STREAMING MESSAGES ---
  sendMessageStream: async (
    conversationId: string,
    content: string,
    onChunk: (chunk: string) => void,
    onDone: (aiMessageId: string) => void,
    onError: (err: string) => void,
    attachments?: Attachment[]
  ) => {
    const token = localStorage.getItem('ring_smart_token');
    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
    };
    if (token) {
      headers['Authorization'] = `Bearer ${token}`;
    }

    try {
      const response = await fetch(`/api/conversations/${conversationId}/messages`, {
        method: 'POST',
        headers,
        body: JSON.stringify({ content, attachments }),
      });

      if (!response.ok) {
        let msg = 'Failed to send message.';
        try {
          const errData = await response.json();
          if (errData.error) msg = errData.error;
        } catch (e) {}
        onError(msg);
        return;
      }

      const reader = response.body?.getReader();
      if (!reader) {
        onError('Streaming is not supported by your browser.');
        return;
      }

      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (true) {
        const { done, value } = await reader.read();
        if (done) break;

        buffer += decoder.decode(value, { stream: true });
        const lines = buffer.split('\n\n');
        buffer = lines.pop() || '';

        for (const line of lines) {
          if (line.startsWith('data: ')) {
            const dataStr = line.slice(6);
            try {
              const parsed = JSON.parse(dataStr);
              if (parsed.chunk) {
                onChunk(parsed.chunk);
              }
              if (parsed.error) {
                onError(parsed.error);
              }
              if (parsed.done) {
                onDone(parsed.messageId);
              }
            } catch (e) {
              console.error('Error parsing SSE chunk:', e);
            }
          }
        }
      }
    } catch (err: any) {
      onError(err.message || 'Network error occurred while connecting to Ring-Smart AI.');
    }
  },

  // --- MEMORY ---
  getMemories: async () => {
    const data = await request<{ memories: Memory[] }>('/api/memory');
    return data.memories;
  },

  addMemory: async (key: string, value: string) => {
    const data = await request<{ memory: Memory }>('/api/memory', {
      method: 'POST',
      body: JSON.stringify({ key, value }),
    });
    return data.memory;
  },

  deleteMemory: async (id: string) => {
    return request<{ success: boolean }>(`/api/memory/${id}`, {
      method: 'DELETE',
    });
  },

  clearAllMemories: async () => {
    return request<{ success: boolean }>('/api/memory', {
      method: 'DELETE',
    });
  },

  // --- LIVE MODE ---
  getLiveUsage: async () => {
    return request<LiveUsage>('/api/live/usage');
  },

  startLiveSession: async () => {
    return request<{ allowed: boolean; sessionMaxSeconds: number; sessionId: string }>('/api/live/start', {
      method: 'POST',
    });
  },

  resetLiveUsage: async () => {
    return request<{ success: boolean; message: string }>('/api/live/reset', {
      method: 'POST',
    });
  },

  recordLiveSession: async (durationSeconds: number, sessionStartedAt?: string) => {
    return request<{ success: boolean; recordedSeconds: number }>('/api/live/record', {
      method: 'POST',
      body: JSON.stringify({
        durationSeconds,
        sessionStartedAt,
        sessionEndedAt: new Date().toISOString(),
      }),
    });
  },

  sendLiveChatMessage: async (prompt: string, history?: Array<{ role: 'user' | 'model'; content: string }>) => {
    return request<{ response: string }>('/api/live/chat', {
      method: 'POST',
      body: JSON.stringify({ prompt, history }),
    });
  },

  // --- MULTIMODAL MEDIA GENERATION ---
  generateImage: async (prompt: string, aspectRatio: string = '16:9') => {
    return request<{
      id: string;
      prompt: string;
      url: string;
      aspectRatio: string;
      createdAt: string;
      cameraLocation?: string;
      threatLevel?: 'low' | 'medium' | 'high' | 'critical';
    }>('/api/media/generate-image', {
      method: 'POST',
      body: JSON.stringify({ prompt, aspectRatio }),
    });
  },

  generateVideo: async (prompt: string, cameraLocation?: string) => {
    return request<{
      id: string;
      prompt: string;
      durationSeconds: number;
      cameraLocation: string;
      createdAt: string;
      status: 'processing' | 'ready' | 'failed';
    }>('/api/media/generate-video', {
      method: 'POST',
      body: JSON.stringify({ prompt, cameraLocation }),
    });
  },

  generateAudio: async (text: string, voiceName?: string) => {
    return request<{
      id: string;
      text: string;
      voiceName: string;
      audioUrl: string;
      type: 'guard_tts';
      durationSeconds: number;
      createdAt: string;
    }>('/api/media/generate-audio', {
      method: 'POST',
      body: JSON.stringify({ text, voiceName }),
    });
  },
};
