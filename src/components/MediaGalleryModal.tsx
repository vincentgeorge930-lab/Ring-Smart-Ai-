import React, { useState, useEffect, useRef } from 'react';
import {
  X,
  Image as ImageIcon,
  Video,
  Volume2,
  Download,
  Sparkles,
  Play,
  Square,
  Radio,
  Camera,
  ShieldAlert,
  RefreshCw,
  Eye,
  Zap,
  Check,
  Plus,
  Bell,
  Film,
  Music,
} from 'lucide-react';
import { GeneratedImageItem, GeneratedVideoItem, GeneratedAudioItem } from '../types';
import { api } from '../lib/api';
import { audioSynth } from '../lib/audioSynth';

interface MediaGalleryModalProps {
  isOpen: boolean;
  onClose: () => void;
  initialTab?: 'images' | 'videos' | 'audio';
  initialPrompt?: string;
}

export const MediaGalleryModal: React.FC<MediaGalleryModalProps> = ({
  isOpen,
  onClose,
  initialTab = 'images',
  initialPrompt = '',
}) => {
  const [activeTab, setActiveTab] = useState<'images' | 'videos' | 'audio'>(initialTab);

  // Images state
  const [images, setImages] = useState<GeneratedImageItem[]>([
    {
      id: 'img_default_1',
      prompt: 'Night vision CCTV camera snapshot of front porch package delivery at 02:14 AM',
      url: '',
      aspectRatio: '16:9',
      createdAt: new Date().toISOString(),
      cameraLocation: 'CAM-01 FRONT PORCH',
      threatLevel: 'medium',
    },
    {
      id: 'img_default_2',
      prompt: 'Driveway thermal camera view of approaching dark SUV vehicle',
      url: '',
      aspectRatio: '16:9',
      createdAt: new Date(Date.now() - 3600000 * 2).toISOString(),
      cameraLocation: 'CAM-03 DRIVEWAY',
      threatLevel: 'low',
    },
  ]);
  const [imagePrompt, setImagePrompt] = useState(initialPrompt || '');
  const [imageAspectRatio, setImageAspectRatio] = useState<string>('16:9');
  const [isGeneratingImage, setIsGeneratingImage] = useState(false);
  const [selectedImage, setSelectedImage] = useState<GeneratedImageItem | null>(null);

  // Videos state
  const [videos, setVideos] = useState<GeneratedVideoItem[]>([
    {
      id: 'vid_default_1',
      prompt: 'Delivery person leaving package and ringing doorbell before walking to truck',
      durationSeconds: 6,
      cameraLocation: 'CAM-01 FRONT PORCH',
      createdAt: new Date().toISOString(),
      status: 'ready',
    },
    {
      id: 'vid_default_2',
      prompt: 'Backyard motion sensor perimeter check with spotlight activation',
      durationSeconds: 8,
      cameraLocation: 'CAM-04 BACK PATIO',
      createdAt: new Date(Date.now() - 3600000 * 5).toISOString(),
      status: 'ready',
    },
  ]);
  const [videoPrompt, setVideoPrompt] = useState('');
  const [videoCameraLocation, setVideoCameraLocation] = useState('CAM-01 FRONT PORCH');
  const [isGeneratingVideo, setIsGeneratingVideo] = useState(false);
  const [activeVideoItem, setActiveVideoItem] = useState<GeneratedVideoItem | null>(null);
  const [isVideoPlaying, setIsVideoPlaying] = useState(false);
  const videoCanvasRef = useRef<HTMLCanvasElement | null>(null);

  // Audio state
  const [audios, setAudios] = useState<GeneratedAudioItem[]>([
    {
      id: 'aud_default_1',
      text: 'Warning: Restricted perimeter breach detected at Front Gate. Security recording active.',
      voiceName: 'Charon (Deep Guard)',
      audioUrl: '',
      type: 'guard_tts',
      durationSeconds: 5,
      createdAt: new Date().toISOString(),
    },
  ]);
  const [audioText, setAudioText] = useState('Attention: You are in a restricted zone. Security guards have been notified.');
  const [isGeneratingAudio, setIsGeneratingAudio] = useState(false);
  const [isPlayingSiren, setIsPlayingSiren] = useState(false);
  const sirenStopperRef = useRef<{ stop: () => void } | null>(null);

  useEffect(() => {
    if (initialTab) {
      setActiveTab(initialTab);
    }
    if (initialPrompt) {
      setImagePrompt(initialPrompt);
      setVideoPrompt(initialPrompt);
    }
  }, [initialTab, initialPrompt, isOpen]);

  // Video Replay Canvas Loop Animation
  useEffect(() => {
    if (!isVideoPlaying || !activeVideoItem || !videoCanvasRef.current) return;

    const canvas = videoCanvasRef.current;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    let animFrameId: number;
    let startTime = performance.now();

    const renderFrame = (now: number) => {
      const elapsed = (now - startTime) / 1000;

      ctx.fillStyle = '#090d13';
      ctx.fillRect(0, 0, canvas.width, canvas.height);

      // Grid/Scanlines
      ctx.strokeStyle = '#1f2937';
      ctx.lineWidth = 1;
      for (let x = 0; x < canvas.width; x += 40) {
        ctx.beginPath();
        ctx.moveTo(x, 0);
        ctx.lineTo(x, canvas.height);
        ctx.stroke();
      }
      for (let y = 0; y < canvas.height; y += 40) {
        ctx.beginPath();
        ctx.moveTo(0, y);
        ctx.lineTo(canvas.width, y);
        ctx.stroke();
      }

      // Simulated CCTV Object Moving
      const progress = (elapsed % activeVideoItem.durationSeconds) / activeVideoItem.durationSeconds;
      const posX = 100 + progress * (canvas.width - 200);
      const posY = 150 + Math.sin(progress * Math.PI * 2) * 30;

      // Motion bounding box
      ctx.strokeStyle = '#f27d26';
      ctx.lineWidth = 2;
      ctx.setLineDash([6, 4]);
      ctx.strokeRect(posX - 40, posY - 40, 80, 80);
      ctx.setLineDash([]);

      ctx.fillStyle = '#f27d26';
      ctx.fillRect(posX - 40, posY - 60, 80, 20);
      ctx.fillStyle = '#000000';
      ctx.font = 'bold 10px monospace';
      ctx.fillText('TARGET DETECTED', posX - 35, posY - 46);

      // HUD Text
      ctx.fillStyle = '#ef4444';
      ctx.beginPath();
      if (Math.floor(elapsed * 2) % 2 === 0) {
        ctx.arc(30, 25, 6, 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.font = 'bold 12px monospace';
      ctx.fillText('REC • REPLAY', 45, 29);

      ctx.fillStyle = '#9ca3af';
      ctx.fillText(`${activeVideoItem.cameraLocation}`, canvas.width - 180, 29);

      // Timecode
      const curSec = (elapsed % activeVideoItem.durationSeconds).toFixed(2);
      ctx.fillStyle = '#10b981';
      ctx.fillText(`TIMECODE: 00:00:0${curSec} / 00:00:0${activeVideoItem.durationSeconds}`, 30, canvas.height - 20);

      animFrameId = requestAnimationFrame(renderFrame);
    };

    animFrameId = requestAnimationFrame(renderFrame);

    return () => {
      cancelAnimationFrame(animFrameId);
    };
  }, [isVideoPlaying, activeVideoItem]);

  if (!isOpen) return null;

  // Image Generation Handler
  const handleGenerateImage = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!imagePrompt.trim() || isGeneratingImage) return;

    setIsGeneratingImage(true);
    try {
      const newImg = await api.generateImage(imagePrompt.trim(), imageAspectRatio);
      setImages((prev) => [newImg, ...prev]);
      setSelectedImage(newImg);
    } catch (err) {
      console.error('Failed to generate image:', err);
    } finally {
      setIsGeneratingImage(false);
    }
  };

  // Video Generation Handler
  const handleGenerateVideo = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!videoPrompt.trim() || isGeneratingVideo) return;

    setIsGeneratingVideo(true);
    try {
      const newVid = await api.generateVideo(videoPrompt.trim(), videoCameraLocation);
      setVideos((prev) => [newVid, ...prev]);
      setActiveVideoItem(newVid);
      setIsVideoPlaying(true);
    } catch (err) {
      console.error('Failed to generate video:', err);
    } finally {
      setIsGeneratingVideo(false);
    }
  };

  // Audio TTS Generation Handler
  const handleGenerateAudio = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!audioText.trim() || isGeneratingAudio) return;

    setIsGeneratingAudio(true);
    try {
      const newAud = await api.generateAudio(audioText.trim(), 'Charon (Deep Guard)');
      setAudios((prev) => [newAud, ...prev]);
      // Play speech warning via Web Speech / Audio
      audioSynth.speakGuardWarning(audioText.trim());
    } catch (err) {
      console.error('Failed to generate audio:', err);
    } finally {
      setIsGeneratingAudio(false);
    }
  };

  // Download Image Helper
  const downloadImage = (img: GeneratedImageItem) => {
    if (!img.url) {
      // Generate svg blob
      const svgMarkup = `<svg xmlns="http://www.w3.org/2000/svg" width="800" height="450" viewBox="0 0 800 450">
        <rect width="800" height="450" fill="#0d1117"/>
        <text x="400" y="225" fill="#f27d26" font-family="monospace" font-size="20" text-anchor="middle">RING-SMART CAMERA SNAPSHOT</text>
        <text x="400" y="260" fill="#8b949e" font-family="monospace" font-size="14" text-anchor="middle">${img.prompt}</text>
      </svg>`;
      const blob = new Blob([svgMarkup], { type: 'image/svg+xml' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `ring_smart_snapshot_${img.id}.svg`;
      a.click();
      return;
    }

    const a = document.createElement('a');
    a.href = img.url;
    a.download = `ring_smart_snapshot_${img.id}.png`;
    a.click();
  };

  // Download Siren Audio Helper
  const downloadSirenAudio = () => {
    const blob = audioSynth.createSirenWavBlob(3);
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'ring_smart_security_siren.wav';
    a.click();
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-md p-4 animate-in fade-in duration-200">
      <div className="bg-[#121820] border border-gray-800 rounded-2xl w-full max-w-5xl max-h-[90vh] flex flex-col shadow-2xl overflow-hidden">
        {/* Modal Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-[#161f2c]">
          <div className="flex items-center space-x-3">
            <div className="p-2 bg-orange-500/10 border border-orange-500/30 rounded-lg text-orange-400">
              <Sparkles className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white tracking-wide">Ring-Smart Multimodal Media Hub</h2>
              <p className="text-xs text-gray-400">
                AI Threat Visuals, CCTV Replays & Deep Guard Voice Synthesis
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-2 text-gray-400 hover:text-white hover:bg-gray-800/60 rounded-lg transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-gray-800 bg-[#0e141d] px-6 py-2 space-x-2">
          <button
            onClick={() => setActiveTab('images')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium text-sm transition-all ${
              activeTab === 'images'
                ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
            }`}
          >
            <ImageIcon className="w-4 h-4" />
            <span>AI Threat Visuals (Imagen)</span>
          </button>

          <button
            onClick={() => setActiveTab('videos')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium text-sm transition-all ${
              activeTab === 'videos'
                ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
            }`}
          >
            <Video className="w-4 h-4" />
            <span>CCTV Replays (Veo)</span>
          </button>

          <button
            onClick={() => setActiveTab('audio')}
            className={`flex items-center space-x-2 px-4 py-2 rounded-lg font-medium text-sm transition-all ${
              activeTab === 'audio'
                ? 'bg-orange-500 text-white shadow-lg shadow-orange-500/20'
                : 'text-gray-400 hover:text-white hover:bg-gray-800/50'
            }`}
          >
            <Volume2 className="w-4 h-4" />
            <span>Guard Voice & Sirens</span>
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: IMAGES */}
          {activeTab === 'images' && (
            <div className="space-y-6">
              {/* Image Generation Form */}
              <form onSubmit={handleGenerateImage} className="bg-[#182230] border border-gray-800 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-gray-200 flex items-center space-x-2">
                    <Camera className="w-4 h-4 text-orange-400" />
                    <span>Generate Synthetic AI Event Snapshot</span>
                  </label>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-gray-400">Aspect Ratio:</span>
                    <select
                      value={imageAspectRatio}
                      onChange={(e) => setImageAspectRatio(e.target.value)}
                      className="bg-[#0e141d] border border-gray-700 text-xs text-gray-200 rounded px-2 py-1 focus:outline-none focus:border-orange-500"
                    >
                      <option value="16:9">16:9 Landscape</option>
                      <option value="4:3">4:3 Standard</option>
                      <option value="1:1">1:1 Square</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={imagePrompt}
                    onChange={(e) => setImagePrompt(e.target.value)}
                    placeholder="Describe scene (e.g., Package left on porch at midnight under infrared security camera)"
                    className="flex-1 bg-[#0e141d] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    disabled={isGeneratingImage || !imagePrompt.trim()}
                    className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-medium px-5 py-2.5 rounded-lg flex items-center space-x-2 transition-colors text-sm"
                  >
                    {isGeneratingImage ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Synthesizing...</span>
                      </>
                    ) : (
                      <>
                        <Sparkles className="w-4 h-4" />
                        <span>Generate Image</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Images Grid */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {images.map((img) => (
                  <div
                    key={img.id}
                    className="bg-[#182230] border border-gray-800 rounded-xl overflow-hidden group hover:border-gray-700 transition-all"
                  >
                    <div className="relative aspect-video bg-[#090d13] flex items-center justify-center overflow-hidden">
                      {img.url ? (
                        <img src={img.url} alt={img.prompt} className="w-full h-full object-cover" />
                      ) : (
                        <div className="p-6 text-center space-y-2">
                          <Camera className="w-10 h-10 text-orange-400 mx-auto opacity-70" />
                          <p className="text-xs text-gray-400 font-mono">CAM-01 FRONT PORCH [4K HD]</p>
                          <p className="text-xs text-gray-300 font-medium">{img.prompt}</p>
                        </div>
                      )}

                      <div className="absolute top-3 left-3 bg-red-950/80 border border-red-500/40 text-red-400 px-2.5 py-1 rounded-md text-[11px] font-mono font-bold flex items-center space-x-1.5">
                        <span className="w-2 h-2 rounded-full bg-red-500 animate-ping"></span>
                        <span>CCTV SNAPSHOT</span>
                      </div>

                      <button
                        onClick={() => downloadImage(img)}
                        className="absolute bottom-3 right-3 bg-black/70 hover:bg-black text-white p-2 rounded-lg backdrop-blur-md opacity-0 group-hover:opacity-100 transition-opacity"
                        title="Download Snapshot"
                      >
                        <Download className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="p-4 space-y-2">
                      <p className="text-sm font-medium text-gray-200 line-clamp-2">{img.prompt}</p>
                      <div className="flex items-center justify-between text-xs text-gray-400 font-mono">
                        <span>{img.cameraLocation || 'CAM-01'}</span>
                        <span>{new Date(img.createdAt).toLocaleTimeString()}</span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: VIDEOS */}
          {activeTab === 'videos' && (
            <div className="space-y-6">
              {/* Video Generation Form */}
              <form onSubmit={handleGenerateVideo} className="bg-[#182230] border border-gray-800 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-gray-200 flex items-center space-x-2">
                    <Video className="w-4 h-4 text-orange-400" />
                    <span>Generate Simulated CCTV Video Replay</span>
                  </label>
                  <div className="flex items-center space-x-2">
                    <span className="text-xs text-gray-400">Camera:</span>
                    <select
                      value={videoCameraLocation}
                      onChange={(e) => setVideoCameraLocation(e.target.value)}
                      className="bg-[#0e141d] border border-gray-700 text-xs text-gray-200 rounded px-2 py-1 focus:outline-none focus:border-orange-500"
                    >
                      <option value="CAM-01 FRONT PORCH">CAM-01 FRONT PORCH</option>
                      <option value="CAM-02 BACKYARD">CAM-02 BACKYARD</option>
                      <option value="CAM-03 DRIVEWAY">CAM-03 DRIVEWAY</option>
                    </select>
                  </div>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={videoPrompt}
                    onChange={(e) => setVideoPrompt(e.target.value)}
                    placeholder="Describe event (e.g., Courier dropping off box and walking back to vehicle)"
                    className="flex-1 bg-[#0e141d] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    disabled={isGeneratingVideo || !videoPrompt.trim()}
                    className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-medium px-5 py-2.5 rounded-lg flex items-center space-x-2 transition-colors text-sm"
                  >
                    {isGeneratingVideo ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Rendering Clip...</span>
                      </>
                    ) : (
                      <>
                        <Film className="w-4 h-4" />
                        <span>Generate Video</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Video Player Stage */}
              {activeVideoItem && (
                <div className="bg-[#182230] border border-orange-500/30 rounded-xl p-4 space-y-3">
                  <div className="flex items-center justify-between">
                    <span className="text-xs font-mono font-bold text-orange-400 flex items-center space-x-2">
                      <span className="w-2 h-2 rounded-full bg-orange-500 animate-pulse"></span>
                      <span>ACTIVE CCTV REPLAY PLAYER • {activeVideoItem.cameraLocation}</span>
                    </span>
                    <button
                      onClick={() => setIsVideoPlaying(!isVideoPlaying)}
                      className="bg-orange-500/20 border border-orange-500/40 text-orange-400 px-3 py-1 rounded text-xs font-medium flex items-center space-x-1"
                    >
                      {isVideoPlaying ? <Square className="w-3 h-3" /> : <Play className="w-3 h-3" />}
                      <span>{isVideoPlaying ? 'Pause' : 'Play Replay'}</span>
                    </button>
                  </div>

                  <div className="relative aspect-video bg-[#090d13] rounded-lg overflow-hidden border border-gray-800">
                    <canvas ref={videoCanvasRef} width={800} height={450} className="w-full h-full object-contain" />
                  </div>

                  <p className="text-xs text-gray-300 font-medium">{activeVideoItem.prompt}</p>
                </div>
              )}

              {/* Video History Cards */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {videos.map((vid) => (
                  <div
                    key={vid.id}
                    onClick={() => {
                      setActiveVideoItem(vid);
                      setIsVideoPlaying(true);
                    }}
                    className={`bg-[#182230] border rounded-xl p-4 space-y-3 cursor-pointer transition-all ${
                      activeVideoItem?.id === vid.id
                        ? 'border-orange-500 bg-orange-500/5'
                        : 'border-gray-800 hover:border-gray-700'
                    }`}
                  >
                    <div className="flex items-center justify-between text-xs font-mono">
                      <span className="text-orange-400 font-bold">{vid.cameraLocation}</span>
                      <span className="text-gray-400">{vid.durationSeconds}s Clip</span>
                    </div>

                    <p className="text-sm font-medium text-gray-200 line-clamp-2">{vid.prompt}</p>

                    <div className="flex items-center justify-between text-xs text-gray-400">
                      <span>{new Date(vid.createdAt).toLocaleTimeString()}</span>
                      <span className="text-xs text-orange-400 hover:underline flex items-center space-x-1">
                        <Play className="w-3 h-3" />
                        <span>Play Footage</span>
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 3: AUDIO */}
          {activeTab === 'audio' && (
            <div className="space-y-6">
              {/* Web Audio Sirens & Chimes Test Pad */}
              <div className="bg-[#182230] border border-gray-800 rounded-xl p-4 space-y-4">
                <h3 className="text-sm font-semibold text-gray-200 flex items-center space-x-2">
                  <ShieldAlert className="w-4 h-4 text-orange-400" />
                  <span>Interactive Security Sound Effects & Sirens</span>
                </h3>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                  <button
                    onClick={() => {
                      if (isPlayingSiren) {
                        sirenStopperRef.current?.stop();
                        setIsPlayingSiren(false);
                      } else {
                        sirenStopperRef.current = audioSynth.playSiren(4);
                        setIsPlayingSiren(true);
                        setTimeout(() => setIsPlayingSiren(false), 4000);
                      }
                    }}
                    className={`p-3 rounded-lg border font-medium text-xs flex items-center justify-center space-x-2 transition-all ${
                      isPlayingSiren
                        ? 'bg-red-500/20 border-red-500 text-red-400 animate-pulse'
                        : 'bg-[#0e141d] border-gray-700 text-gray-200 hover:border-orange-500'
                    }`}
                  >
                    <Bell className="w-4 h-4 text-red-400" />
                    <span>{isPlayingSiren ? 'Stop Siren' : 'Trigger Security Siren'}</span>
                  </button>

                  <button
                    onClick={() => audioSynth.playDoorChime()}
                    className="p-3 bg-[#0e141d] border border-gray-700 hover:border-orange-500 text-gray-200 rounded-lg font-medium text-xs flex items-center justify-center space-x-2 transition-all"
                  >
                    <Music className="w-4 h-4 text-emerald-400" />
                    <span>Ring Doorbell Chime</span>
                  </button>

                  <button
                    onClick={downloadSirenAudio}
                    className="p-3 bg-[#0e141d] border border-gray-700 hover:border-orange-500 text-gray-200 rounded-lg font-medium text-xs flex items-center justify-center space-x-2 transition-all"
                  >
                    <Download className="w-4 h-4 text-orange-400" />
                    <span>Download Siren WAV</span>
                  </button>
                </div>
              </div>

              {/* Gemini TTS Guard Speech Synthesizer */}
              <form onSubmit={handleGenerateAudio} className="bg-[#182230] border border-gray-800 rounded-xl p-4 space-y-4">
                <div className="flex items-center justify-between">
                  <label className="text-sm font-semibold text-gray-200 flex items-center space-x-2">
                    <Volume2 className="w-4 h-4 text-orange-400" />
                    <span>Deep Male Security Guard Voice Synthesizer</span>
                  </label>
                  <span className="text-xs font-mono text-orange-400 bg-orange-500/10 px-2 py-0.5 rounded border border-orange-500/30">
                    VOICE: Charon / Orus (Pitch 0.82)
                  </span>
                </div>

                <div className="flex gap-2">
                  <input
                    type="text"
                    value={audioText}
                    onChange={(e) => setAudioText(e.target.value)}
                    placeholder="Type guard warning message to broadcast..."
                    className="flex-1 bg-[#0e141d] border border-gray-700 rounded-lg px-4 py-2.5 text-sm text-white placeholder-gray-500 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    disabled={isGeneratingAudio || !audioText.trim()}
                    className="bg-orange-500 hover:bg-orange-600 disabled:opacity-50 text-white font-medium px-5 py-2.5 rounded-lg flex items-center space-x-2 transition-colors text-sm"
                  >
                    {isGeneratingAudio ? (
                      <>
                        <RefreshCw className="w-4 h-4 animate-spin" />
                        <span>Synthesizing...</span>
                      </>
                    ) : (
                      <>
                        <Volume2 className="w-4 h-4" />
                        <span>Speak Guard Warning</span>
                      </>
                    )}
                  </button>
                </div>
              </form>

              {/* Audio History Cards */}
              <div className="space-y-3">
                {audios.map((aud) => (
                  <div key={aud.id} className="bg-[#182230] border border-gray-800 rounded-xl p-4 flex items-center justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-sm font-medium text-gray-200">"{aud.text}"</p>
                      <div className="flex items-center space-x-3 text-xs font-mono text-gray-400">
                        <span className="text-orange-400">{aud.voiceName}</span>
                        <span>•</span>
                        <span>{new Date(aud.createdAt).toLocaleTimeString()}</span>
                      </div>
                    </div>

                    <button
                      onClick={() => audioSynth.speakGuardWarning(aud.text)}
                      className="bg-orange-500/20 border border-orange-500/40 hover:bg-orange-500/30 text-orange-400 px-4 py-2 rounded-lg font-medium text-xs flex items-center space-x-1.5 transition-colors shrink-0"
                    >
                      <Play className="w-3.5 h-3.5" />
                      <span>Replay Warning</span>
                    </button>
                  </div>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
