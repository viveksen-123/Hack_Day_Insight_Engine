import React, { useState, useRef } from 'react';
import { X, Save, Sparkles, FileText, ImageIcon, Link as LinkIcon, Trash2, Video, Youtube, Upload } from 'lucide-react';
import { motion } from 'motion/react';
import { generateNoteInsight } from '../services/aiService';
import { db, storage } from '../lib/firebase';
import MediaPreview from './MediaPreview';
import { collection, addDoc, serverTimestamp } from 'firebase/firestore';
import { ref, uploadBytes, getDownloadURL, deleteObject } from 'firebase/storage';

interface NoteEditorProps {
  userId: string;
  onClose: () => void;
  onSaved: () => void;
  onNotify?: (payload: { title: string, message: string, type: 'insight' | 'update' | 'reminder' }) => void;
}

export default function NoteEditor({ userId, onClose, onSaved, onNotify }: NoteEditorProps) {
  const [title, setTitle] = useState('');
  const [content, setContent] = useState('');
  const [type, setType] = useState<'text' | 'image' | 'pdf' | 'link' | 'video'>('text');
  const [mediaUrl, setMediaUrl] = useState('');
  const [loading, setLoading] = useState(false);
  const [insight, setInsight] = useState<any>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleAIAnalyze = async () => {
    if (!content && !mediaUrl) return;
    setLoading(true);
    try {
      const data = await generateNoteInsight(content || title, type);
      setInsight(data);
    } catch (error) {
      console.error("AI Insight failed", error);
    } finally {
      setLoading(false);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      setLoading(true);
      try {
        const storageRef = ref(storage, `notes/${userId}/${Date.now()}_${file.name}`);
        await uploadBytes(storageRef, file);
        const downloadURL = await getDownloadURL(storageRef);
        setMediaUrl(downloadURL);
        if (!title) setTitle(file.name.split('.')[0]);
      } catch (error) {
        console.error("Upload failed", error);
        // Fallback or handle error
      } finally {
        setLoading(false);
      }
    }
  };

  const handleRemoveAttachment = async () => {
    if (!mediaUrl) return;
    
    if (mediaUrl.includes('firebasestorage.googleapis.com')) {
      setLoading(true);
      try {
        const fileRef = ref(storage, mediaUrl);
        await deleteObject(fileRef);
      } catch (error) {
        console.error("Failed to delete from storage", error);
      } finally {
        setLoading(false);
      }
    }
    setMediaUrl('');
  };

  const handleSave = async () => {
    if (!title) return;
    setLoading(true);
    try {
      await addDoc(collection(db, 'notes'), {
        userId,
        title,
        content,
        type,
        mediaUrl,
        summary: insight?.summary || '',
        tags: insight?.tags || [],
        suggestedTopic: insight?.suggestedTopic || 'General',
        keyPoints: insight?.keyPoints || [],
        complexity: insight?.complexity || 'Basic',
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
      
      await addDoc(collection(db, 'activity'), {
        userId,
        type: `add_${type}`,
        timestamp: serverTimestamp(),
        metadata: { title }
      });

      if (onNotify && insight) {
        onNotify({
          title: "New Insight Generated",
          message: `Semantic analysis complete for "${title}". Cluster: ${insight.suggestedTopic}.`,
          type: "insight"
        });
      }

      onSaved();
      onClose();
    } catch (error) {
      console.error("Save failed", error);
    } finally {
      setLoading(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-md p-4"
    >
      <motion.div 
        initial={{ scale: 0.95, y: 20 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-sidebar w-full max-w-4xl max-h-[90vh] rounded-[2.5rem] shadow-2xl overflow-hidden flex flex-col border border-border-theme relative"
      >
        <div className="absolute inset-0 tech-grid opacity-5 pointer-events-none" />
        <header className="p-6 border-b border-border-theme flex items-center justify-between bg-sidebar/80 backdrop-blur-md sticky top-0 z-10">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 bg-accent-soft rounded-xl flex items-center justify-center">
              <PlusIcon type={type} />
            </div>
            <div>
              <h3 className="font-bold text-text-main text-lg">Knowledge Discovery</h3>
              <p className="text-xs text-text-muted">Capture and analyze {type} content</p>
            </div>
          </div>
          <button onClick={onClose} className="p-2 hover:bg-accent-soft rounded-full transition-colors">
            <X size={20} className="text-text-muted" />
          </button>
        </header>

        <div className="flex-1 overflow-y-auto p-8 grid grid-cols-1 lg:grid-cols-5 gap-10">
          <div className="lg:col-span-3 space-y-8">
            <div className="space-y-3">
              <label className="text-[11px] font-bold uppercase tracking-widest text-text-muted">Content Source Engine</label>
              <div className="flex flex-wrap gap-2">
                <TypeBtn active={type === 'text'} onClick={() => setType('text')} icon={<FileText size={16} />} label="Text" />
                <TypeBtn active={type === 'pdf'} onClick={() => setType('pdf')} icon={<FileText size={16} />} label="PDF/DOC" />
                <TypeBtn active={type === 'image'} onClick={() => setType('image')} icon={<ImageIcon size={16} />} label="Image" />
                <TypeBtn active={type === 'video'} onClick={() => setType('video')} icon={<Video size={16} />} label="Video" />
                <TypeBtn active={type === 'link'} onClick={() => setType('link')} icon={<LinkIcon size={16} />} label="Web Link" />
              </div>
            </div>

            <div className="space-y-2">
              <label className="text-[11px] font-bold uppercase tracking-widest text-text-muted">Discovery Title</label>
              <input 
                value={title}
                onChange={(e) => setTitle(e.target.value)}
                placeholder="How to build a neural network..." 
                className="w-full text-xl font-bold border-none outline-none focus:ring-0 placeholder:text-text-muted/30 text-text-main bg-transparent"
              />
            </div>

            <div className="space-y-4">
              {['pdf', 'image', 'video'].includes(type) && (
                <div className="flex flex-col gap-3">
                   {!mediaUrl ? (
                     <button 
                       onClick={() => fileInputRef.current?.click()}
                       className="flex-1 p-8 border-2 border-dashed border-slate-200 dark:border-slate-800 rounded-2xl hover:border-accent hover:bg-accent-soft group transition-all"
                     >
                       <div className="flex flex-col items-center gap-2">
                         <Upload size={32} className="text-slate-300 group-hover:text-accent" />
                         <span className="text-sm font-bold text-slate-500 group-hover:text-accent">Upload {type} file</span>
                         <span className="text-[10px] text-slate-400">Drag & drop or click to browse</span>
                       </div>
                     </button>
                   ) : (
                     <div className="p-4 bg-accent-soft border border-accent/20 rounded-2xl flex items-center justify-between">
                        <div className="flex items-center gap-3">
                           <div className="p-2 bg-white rounded-lg shadow-sm">
                              {type === 'image' ? <ImageIcon size={20} className="text-accent" /> : 
                               type === 'video' ? <Video size={20} className="text-accent" /> : 
                               <FileText size={20} className="text-accent" /> }
                           </div>
                           <div className="text-left">
                              <p className="text-xs font-bold text-text-main truncate max-w-[200px]">{mediaUrl.split('/').pop()}</p>
                              <p className="text-[10px] text-accent uppercase font-mono tracking-widest">{type} content source</p>
                           </div>
                        </div>
                        <button 
                          onClick={handleRemoveAttachment}
                          disabled={loading}
                          className="p-2 bg-red-50 text-red-500 rounded-xl hover:bg-red-100 transition-colors disabled:opacity-50"
                          title="Remove Attachment"
                        >
                          <Trash2 size={16} />
                        </button>
                     </div>
                   )}
                   <input type="file" ref={fileInputRef} className="hidden" onChange={handleFileUpload} accept={type === 'image' ? 'image/*' : type === 'video' ? 'video/*' : '.pdf,.doc,.docx'} />
                   
                   <div className="relative">
                      <div className="absolute inset-y-0 left-0 pl-3 flex items-center pointer-events-none">
                        <LinkIcon size={14} className="text-slate-400" />
                      </div>
                      <input 
                        value={mediaUrl}
                        onChange={(e) => setMediaUrl(e.target.value)}
                        placeholder={`Or paste ${type === 'video' ? 'YouTube/Video' : 'public'} URL...`}
                        className="w-full pl-10 pr-4 py-3 bg-slate-50 border border-slate-200 rounded-xl text-xs focus:ring-2 focus:ring-accent-soft outline-none"
                      />
                   </div>
                   
                   {mediaUrl && ['video'].includes(type) && (
                     <div className="mt-4">
                       <MediaPreview url={mediaUrl} type={type} />
                     </div>
                   )}
                </div>
              )}

              {type === 'link' && (
                <div className="space-y-4">
                  <input 
                    value={mediaUrl}
                    onChange={(e) => setMediaUrl(e.target.value)}
                    placeholder="Paste URL (https://...)"
                    className="w-full px-4 py-3 bg-slate-50 dark:bg-slate-800 border border-border-theme rounded-xl text-xs focus:ring-2 focus:ring-accent-soft outline-none text-text-main"
                  />
                  {mediaUrl && <MediaPreview url={mediaUrl} type="link" />}
                </div>
              )}

              <div className="space-y-2">
                <label className="text-[11px] font-bold uppercase tracking-widest text-text-muted">Primary Context / Notes</label>
                <textarea 
                  value={content}
                  onChange={(e) => setContent(e.target.value)}
                  placeholder="Add details, transcripts, or personal observations..." 
                  className="w-full min-h-[200px] text-text-main text-sm leading-relaxed border border-border-theme outline-none focus:ring-2 focus:ring-accent-soft resize-none bg-slate-50/50 p-4 rounded-xl"
                />
              </div>
            </div>
          </div>

          <div className="lg:col-span-2 space-y-6">
            <div className="bg-accent/5 p-6 rounded-2xl border border-accent/20 space-y-4">
              <div className="flex items-center justify-between">
                <h4 className="font-bold text-accent flex items-center gap-2">
                  <Sparkles size={18} /> AI Context Engine
                </h4>
                <button 
                  onClick={handleAIAnalyze}
                  disabled={loading || (!content && !title)}
                  className="px-3 py-1.5 bg-accent text-white text-xs font-bold rounded-lg hover:bg-indigo-700 disabled:opacity-50"
                >
                  Analyze
                </button>
              </div>

              <div className="space-y-4">
                {loading ? (
                  <div className="py-8 flex flex-col items-center gap-2 text-accent">
                    <div className="w-6 h-6 border-2 border-accent border-t-transparent rounded-full animate-spin"></div>
                    <span className="text-[10px] font-bold uppercase tracking-widest">Processing Data...</span>
                  </div>
                ) : insight ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }} className="space-y-4">
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-accent uppercase">Inferred Category</p>
                      <div className="flex items-center gap-3">
                        <span className="text-sm font-bold text-text-main">{insight.suggestedTopic}</span>
                        <span className={`px-2 py-0.5 rounded text-[8px] font-bold uppercase tracking-widest ${
                          insight.complexity === 'Advanced' ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
                          insight.complexity === 'Intermediate' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
                          'bg-success/10 text-success border border-success/20'
                        }`}>
                          {insight.complexity}
                        </span>
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-accent uppercase">Taxonomy Tags</p>
                      <div className="flex flex-wrap gap-1.5">
                        {insight.tags.map((tag: string) => (
                          <span key={tag} className="px-2 py-0.5 bg-white text-accent rounded-md text-[10px] font-bold border border-accent/10">#{tag}</span>
                        ))}
                      </div>
                    </div>
                    <div className="space-y-1">
                      <p className="text-[10px] font-bold text-accent uppercase">Executive Summary</p>
                      <p className="text-xs text-text-muted leading-relaxed italic">"{insight.summary}"</p>
                    </div>
                  </motion.div>
                ) : (
                  <div className="text-center py-6 space-y-2">
                    <BotIcon className="w-8 h-8 text-accent/30 mx-auto" />
                    <p className="text-[10px] text-accent font-medium leading-relaxed">
                      Analyze content to extract metadata, <br/>categorize by topic, and generate <br/>semantic summaries.
                    </p>
                  </div>
                )}
              </div>
            </div>

            <div className="p-4 bg-slate-50 dark:bg-slate-800 rounded-2xl border border-border-theme flex items-start gap-3">
               <Sparkles size={16} className="text-amber-500 shrink-0 mt-0.5" />
               <p className="text-[10px] text-text-muted leading-relaxed font-medium">
                 <span className="font-bold text-text-main block mb-1 uppercase tracking-tighter">Pro Tip</span>
                 Upload transcripts of videos to get highly accurate AI summaries and automated quiz generation.
               </p>
            </div>
          </div>
        </div>

        <footer className="p-6 border-t border-border-theme flex items-center justify-between bg-slate-50/10 backdrop-blur-sm">
          <button onClick={onClose} className="text-sm font-bold text-text-muted hover:text-text-main transition-colors">Discard Draft</button>
          <button 
            onClick={handleSave}
            disabled={loading || !title}
            className="px-8 py-3 bg-accent text-white rounded-xl font-bold flex items-center gap-2 hover:bg-opacity-90 disabled:opacity-50 shadow-lg shadow-accent/20 transition-all active:scale-95"
          >
            <Save size={18} /> Seal Discovery
          </button>
        </footer>
      </motion.div>
    </motion.div>
  );
}

function TypeBtn({ active, icon, label, onClick }: any) {
  return (
    <button 
      onClick={onClick}
      className={`flex items-center gap-2 px-3 py-1.5 rounded-lg text-xs font-bold transition-all ${
        active 
          ? 'bg-accent text-white shadow-md' 
          : 'bg-white dark:bg-white/5 border border-slate-200 dark:border-white/10 text-slate-500 hover:border-accent hover:text-accent'
      }`}
    >
      {icon} {label}
    </button>
  );
}

function PlusIcon({ type }: { type: string }) {
  if (type === 'image') return <ImageIcon className="text-accent" size={20} />;
  if (type === 'video') return <Video className="text-accent" size={20} />;
  if (type === 'link') return <LinkIcon className="text-accent" size={20} />;
  return <FileText className="text-accent" size={20} />;
}

function BotIcon({ className }: { className?: string }) {
  return (
    <svg 
      viewBox="0 0 24 24" 
      fill="none" 
      stroke="currentColor" 
      strokeWidth="2" 
      strokeLinecap="round" 
      strokeLinejoin="round" 
      className={className}
    >
      <path d="M12 8V4H8" />
      <rect width="16" height="12" x="4" y="8" rx="2" />
      <path d="M2 14h2" />
      <path d="M20 14h2" />
      <path d="M15 13v2" />
      <path d="M9 13v2" />
    </svg>
  );
}
