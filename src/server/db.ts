import fs from 'fs';
import path from 'path';
import { DatabaseSchema, User, Conversation, Message, Memory, LiveUsage } from './types.js';

const DATA_DIR = path.join(process.cwd(), 'data');
const DB_FILE = path.join(DATA_DIR, 'db.json');

const defaultData: DatabaseSchema = {
  users: [],
  conversations: [],
  messages: [],
  memories: [],
  liveUsages: [],
};

class DatabaseEngine {
  private data: DatabaseSchema;

  constructor() {
    this.ensureDataDir();
    this.data = this.load();
  }

  private ensureDataDir() {
    if (!fs.existsSync(DATA_DIR)) {
      fs.mkdirSync(DATA_DIR, { recursive: true });
    }
  }

  private load(): DatabaseSchema {
    try {
      if (fs.existsSync(DB_FILE)) {
        const raw = fs.readFileSync(DB_FILE, 'utf-8');
        const parsed = JSON.parse(raw);
        return {
          users: parsed.users || [],
          conversations: parsed.conversations || [],
          messages: parsed.messages || [],
          memories: parsed.memories || [],
          liveUsages: parsed.liveUsages || [],
        };
      }
    } catch (err) {
      console.error('Error reading database file, resetting to default schema:', err);
    }
    this.saveData(defaultData);
    return defaultData;
  }

  private saveData(data: DatabaseSchema) {
    try {
      this.ensureDataDir();
      const tmpFile = `${DB_FILE}.tmp`;
      fs.writeFileSync(tmpFile, JSON.stringify(data, null, 2), 'utf-8');
      fs.renameSync(tmpFile, DB_FILE);
    } catch (err) {
      console.error('Error saving database file:', err);
    }
  }

  private save() {
    this.saveData(this.data);
  }

  // --- USERS ---
  createUser(user: User): User {
    this.data.users.push(user);
    this.save();
    return user;
  }

  findUserByEmail(email: string): User | undefined {
    return this.data.users.find((u) => u.email.toLowerCase() === email.toLowerCase());
  }

  findUserById(id: string): User | undefined {
    return this.data.users.find((u) => u.id === id);
  }

  updateUser(id: string, updates: Partial<User>): User | undefined {
    const user = this.findUserById(id);
    if (!user) return undefined;
    Object.assign(user, updates);
    this.save();
    return user;
  }

  // --- CONVERSATIONS ---
  getConversationsByUserId(userId: string): Conversation[] {
    return this.data.conversations
      .filter((c) => c.userId === userId)
      .sort((a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime());
  }

  getConversationById(id: string, userId: string): Conversation | undefined {
    const conv = this.data.conversations.find((c) => c.id === id);
    if (!conv || conv.userId !== userId) return undefined;
    return conv;
  }

  createConversation(conv: Conversation): Conversation {
    this.data.conversations.push(conv);
    this.save();
    return conv;
  }

  updateConversationTitle(id: string, userId: string, title: string): Conversation | undefined {
    const conv = this.getConversationById(id, userId);
    if (!conv) return undefined;
    conv.title = title;
    conv.updatedAt = new Date().toISOString();
    this.save();
    return conv;
  }

  touchConversation(id: string) {
    const conv = this.data.conversations.find((c) => c.id === id);
    if (conv) {
      conv.updatedAt = new Date().toISOString();
      this.save();
    }
  }

  deleteConversation(id: string, userId: string): boolean {
    const convIndex = this.data.conversations.findIndex((c) => c.id === id && c.userId === userId);
    if (convIndex === -1) return false;
    this.data.conversations.splice(convIndex, 1);
    // Delete associated messages
    this.data.messages = this.data.messages.filter((m) => m.conversationId !== id);
    this.save();
    return true;
  }

  // --- MESSAGES ---
  getMessagesByConversationId(conversationId: string, userId: string): Message[] {
    const conv = this.getConversationById(conversationId, userId);
    if (!conv) return [];
    return this.data.messages
      .filter((m) => m.conversationId === conversationId)
      .sort((a, b) => new Date(a.createdAt).getTime() - new Date(b.createdAt).getTime());
  }

  createMessage(message: Message, userId: string): Message | undefined {
    const conv = this.getConversationById(message.conversationId, userId);
    if (!conv) return undefined;
    this.data.messages.push(message);
    this.touchConversation(conv.id);
    this.save();
    return message;
  }

  // --- MEMORY ---
  getMemoriesByUserId(userId: string): Memory[] {
    return this.data.memories.filter((m) => m.userId === userId);
  }

  createOrUpdateMemory(userId: string, key: string, value: string): Memory {
    const existing = this.data.memories.find(
      (m) => m.userId === userId && m.key.toLowerCase() === key.toLowerCase()
    );
    const now = new Date().toISOString();
    if (existing) {
      existing.value = value;
      existing.updatedAt = now;
      this.save();
      return existing;
    }
    const memory: Memory = {
      id: `mem_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      userId,
      key,
      value,
      createdAt: now,
      updatedAt: now,
    };
    this.data.memories.push(memory);
    this.save();
    return memory;
  }

  deleteMemory(id: string, userId: string): boolean {
    const idx = this.data.memories.findIndex((m) => m.id === id && m.userId === userId);
    if (idx === -1) return false;
    this.data.memories.splice(idx, 1);
    this.save();
    return true;
  }

  clearAllMemories(userId: string): boolean {
    this.data.memories = this.data.memories.filter((m) => m.userId !== userId);
    this.save();
    return true;
  }

  // --- LIVE USAGE ---
  getLiveUsageToday(userId: string, dateStr: string): number {
    const usages = this.data.liveUsages.filter(
      (u) => u.userId === userId && u.usageDate === dateStr
    );
    return usages.reduce((sum, u) => sum + u.durationSeconds, 0);
  }

  recordLiveUsage(usage: LiveUsage): LiveUsage {
    this.data.liveUsages.push(usage);
    this.save();
    return usage;
  }

  resetLiveUsageToday(userId: string, dateStr: string): void {
    this.data.liveUsages = this.data.liveUsages.filter(
      (u) => !(u.userId === userId && u.usageDate === dateStr)
    );
    this.save();
  }
}

export const db = new DatabaseEngine();
