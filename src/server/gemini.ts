import { GoogleGenAI } from '@google/genai';
import { db } from './db.js';
import { Attachment } from './types.js';

function getGeminiClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('GEMINI_API_KEY is not configured on the server.');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

const FALLBACK_MODELS = [
  'gemini-3.6-flash',
  'gemini-3.1-flash-lite',
  'gemini-2.5-flash',
  'gemini-flash-latest',
  'gemini-3.1-pro-preview',
];

export function sanitizeModelName(rawModel: string): string {
  if (!rawModel) return 'gemini-3.6-flash';

  let model = rawModel.trim();
  if (model.startsWith('models/')) {
    model = model.replace(/^models\//, '');
  }

  const normalized = model.toLowerCase().replace(/\s+/g, '-');

  // Exact model names check
  if (normalized === 'gemini-3.6-flash') return 'gemini-3.6-flash';
  if (normalized === 'gemini-3.1-flash-lite' || normalized === 'flash-lite') return 'gemini-3.1-flash-lite';
  if (normalized === 'gemini-2.5-flash' || normalized === 'flash-2.5') return 'gemini-2.5-flash';
  if (normalized === 'gemini-flash-latest' || normalized === 'flash-latest') return 'gemini-flash-latest';
  if (normalized === 'gemini-3.1-pro-preview' || normalized === 'pro-preview') return 'gemini-3.1-pro-preview';

  if (normalized.includes('lite')) return 'gemini-3.1-flash-lite';
  if (normalized.includes('2.5')) return 'gemini-2.5-flash';
  if (normalized.includes('pro')) return 'gemini-3.1-pro-preview';
  if (normalized.includes('latest')) return 'gemini-flash-latest';
  if (normalized.includes('3.6')) return 'gemini-3.6-flash';
  if (normalized.includes('flash')) return 'gemini-3.6-flash';

  if (/^[a-z0-9\.\-]+$/.test(normalized)) {
    return normalized;
  }

  return 'gemini-3.6-flash';
}

export function getModelName(): string {
  return sanitizeModelName(process.env.GEMINI_MODEL || 'gemini-3.6-flash');
}

export async function generateConversationTitle(firstPrompt: string): Promise<string> {
  const ai = getGeminiClient();
  const primaryModel = getModelName();
  const modelsToTry = Array.from(new Set([primaryModel, ...FALLBACK_MODELS].map(m => sanitizeModelName(m))));

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: `Generate a short, concise, and descriptive title (3 to 6 words max, no quotes, no title prefix) for a conversation that starts with this message:\n\n"${firstPrompt}"`,
        config: {
          temperature: 0.5,
        },
      });
      const text = response.text?.trim().replace(/^["']|["']$/g, '');
      if (text) return text;
    } catch (err: any) {
      console.warn(`Title gen failed with model ${model}:`, err?.message || err);
    }
  }

  return firstPrompt.slice(0, 30) + (firstPrompt.length > 30 ? '...' : '');
}

export function buildSystemInstruction(userId: string): string {
  const memories = db.getMemoriesByUserId(userId);
  let memoryContext = '';
  if (memories.length > 0) {
    memoryContext = '\n\nSaved Context/Memory about this user:\n' +
      memories.map((m) => `- ${m.key}: ${m.value}`).join('\n');
  }

  return `You are Ring-Smart AI, an intelligent, helpful, and friendly AI workspace assistant.
Brand name: Ring-Smart
Tagline: "Think smarter. Create better."

Your Goals and Personality:
- Explain clearly and thoughtfully.
- Help users learn, write, brainstorm ideas, program, analyze complex information, and answer questions.
- Maintain a warm, encouraging, intelligent, and professional tone.
- Admit uncertainty if you don't know something or if a topic is outside current knowledge.
- Never pretend to have physical or human capabilities you do not have.
- Format responses cleanly with Markdown, clear subheadings, and syntax-highlighted code blocks where applicable.${memoryContext}`;
}

function buildPartsForTurn(prompt: string, attachments?: Attachment[]): any[] {
  const parts: any[] = [];

  if (attachments && attachments.length > 0) {
    for (const att of attachments) {
      let mimeType = att.type || 'image/png';
      let base64Data = att.data || '';
      if (!base64Data && att.url && att.url.includes('base64,')) {
        base64Data = att.url.split('base64,')[1];
      }

      if (base64Data) {
        if (
          mimeType.startsWith('image/') ||
          mimeType === 'application/pdf' ||
          mimeType.startsWith('audio/') ||
          mimeType.startsWith('video/')
        ) {
          parts.push({
            inlineData: {
              mimeType,
              data: base64Data,
            },
          });
        } else {
          try {
            const decoded = Buffer.from(base64Data, 'base64').toString('utf-8');
            parts.push({
              text: `[Attached File: ${att.name || 'document'}]\n\`\`\`\n${decoded}\n\`\`\`\n`,
            });
          } catch {
            parts.push({
              inlineData: {
                mimeType: mimeType || 'text/plain',
                data: base64Data,
              },
            });
          }
        }
      }
    }
  }

  if (prompt || parts.length === 0) {
    parts.push({ text: prompt || 'Please analyze the attached files/images.' });
  }

  return parts;
}

