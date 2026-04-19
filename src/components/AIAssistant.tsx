import { useState, useRef, useEffect } from 'react';
import { MessageSquare, Send, X, Bot, User, Sparkles, Terminal } from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { GoogleGenAI } from "@google/genai";
import { chatWithNotes } from '../services/aiService';
import { Note } from '../App';

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || '' });

interface AIAssistantProps {
  notes: Note[];
}

export default function AIAssistant({ notes }: AIAssistantProps) {
  const [isOpen, setIsOpen] = useState(false);
  const [query, setQuery] = useState('');
  const [messages, setMessages] = useState<{ role: 'user' | 'bot'; content: string }[]>([]);
  const [loading, setLoading] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (scrollRef.current) {
      scrollRef.current.scrollTop = scrollRef.current.scrollHeight;
    }
  }, [messages]);

  const handleSend = async () => {
    if (!query.trim() || loading) return;
    
    const userMsg = { role: 'user' as const, content: query };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setQuery('');
    setLoading(true);

    try {
      const chat = ai.chats.create({
        model: "gemini-3-flash-preview",
        config: {
          systemInstruction: `You are Lexi, the core intelligence of the Insight Engine. 
          Respond as a concise neural assistant. Help the user with their knowledge base: 
          ${notes.map(n => n.title).join(', ')}`
        },
        history: messages.map(m => ({
          role: m.role === 'bot' ? 'model' : 'user',
          parts: [{ text: m.content }]
        }))
      });

      const response = await chat.sendMessage({
        message: query
      });

      setMessages(prev => [...prev, { role: 'bot', content: response.text || "PROTOCOL_ERROR" }]);
    } catch (e) {
      console.error(e);
      setMessages(prev => [...prev, { role: 'bot', content: "Neural handshake failed. Please retry." }]);
    } finally {
      setLoading(false);
    }
  };

  return (
    <>
      <button 
        onClick={() => setIsOpen(true)}
        className="fixed bottom-8 right-8 w-14 h-14 bg-accent rounded-full flex items-center justify-center text-white shadow-xl shadow-[0_0_20px_var(--color-accent)] hover:scale-110 transition-transform z-40 animate-glow"
      >
        <div className="absolute inset-0 border-2 border-white/20 rounded-full animate-ping opacity-20" />
        <MessageSquare size={24} />
      </button>

      <AnimatePresence>
        {isOpen && (
          <motion.div 
            initial={{ opacity: 0, y: 100, scale: 0.8, x: 20 }}
            animate={{ opacity: 1, y: 0, scale: 1, x: 0 }}
            exit={{ opacity: 0, y: 100, scale: 0.8, x: 20 }}
            className="fixed bottom-24 right-8 w-[400px] h-[600px] bg-[#0A0F1A] rounded-[2.5rem] shadow-2xl border border-white/10 flex flex-col z-50 overflow-hidden font-mono"
          >
            <div className="absolute inset-0 cyber-grid opacity-5 pointer-events-none" />
            
            <header className="p-6 bg-slate-900 border-b border-white/5 text-white flex items-center justify-between relative z-10">
              <div className="flex items-center gap-4">
                <div className="p-2.5 bg-accent/20 rounded-xl border border-accent/40 animate-glow">
                  <Terminal size={18} className="text-accent" />
                </div>
                <div>
                  <h3 className="text-xs font-black tracking-[0.2em] uppercase italic">Neural_Assistant</h3>
                  <div className="flex items-center gap-2 mt-0.5">
                    <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
                    <p className="text-[9px] text-text-muted uppercase tracking-widest font-bold">Protocol_v4.2 // Active</p>
                  </div>
                </div>
              </div>
              <button onClick={() => setIsOpen(false)} className="p-2 hover:bg-white/5 rounded-full transition-colors text-text-muted hover:text-white">
                <X size={20} />
              </button>
            </header>

            <div ref={scrollRef} className="flex-1 overflow-y-auto p-6 space-y-6 relative z-10 bg-[#05070A]/80 backdrop-blur-sm scrollbar-hide">
              {messages.length === 0 && (
                <div className="h-full flex flex-col items-center justify-center text-center p-6 space-y-6">
                  <div className="w-20 h-20 bg-accent/5 rounded-[2.5rem] flex items-center justify-center text-accent border border-accent/20 animate-glow">
                    <Bot size={40} />
                  </div>
                  <div className="space-y-2">
                    <p className="text-[10px] font-black text-accent uppercase tracking-[0.3em]">Cortex_Initialized</p>
                    <p className="text-xs text-text-muted leading-relaxed uppercase max-w-[200px]">I have indexed all nodes. Ready for semantic interrogation.</p>
                  </div>
                  <div className="grid grid-cols-1 gap-2 w-full">
                     {["Analyze core themes", "Check cross-links", "Summarize all nodes"].map((t, i) => (
                       <button 
                         key={i} 
                         onClick={() => setQuery(t)}
                         className="px-4 py-2 bg-white/5 border border-white/5 rounded-xl text-[9px] text-text-muted hover:text-accent hover:border-accent transition-all uppercase tracking-widest text-left"
                       >
                         {">"} {t}
                       </button>
                     ))}
                  </div>
                </div>
              )}
              {messages.map((m, i) => (
                <div key={i} className={`flex ${m.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <motion.div 
                    initial={{ opacity: 0, x: (m.role === 'user' ? 20 : -20) }}
                    animate={{ opacity: 1, x: 0 }}
                    className={`max-w-[85%] p-5 rounded-[1.5rem] text-[11px] leading-relaxed relative ${
                      m.role === 'user' 
                        ? 'bg-accent text-white rounded-br-none shadow-[0_4px_15px_var(--color-accent-glow)]' 
                        : 'bg-slate-900 text-text-main border border-white/5 rounded-bl-none'
                    }`}
                  >
                    <div className="flex items-center gap-2 mb-2 opacity-50">
                       {m.role === 'user' ? <User size={10} /> : <Bot size={10} />}
                       <span className="text-[8px] font-bold uppercase tracking-widest">{m.role === 'user' ? 'COMMANDER' : 'NEURAL_UNIT'}</span>
                    </div>
                    {m.content}
                  </motion.div>
                </div>
              ))}
              {loading && (
                <div className="flex justify-start">
                  <div className="bg-slate-900 p-5 rounded-[1.5rem] rounded-bl-none border border-white/5">
                    <div className="flex gap-2">
                      <div className="w-1.5 h-1.5 bg-accent rounded-full animate-bounce" style={{ animationDelay: '0s' }} />
                      <div className="w-1.5 h-1.5 bg-accent rounded-full animate-bounce" style={{ animationDelay: '0.2s' }} />
                      <div className="w-1.5 h-1.5 bg-accent rounded-full animate-bounce" style={{ animationDelay: '0.4s' }} />
                    </div>
                  </div>
                </div>
              )}
            </div>

            <div className="p-6 bg-slate-900 border-t border-white/5 flex gap-3 relative z-10">
              <div className="relative flex-1">
                 <input 
                   value={query}
                   onChange={(e) => setQuery(e.target.value)}
                   onKeyDown={(e) => e.key === 'Enter' && handleSend()}
                   placeholder="AWAITING_COMMAND..."
                   className="w-full bg-[#05070A] border border-white/10 rounded-2xl px-5 py-3.5 text-xs focus:ring-2 focus:ring-accent/20 border-accent/20 outline-none text-white placeholder:text-text-muted/30 tracking-wider"
                 />
                 <div className="absolute right-4 top-1/2 -translate-y-1/2 w-1.5 h-4 bg-accent/20 animate-pulse" />
              </div>
              <button 
                onClick={handleSend}
                disabled={loading || !query.trim()}
                className="p-4 bg-accent text-white rounded-2xl hover:opacity-90 disabled:opacity-50 transition-all shadow-[0_0_15px_rgba(99,102,241,0.3)] active:scale-95"
              >
                <Send size={18} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </>
  );
}
