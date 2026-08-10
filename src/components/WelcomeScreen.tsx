import React from 'react';
import { Sparkles, HelpCircle, Lightbulb, PenTool, BarChart3, GraduationCap } from 'lucide-react';

interface WelcomeScreenProps {
  onSelectPrompt: (promptText: string) => void;
}

export const WelcomeScreen: React.FC<WelcomeScreenProps> = ({ onSelectPrompt }) => {
  const starterPrompts = [
    {
      title: 'Explain something difficult',
      desc: 'Get deep insights into complex topics from physics to philosophy.',
      prompt: 'Can you explain how quantum computing works in simple terms?',
    },
    {
      title: 'Brainstorm an idea',
      desc: 'Collaborate on your next big project or creative endeavor.',
      prompt: 'Help me brainstorm creative naming ideas for a new web application.',
    },
    {
      title: 'Analyze information',
      desc: 'Upload documents and let Ring-Smart extract key insights instantly.',
      prompt: 'What are the key trade-offs between SQL and NoSQL database architectures?',
    },
    {
      title: 'Help me code',
      desc: 'Debug software, refactor functions, or learn new frameworks.',
      prompt: 'Teach me the fundamental principles of clean code and software design.',
    },
  ];

  return (
    <div className="flex-1 flex flex-col items-center justify-center max-w-2xl mx-auto w-full my-auto px-4 py-8">
      {/* Brand Header */}
      <div className="text-center mb-10">
        <div className="w-12 h-12 rounded-full border-2 border-[#F27D26] flex items-center justify-center mx-auto mb-4 shadow-lg shadow-[#F27D26]/20">
          <div className="w-6 h-6 rounded-full bg-[#F27D26]" />
        </div>
        <h1 className="text-4xl sm:text-5xl font-bold text-white mb-3 tracking-tight">
          Welcome to Ring-Smart
        </h1>
        <p className="text-base sm:text-lg text-white/40">
          Think smarter. Create better.
        </p>
      </div>

      {/* Starter Prompts Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 w-full text-left">
        {starterPrompts.map((item, idx) => (
          <div
            key={idx}
            onClick={() => onSelectPrompt(item.prompt)}
            className="p-5 rounded-2xl bg-white/5 border border-white/10 hover:border-white/20 transition-all cursor-pointer group"
          >
            <h3 className="text-sm font-semibold text-white mb-2 group-hover:text-[#F27D26] transition-colors">
              {item.title}
            </h3>
            <p className="text-xs text-white/40 leading-relaxed">
              {item.desc}
            </p>
          </div>
        ))}
      </div>
    </div>
  );
};