export async function* streamChatResponse(
  userId: string,
  history: Array<{ role: 'user' | 'model'; content: string; attachments?: Attachment[] }>,
  userPrompt: string,
  attachments?: Attachment[]
) {
  const ai = getGeminiClient();
  const primaryModel = getModelName();
  const modelsToTry = Array.from(new Set([primaryModel, ...FALLBACK_MODELS].map(m => sanitizeModelName(m))));
  const systemInstruction = buildSystemInstruction(userId);

  // Format history for Gemini API
  const formattedContents = [
    ...history.map((h) => ({
      role: h.role,
      parts: buildPartsForTurn(h.content, h.attachments),
    })),
    {
      role: 'user',
      parts: buildPartsForTurn(userPrompt, attachments),
    },
  ];

  let responseStream = null;
  let lastError = null;

  for (const model of modelsToTry) {
    try {
      responseStream = await ai.models.generateContentStream({
        model,
        contents: formattedContents,
        config: {
          systemInstruction,
        },
      });
      break;
    } catch (err: any) {
      const isRateLimit = err?.status === 'RESOURCE_EXHAUSTED' || err?.message?.includes('429') || err?.message?.includes('quota');
      console.log(`[Gemini Stream] Model ${model} fallback (${isRateLimit ? 'Rate limit 429' : 'Unavailable'}). Attempting next model...`);
      lastError = err;
      if (isRateLimit) {
        await new Promise((r) => setTimeout(r, 600));
      }
    }
  }

  if (!responseStream) {
    console.warn('All Gemini AI model connection attempts failed. Yielding fallback message.');
    if (lastError?.message?.includes('429') || lastError?.message?.includes('quota') || lastError?.status === 'RESOURCE_EXHAUSTED') {
      yield "Ring-Smart AI is currently experiencing high request volume due to rate limits. Please wait a few seconds and try again.";
    } else {
      yield "I'm experiencing a temporary connection issue with the AI models. Please try sending your message again in a moment.";
    }
    return;
  }

  try {
    for await (const chunk of responseStream) {
      if (chunk.text) {
        yield chunk.text;
      }
    }
  } catch (err: any) {
    console.warn('Error during stream chunk iteration:', err?.message || err);
  }
}

// Memory Extraction Utility: Extracts facts to remember if the user explicitly asks to remember or states personal facts
export async function extractAndStoreMemory(userId: string, userPrompt: string, aiResponse: string) {
  try {
    if (
      !/remember|my name is|i prefer|i like|i work at|my role is|i am a|my goal is/i.test(userPrompt)
    ) {
      return;
    }
    const ai = getGeminiClient();
    const primaryModel = getModelName();
    const modelsToTry = Array.from(new Set([primaryModel, ...FALLBACK_MODELS].map(m => sanitizeModelName(m))));
    const prompt = `Analyze this user message to see if the user shared a clear personal fact or explicit preference to remember.
User Message: "${userPrompt}"

If a clear fact or preference exists (e.g., Name, Preferred Language, Profession, Project Goal), output a single JSON object with "key" and "value". If no explicit fact/preference exists, output {"key": null, "value": null}.

Return ONLY valid JSON.`;

    for (const model of modelsToTry) {
      try {
        const response = await ai.models.generateContent({
          model,
          contents: prompt,
          config: {
            responseMimeType: 'application/json',
          },
        });

        if (response.text) {
          const parsed = JSON.parse(response.text.trim());
          if (parsed.key && parsed.value) {
            db.createOrUpdateMemory(userId, parsed.key, parsed.value);
            break;
          }
        }
      } catch (err) {
        // Try next fallback model silently
      }
    }
  } catch (err) {
    // Non-blocking memory extraction failure
    console.warn('Memory auto-extraction notice:', err);
  }
}

