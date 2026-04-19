import React, { useState, useEffect } from 'react';
import { 
  Compass, 
  Target, 
  ArrowRight, 
  CheckCircle2, 
  Sparkles, 
  Clock, 
  BookOpen, 
  Zap,
  RefreshCw,
  Search,
  Trash2,
  BrainCircuit
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { generateStudyPath, StudyPath as StudyPathType, StudyPathStep } from '../services/aiService';
import { User } from 'firebase/auth';
import { Note } from '../App';
import { db } from '../lib/firebase';
import { doc, updateDoc } from 'firebase/firestore';

export default function StudyPath({ user, notes, activities, userGoals, onUpdateGoals, onNavigate, onSelectNote, onNotify }: { 
  user: User, 
  notes: Note[], 
  activities: any[], 
  userGoals: string,
  onUpdateGoals: (goal: string) => void,
  onNavigate: (tab: any) => void,
  onSelectNote: (note: Note) => void,
  onNotify?: (payload: { title: string, message: string, type: 'insight' | 'update' | 'reminder' }) => void
}) {
  const [loading, setLoading] = useState(false);
  const [studyPlan, setStudyPlan] = useState<StudyPathType | null>(null);
  const [isEditingGoal, setIsEditingGoal] = useState(!userGoals);
  const [tempGoal, setTempGoal] = useState(userGoals);

  const handleGenerate = async () => {
    if (!userGoals && !tempGoal) return;
    setLoading(true);
    try {
      const plan = await generateStudyPath(notes, tempGoal || userGoals, activities);
      setStudyPlan(plan);
      if (tempGoal && tempGoal !== userGoals) {
        onUpdateGoals(tempGoal);
      }
      setIsEditingGoal(false);

      if (onNotify) {
        onNotify({
          title: "Trajectory Optimized",
          message: `Lexi has synthesized a new study path based on your goals. Estimated time: ${plan.estimatedTime}.`,
          type: "insight"
        });
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (userGoals && notes.length > 0 && !studyPlan) {
      handleGenerate();
    }
  }, [userGoals]);

  return (
    <div className="max-w-4xl mx-auto space-y-12 pb-20">
      <header className="text-center space-y-4 pt-10">
        <div className="w-20 h-20 bg-indigo-50 dark:bg-indigo-950/30 rounded-[2.5rem] flex items-center justify-center mx-auto mb-4 border border-indigo-100 dark:border-indigo-900/40 shadow-sm animate-glow">
          <Compass className="text-indigo-500 w-10 h-10" />
        </div>
        <h2 className="text-3xl font-black text-text-main tracking-tight uppercase italic">Strategic_Navigator</h2>
        <p className="text-text-muted max-w-md mx-auto text-sm font-mono tracking-wide">AI-Generated personalized learning trajectories based on your knowledge nodes.</p>
      </header>

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Goals Input Section */}
        <div className="lg:col-span-4 space-y-6">
          <section className="bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-border-theme shadow-xl relative overflow-hidden group">
            <div className="absolute top-0 right-0 p-4 opacity-5 group-hover:opacity-20 transition-opacity">
               <Target size={60} className="text-accent" />
            </div>
            
            <h3 className="text-[10px] font-mono font-bold text-accent uppercase tracking-[0.3em] mb-6 flex items-center gap-2">
              <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
              Core_Directive
            </h3>

            {isEditingGoal ? (
              <div className="space-y-4">
                <textarea 
                  className="w-full bg-slate-50 dark:bg-slate-800 border-2 border-border-theme rounded-2xl p-4 text-sm font-medium focus:ring-2 focus:ring-accent outline-none min-h-[120px] transition-all"
                  placeholder="What is your current focus? e.g., Master React Patterns, Understand French History..."
                  value={tempGoal}
                  onChange={(e) => setTempGoal(e.target.value)}
                />
                <button 
                  onClick={handleGenerate}
                  disabled={loading || !tempGoal}
                  className="w-full py-4 bg-accent text-white rounded-2xl font-black text-xs uppercase tracking-widest shadow-lg shadow-accent/20 hover:scale-[1.02] active:scale-[0.98] transition-all disabled:opacity-50"
                >
                  {loading ? 'CALCULATING_TRAJECTORY...' : 'Initialize Path'}
                </button>
              </div>
            ) : (
              <div className="space-y-4">
                <p className="text-lg font-bold text-text-main leading-snug">"{userGoals}"</p>
                <button 
                  onClick={() => setIsEditingGoal(true)}
                  className="text-xs font-mono text-accent hover:underline flex items-center gap-2"
                >
                  <RefreshCw size={12} /> REMODEL_DIRECTIVE
                </button>
              </div>
            )}
          </section>

          <section className="p-6 bg-slate-900 rounded-[2rem] border border-white/5 space-y-4">
             <div className="flex items-center justify-between">
                <p className="text-[9px] font-mono text-white/40 uppercase tracking-widest">Knowledge Density</p>
                <span className="text-xs font-bold text-success">HIGH</span>
             </div>
             <div className="flex items-center gap-1 h-1">
                {[1,2,3,4,5,6,7,8].map(i => <div key={i} className={`flex-1 h-full rounded-full ${i < 6 ? 'bg-success' : 'bg-white/10'}`} />)}
             </div>
          </section>
        </div>

        {/* Study Plan Display */}
        <div className="lg:col-span-8">
           <AnimatePresence mode="wait">
             {studyPlan ? (
               <motion.div 
                 key="plan"
                 initial={{ opacity: 0, x: 20 }}
                 animate={{ opacity: 1, x: 0 }}
                 className="space-y-6"
               >
                 <div className="flex items-center justify-between px-4">
                    <div className="flex items-center gap-3">
                       <h3 className="font-bold text-text-main">Optimized Trajectory</h3>
                       <span className="px-2 py-0.5 rounded-md bg-accent-soft text-accent text-[10px] font-mono font-bold uppercase whitespace-nowrap">
                         Est_Time: {studyPlan.estimatedTime}
                       </span>
                    </div>
                     <div className="flex items-center gap-2">
                        <button 
                          onClick={handleGenerate}
                          className="p-2 hover:bg-accent-soft text-text-muted hover:text-accent rounded-lg transition-all"
                          title="Recalculate Plan"
                        >
                          <RefreshCw size={16} className={loading ? 'animate-spin' : ''} />
                        </button>
                        <button 
                          onClick={() => {
                            if (confirm("Delete this trajectory from active memory?")) {
                              setStudyPlan(null);
                            }
                          }}
                          className="p-2 hover:bg-red-50 text-text-muted hover:text-red-500 rounded-lg transition-all"
                          title="Purge Trajectory"
                        >
                          <Trash2 size={16} />
                        </button>
                     </div>
                 </div>

                 <div className="space-y-4">
                    {studyPlan.path.map((step, idx) => (
                      <StudyStep 
                        key={idx} 
                        step={step} 
                        index={idx} 
                        onClick={() => {
                          if (step.type === 'quiz') {
                            onNavigate('quiz');
                          } else if (step.noteId) {
                            const note = notes.find(n => n.id === step.noteId);
                            if (note) onSelectNote(note);
                          }
                        }}
                      />
                    ))}
                  </div>

                 <div className="p-8 bg-accent/5 border border-accent/10 rounded-[2.5rem] mt-8 flex items-center justify-between group">
                    <div className="flex items-center gap-4">
                       <div className="w-12 h-12 bg-accent rounded-2xl flex items-center justify-center text-white shadow-lg">
                          <Zap size={20} />
                       </div>
                       <div>
                          <p className="text-xs font-mono text-accent font-bold uppercase tracking-widest leading-none mb-1">AI_INSIGHT</p>
                          <p className="text-sm font-bold text-text-main line-clamp-1">{studyPlan.currentFocus}</p>
                       </div>
                    </div>
                    <Sparkles className="text-accent opacity-20 group-hover:opacity-100 transition-opacity" size={24} />
                 </div>
               </motion.div>
             ) : (
               <motion.div 
                 key="empty"
                 initial={{ opacity: 0 }}
                 animate={{ opacity: 1 }}
                 className="flex flex-col items-center justify-center h-[400px] text-center space-y-4"
               >
                  <div className="w-16 h-16 bg-slate-100 dark:bg-slate-800 rounded-2xl flex items-center justify-center text-text-muted opacity-20 border-2 border-dashed border-text-muted">
                    <Compass size={32} />
                  </div>
                  <p className="text-text-muted font-medium italic">Define your Directive to initialize learning trajectory.</p>
               </motion.div>
             )}
           </AnimatePresence>
        </div>
      </div>
    </div>
  );
}

const StudyStep = ({ step, index, onClick }: { step: StudyPathStep, index: number, onClick: () => void, key?: React.Key }) => {
  const getIcon = () => {
    switch (step.type) {
      case 'review': return <RefreshCw className="text-amber-500" size={18} />;
      case 'quiz': return <BrainCircuit className="text-success" size={18} />;
      case 'read': return <BookOpen className="text-indigo-400" size={18} />;
      default: return <Sparkles className="text-accent" size={18} />;
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ delay: index * 0.1 }}
      className="group relative"
      onClick={onClick}
    >
      <div className="absolute left-8 top-16 bottom-0 w-0.5 bg-border-theme group-last:hidden" />
      
      <div className="flex items-start gap-6 p-6 bg-white dark:bg-slate-900 border border-border-theme rounded-[2rem] hover:border-accent transition-all hover:shadow-xl hover:shadow-accent/5 cursor-pointer relative z-10 overflow-hidden">
        {/* Step Indicator */}
        <div className="absolute top-0 right-0 p-3 bg-accent-soft text-accent text-[10px] font-mono font-black opacity-0 group-hover:opacity-100 transition-opacity rounded-bl-xl uppercase">
          Phase_{index + 1}
        </div>

        <div className={`w-14 h-14 rounded-2xl flex items-center justify-center shrink-0 shadow-sm border border-border-theme bg-slate-50 dark:bg-slate-800 transition-all group-hover:scale-110 group-hover:rotate-3`}>
          {getIcon()}
        </div>
        
        <div className="space-y-2 flex-1 pt-1">
          <div className="flex items-center justify-between">
             <h4 className="font-black text-lg text-text-main tracking-tight leading-none italic uppercase">{step.title}</h4>
             <span className="text-[9px] font-mono text-text-muted uppercase tracking-[0.2em]">{step.type}</span>
          </div>
          <p className="text-sm text-text-muted leading-relaxed">{step.description}</p>
          <div className="pt-2 border-t border-dashed border-border-theme mt-2">
             <p className="text-[10px] text-accent font-bold italic">REASON: {step.reason}</p>
          </div>
        </div>
        <div className="self-center p-2 rounded-xl bg-slate-50 dark:bg-slate-800 text-text-muted group-hover:bg-accent group-hover:text-white transition-all shadow-sm">
           <ArrowRight size={16} />
        </div>
      </div>
    </motion.div>
  );
}
