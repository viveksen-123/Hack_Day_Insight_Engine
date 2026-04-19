import React from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  Bell, 
  X, 
  Sparkles, 
  Zap, 
  Clock, 
  Trash2, 
  CheckCircle2, 
  Info,
  Calendar
} from 'lucide-react';
import { Notification } from '../App';

interface NotificationCenterProps {
  notifications: Notification[];
  onMarkRead: (id: string) => void;
  onClear: (id: string) => void;
  onClearAll: () => void;
  onClose: () => void;
}

export default function NotificationCenter({ notifications, onMarkRead, onClear, onClearAll, onClose }: NotificationCenterProps) {
  const unreadCount = notifications.filter(n => !n.read).length;

  const getIcon = (type: string) => {
    switch (type) {
      case 'insight': return <Sparkles size={16} className="text-accent" />;
      case 'reminder': return <Calendar size={16} className="text-amber-500" />;
      default: return <Info size={16} className="text-sky-500" />;
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0, x: 300 }}
      animate={{ opacity: 1, x: 0 }}
      exit={{ opacity: 0, x: 300 }}
      className="fixed top-0 right-0 h-full w-[400px] bg-sidebar border-l border-border-theme shadow-2xl z-[100] flex flex-col"
    >
      <div className="absolute inset-0 tech-grid opacity-5 pointer-events-none" />
      
      <header className="p-8 border-b border-border-theme flex items-center justify-between bg-sidebar/50 backdrop-blur-md relative z-10">
        <div>
          <h3 className="text-xl font-black text-text-main tracking-tighter uppercase italic flex items-center gap-3">
             <Bell className="text-accent" /> Alert_Matrix
          </h3>
          <p className="text-[10px] text-text-muted font-mono uppercase tracking-widest mt-1">
            {unreadCount} UNREAD_NOTIFICATIONS // SYSTEM_READY
          </p>
        </div>
        <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-full transition-all">
          <X size={20} className="text-text-muted" />
        </button>
      </header>

      <div className="flex-1 overflow-y-auto p-6 space-y-4 scrollbar-hide relative z-10">
        <AnimatePresence mode="popLayout">
          {notifications.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center text-center opacity-40 py-20">
               <Zap size={48} className="text-accent mb-4" />
               <p className="font-mono text-xs uppercase tracking-widest">
                 Signal void. <br/> Monitoring sectors for activity...
               </p>
            </div>
          ) : (
            notifications.map((notif) => (
              <motion.div 
                key={notif.id}
                layout
                initial={{ opacity: 0, y: 20 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, scale: 0.95 }}
                className={`p-5 rounded-2xl border transition-all group relative overflow-hidden ${
                  notif.read 
                    ? 'bg-slate-50 dark:bg-slate-800/50 border-border-theme opacity-70' 
                    : 'bg-white dark:bg-slate-900 border-accent shadow-sm'
                }`}
              >
                {!notif.read && <div className="absolute top-0 left-0 w-1 h-full bg-accent" />}
                
                <div className="flex gap-4">
                  <div className={`p-2.5 rounded-xl shrink-0 ${
                    notif.read ? 'bg-slate-200 dark:bg-slate-700' : 'bg-accent-soft'
                  }`}>
                    {getIcon(notif.type)}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center justify-between mb-1">
                       <h4 className="text-sm font-bold text-text-main truncate pr-6">{notif.title}</h4>
                       <span className="text-[9px] font-mono text-text-muted shrink-0">
                         {new Date(notif.createdAt?.seconds * 1000).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                       </span>
                    </div>
                    <p className="text-xs text-text-muted leading-relaxed line-clamp-3 mb-3">{notif.message}</p>
                    
                    <div className="flex items-center justify-between">
                       <div className="flex items-center gap-2">
                          <div className={`w-1 h-1 rounded-full ${notif.read ? 'bg-slate-400' : 'bg-accent'}`} />
                          <span className="text-[9px] font-mono uppercase tracking-widest text-text-muted">{notif.type}</span>
                       </div>
                       <div className="flex gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                          {!notif.read && (
                            <button 
                              onClick={() => onMarkRead(notif.id)}
                              className="p-1.5 text-success hover:bg-success/10 rounded-lg transition-all"
                              title="Mark Read"
                            >
                               <CheckCircle2 size={14} />
                            </button>
                          )}
                          <button 
                            onClick={() => onClear(notif.id)}
                            className="p-1.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-all"
                            title="Purge Notification"
                          >
                             <Trash2 size={14} />
                          </button>
                       </div>
                    </div>
                  </div>
                </div>
              </motion.div>
            ))
          )}
        </AnimatePresence>
      </div>

      <footer className="p-8 border-t border-border-theme bg-slate-50/50 dark:bg-slate-800/20 backdrop-blur-md flex items-center justify-between">
         <div className="flex items-center gap-3">
            <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
            <span className="text-[9px] font-mono font-bold text-text-muted uppercase">Neuro_Link: Streaming</span>
         </div>
         {notifications.length > 0 && (
           <button 
             onClick={onClearAll}
             className="text-[9px] font-mono font-bold text-red-500 hover:text-red-600 uppercase tracking-widest flex items-center gap-1 transition-colors"
           >
             <Trash2 size={12} /> Purge_All
           </button>
         )}
      </footer>
    </motion.div>
  );
}
