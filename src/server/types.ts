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
  passwordHash: string;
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
  id: string;
  userId: string;
  sessionStartedAt: string;
  sessionEndedAt: string;
  durationSeconds: number;
  usageDate: string; // YYYY-MM-DD
}

export interface DatabaseSchema {
  users: User[];
  conversations: Conversation[];
  messages: Message[];
  memories: Memory[];
  liveUsages: LiveUsage[];
}
