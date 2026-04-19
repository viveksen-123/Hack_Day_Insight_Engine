import React, { useState, useEffect, useRef } from 'react';
import { User } from 'firebase/auth';
import { 
  Send, 
  Bot, 
  User as UserIcon, 
  Sparkles, 
  Trash2, 
  BrainCircuit, 
  Zap,
  Clock,
  MessageSquare,
  ChevronRight,
  Terminal,
  Activity
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

interface Message {
  role: 'user' | 'model';
  parts: { text: string }[];
}

type ChatMode = 'balanced' | 'precision' | 'speed';

export default function AIChat({ user, notes }: { user: User, notes: any[] }) {
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [mode, setMode] = useState<ChatMode>('balanced');
  const scrollRef = useRef<HTMLDivElement>(null);

  const getModelForMode = (mode: ChatMode) => {
    switch (mode) {
      case 'precision': return 'gemini-3.1-pro-preview';
      case 'speed': return 'gemini-3.1-flash-lite-preview';
      default: return 'gemini-3-flash-preview';
    }
  };

  const getSystemInstruction = () => {
    const contextStr = notes.length > 0 
      ? `Knowledge Base Context: ${notes.slice(0, 10).map(n => n.title).join(', ')}.` 
      : "No documents in Knowledge Base yet.";
      
    return `You are Lexi, the core intelligence of the Insight Engine. 
    Your role is to assist the user (${user.displayName || 'Researcher'}) in navigating and synthesizing their knowledge base.
    
    ENVIRONMENT_DATA:
    ${contextStr}
    TOTAL_NODES: ${notes.length}
    CURRENT_DATE: ${new Date().toLocaleDateString()}
    
    GUIDELINES:
    - Tone: Professional, slightly technical/futuristic, but highly helpful.
    - Reference specific documents from the knowledge base when relevant.
    - If the user asks for a study plan, use your strategic optimization logic.
    - SPECIAL_COMMANDS:
      - If the user asks to "Summarize Statistics", "Optimized Plan", "Identify Gaps", or "Synthesize Logic", you MUST provide the response in a clear, pointwise (bulleted) format using "Key Points" or "Summary Nodes" as headers.
    - Use Markdown for formatting.
    - Keep responses concise but information-dense.`;
  };

  const handleSend = async () => {
    if (!input.trim() || loading) return;

    const userMessage: Message = {
      role: 'user',
      parts: [{ text: input }]
    };

    setMessages(prev => [...prev, userMessage]);
    setInput('');
    setLoading(true);

    try {
      const chat = ai.chats.create({
        model: getModelForMode(mode),
        config: {
          systemInstruction: getSystemInstruction(),
        },
        history: messages
      });

      const response = await chat.sendMessage({
        message: input
      });

      const modelMessage: Message = {
        role: 'model',
        parts: [{ text: response.text || "PROTOCOL_ERROR: Null response received." }]
      };

      setMessages(prev => [...prev, modelMessage]);
    } catch (err) {
      console.error("Chat Error:", err);
      setMessages(prev => [...prev, {
        role: 'model',
        parts: [{ text: "CRITICAL_FAILURE: Neural link interrupted. Please retry initialization." }]
      }]);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="flex flex-col h-[calc(100vh-180px)] max-w-5xl mx-auto"
    >
      <div className="flex items-center justify-between mb-6">
        <div>
          <h2 className="text-3xl font-black text-text-main tracking-tighter uppercase italic flex items-center gap-3">
             <MessageSquare className="text-accent" /> Lexi_Chat
          </h2>
          <p className="text-text-muted text-xs font-mono mt-1">
            CORE_INTELLIGENCE: GEMINI_CORTEX // SESSION_STATE: ENCRYPTED
          </p>
        </div>
        
        <div className="flex p-1 bg-slate-200 dark:bg-slate-800 rounded-xl gap-1">
           <ModeBtn 
             active={mode === 'speed'} 
             onClick={() => setMode('speed')} 
             icon={<Zap size={14} />} 
             label="Fast" 
           />
           <ModeBtn 
             active={mode === 'balanced'} 
             onClick={() => setMode('balanced')} 
             icon={<Sparkles size={14} />} 
             label="Balanced" 
           />
           <ModeBtn 
             active={mode === 'precision'} 
             onClick={() => setMode('precision')} 
             icon={<BrainCircuit size={14} />} 
             label="Pro" 
           />
        </div>
      </div>

      <div className="flex-1 bg-white dark:bg-slate-900 rounded-[2.5rem] border border-border-theme shadow-card overflow-hidden flex flex-col relative">
        <div className="absolute inset-0 tech-grid opacity-5 pointer-events-none" />
        
        <div ref={scrollRef} className="flex-1 overflow-y-auto p-8 space-y-6 scrollbar-hide relative z-10">
          {messages.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-40 py-20">
               <Bot size={48} className="text-accent mb-4" />
               <p className="font-mono text-xs uppercase tracking-widest max-w-sm">
                 Lexi status: STANDBY. <br/> Awaiting neural handshake from user.
               </p>
               <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mt-8 max-w-md">
                  <QuickHint label="Summarize Statistics" onClick={() => setInput("Summarize Statistics: Provide key metrics and pointwise breakdown of my knowledge base content.")} />
                  <QuickHint label="Optimized Plan" onClick={() => setInput("Optimized Plan: Synthesize a pointwise study trajectory based on my current focus and nodes.")} />
                  <QuickHint label="Identify Gaps" onClick={() => setInput("Identify Gaps: Scan my nodes and provide a pointwise list of missing logic or conceptual holes.")} />
                  <QuickHint label="Synthesize Logic" onClick={() => setInput("Synthesize Logic: Create a pointwise summary of the core principles across my technical notes.")} />
               </div>
            </div>
          ) : (
            messages.map((msg, i) => (
              <motion.div 
                key={i}
                initial={{ opacity: 0, x: msg.role === 'user' ? 20 : -20 }}
                animate={{ opacity: 1, x: 0 }}
                className={`flex ${msg.role === 'user' ? 'justify-end' : 'justify-start'}`}
              >
                <div className={`max-w-[80%] flex items-end gap-3 ${msg.role === 'user' ? 'flex-row-reverse' : ''}`}>
                  <div className={`w-8 h-8 rounded-lg flex items-center justify-center shrink-0 ${
                    msg.role === 'user' ? 'bg-slate-200 dark:bg-slate-700' : 'bg-accent'
                  }`}>
                    {msg.role === 'user' ? <UserIcon size={14} className="text-slate-500" /> : <Bot size={14} className="text-white" />}
                  </div>
                  <div className={`p-4 rounded-2xl text-sm leading-relaxed ${
                    msg.role === 'user' 
                      ? 'bg-accent text-white rounded-tr-none' 
                      : 'bg-slate-100 dark:bg-slate-800 text-text-main border border-border-theme rounded-tl-none prose prose-slate dark:prose-invert max-w-none'
                  }`}>
                    {msg.parts[0].text}
                  </div>
                </div>
              </motion.div>
            ))
          )}
          {loading && (
            <motion.div 
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              className="flex justify-start"
            >
              <div className="flex items-center gap-3">
                <div className="w-8 h-8 rounded-lg bg-accent flex items-center justify-center">
                  <Bot size={14} className="text-white" />
                </div>
                <div className="p-4 bg-slate-100 dark:bg-slate-800 border border-border-theme rounded-2xl rounded-tl-none">
                  <div className="flex gap-1">
                    <span className="w-1.5 h-1.5 bg-accent rounded-full animate-bounce [animation-delay:-0.3s]" />
                    <span className="w-1.5 h-1.5 bg-accent rounded-full animate-bounce [animation-delay:-0.15s]" />
                    <span className="w-1.5 h-1.5 bg-accent rounded-full animate-bounce" />
                  </div>
                </div>
              </div>
            </motion.div>
          )}
        </div>

        <div className="p-6 border-t border-border-theme bg-white/50 dark:bg-slate-900/50 backdrop-blur-md relative z-10">
          <div className="relative group">
            <input 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleSend()}
              placeholder="Transmit prompt to Lexi..."
              className="w-full pl-6 pr-14 py-4 bg-slate-100 dark:bg-slate-800 border border-border-theme rounded-2xl focus:ring-2 focus:ring-accent-soft outline-none text-sm font-medium transition-all"
            />
            <button 
              onClick={handleSend}
              disabled={loading || !input.trim()}
              className="absolute right-2 top-2 bottom-2 w-10 bg-accent text-white rounded-xl flex items-center justify-center hover:bg-indigo-700 disabled:opacity-50 transition-all active:scale-90"
            >
              <Send size={18} />
            </button>
          </div>
          <div className="mt-3 flex items-center justify-between">
            <div className="flex items-center gap-4">
               <div className="flex items-center gap-2">
                  <Clock size={10} className="text-accent" />
                  <span className="text-[9px] font-mono text-text-muted uppercase">Latency: {mode === 'speed' ? '< 50ms' : mode === 'precision' ? '~2.4s' : '~0.8s'}</span>
               </div>
               <div className="flex items-center gap-2">
                  <Terminal size={10} className="text-accent" />
                  <span className="text-[9px] font-mono text-text-muted uppercase">Direct_Access: LOCAL_HOST</span>
               </div>
            </div>
            <button 
              onClick={() => setMessages([])}
              className="text-[9px] font-mono font-bold text-red-500/50 hover:text-red-500 uppercase tracking-widest transition-colors flex items-center gap-1"
            >
              <Trash2 size={10} /> Clear_Session
            </button>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function ModeBtn({ active, onClick, icon, label }: { active: boolean, onClick: () => void, icon: React.ReactNode, label: string }) {
  return (
    <button 
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-[10px] font-black uppercase tracking-widest transition-all ${
        active 
          ? 'bg-accent text-white shadow-lg shadow-accent/20' 
          : 'text-text-muted hover:bg-slate-300 dark:hover:bg-slate-700'
      }`}
    >
      {icon} {label}
    </button>
  );
}

function QuickHint({ label, onClick }: { label: string, onClick: () => void }) {
  return (
    <button 
      onClick={onClick}
      className="p-3 bg-white dark:bg-slate-800/50 backdrop-blur-sm border border-border-theme rounded-xl text-[10px] font-bold text-text-muted hover:text-accent hover:border-accent group transition-all text-left flex items-center justify-between"
    >
      {label}
      <ChevronRight size={12} className="opacity-0 group-hover:opacity-100 transform translate-x-[-10px] group-hover:translate-x-0 transition-all" />
    </button>
  );
}
