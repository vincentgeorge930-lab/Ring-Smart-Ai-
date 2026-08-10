import React, { useState, useRef, useEffect } from 'react';
import { Send, Mic, MicOff, Radio, Paperclip, X, FileText, UploadCloud } from 'lucide-react';
import { Attachment } from '../types';

interface MessageComposerProps {
  onSendMessage: (text: string, attachments?: Attachment[]) => void;
  onOpenLiveMode: () => void;
  disabled?: boolean;
}

export const MessageComposer: React.FC<MessageComposerProps> = ({
  onSendMessage,
  onOpenLiveMode,
  disabled = false,
}) => {
  const [text, setText] = useState('');
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [isListening, setIsListening] = useState(false);
  const [isDragging, setIsDragging] = useState(false);
  const textareaRef = useRef<HTMLTextAreaElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);
  const recognitionRef = useRef<any>(null);

  // Auto-resize textarea height
  useEffect(() => {
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
      textareaRef.current.style.height = `${Math.min(textareaRef.current.scrollHeight, 200)}px`;
    }
  }, [text]);

  const processFiles = (files: FileList | File[]) => {
    const fileArray = Array.from(files);
    if (fileArray.length === 0) return;

    const newAttachments: Attachment[] = [];
    let loadedCount = 0;

    fileArray.forEach((file) => {
      if (file.size > 20 * 1024 * 1024) {
        alert(`File "${file.name}" exceeds the 20MB limit.`);
        loadedCount++;
        return;
      }

      const reader = new FileReader();
      reader.onload = (e) => {
        const resultStr = e.target?.result as string;
        if (resultStr) {
          const base64Data = resultStr.includes('base64,') ? resultStr.split('base64,')[1] : '';
          newAttachments.push({
            id: `att_${Date.now()}_${Math.random().toString(36).substring(2, 7)}`,
            name: file.name,
            type: file.type || 'application/octet-stream',
            size: file.size,
            url: resultStr,
            data: base64Data,
          });
        }
        loadedCount++;
        if (loadedCount === fileArray.length) {
          setAttachments((prev) => [...prev, ...newAttachments]);
        }
      };

      reader.onerror = () => {
        loadedCount++;
      };

      reader.readAsDataURL(file);
    });
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files) {
      processFiles(e.target.files);
      e.target.value = '';
    }
  };

  const handleRemoveAttachment = (id: string) => {
    setAttachments((prev) => prev.filter((a) => a.id !== id));
  };

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(true);
  };

  const handleDragLeave = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    e.stopPropagation();
    setIsDragging(false);
    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      processFiles(e.dataTransfer.files);
    }
  };

  // Speech Recognition dictation setup
  const toggleSpeechRecognition = () => {
    if (isListening) {
      if (recognitionRef.current) recognitionRef.current.stop();
      setIsListening(false);
      return;
    }

    const SpeechRecognition =
      (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;

    if (!SpeechRecognition) {
      alert('Speech recognition is not supported in your browser.');
      return;
    }

    try {
      const recognition = new SpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = true;
      recognition.lang = 'en-US';

      recognition.onstart = () => {
        setIsListening(true);
      };

      recognition.onresult = (event: any) => {
        let transcript = '';
        for (let i = event.resultIndex; i < event.results.length; i++) {
          transcript += event.results[i][0].transcript;
        }
        if (transcript) {
          setText((prev) => (prev ? prev + ' ' + transcript : transcript));
        }
      };

      recognition.onerror = () => {
        setIsListening(false);
      };

      recognition.onend = () => {
        setIsListening(false);
      };

      recognitionRef.current = recognition;
      recognition.start();
    } catch (e) {
      console.error('Speech recognition error:', e);
      setIsListening(false);
    }
  };

  const canSubmit = (text.trim().length > 0 || attachments.length > 0) && !disabled;

  const handleSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!canSubmit) return;
    onSendMessage(text.trim(), attachments.length > 0 ? attachments : undefined);
    setText('');
    setAttachments([]);
    if (textareaRef.current) {
      textareaRef.current.style.height = 'auto';
    }
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      handleSubmit();
    }
  };

  return (
    <div className="w-full max-w-4xl mx-auto px-4 pb-4 pt-2">
      {/* Hidden File Input */}
      <input
        type="file"
        ref={fileInputRef}
        onChange={handleFileChange}
        multiple
        accept="image/*,.pdf,.txt,.md,.json,.csv,.js,.ts,.tsx,.py,.html,.css"
        className="hidden"
      />

      <form
        onSubmit={handleSubmit}
        onDragOver={handleDragOver}
        onDragLeave={handleDragLeave}
        onDrop={handleDrop}
        className={`relative rounded-2xl bg-white/5 border shadow-2xl p-2.5 transition-all ${
          isDragging
            ? 'border-[#F27D26] bg-[#F27D26]/10 ring-2 ring-[#F27D26]/30'
            : 'border-white/10 focus-within:border-[#F27D26]/60'
        }`}
      >
        {isDragging && (
          <div className="absolute inset-0 z-20 rounded-2xl bg-[#F27D26]/20 backdrop-blur-sm flex items-center justify-center space-x-2 text-white font-medium text-sm pointer-events-none">
            <UploadCloud className="w-6 h-6 text-[#F27D26] animate-bounce" />
            <span>Drop files here to attach</span>
          </div>
        )}

        {/* Attachment Previews */}
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-2 mb-2 p-1.5 rounded-xl bg-white/5 border border-white/5">
            {attachments.map((att) => {
              const isImage = att.type.startsWith('image/');
              return (
                <div
                  key={att.id}
                  className="group relative flex items-center space-x-2 pl-2 pr-1.5 py-1 rounded-lg bg-white/10 border border-white/10 text-xs text-white max-w-xs"
                >
                  {isImage && att.url ? (
                    <img src={att.url} alt={att.name} className="w-6 h-6 object-cover rounded" />
                  ) : (
                    <FileText className="w-4 h-4 text-[#F27D26] shrink-0" />
                  )}
                  <span className="truncate max-w-[140px] text-[11px] font-medium">{att.name}</span>
                  <span className="text-[10px] text-white/40 shrink-0">
                    {(att.size / 1024).toFixed(0)}KB
                  </span>
                  <button
                    type="button"
                    onClick={() => handleRemoveAttachment(att.id)}
                    className="p-1 rounded-md text-white/50 hover:text-white hover:bg-white/10 transition-colors ml-1"
                    title="Remove attachment"
                  >
                    <X className="w-3 h-3" />
                  </button>
                </div>
              );
            })}
          </div>
        )}

        <textarea
          ref={textareaRef}
          value={text}
          onChange={(e) => setText(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            attachments.length > 0
              ? 'Add instructions or ask a question about the attachment(s)...'
              : 'Ask Ring-Smart AI anything or drop files here...'
          }
          disabled={disabled}
          rows={1}
          className="w-full bg-transparent text-sm text-white placeholder-white/20 resize-none focus:outline-none pr-10 pl-2 py-1.5 max-h-48 scrollbar-thin scrollbar-thumb-white/10"
        />

        {/* Bottom Controls Bar */}
        <div className="flex items-center justify-between pt-2 border-t border-white/10 mt-1">
          <div className="flex items-center space-x-2">
            {/* Attachment Button */}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              title="Add image, document, or code attachment"
              className={`p-2 rounded-lg transition-colors flex items-center space-x-1 ${
                attachments.length > 0
                  ? 'bg-[#F27D26]/20 text-[#F27D26]'
                  : 'text-white/40 hover:text-white hover:bg-white/5'
              }`}
            >
              <Paperclip className="w-4 h-4" />
              {attachments.length > 0 && (
                <span className="text-[10px] font-bold px-1 rounded bg-[#F27D26] text-black">
                  {attachments.length}
                </span>
              )}
            </button>

            {/* Microphone Button */}
            <button
              type="button"
              onClick={toggleSpeechRecognition}
              title={isListening ? 'Stop Listening' : 'Voice Input'}
              className={`p-2 rounded-lg transition-colors ${
                isListening
                  ? 'bg-rose-500/20 text-rose-400 animate-pulse'
                  : 'text-white/40 hover:text-white hover:bg-white/5'
              }`}
            >
              {isListening ? <MicOff className="w-4 h-4" /> : <Mic className="w-4 h-4" />}
            </button>

            {/* Live Mode Quick Trigger */}
            <button
              type="button"
              onClick={onOpenLiveMode}
              className="px-3 py-1.5 rounded-xl bg-[#F27D26] text-black hover:bg-[#ff8e3d] text-xs font-bold flex items-center space-x-1.5 transition-all shadow-md shadow-[#F27D26]/20"
            >
              <Radio className="w-3.5 h-3.5 text-black animate-pulse" />
              <span>LIVE</span>
            </button>
          </div>

          <div className="flex items-center space-x-3">
            <span className="hidden sm:inline text-[10px] text-white/30 font-medium uppercase tracking-wider">
              Enter to send
            </span>

            <button
              type="submit"
              disabled={!canSubmit}
              className={`p-2.5 rounded-xl transition-all ${
                canSubmit
                  ? 'bg-white text-black hover:bg-gray-200 shadow-md scale-[1.02] active:scale-[0.98]'
                  : 'bg-white/10 text-white/20 cursor-not-allowed'
              }`}
            >
              <Send className="w-4 h-4" />
            </button>
          </div>
        </div>
      </form>
    </div>
  );
};
