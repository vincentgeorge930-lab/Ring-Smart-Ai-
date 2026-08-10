import React, { useState } from 'react';
import { Message } from '../types';
import { Sparkles, User as UserIcon, Copy, Check, RotateCw, Square, FileText, Image as ImageIcon } from 'lucide-react';

interface ChatMessageProps {
  message: Message;
  isStreaming?: boolean;
  onRegenerate?: () => void;
  onStop?: () => void;
  userAvatar?: string;
}

export const ChatMessage: React.FC<ChatMessageProps> = ({
  message,
  isStreaming = false,
  onRegenerate,
  onStop,
  userAvatar,
}) => {
  const [copied, setCopied] = useState(false);
  const isModel = message.role === 'model';

  const handleCopy = () => {
    navigator.clipboard.writeText(message.content);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  // Basic Markdown Code Block Parser & Formatter
  const renderFormattedContent = (content: string) => {
    const codeBlockRegex = /```(\w+)?\n([\s\S]*?)```/g;
    const parts = [];
    let lastIndex = 0;
    let match;

    while ((match = codeBlockRegex.exec(content)) !== null) {
      // Text before code block
      if (match.index > lastIndex) {
        parts.push({
          type: 'text',
          value: content.substring(lastIndex, match.index),
        });
      }

      // Code block
      parts.push({
        type: 'code',
        language: match[1] || 'code',
        value: match[2].trim(),
      });

      lastIndex = match.index + match[0].length;
    }

    if (lastIndex < content.length) {
      parts.push({
        type: 'text',
        value: content.substring(lastIndex),
      });
    }

    return parts.map((part, idx) => {
      if (part.type === 'code') {
        return <CodeBlock key={idx} language={part.language} code={part.value} />;
      }
      return <FormattedTextBlock key={idx} text={part.value} />;
    });
  };

  return (
    <div
      className={`py-5 px-4 sm:px-6 rounded-2xl my-2 transition-colors ${
        isModel
          ? 'bg-white/5 border border-white/10 text-[#E5E5E5]'
          : 'bg-white/[0.02] border border-white/5 text-[#E5E5E5]'
      }`}
    >
      <div className="max-w-4xl mx-auto flex items-start space-x-3.5">
        {/* Avatar Badge */}
        <div className="shrink-0 mt-0.5">
          {isModel ? (
            <div className="w-8 h-8 rounded-full border-2 border-[#F27D26] flex items-center justify-center shadow-lg shadow-[#F27D26]/20">
              <div className="w-4 h-4 rounded-full bg-[#F27D26]" />
            </div>
          ) : userAvatar ? (
            <img src={userAvatar} alt="User" className="w-8 h-8 rounded-full object-cover border border-white/20" />
          ) : (
            <div className="w-8 h-8 rounded-full bg-white/10 border border-white/20 flex items-center justify-center text-white/70">
              <UserIcon className="w-4 h-4" />
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="flex-1 min-w-0 space-y-2">
          <div className="flex items-center justify-between">
            <span className="text-xs font-semibold tracking-wide text-white/80">
              {isModel ? 'Ring-Smart AI' : 'You'}
            </span>
            <span className="text-[10px] text-white/40">
              {new Date(message.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
            </span>
          </div>

          {/* Attachments rendering */}
          {message.attachments && message.attachments.length > 0 && (
            <div className="flex flex-wrap gap-2 pt-1 pb-1">
              {message.attachments.map((att) => {
                const isImage = att.type?.startsWith('image/');
                const displaySrc = att.url || (att.data ? `data:${att.type};base64,${att.data}` : '');

                return (
                  <div
                    key={att.id}
                    className="group relative rounded-xl bg-white/5 border border-white/10 overflow-hidden transition-all hover:border-white/20 max-w-sm"
                  >
                    {isImage && displaySrc ? (
                      <div>
                        <img
                          src={displaySrc}
                          alt={att.name}
                          className="max-h-56 w-auto object-cover rounded-t-xl"
                        />
                        <div className="p-2 bg-black/70 backdrop-blur-md text-[11px] text-white/90 flex items-center justify-between">
                          <span className="truncate max-w-[180px] font-medium">{att.name}</span>
                          <span className="text-white/40 text-[10px] ml-2 shrink-0">
                            {(att.size / 1024).toFixed(1)} KB
                          </span>
                        </div>
                      </div>
                    ) : (
                      <div className="flex items-center space-x-2.5 p-2.5 text-xs text-white/90">
                        <div className="p-2 rounded-lg bg-[#F27D26]/15 text-[#F27D26] shrink-0">
                          <FileText className="w-4 h-4" />
                        </div>
                        <div className="min-w-0 pr-2">
                          <div className="font-medium truncate max-w-[180px] text-white/90">{att.name}</div>
                          <div className="text-[10px] text-white/40">{(att.size / 1024).toFixed(1)} KB</div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          )}

          <div className="text-sm leading-relaxed text-[#E5E5E5] space-y-3 font-normal overflow-hidden">
            {renderFormattedContent(message.content)}
            {isStreaming && (
              <span className="inline-block w-2 h-4 ml-1 bg-[#F27D26] animate-pulse align-middle" />
            )}
          </div>

          {/* Action Bar */}
          <div className="pt-2 flex items-center space-x-2">
            <button
              onClick={handleCopy}
              className="px-2 py-1 rounded text-xs text-white/40 hover:text-white hover:bg-white/10 flex items-center space-x-1 transition-colors"
            >
              {copied ? (
                <>
                  <Check className="w-3.5 h-3.5 text-[#F27D26]" />
                  <span className="text-[#F27D26]">Copied</span>
                </>
              ) : (
                <>
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copy</span>
                </>
              )}
            </button>

            {isModel && !isStreaming && onRegenerate && (
              <button
                onClick={onRegenerate}
                className="px-2 py-1 rounded text-xs text-white/40 hover:text-[#F27D26] hover:bg-white/10 flex items-center space-x-1 transition-colors"
              >
                <RotateCw className="w-3.5 h-3.5" />
                <span>Regenerate</span>
              </button>
            )}

            {isStreaming && onStop && (
              <button
                onClick={onStop}
                className="px-2 py-1 rounded text-xs text-rose-400 hover:bg-rose-500/10 flex items-center space-x-1 transition-colors"
              >
                <Square className="w-3.5 h-3.5" />
                <span>Stop</span>
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

interface CodeBlockProps {
  language: string;
  code: string;
}

const CodeBlock: React.FC<CodeBlockProps> = ({ language, code }) => {
  const [copied, setCopied] = useState(false);

  const copyCode = () => {
    navigator.clipboard.writeText(code);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="my-3 rounded-xl border border-slate-800 bg-slate-950 overflow-hidden font-mono text-xs">
      <div className="px-4 py-2 bg-slate-900 border-b border-slate-800 flex items-center justify-between text-slate-400">
        <span className="uppercase text-[10px] font-bold tracking-wider">{language}</span>
        <button
          onClick={copyCode}
          className="flex items-center space-x-1 text-slate-400 hover:text-white transition-colors"
        >
          {copied ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
          <span>{copied ? 'Copied' : 'Copy code'}</span>
        </button>
      </div>
      <pre className="p-4 overflow-x-auto text-slate-200 leading-relaxed">
        <code>{code}</code>
      </pre>
    </div>
  );
};

const FormattedTextBlock: React.FC<{ text: string }> = ({ text }) => {
  // Render paragraphs, bold text, lists, and inline code cleanly
  const lines = text.split('\n');
  return (
    <div className="space-y-2">
      {lines.map((line, idx) => {
        if (!line.trim()) return <div key={idx} className="h-1" />;

        // Check for headers
        if (line.startsWith('# ')) {
          return <h1 key={idx} className="text-lg font-bold text-white mt-3 mb-1">{line.slice(2)}</h1>;
        }
        if (line.startsWith('## ')) {
          return <h2 key={idx} className="text-base font-semibold text-cyan-200 mt-2.5 mb-1">{line.slice(3)}</h2>;
        }
        if (line.startsWith('### ')) {
          return <h3 key={idx} className="text-sm font-semibold text-slate-200 mt-2 mb-1">{line.slice(4)}</h3>;
        }

        // Bullet point
        if (line.trim().startsWith('- ') || line.trim().startsWith('* ')) {
          return (
            <div key={idx} className="flex items-start space-x-2 pl-2">
              <span className="text-cyan-400 font-bold">•</span>
              <span>{renderInlineFormatting(line.trim().slice(2))}</span>
            </div>
          );
        }

        return <p key={idx}>{renderInlineFormatting(line)}</p>;
      })}
    </div>
  );
};

function renderInlineFormatting(str: string) {
  // Replace bold **text** and `inline code`
  const parts = str.split(/(\*\*.*?\*\*|`.*?`)/g);
  return parts.map((p, idx) => {
    if (p.startsWith('**') && p.endsWith('**')) {
      return <strong key={idx} className="font-semibold text-white">{p.slice(2, -2)}</strong>;
    }
    if (p.startsWith('`') && p.endsWith('`')) {
      return (
        <code key={idx} className="px-1.5 py-0.5 rounded bg-slate-800 border border-slate-700 text-cyan-300 font-mono text-[13px]">
          {p.slice(1, -1)}
        </code>
      );
    }
    return p;
  });
}