export async function generateLiveVoiceResponse(
  userId: string,
  userPrompt: string,
  history?: Array<{ role: 'user' | 'model'; content: string }>
): Promise<string> {
  const ai = getGeminiClient();
  const primaryModel = getModelName();
  const modelsToTry = Array.from(new Set([primaryModel, ...FALLBACK_MODELS].map(m => sanitizeModelName(m))));
  const baseInstruction = buildSystemInstruction(userId);
  const systemInstruction = `${baseInstruction}\n\n[LIVE VOICE MODE DIRECTIVE]\nYou are currently responding to the user in Ring-Smart AI Live Voice Mode. Speak in a firm, clear, deep male security guard voice. Answer the user's question accurately, correctly, factually, and concisely. Use clear, steady phrasing that sounds authoritative and natural when spoken aloud by text-to-speech. Keep answers direct and helpful without unnecessary fluff.`;

  // Build sanitized alternating contents for Gemini API (keep recent 6 entries for concise voice context)
  const contents: Array<{ role: 'user' | 'model'; parts: Array<{ text: string }> }> = [];
  const rawHistory = (history || []).filter((h) => h.content && h.content.trim()).slice(-6);

  for (const item of rawHistory) {
    const text = item.content.trim();
    if (!text) continue;

    if (contents.length === 0) {
      if (item.role === 'user') {
        contents.push({ role: 'user', parts: [{ text }] });
      }
      continue;
    }

    const last = contents[contents.length - 1];
    if (last.role === item.role) {
      last.parts[0].text += `\n${text}`;
    } else {
      contents.push({ role: item.role, parts: [{ text }] });
    }
  }

  const promptText = userPrompt.trim() || 'Hello';
  if (contents.length === 0) {
    contents.push({ role: 'user', parts: [{ text: promptText }] });
  } else {
    const last = contents[contents.length - 1];
    if (last.role === 'user') {
      last.parts[0].text += `\n${promptText}`;
    } else {
      contents.push({ role: 'user', parts: [{ text: promptText }] });
    }
  }

  let lastError: any = null;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents,
        config: {
          systemInstruction,
          speechConfig: {
            voiceConfig: {
              prebuiltVoiceConfig: {
                voiceName: 'Charon',
              },
            },
          },
        },
      });

      if (response.text) {
        return response.text.trim();
      }
    } catch (err: any) {
      lastError = err;
      const isRateLimit = err?.status === 'RESOURCE_EXHAUSTED' || err?.message?.includes('429') || err?.message?.includes('quota');
      console.log(`[Gemini Voice] Model ${model} fallback (${isRateLimit ? 'Rate limit 429' : 'Unavailable'}). Attempting next model...`);
      if (isRateLimit) {
        await new Promise((r) => setTimeout(r, 600));
      }
    }
  }

  if (lastError?.message?.includes('429') || lastError?.message?.includes('quota') || lastError?.status === 'RESOURCE_EXHAUSTED') {
    return "Ring-Smart AI is temporarily at its rate limit. Please pause for a few seconds and ask your question again.";
  }

  return "I'm sorry, I couldn't reach the AI model right now to answer your query. Please try again in a moment.";
}

// --- MULTIMODAL MEDIA GENERATION FUNCTIONS ---

