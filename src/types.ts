export interface Attachment {
  id: string;
  name: string;
  type: string;
  size: number;
  url?: string;
  data?: string;
}

export interface User {
  id: string;
  email: string;
  displayName: string;
  avatar: string;
  createdAt: string;
}

export interface Conversation {
  id: string;
  userId: string;
  title: string;
  createdAt: string;
  updatedAt: string;
}

export interface Message {
  id: string;
  conversationId: string;
  role: 'user' | 'model';
  content: string;
  attachments?: Attachment[];
  createdAt: string;
}

export interface Memory {
  id: string;
  userId: string;
  key: string;
  value: string;
  createdAt: string;
  updatedAt: string;
}

export interface LiveUsage {
  todayStr: string;
  usedSecondsToday: number;
  usedMinutesToday: number;
  dailyLimitMinutes: number;
  sessionLimitMinutes: number;
  remainingDailySeconds: number;
  remainingDailyMinutes: number;
  isDailyLimitReached: boolean;
}

export interface AppSettings {
  theme: 'dark' | 'dim' | 'midnight';
  model: string;
  autoExtractMemory: boolean;
  soundEffects: boolean;
  streamResponses: boolean;
}

export type ActiveModal = 'none' | 'auth' | 'settings' | 'memory' | 'live' | 'media';

export interface GeneratedImageItem {
  id: string;
  prompt: string;
  url: string; // base64 or CDN URL
  aspectRatio: string;
  createdAt: string;
  cameraLocation?: string;
  threatLevel?: 'low' | 'medium' | 'high' | 'critical';
}

export interface GeneratedVideoItem {
  id: string;
  prompt: string;
  url?: string;
  durationSeconds: number;
  cameraLocation: string;
  createdAt: string;
  status: 'processing' | 'ready' | 'failed';
  thumbnailUrl?: string;
}

export interface GeneratedAudioItem {
  id: string;
  text: string;
  voiceName: string; // e.g. 'Charon' / 'Orus'
  audioUrl: string; // base64 wav or audio URL
  type: 'guard_tts' | 'siren_alarm' | 'door_chime' | 'motion_beep';
  durationSeconds: number;
  createdAt: string;
}

