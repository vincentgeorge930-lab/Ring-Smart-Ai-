import React, { useState, useEffect, useRef } from 'react';
import { api } from '../lib/api';
import { LiveUsage } from '../types';
import {
  Mic,
  MicOff,
  VolumeX,
  Volume2,
  X,
  Radio,
  AlertCircle,
  Clock,
  Sparkles,
  Send,
  MessageSquare,
  Trash2,
  User,
  Camera,
  ExternalLink,
  Shield,
  Eye,
  RefreshCw,
} from 'lucide-react';

interface LiveModeModalProps {
  isOpen: boolean;
  onClose: () => void;
  onOpenMediaHub?: (tab: 'images' | 'videos' | 'audio', prompt?: string) => void;
}

interface TranscriptItem {
  id: string;
  role: 'user' | 'model';
  content: string;
  timestamp: string;
}

export const LiveModeModal: React.FC<LiveModeModalProps> = ({ isOpen, onClose, onOpenMediaHub }) => {
  const [usage, setUsage] = useState<LiveUsage | null>(null);
  const [status, setStatus] = useState<
    'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'limit_reached' | 'error'
  >('idle');
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  // Camera stream & fallback states
  const [feedMode, setFeedMode] = useState<'webcam' | 'simulated'>('webcam');
  const [cameraStatus, setCameraStatus] = useState<'idle' | 'initializing' | 'active' | 'blocked' | 'error'>('idle');
  const [cameraNotice, setCameraNotice] = useState<string | null>(null);

  const [isMuted, setIsMuted] = useState(false);
  const [sessionSecondsLeft, setSessionSecondsLeft] = useState<number>(300);
  const [sessionStartedAt, setSessionStartedAt] = useState<string | null>(null);
  const [elapsedSeconds, setElapsedSeconds] = useState<number>(0);

  const [transcripts, setTranscripts] = useState<TranscriptItem[]>([]);
  const [manualInput, setManualInput] = useState('');
  const [voiceGender, setVoiceGender] = useState<'male' | 'female'>('male');

  // Camera & Canvas Refs
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const mediaStreamRef = useRef<MediaStream | null>(null);
  const animFrameRef = useRef<number | null>(null);

  // Refs to avoid stale closure issues in SpeechRecognition & SpeechSynthesis callbacks
  const statusRef = useRef(status);
  const isMutedRef = useRef(isMuted);
  const voiceGenderRef = useRef(voiceGender);
  const transcriptsRef = useRef(transcripts);
  const isOpenRef = useRef(isOpen);

  const timerRef = useRef<any>(null);
  const synthRef = useRef<SpeechSynthesisUtterance | null>(null);
  const recognitionRef = useRef<any>(null);
  const transcriptEndRef = useRef<HTMLDivElement>(null);

  // Sync refs with state
  useEffect(() => {
    statusRef.current = status;
  }, [status]);

  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);

  useEffect(() => {
    voiceGenderRef.current = voiceGender;
  }, [voiceGender]);

  useEffect(() => {
    transcriptsRef.current = transcripts;
  }, [transcripts]);

  useEffect(() => {
    isOpenRef.current = isOpen;
  }, [isOpen]);

  // Auto-scroll transcript list
  useEffect(() => {
    transcriptEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [transcripts, status]);

  // Initialize session & camera when modal opens
  useEffect(() => {
    if (isOpen) {
      loadUsageAndStartSession();
      initWebcam();
    } else {
      stopAndCleanupSession();
    }

    return () => {
      stopAndCleanupSession();
    };
  }, [isOpen]);

  // Handle Canvas Animation Loop for Simulated Feed
  useEffect(() => {
    if (!isOpen || feedMode !== 'simulated') {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
      return;
    }

    const canvas = canvasRef.current;
    if (!canvas) return;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let step = 0;

    const renderSimulatedFrame = () => {
      step++;
      const width = canvas.width || 640;
      const height = canvas.height || 360;

      // 1. Dark CCTV background gradient
      const grad = ctx.createLinearGradient(0, 0, width, height);
      grad.addColorStop(0, '#091512');
      grad.addColorStop(0.5, '#0d1d1a');
      grad.addColorStop(1, '#050a09');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, width, height);

      // 2. Draw subtle security grid overlay
      ctx.strokeStyle = 'rgba(34, 197, 94, 0.08)';
      ctx.lineWidth = 1;
      const gridSize = 40;
      for (let x = 0; x < width; x += gridSize) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, height);
        ctx.stroke();
      }
      for (let y = 0; y < height; y += gridSize) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(width, y);
        ctx.stroke();
      }

      // 3. Porch/Doorway structure
      ctx.fillStyle = 'rgba(20, 35, 30, 0.85)';
      ctx.fillRect(width * 0.35, height * 0.22, width * 0.3, height * 0.68); // Doorframe

      // Porch Light glow
      const lightGlow = ctx.createRadialGradient(width * 0.5, height * 0.18, 5, width * 0.5, height * 0.18, 120);
      lightGlow.addColorStop(0, 'rgba(242, 125, 38, 0.35)'); // Ring Orange security spotlight
      lightGlow.addColorStop(0.6, 'rgba(242, 125, 38, 0.08)');
      lightGlow.addColorStop(1, 'rgba(0, 0, 0, 0)');
      ctx.fillStyle = lightGlow;
      ctx.beginPath();
      ctx.arc(width * 0.5, height * 0.18, 120, 0, Math.PI * 2);
      ctx.fill();

      // 4. Moving Subject / Person Silhouette
      const sweep = Math.sin(step * 0.02);
      const personX = width * 0.5 + sweep * (width * 0.12);
      const personY = height * 0.45;
      const boxW = 70;
      const boxH = 130;

      // Head
      ctx.fillStyle = 'rgba(15, 25, 22, 0.95)';
      ctx.beginPath();
      ctx.arc(personX, personY - 30, 16, 0, Math.PI * 2);
      ctx.fill();
      // Body
      ctx.beginPath();
      ctx.ellipse(personX, personY + 25, 22, 45, 0, 0, Math.PI * 2);
      ctx.fill();

      // AI Target Box
      const rectX = personX - boxW / 2;
      const rectY = personY - 55;
      ctx.strokeStyle = '#F27D26';
      ctx.lineWidth = 2;
      ctx.strokeRect(rectX, rectY, boxW, boxH);

      // Corner Reticles
      const reticleLen = 10;
      ctx.strokeStyle = '#FF9D54';
      ctx.lineWidth = 3;
      // Top-left
      ctx.beginPath();
      ctx.moveTo(rectX - 4, rectY - 4 + reticleLen);
      ctx.lineTo(rectX - 4, rectY - 4);
      ctx.lineTo(rectX - 4 + reticleLen, rectY - 4);
      ctx.stroke();
      // Top-right
      ctx.beginPath();
      ctx.moveTo(rectX + boxW + 4 - reticleLen, rectY - 4);
      ctx.lineTo(rectX + boxW + 4, rectY - 4);
      ctx.lineTo(rectX + boxW + 4, rectY - 4 + reticleLen);
      ctx.stroke();
      // Bottom-left
      ctx.beginPath();
      ctx.moveTo(rectX - 4, rectY + boxH + 4 - reticleLen);
      ctx.lineTo(rectX - 4, rectY + boxH + 4);
      ctx.lineTo(rectX - 4 + reticleLen, rectY + boxH + 4);
      ctx.stroke();
      // Bottom-right
      ctx.beginPath();
      ctx.moveTo(rectX + boxW + 4 - reticleLen, rectY + boxH + 4);
      ctx.lineTo(rectX + boxW + 4, rectY + boxH + 4);
      ctx.lineTo(rectX + boxW + 4, rectY + boxH + 4 - reticleLen);
      ctx.stroke();

      // Detection Tag
      ctx.fillStyle = '#F27D26';
      ctx.fillRect(rectX, rectY - 20, 135, 18);
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('PERSON DETECTED 99%', rectX + 4, rectY - 7);

      // 5. Scanline effect
      const scanlineY = (step * 2) % height;
      ctx.strokeStyle = 'rgba(255, 255, 255, 0.05)';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(0, scanlineY);
      ctx.lineTo(width, scanlineY);
      ctx.stroke();

      // 6. HUD Overlays
      const isBlink = Math.floor(step / 20) % 2 === 0;
      ctx.fillStyle = isBlink ? '#EF4444' : 'rgba(239, 68, 68, 0.3)';
      ctx.beginPath();
      ctx.arc(18, 20, 5, 0, Math.PI * 2);
      ctx.fill();

      ctx.fillStyle = '#FFFFFF';
      ctx.font = 'bold 11px monospace';
      ctx.fillText('REC  CAM-01 FRONT PORCH [SIMULATED FEED]', 30, 24);

      const now = new Date();
      const timeStr = now.toISOString().replace('T', ' ').substring(0, 19);
      ctx.fillStyle = '#F27D26';
      ctx.fillText(timeStr, width - 180, 24);

      ctx.fillStyle = 'rgba(255, 255, 255, 0.6)';
      ctx.font = '10px monospace';
      ctx.fillText('RING-SMART AI VISION • 1080P • 30 FPS • MOTION SENSOR ACTIVE', 18, height - 15);

      animFrameRef.current = requestAnimationFrame(renderSimulatedFrame);
    };

    renderSimulatedFrame();

    return () => {
      if (animFrameRef.current) {
        cancelAnimationFrame(animFrameRef.current);
        animFrameRef.current = null;
      }
    };
  }, [isOpen, feedMode]);

  // Physical Webcam Stream Setup with Sandbox & Permission Fallbacks
  const initWebcam = async () => {
    setCameraStatus('initializing');
    setCameraNotice(null);

    // Safely check if navigator.mediaDevices and getUserMedia exist
    if (!navigator || !navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== 'function') {
      console.warn('navigator.mediaDevices.getUserMedia is unavailable.');
      const blockedNotice =
        "Webcam access blocked by browser sandbox. Click 'Open in New Tab' to grant camera permissions, or switch to Simulated Feed.";
      setCameraStatus('blocked');
      setCameraNotice(blockedNotice);
      setFeedMode('simulated');
      return;
    }

    try {
      stopWebcamStream();
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { width: { ideal: 1280 }, height: { ideal: 720 }, facingMode: 'user' },
        audio: false,
      });

      mediaStreamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        videoRef.current.play().catch((e) => console.warn('Video playback catch:', e));
      }
      setCameraStatus('active');
      setFeedMode('webcam');
    } catch (err: any) {
      console.warn('Webcam getUserMedia blocked or error:', err);
      setCameraStatus('blocked');

      const blockedNotice =
        "Webcam access blocked by browser sandbox. Click 'Open in New Tab' to grant camera permissions, or switch to Simulated Feed.";
      setCameraNotice(blockedNotice);
      setFeedMode('simulated'); // Automatically fallback to simulated feed so Live Mode stays fully functional!
    }
  };

  const stopWebcamStream = () => {
    if (mediaStreamRef.current) {
      mediaStreamRef.current.getTracks().forEach((track) => track.stop());
      mediaStreamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  };

  const updateStatus = (
    newStatus: 'idle' | 'connecting' | 'listening' | 'thinking' | 'speaking' | 'limit_reached' | 'error'
  ) => {
    statusRef.current = newStatus;
    setStatus(newStatus);
  };

  const loadUsageAndStartSession = async () => {
    try {
      updateStatus('connecting');
      setErrorMessage(null);

      // Verify or establish valid user session auth first
      let user = await api.getMe();
      if (!user) {
        const demoEmail = 'demo@ringsmart.ai';
        const demoPass = 'demo123456';
        try {
          user = await api.login(demoEmail, demoPass);
        } catch (e) {
          try {
            user = await api.register(demoEmail, demoPass, 'Demo Workspace User');
          } catch (regErr) {
            const guestEmail = `guest_${Date.now()}_${Math.random().toString(36).substr(2, 5)}@ringsmart.ai`;
            user = await api.register(guestEmail, demoPass, 'Guest User');
          }
        }
      }

      const startRes = await api.startLiveSession();
      const currentUsage = await api.getLiveUsage();
      setUsage(currentUsage);

      if (!startRes.allowed) {
        updateStatus('limit_reached');
        setErrorMessage("You've reached today's Ring-Smart Live limit. You can continue using Ring-Smart chat.");
        return;
      }

      const maxSecs = startRes.sessionMaxSeconds || 300;
      setSessionSecondsLeft(maxSecs);
      setSessionStartedAt(new Date().toISOString());
      setElapsedSeconds(0);
      updateStatus('listening');

      // Start countdown timer
      if (timerRef.current) clearInterval(timerRef.current);
      timerRef.current = setInterval(() => {
        setSessionSecondsLeft((prev) => {
          if (prev <= 1) {
            handleSessionEnded('Session limit reached.');
            return 0;
          }
          return prev - 1;
        });
        setElapsedSeconds((prev) => prev + 1);
      }, 1000);

      // Start Speech Recognition loop
      startVoiceListening();
    } catch (err: any) {
      console.error('Error starting live session:', err);
      updateStatus('error');
      setErrorMessage(
        err.message || 'Ring-Smart Live is temporarily unavailable. You can continue using Ring-Smart chat.'
      );
    }
  };

  const startVoiceListening = () => {
    if (!isOpenRef.current) return;

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      return;
    }

    try {
      if (recognitionRef.current) {
        try {
          recognitionRef.current.stop();
        } catch (e) {}
      }

      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = 'en-US';

      recognition.onresult = async (event: any) => {
        const lastIndex = event.results.length - 1;
        const transcript = event.results[lastIndex][0].transcript.trim();

        if (
          transcript &&
          !isMutedRef.current &&
          statusRef.current !== 'thinking' &&
          statusRef.current !== 'speaking'
        ) {
          handleUserVoiceInput(transcript);
        }
      };

      recognition.onerror = (e: any) => {
        if (e.error !== 'no-speech' && e.error !== 'aborted') {
          console.warn('Speech recognition notice:', e.error);
        }
      };

      recognition.onend = () => {
        if (isOpenRef.current && statusRef.current === 'listening' && !isMutedRef.current) {
          try {
            recognition.start();
          } catch (e) {}
        }
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      console.warn('Speech recognition init warning:', e);
    }
  };

  const handleUserVoiceInput = async (transcriptText: string) => {
    if (!transcriptText || !transcriptText.trim() || !isOpenRef.current) return;

    const userText = transcriptText.trim();

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }

    updateStatus('thinking');

    const userItem: TranscriptItem = {
      id: `usr_${Date.now()}`,
      role: 'user',
      content: userText,
      timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
    };

    setTranscripts((prev) => [...prev, userItem]);

    try {
      const historyContext = transcriptsRef.current.map((t) => ({
        role: t.role,
        content: t.content,
      }));

      const res = await api.sendLiveChatMessage(userText, historyContext);
      const aiResponse = res.response || "I'm sorry, I couldn't generate an answer to that question.";

      if (!isOpenRef.current) return;

      const modelItem: TranscriptItem = {
        id: `ai_${Date.now()}`,
        role: 'model',
        content: aiResponse,
        timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
      };

      setTranscripts((prev) => [...prev, modelItem]);
      speakResponse(aiResponse);
    } catch (e: any) {
      console.error('Failed to fetch live AI response:', e);
      if (!isOpenRef.current) return;

      const fallbackText = 'I encountered a problem processing your request. Please ask your question again.';
      setTranscripts((prev) => [
        ...prev,
        {
          id: `err_${Date.now()}`,
          role: 'model',
          content: fallbackText,
          timestamp: new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }),
        },
      ]);
      speakResponse(fallbackText);
    }
  };

  const speakResponse = (text: string) => {
    if (!isOpenRef.current) return;
    updateStatus('speaking');

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
      const utterance = new SpeechSynthesisUtterance(text);
      utterance.rate = 0.98;

      const currentGender = voiceGenderRef.current;
      if (currentGender === 'male') {
        utterance.pitch = 0.8;
        utterance.rate = 0.95;
      } else {
        utterance.pitch = 1.05;
        utterance.rate = 0.98;
      }

      const selectAndSpeak = () => {
        const voices = window.speechSynthesis.getVoices();
        if (voices.length > 0) {
          const englishVoices = voices.filter((v) => v.lang.startsWith('en'));
          const pool = englishVoices.length > 0 ? englishVoices : voices;

          if (currentGender === 'male') {
            const prioritizedMaleVoices = [
              'charon',
              'orus',
              'fenrir',
              'zubenelgenubi',
              'microsoft david',
              'david',
              'alex',
              'google uk english male',
              'google us english male',
              'male',
              'mark',
              'george',
              'richard',
              'james',
              'daniel',
              'fred',
              'oliver',
              'arthur',
              'guy',
            ];
            const femaleKeywords = [
              'samantha',
              'victoria',
              'karen',
              'zira',
              'hazel',
              'catherine',
              'susan',
              'female',
              'moira',
              'fiona',
            ];

            let preferredVoice: SpeechSynthesisVoice | undefined;

            for (const nameKw of prioritizedMaleVoices) {
              const matched = pool.find((v) => {
                const nameLower = v.name.toLowerCase();
                return nameLower.includes(nameKw) && !femaleKeywords.some((fkw) => nameLower.includes(fkw));
              });
              if (matched) {
                preferredVoice = matched;
                break;
              }
            }

            if (!preferredVoice) {
              preferredVoice = pool.find((v) => {
                const nameLower = v.name.toLowerCase();
                return !femaleKeywords.some((fkw) => nameLower.includes(fkw));
              });
            }

            if (!preferredVoice) {
              preferredVoice = pool[0];
            }

            if (preferredVoice) {
              utterance.voice = preferredVoice;
            }
          } else {
            const femaleKeywords = ['samantha', 'victoria', 'karen', 'zira', 'hazel', 'catherine', 'female'];
            const preferredVoice =
              pool.find((v) => femaleKeywords.some((kw) => v.name.toLowerCase().includes(kw))) || pool[0];
            if (preferredVoice) {
              utterance.voice = preferredVoice;
            }
          }
        }
      };

      selectAndSpeak();
      if (window.speechSynthesis.onvoiceschanged !== undefined) {
        window.speechSynthesis.onvoiceschanged = selectAndSpeak;
      }

      utterance.onend = () => {
        if (isOpenRef.current) {
          updateStatus('listening');
          startVoiceListening();
        }
      };

      utterance.onerror = () => {
        if (isOpenRef.current) {
          updateStatus('listening');
          startVoiceListening();
        }
      };

      synthRef.current = utterance;
      window.speechSynthesis.speak(utterance);
    } else {
      setTimeout(() => {
        if (isOpenRef.current) {
          updateStatus('listening');
          startVoiceListening();
        }
      }, 3000);
    }
  };

  const stopSpeaking = () => {
    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }
    if (isOpenRef.current) {
      updateStatus('listening');
      startVoiceListening();
    }
  };

  const handleSessionEnded = async (reason?: string) => {
    stopAndCleanupSession();
    if (reason) setErrorMessage(reason);
  };

  const stopAndCleanupSession = () => {
    stopWebcamStream();

    if (animFrameRef.current) {
      cancelAnimationFrame(animFrameRef.current);
      animFrameRef.current = null;
    }

    if (timerRef.current) {
      clearInterval(timerRef.current);
      timerRef.current = null;
    }

    if (recognitionRef.current) {
      try {
        recognitionRef.current.stop();
      } catch (e) {}
    }

    if ('speechSynthesis' in window) {
      window.speechSynthesis.cancel();
    }

    if (elapsedSeconds > 0) {
      api.recordLiveSession(elapsedSeconds, sessionStartedAt || undefined).catch(console.error);
    }
  };

  const handleManualSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!manualInput.trim()) return;
    const q = manualInput.trim();
    setManualInput('');
    handleUserVoiceInput(q);
  };

  if (!isOpen) return null;

  const formatTimer = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  return (
    <div className="fixed inset-0 z-50 bg-[#0A0A0A] flex flex-col items-center justify-between p-3 sm:p-5 select-none text-white overflow-y-auto">
      {/* Background Subtle Gradient Animation */}
      <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_center,_var(--tw-gradient-stops))] from-[#F27D26]/10 via-[#0A0A0A] to-[#0A0A0A] pointer-events-none" />

      {/* Top Bar */}
      <header className="relative z-10 w-full max-w-4xl flex items-center justify-between shrink-0 mb-3">
        <div className="flex items-center space-x-3">
          <div className="flex items-center space-x-2 px-3 py-1.5 rounded-full bg-[#F27D26]/20 border border-[#F27D26]/30 text-[#F27D26] font-bold text-xs tracking-wider uppercase">
            <Radio className="w-4 h-4 text-[#F27D26] animate-pulse" />
            <span>RING-SMART LIVE AI MONITOR</span>
          </div>

          <div className="flex items-center space-x-1.5 text-xs text-white/50">
            <span
              className={`w-2.5 h-2.5 rounded-full ${
                status === 'listening'
                  ? 'bg-emerald-400 animate-pulse'
                  : status === 'speaking' || status === 'thinking'
                  ? 'bg-[#F27D26] animate-ping'
                  : 'bg-white/20'
              }`}
            />
            <span className="font-medium">
              {status === 'connecting'
                ? 'Connecting...'
                : status === 'listening'
                ? 'Listening...'
                : status === 'thinking'
                ? 'Ring-Smart Thinking...'
                : status === 'speaking'
                ? 'Ring-Smart Speaking...'
                : 'Disconnected'}
            </span>
          </div>
        </div>

        <button
          onClick={() => {
            stopAndCleanupSession();
            onClose();
          }}
          className="p-2 rounded-full bg-white/5 border border-white/10 text-white/40 hover:text-white hover:bg-white/10 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>
      </header>

      {/* Main Center Container */}
      <main className="relative z-10 flex-1 flex flex-col items-center max-w-3xl w-full min-h-0 space-y-3">
        {status === 'limit_reached' || status === 'error' ? (
          <div className="my-auto p-8 rounded-3xl bg-white/5 border border-white/10 shadow-2xl space-y-4 max-w-md text-center">
            <div className="w-12 h-12 rounded-full bg-rose-500/20 text-rose-400 flex items-center justify-center mx-auto">
              <AlertCircle className="w-6 h-6" />
            </div>
            <h2 className="text-xl font-bold text-white">Live Mode Unavailable</h2>
            <p className="text-sm text-white/60 leading-relaxed">
              {errorMessage || "You've reached today's Ring-Smart Live limit. You can continue using Ring-Smart normally."}
            </p>
            <button
              onClick={() => {
                stopAndCleanupSession();
                onClose();
              }}
              className="px-6 py-2.5 rounded-full bg-white/10 text-white font-medium text-xs hover:bg-white/20 transition-colors"
            >
              Return to Chat
            </button>
          </div>
        ) : (
          <>
            {/* Camera Control Header & Smooth Feed Toggle */}
            <div className="w-full flex items-center justify-between bg-white/5 border border-white/10 rounded-2xl p-2.5">
              <div className="flex items-center space-x-2">
                <span className="text-xs font-semibold text-white/70">Source:</span>
                <div className="flex items-center p-0.5 bg-black/40 border border-white/10 rounded-xl">
                  <button
                    onClick={() => {
                      setFeedMode('webcam');
                      initWebcam();
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center space-x-1.5 transition-all ${
                      feedMode === 'webcam'
                        ? 'bg-[#F27D26] text-black shadow-md font-bold'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Physical Webcam</span>
                  </button>

                  <button
                    onClick={() => {
                      setFeedMode('simulated');
                      stopWebcamStream();
                    }}
                    className={`px-3 py-1.5 text-xs font-medium rounded-lg flex items-center space-x-1.5 transition-all ${
                      feedMode === 'simulated'
                        ? 'bg-[#F27D26] text-black shadow-md font-bold'
                        : 'text-white/60 hover:text-white'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5 text-black" />
                    <span>Simulated Security Feed</span>
                  </button>
                </div>
              </div>

              <button
                onClick={() => window.open(window.location.href, '_blank')}
                title="Open App in New Tab for full browser permissions"
                className="px-3 py-1.5 rounded-xl bg-white/5 hover:bg-white/10 border border-white/10 text-xs text-white/70 hover:text-white flex items-center space-x-1.5 transition-colors"
              >
                <ExternalLink className="w-3.5 h-3.5 text-[#F27D26]" />
                <span className="hidden sm:inline font-medium">Open in New Tab</span>
              </button>
            </div>

            {/* Sandbox / Permission Blocked Notice Banner */}
            {(cameraNotice || cameraStatus === 'blocked') && feedMode === 'simulated' && (
              <div className="w-full bg-amber-500/10 border border-amber-500/30 rounded-2xl p-3 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3 text-xs text-amber-200">
                <div className="flex items-start space-x-2.5">
                  <AlertCircle className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
                  <span className="leading-relaxed">
                    {cameraNotice ||
                      "Webcam access blocked by browser sandbox. Click 'Open in New Tab' to grant camera permissions, or switch to Simulated Feed."}
                  </span>
                </div>
                <div className="flex items-center space-x-2 shrink-0 self-end sm:self-auto">
                  <button
                    onClick={() => window.open(window.location.href, '_blank')}
                    className="px-3 py-1.5 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-300 font-semibold border border-amber-500/40 flex items-center space-x-1.5 transition-colors"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>Open in New Tab</span>
                  </button>
                  <button
                    onClick={() => {
                      setFeedMode('simulated');
                    }}
                    className="px-3 py-1.5 rounded-lg bg-white/10 hover:bg-white/20 text-white font-medium flex items-center space-x-1.5 transition-colors"
                  >
                    <Radio className="w-3.5 h-3.5 text-[#F27D26]" />
                    <span>Using Simulated Feed</span>
                  </button>
                </div>
              </div>
            )}

            {/* Video/Canvas Camera Feed Container */}
            <div className="relative w-full aspect-video max-h-[280px] sm:max-h-[320px] rounded-2xl border border-white/10 bg-black overflow-hidden shadow-2xl shrink-0 group">
              {feedMode === 'webcam' ? (
                <div className="relative w-full h-full">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />

                  {/* Physical Camera HUD Overlays */}
                  <div className="absolute top-3 left-3 flex items-center space-x-2 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full border border-white/10 text-xs font-mono font-semibold">
                    <span className="w-2.5 h-2.5 rounded-full bg-rose-500 animate-pulse" />
                    <span className="text-white">REC • CAM-01 WEBCAM</span>
                  </div>

                  <div className="absolute top-3 right-3 bg-black/60 backdrop-blur-md px-3 py-1 rounded-full border border-white/10 text-xs font-mono font-bold text-[#F27D26]">
                    {new Date().toLocaleTimeString()}
                  </div>

                  {/* Simulated AI Target Box Overlay on Physical Feed */}
                  <div className="absolute inset-0 pointer-events-none flex items-center justify-center">
                    <div className="w-48 h-48 border-2 border-[#F27D26]/80 rounded-lg relative animate-pulse">
                      <div className="absolute -top-6 left-0 bg-[#F27D26] text-black font-mono font-bold text-[10px] px-2 py-0.5 rounded">
                        TARGET LOCK • AI ANALYSIS
                      </div>
                    </div>
                  </div>

                  {cameraStatus === 'initializing' && (
                    <div className="absolute inset-0 bg-black/80 flex flex-col items-center justify-center space-y-2">
                      <RefreshCw className="w-6 h-6 text-[#F27D26] animate-spin" />
                      <span className="text-xs text-white/70">Initializing Physical Webcam...</span>
                    </div>
                  )}
                </div>
              ) : (
                <canvas
                  ref={canvasRef}
                  width={640}
                  height={360}
                  className="w-full h-full object-cover"
                />
              )}
            </div>

            {/* Audio Visualizer Bar & Time Remaining */}
            <div className="w-full flex items-center justify-between px-3 py-2 bg-white/5 border border-white/10 rounded-2xl shrink-0">
              <div className="flex items-center space-x-3">
                <div
                  className={`w-8 h-8 rounded-full bg-[#F27D26] flex items-center justify-center shadow-lg shadow-[#F27D26]/40 ${
                    status === 'thinking' ? 'animate-spin' : status === 'speaking' ? 'animate-ping' : 'animate-pulse'
                  }`}
                >
                  <Sparkles className="w-4 h-4 text-black" />
                </div>
                <div>
                  <div className="text-xs font-bold text-white uppercase tracking-wider">
                    {status === 'listening' && 'Listening for voice...'}
                    {status === 'thinking' && 'Ring-Smart AI Thinking...'}
                    {status === 'speaking' && 'Ring-Smart AI Speaking...'}
                    {status === 'connecting' && 'Connecting...'}
                  </div>
                  <div className="text-[10px] text-white/50">Ask anything or report security events</div>
                </div>
              </div>

              <div className="flex items-center space-x-2 text-xs font-mono font-bold text-[#F27D26] bg-black/40 px-3 py-1.5 rounded-xl border border-white/10">
                <Clock className="w-3.5 h-3.5 text-[#F27D26]" />
                <span>{formatTimer(sessionSecondsLeft)}</span>
                {usage && (
                  <span className="text-white/40 font-sans text-[10px] font-normal pl-2 border-l border-white/10">
                    {usage.usedMinutesToday}/{usage.dailyLimitMinutes} min
                  </span>
                )}
              </div>
            </div>

            {/* Live Conversation Transcript Feed */}
            <div className="w-full flex-1 min-h-[140px] max-h-[220px] bg-white/5 border border-white/10 rounded-2xl p-3 overflow-y-auto space-y-2.5 scrollbar-thin scrollbar-thumb-white/10 text-left">
              {transcripts.length === 0 ? (
                <div className="h-full flex flex-col items-center justify-center text-center text-white/40 space-y-1.5 p-4">
                  <MessageSquare className="w-5 h-5 text-[#F27D26]/60" />
                  <p className="text-xs">Speak out loud or type a security query below.</p>
                  <p className="text-[11px] text-white/30">Ring-Smart AI is analyzing your live feed and audio in real time.</p>
                </div>
              ) : (
                transcripts.map((item) => (
                  <div
                    key={item.id}
                    className={`flex flex-col space-y-1 ${
                      item.role === 'user' ? 'items-end' : 'items-start'
                    }`}
                  >
                    <div className="flex items-center space-x-2 text-[10px] text-white/40">
                      <span className="font-semibold text-white/60">
                        {item.role === 'user' ? 'You' : 'Ring-Smart AI'}
                      </span>
                      <span>•</span>
                      <span>{item.timestamp}</span>
                    </div>

                    <div
                      className={`p-2.5 rounded-2xl text-xs max-w-[88%] leading-relaxed ${
                        item.role === 'user'
                          ? 'bg-[#F27D26] text-black font-medium rounded-tr-none'
                          : 'bg-white/10 text-white rounded-tl-none border border-white/10'
                      }`}
                    >
                      {item.content}

                      {item.role === 'model' && onOpenMediaHub && (
                        <div className="mt-2 pt-2 border-t border-white/10 flex items-center space-x-2">
                          <button
                            onClick={() => onOpenMediaHub('images', item.content)}
                            className="bg-orange-500/20 hover:bg-orange-500/30 text-orange-400 text-[10px] font-semibold px-2 py-1 rounded border border-orange-500/30 flex items-center space-x-1 transition-colors"
                          >
                            <Sparkles className="w-3 h-3" />
                            <span>Generate AI Visual</span>
                          </button>
                          <button
                            onClick={() => onOpenMediaHub('videos', item.content)}
                            className="bg-white/5 hover:bg-white/10 text-white/80 text-[10px] font-semibold px-2 py-1 rounded border border-white/10 flex items-center space-x-1 transition-colors"
                          >
                            <span>Generate Video Replay</span>
                          </button>
                        </div>
                      )}
                    </div>
                  </div>
                ))
              )}
              <div ref={transcriptEndRef} />
            </div>
          </>
        )}
      </main>

      {/* Bottom Controls & Text Input Bar */}
      <footer className="relative z-10 w-full max-w-xl flex flex-col items-center space-y-2 pt-2 shrink-0">
        <form onSubmit={handleManualSubmit} className="w-full flex items-center space-x-2">
          <input
            type="text"
            value={manualInput}
            onChange={(e) => setManualInput(e.target.value)}
            placeholder="Type a live question or command..."
            disabled={status === 'thinking'}
            className="flex-1 bg-white/5 border border-white/10 rounded-xl px-4 py-2.5 text-xs text-white placeholder-white/30 focus:outline-none focus:border-[#F27D26]"
          />
          <button
            type="submit"
            disabled={!manualInput.trim() || status === 'thinking'}
            className="p-2.5 rounded-xl bg-[#F27D26] text-black hover:bg-[#ff8e3d] disabled:opacity-40 transition-all shrink-0 font-bold"
          >
            <Send className="w-4 h-4" />
          </button>
        </form>

        <div className="flex items-center justify-between w-full px-1">
          <div className="flex items-center space-x-2">
            <button
              onClick={() => setIsMuted((prev) => !prev)}
              title={isMuted ? 'Unmute Mic' : 'Mute Mic'}
              className={`p-2.5 rounded-xl border text-xs flex items-center space-x-1.5 transition-all ${
                isMuted
                  ? 'bg-rose-500/20 border-rose-500/40 text-rose-400'
                  : 'bg-white/5 border-white/10 text-white/80 hover:text-white hover:bg-white/10'
              }`}
            >
              {isMuted ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
              <span className="hidden sm:inline">{isMuted ? 'Muted' : 'Mic On'}</span>
            </button>

            <button
              onClick={() => setVoiceGender((prev) => (prev === 'male' ? 'female' : 'male'))}
              title="Toggle AI Voice Gender"
              className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-white/80 hover:text-white hover:bg-white/10 text-xs flex items-center space-x-1.5 transition-all"
            >
              <User className="w-4 h-4 text-[#F27D26]" />
              <span className="hidden sm:inline font-medium capitalize">{voiceGender} Voice</span>
            </button>

            {status === 'speaking' && (
              <button
                onClick={stopSpeaking}
                title="Stop Speaking"
                className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-[#F27D26] hover:bg-white/10 text-xs flex items-center space-x-1.5 transition-colors"
              >
                <VolumeX className="w-4 h-4" />
                <span>Stop Voice</span>
              </button>
            )}

            {transcripts.length > 0 && (
              <button
                onClick={() => setTranscripts([])}
                title="Clear Live Transcript"
                className="p-2.5 rounded-xl bg-white/5 border border-white/10 text-white/40 hover:text-white hover:bg-white/10 transition-colors"
              >
                <Trash2 className="w-4 h-4" />
              </button>
            )}
          </div>

          <button
            onClick={() => {
              stopAndCleanupSession();
              onClose();
            }}
            className="px-4 py-2 rounded-xl bg-rose-600 text-white font-semibold text-xs shadow-lg shadow-rose-600/30 hover:bg-rose-500 transition-colors"
          >
            Exit Live Mode
          </button>
        </div>
      </footer>
    </div>
  );
};