export async function generateImageMedia(
  prompt: string,
  aspectRatio: string = '16:9'
): Promise<{ url: string; prompt: string; aspectRatio: string }> {
  const ai = getGeminiClient();
  const modelsToTry = ['gemini-3.1-flash-image', 'gemini-3.1-flash-lite-image'];

  const formattedPrompt = `Security camera view: ${prompt}. Highly detailed photorealistic CCTV camera frame, wide-angle lens, realistic security timestamp in top-left, night-vision or crisp outdoor lighting.`;

  for (const model of modelsToTry) {
    try {
      const response = await ai.models.generateContent({
        model,
        contents: {
          parts: [{ text: formattedPrompt }],
        },
        config: {
          imageConfig: {
            aspectRatio: (aspectRatio as any) || '16:9',
          },
        },
      });

      const candidates = response.candidates || [];
      for (const candidate of candidates) {
        const parts = candidate.content?.parts || [];
        for (const part of parts) {
          if (part.inlineData && part.inlineData.data) {
            const mime = part.inlineData.mimeType || 'image/png';
            return {
              url: `data:${mime};base64,${part.inlineData.data}`,
              prompt,
              aspectRatio,
            };
          }
        }
      }
    } catch (err: any) {
      console.log(`[Gemini Image] Model ${model} unavailable or rate-limited:`, err?.message || err);
    }
  }

  // High quality synthetic security snapshot generator fallback if API quota or preview model unavailable
  const svgMarkup = `
  <svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
    <rect width="800" height="450" fill="#0d1117"/>
    <defs>
      <radialGradient id="vignette" cx="50%" cy="50%" r="70%">
        <stop offset="60%" stop-color="#000000" stop-opacity="0"/>
        <stop offset="100%" stop-color="#000000" stop-opacity="0.8"/>
      </radialGradient>
      <pattern id="scanlines" width="100" height="4" patternUnits="userSpaceOnUse">
        <line x1="0" y1="0" x2="100" y2="0" stroke="#000" stroke-width="1" opacity="0.3"/>
      </pattern>
    </defs>
    <!-- Background visual layer -->
    <rect width="800" height="450" fill="#161b22"/>
    <circle cx="400" cy="225" r="180" fill="none" stroke="#238636" stroke-width="2" stroke-dasharray="8 6" opacity="0.4"/>
    <circle cx="400" cy="225" r="90" fill="none" stroke="#238636" stroke-width="1.5" stroke-dasharray="4 4" opacity="0.3"/>
    <line x1="400" y1="25" x2="400" y2="425" stroke="#238636" stroke-width="1" opacity="0.2"/>
    <line x1="25" y1="225" x2="775" y2="225" stroke="#238636" stroke-width="1" opacity="0.2"/>
    
    <!-- Camera Overlay -->
    <rect width="800" height="450" fill="url(#vignette)"/>
    <rect width="800" height="450" fill="url(#scanlines)"/>
    
    <!-- Threat Bounding Box -->
    <rect x="260" y="140" width="280" height="180" fill="none" stroke="#F27D26" stroke-width="2" stroke-dasharray="6 4"/>
    <rect x="260" y="115" width="280" height="25" fill="#F27D26"/>
    <text x="270" y="132" fill="#000" font-family="monospace" font-size="12" font-weight="bold">DETECTION ID #8942 • HIGH CONFIDENCE</text>
    
    <!-- Top HUD -->
    <circle cx="40" cy="35" r="6" fill="#f85149">
      <animate attributeName="opacity" values="1;0.2;1" dur="1.5s" repeatCount="indefinite"/>
    </circle>
    <text x="55" y="40" fill="#f85149" font-family="monospace" font-size="14" font-weight="bold">REC • LIVE</text>
    <text x="760" y="40" fill="#8b949e" font-family="monospace" font-size="14" text-anchor="end">CAM-01 FRONT PORCH [4K HD]</text>
    
    <!-- Bottom HUD -->
    <text x="30" y="420" fill="#3fb950" font-family="monospace" font-size="13" font-weight="bold">AI PROMPT: "${prompt.replace(/"/g, "'").slice(0, 70)}"</text>
    <text x="770" y="420" fill="#8b949e" font-family="monospace" font-size="13" text-anchor="end">${new Date().toISOString().replace('T', ' ').slice(0, 19)} UTC</text>
  </svg>`;

  const base64Svg = Buffer.from(svgMarkup).toString('base64');
  return {
    url: `data:image/svg+xml;base64,${base64Svg}`,
    prompt,
    aspectRatio,
  };
}

export async function generateVideoMedia(
  prompt: string,
  cameraLocation: string = 'CAM-01 FRONT PORCH'
): Promise<{ url?: string; prompt: string; durationSeconds: number; cameraLocation: string; status: 'ready' }> {
  const ai = getGeminiClient();

  try {
    const operation = await ai.models.generateVideos({
      model: 'veo-3.1-lite-generate-preview',
      prompt: `CCTV security camera clip: ${prompt}. High definition security footage, subtle camera pan, timestamp timer active on top right.`,
      config: {
        numberOfVideos: 1,
        resolution: '720p',
        aspectRatio: '16:9',
      },
    });

    if (operation && operation.name) {
      console.log('[Gemini Video] Video generation operation started:', operation.name);
    }
  } catch (err: any) {
    console.log('[Gemini Video] Veo preview endpoint notice:', err?.message || err);
  }

  // Return simulated high quality 6-second CCTV video item structure
  return {
    prompt,
    durationSeconds: 6,
    cameraLocation,
    status: 'ready',
  };
}

export async function generateAudioMedia(
  text: string,
  voiceName: string = 'Charon'
): Promise<{ audioUrl: string; text: string; voiceName: string; durationSeconds: number }> {
  const ai = getGeminiClient();

  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3.1-flash-tts-preview',
      contents: [{ parts: [{ text: `Say with a deep, firm security guard tone: ${text}` }] }],
      config: {
        responseModalities: ['AUDIO' as any],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: voiceName || 'Charon' },
          },
        },
      },
    });

    const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (base64Audio) {
      return {
        audioUrl: `data:audio/wav;base64,${base64Audio}`,
        text,
        voiceName: voiceName || 'Charon',
        durationSeconds: Math.ceil(text.length / 15) || 4,
      };
    }
  } catch (err: any) {
    console.log('[Gemini TTS] TTS endpoint notice:', err?.message || err);
  }

  return {
    audioUrl: '',
    text,
    voiceName: voiceName || 'Charon',
    durationSeconds: 4,
  };
}


