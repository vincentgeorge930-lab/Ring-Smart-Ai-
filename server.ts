import express, { Response } from 'express';
import http from 'http';
import path from 'path';
import cookieParser from 'cookie-parser';
import { WebSocketServer, WebSocket } from 'ws';
import { createServer as createViteServer } from 'vite';

import { db } from './src/server/db.js';
import {
  hashPassword,
  comparePassword,
  generateToken,
  authenticateToken,
  AuthenticatedRequest,
} from './src/server/auth.js';
import {
  generateConversationTitle,
  streamChatResponse,
  extractAndStoreMemory,
  generateLiveVoiceResponse,
  getModelName,
  generateImageMedia,
  generateVideoMedia,
  generateAudioMedia,
} from './src/server/gemini.js';
import { User, Conversation, Message, LiveUsage } from './src/server/types.js';

const PORT = 3000;
const HOST = '0.0.0.0';

// Live Limits (in Minutes)
const LIVE_SESSION_LIMIT_MINUTES = parseInt(process.env.LIVE_SESSION_LIMIT_MINUTES || '60', 10);
const LIVE_DAILY_LIMIT_MINUTES = parseInt(process.env.LIVE_DAILY_LIMIT_MINUTES || '1440', 10);

async function startServer() {
  const app = express();
  const server = http.createServer(app);

  app.use(express.json({ limit: '50mb' }));
  app.use(cookieParser());

  // --- AUTHENTICATION ENDPOINTS ---

  app.post('/api/auth/register', (req, res) => {
    try {
      const { email, password, displayName, avatar } = req.body;
      if (!email || !password || !displayName) {
        return res.status(400).json({ error: 'Email, password, and display name are required.' });
      }

      if (db.findUserByEmail(email)) {
        return res.status(400).json({ error: 'An account with this email already exists.' });
      }

      const newUser: User = {
        id: `usr_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        email: email.trim().toLowerCase(),
        displayName: displayName.trim(),
        avatar: avatar || 'https://images.unsplash.com/photo-1534528741775-53994a69daeb?w=150&auto=format&fit=crop&q=80',
        passwordHash: hashPassword(password),
        createdAt: new Date().toISOString(),
      };

      db.createUser(newUser);
      const token = generateToken(newUser);

      res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      const { passwordHash, ...userWithoutPassword } = newUser;
      res.json({ token, user: userWithoutPassword });
    } catch (err) {
      console.error('Registration error:', err);
      res.status(500).json({ error: 'Registration failed. Please try again.' });
    }
  });

  app.post('/api/auth/login', (req, res) => {
    try {
      const { email, password } = req.body;
      if (!email || !password) {
        return res.status(400).json({ error: 'Email and password are required.' });
      }

      const user = db.findUserByEmail(email);
      if (!user || !comparePassword(password, user.passwordHash)) {
        return res.status(401).json({ error: 'Invalid email or password.' });
      }

      const token = generateToken(user);
      res.cookie('token', token, {
        httpOnly: true,
        secure: process.env.NODE_ENV === 'production',
        maxAge: 7 * 24 * 60 * 60 * 1000,
      });

      const { passwordHash, ...userWithoutPassword } = user;
      res.json({ token, user: userWithoutPassword });
    } catch (err) {
      console.error('Login error:', err);
      res.status(500).json({ error: 'Sign in failed. Please try again.' });
    }
  });

  app.post('/api/auth/logout', (req, res) => {
    res.clearCookie('token');
    res.json({ success: true, message: 'Signed out successfully.' });
  });

  app.get('/api/auth/me', authenticateToken, (req: AuthenticatedRequest, res) => {
    if (!req.user) return res.status(401).json({ error: 'Not authenticated' });
    const { passwordHash, ...userWithoutPassword } = req.user;
    res.json({ user: userWithoutPassword });
  });

  // --- CONVERSATIONS API ---

  app.get('/api/conversations', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const conversations = db.getConversationsByUserId(userId);
    res.json({ conversations });
  });

  app.post('/api/conversations', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const { title } = req.body;
    const newConv: Conversation = {
      id: `conv_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      userId,
      title: title || 'New Conversation',
      createdAt: new Date().toISOString(),
      updatedAt: new Date().toISOString(),
    };
    db.createConversation(newConv);
    res.json({ conversation: newConv });
  });

  app.get('/api/conversations/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const convId = req.params.id;
    const conversation = db.getConversationById(convId, userId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    const messages = db.getMessagesByConversationId(convId, userId);
    res.json({ conversation, messages });
  });

  app.patch('/api/conversations/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const convId = req.params.id;
    const { title } = req.body;
    if (!title || typeof title !== 'string') {
      return res.status(400).json({ error: 'Valid title is required.' });
    }
    const updated = db.updateConversationTitle(convId, userId, title.trim());
    if (!updated) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }
    res.json({ conversation: updated });
  });

  app.delete('/api/conversations/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const convId = req.params.id;
    const success = db.deleteConversation(convId, userId);
    if (!success) {
      return res.status(404).json({ error: 'Conversation not found or unauthorized.' });
    }
    res.json({ success: true });
  });

  // --- STREAMING CHAT API ---

  app.post('/api/conversations/:id/messages', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.id;
    const convId = req.params.id;
    const { content, attachments } = req.body;

    const userText = typeof content === 'string' ? content.trim() : '';
    const hasAttachments = Array.isArray(attachments) && attachments.length > 0;

    if (!userText && !hasAttachments) {
      return res.status(400).json({ error: 'Message content or attachments required.' });
    }

    const conversation = db.getConversationById(convId, userId);
    if (!conversation) {
      return res.status(404).json({ error: 'Conversation not found.' });
    }

    // Save user message
    const userMsg: Message = {
      id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      conversationId: convId,
      role: 'user',
      content: userText || `[Sent ${attachments.length} attachment(s)]`,
      attachments: hasAttachments ? attachments : undefined,
      createdAt: new Date().toISOString(),
    };
    db.createMessage(userMsg, userId);

    // Get existing messages for history
    const existingMessages = db.getMessagesByConversationId(convId, userId);
    const history = existingMessages.slice(0, -1).map((m) => ({
      role: m.role,
      content: m.content,
      attachments: m.attachments,
    }));

    // Auto-update conversation title if it's default 'New Conversation'
    if (conversation.title === 'New Conversation' && history.length === 0) {
      const promptForTitle = userText || (hasAttachments ? `Analyze ${attachments[0]?.name || 'attached file'}` : 'New Conversation');
      generateConversationTitle(promptForTitle).then((autoTitle) => {
        db.updateConversationTitle(convId, userId, autoTitle);
      }).catch(console.error);
    }

    // Set Server-Sent Events headers
    res.setHeader('Content-Type', 'text/event-stream');
    res.setHeader('Cache-Control', 'no-cache');
    res.setHeader('Connection', 'keep-alive');

    let fullAiResponse = '';

    try {
      const stream = streamChatResponse(userId, history, userText, hasAttachments ? attachments : undefined);
      for await (const chunk of stream) {
        fullAiResponse += chunk;
        res.write(`data: ${JSON.stringify({ chunk })}\n\n`);
      }

      // Save AI message to DB once finished
      const aiMsg: Message = {
        id: `msg_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        conversationId: convId,
        role: 'model',
        content: fullAiResponse,
        createdAt: new Date().toISOString(),
      };
      db.createMessage(aiMsg, userId);

      // Async memory extraction
      if (userText) {
        extractAndStoreMemory(userId, userText, fullAiResponse).catch(console.error);
      }

      res.write(`data: ${JSON.stringify({ done: true, messageId: aiMsg.id })}\n\n`);
      res.end();
    } catch (err: any) {
      console.error('Gemini streaming error:', err);
      const errorMessage = 'Ring-Smart couldn\'t complete that response. Please try again.';
      res.write(`data: ${JSON.stringify({ error: errorMessage })}\n\n`);
      res.end();
    }
  });

  // --- MEMORY API ---

  app.get('/api/memory', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const memories = db.getMemoriesByUserId(userId);
    res.json({ memories });
  });

  app.post('/api/memory', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const { key, value } = req.body;
    if (!key || !value) {
      return res.status(400).json({ error: 'Key and value are required.' });
    }
    const memory = db.createOrUpdateMemory(userId, key.trim(), value.trim());
    res.json({ memory });
  });

  app.delete('/api/memory/:id', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const memoryId = req.params.id;
    const success = db.deleteMemory(memoryId, userId);
    if (!success) {
      return res.status(404).json({ error: 'Memory record not found.' });
    }
    res.json({ success: true });
  });

  app.delete('/api/memory', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    db.clearAllMemories(userId);
    res.json({ success: true, message: 'All memories cleared.' });
  });

  // --- LIVE MODE USAGE API ---

  app.get('/api/live/usage', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const todayStr = new Date().toISOString().split('T')[0];
    const totalUsedSecondsToday = db.getLiveUsageToday(userId, todayStr);
    const dailyLimitSeconds = LIVE_DAILY_LIMIT_MINUTES * 60;
    const sessionLimitSeconds = LIVE_SESSION_LIMIT_MINUTES * 60;
    const remainingDailySeconds = Math.max(0, dailyLimitSeconds - totalUsedSecondsToday);

    res.json({
      todayStr,
      usedSecondsToday: totalUsedSecondsToday,
      usedMinutesToday: Math.round((totalUsedSecondsToday / 60) * 10) / 10,
      dailyLimitMinutes: LIVE_DAILY_LIMIT_MINUTES,
      sessionLimitMinutes: LIVE_SESSION_LIMIT_MINUTES,
      remainingDailySeconds,
      remainingDailyMinutes: Math.round((remainingDailySeconds / 60) * 10) / 10,
      isDailyLimitReached: remainingDailySeconds <= 0,
    });
  });

  app.post('/api/live/start', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const todayStr = new Date().toISOString().split('T')[0];
    const totalUsedSecondsToday = db.getLiveUsageToday(userId, todayStr);
    const dailyLimitSeconds = LIVE_DAILY_LIMIT_MINUTES * 60;

    if (totalUsedSecondsToday >= dailyLimitSeconds) {
      return res.json({
        allowed: false,
        sessionMaxSeconds: 0,
        sessionId: '',
        message: "You've reached today's Ring-Smart Live limit. You can continue using Ring-Smart normally.",
        isLimitReached: true,
      });
    }

    const sessionMaxSeconds = Math.min(
      LIVE_SESSION_LIMIT_MINUTES * 60,
      dailyLimitSeconds - totalUsedSecondsToday
    );

    res.json({
      allowed: true,
      sessionMaxSeconds,
      sessionId: `live_sess_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
    });
  });

  app.post('/api/live/reset', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const todayStr = new Date().toISOString().split('T')[0];
    db.resetLiveUsageToday(userId, todayStr);
    res.json({ success: true, message: 'Live Mode session activated and reset successfully.' });
  });

  app.post('/api/live/record', authenticateToken, (req: AuthenticatedRequest, res) => {
    const userId = req.user!.id;
    const { durationSeconds, sessionStartedAt, sessionEndedAt } = req.body;
    const seconds = Math.max(1, parseInt(durationSeconds || '0', 10));

    if (seconds <= 0) {
      return res.status(400).json({ error: 'Invalid duration.' });
    }

    const todayStr = new Date().toISOString().split('T')[0];
    const usage: LiveUsage = {
      id: `live_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
      userId,
      sessionStartedAt: sessionStartedAt || new Date().toISOString(),
      sessionEndedAt: sessionEndedAt || new Date().toISOString(),
      durationSeconds: seconds,
      usageDate: todayStr,
    };

    db.recordLiveUsage(usage);
    res.json({ success: true, recordedSeconds: seconds });
  });

  app.post('/api/live/chat', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    const userId = req.user!.id;
    const { prompt, history } = req.body;

    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }

    try {
      const responseText = await generateLiveVoiceResponse(userId, prompt.trim(), history);
      res.json({ response: responseText });
    } catch (err: any) {
      console.error('Error generating live voice response:', err);
      res.status(500).json({ error: 'Failed to generate live response.' });
    }
  });

  // --- MULTIMODAL MEDIA API ROUTES ---

  app.post('/api/media/generate-image', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    const { prompt, aspectRatio } = req.body;
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }

    try {
      const imageResult = await generateImageMedia(prompt.trim(), aspectRatio || '16:9');
      res.json({
        id: `img_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        prompt: prompt.trim(),
        url: imageResult.url,
        aspectRatio: imageResult.aspectRatio,
        createdAt: new Date().toISOString(),
        cameraLocation: 'CAM-01 FRONT PORCH',
        threatLevel: 'medium',
      });
    } catch (err: any) {
      console.error('Error in /api/media/generate-image:', err);
      res.status(500).json({ error: 'Image generation failed.' });
    }
  });

  app.post('/api/media/generate-video', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    const { prompt, cameraLocation } = req.body;
    if (!prompt || typeof prompt !== 'string' || !prompt.trim()) {
      return res.status(400).json({ error: 'Prompt is required.' });
    }

    try {
      const videoResult = await generateVideoMedia(prompt.trim(), cameraLocation || 'CAM-01 FRONT PORCH');
      res.json({
        id: `vid_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        prompt: prompt.trim(),
        durationSeconds: videoResult.durationSeconds,
        cameraLocation: videoResult.cameraLocation,
        createdAt: new Date().toISOString(),
        status: 'ready',
      });
    } catch (err: any) {
      console.error('Error in /api/media/generate-video:', err);
      res.status(500).json({ error: 'Video replay generation failed.' });
    }
  });

  app.post('/api/media/generate-audio', authenticateToken, async (req: AuthenticatedRequest, res: Response) => {
    const { text, voiceName } = req.body;
    if (!text || typeof text !== 'string' || !text.trim()) {
      return res.status(400).json({ error: 'Text is required.' });
    }

    try {
      const audioResult = await generateAudioMedia(text.trim(), voiceName || 'Charon');
      res.json({
        id: `aud_${Date.now()}_${Math.random().toString(36).substr(2, 6)}`,
        text: text.trim(),
        voiceName: audioResult.voiceName,
        audioUrl: audioResult.audioUrl,
        type: 'guard_tts',
        durationSeconds: audioResult.durationSeconds,
        createdAt: new Date().toISOString(),
      });
    } catch (err: any) {
      console.error('Error in /api/media/generate-audio:', err);
      res.status(500).json({ error: 'Audio generation failed.' });
    }
  });

  // --- CONFIG / METADATA ROUTE ---
  app.get('/api/config', (req, res) => {
    res.json({
      brand: 'Ring-Smart',
      tagline: 'Think smarter. Create better.',
      model: getModelName(),
      liveSessionLimitMinutes: LIVE_SESSION_LIMIT_MINUTES,
      liveDailyLimitMinutes: LIVE_DAILY_LIMIT_MINUTES,
    });
  });

  // --- WEBSOCKET SERVER FOR LIVE MODE AUDIO STREAMING ---
  const wss = new WebSocketServer({ noServer: true });

  server.on('upgrade', (request, socket, head) => {
    const pathname = new URL(request.url || '', `http://${request.headers.host}`).pathname;
    if (pathname === '/live') {
      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } else {
      socket.destroy();
    }
  });

  wss.on('connection', (ws: WebSocket) => {
    ws.on('message', (message: Buffer) => {
      // Echo audio packet acknowledgment or relay voice commands
      try {
        const payload = JSON.parse(message.toString());
        if (payload.type === 'ping') {
          ws.send(JSON.stringify({ type: 'pong' }));
        }
      } catch (e) {
        // Raw audio frame handling
      }
    });
  });

  // --- VITE MIDDLEWARE SETUP ---
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.join(process.cwd(), 'dist');
    app.use(express.static(distPath));
    app.get('*all', (req, res) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  server.listen(PORT, HOST, () => {
    console.log(`Ring-Smart AI server running at http://${HOST}:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
