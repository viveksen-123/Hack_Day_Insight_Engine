/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect } from 'react';
import { 
  AuthError, 
  GoogleAuthProvider, 
  signInWithPopup, 
  signOut, 
  onAuthStateChanged,
  User,
  updateProfile
} from 'firebase/auth';
import { 
  Plus, 
  BookOpen, 
  Library, 
  Search, 
  BrainCircuit, 
  LayoutDashboard, 
  MessageSquare, 
  LogOut,
  ChevronRight,
  Sparkles,
  Zap,
  Clock,
  Network,
  Trash2,
  Video,
  Youtube,
  ImageIcon,
  FileText,
  X,
  Moon,
  Sun,
  Terminal,
  Folder,
  ChevronLeft,
  BarChart,
  CheckCircle2,
  Activity,
  Award,
  Compass,
  Bell
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { auth, db } from './lib/firebase';
import { 
  collection, 
  query, 
  where, 
  onSnapshot, 
  orderBy, 
  limit, 
  deleteDoc, 
  doc, 
  addDoc, 
  serverTimestamp, 
  getDocs,
  writeBatch,
  updateDoc,
  setDoc
} from 'firebase/firestore';
import NoteEditor from './components/NoteEditor';
import { generateFlashcards, summarizeNote } from './services/aiService';
import DashboardCharts from './components/DashboardCharts';
import StudyPath from './components/StudyPath';
import AIAssistant from './components/AIAssistant';
import AIChat from './components/AIChat';
import NotificationCenter from './components/NotificationCenter';
import MediaPreview from './components/MediaPreview';

// Types
type Tab = 'dashboard' | 'notes' | 'quiz' | 'plan' | 'graph' | 'settings' | 'help' | 'chat';
export interface Note {
  id: string;
  title: string;
  content: string;
  type: string;
  summary: string;
  tags: string[];
  suggestedTopic: string;
  keyPoints: string[];
  complexity?: 'Basic' | 'Intermediate' | 'Advanced';
  createdAt: any;
  mediaUrl?: string; // For videos, images, or files
}

export interface Notification {
  id: string;
  userId: string;
  title: string;
  message: string;
  type: 'insight' | 'update' | 'reminder';
  read: boolean;
  createdAt: any;
  metadata?: any;
}

export default function App() {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);
  const [isBooting, setIsBooting] = useState(true);
  const [activeTab, setActiveTab] = useState<Tab>('dashboard');
  const [isSidebarOpen, setIsSidebarOpen] = useState(true);
  const [isEditorOpen, setIsEditorOpen] = useState(false);
  const [isNotifOpen, setIsNotifOpen] = useState(false);
  const [notes, setNotes] = useState<Note[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTopic, setActiveTopic] = useState<string | null>(null);
  const [selectedNote, setSelectedNote] = useState<Note | null>(null);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);
  const [userGoals, setUserGoals] = useState('');
  const [notifications, setNotifications] = useState<Notification[]>([]);
  const [toasts, setToasts] = useState<any[]>([]);
  
  // Settings State
  const [userSettings, setUserSettings] = useState({
    autoTagging: true,
    semanticLinking: true,
    publicKB: false,
    darkMode: true,
    notifications: true
  });

  useEffect(() => {
    // Initializing dark mode classes
    document.documentElement.classList.add('dark');
  }, []);

  useEffect(() => {
    if (userSettings.darkMode) {
      document.documentElement.classList.add('dark');
    } else {
      document.documentElement.classList.remove('dark');
    }
  }, [userSettings.darkMode]);

  useEffect(() => {
    if (userSettings.notifications && "Notification" in window) {
      if (Notification.permission === "default") {
        Notification.requestPermission();
      }
    }
  }, [userSettings.notifications]);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, async (u) => {
      setUser(u);
      if (u) {
        // Ensure user document exists in Firestore
        try {
          await setDoc(doc(db, 'users', u.uid), {
            uid: u.uid,
            email: u.email,
            displayName: u.displayName,
            photoURL: u.photoURL,
            updatedAt: serverTimestamp()
          }, { merge: true });
        } catch (e) {
          console.error("User sync failed", e);
        }
      }
      setLoading(false);
    });
    return () => unsubscribe();
  }, []);

  useEffect(() => {
    if (!user) return;

    // Real-time Notes
    const notesQuery = query(
      collection(db, 'notes'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc')
    );

    const unsubNotes = onSnapshot(notesQuery, (snapshot) => {
      const newNotes = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Note));
      setNotes(newNotes);
    });

    // Real-time Activity
    const activityQuery = query(
      collection(db, 'activity'),
      where('userId', '==', user.uid),
      orderBy('timestamp', 'desc'),
      limit(10)
    );

    const unsubActivity = onSnapshot(activityQuery, (snapshot) => {
      setActivities(snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() })));
    });

    // Fetch user goals
    const unsubUser = onSnapshot(doc(db, 'users', user.uid), (snapshot) => {
      if (snapshot.exists()) {
        setUserGoals(snapshot.data().studyGoals || '');
      }
    });

    // Real-time Notifications
    const notifQuery = query(
      collection(db, 'notifications'),
      where('userId', '==', user.uid),
      orderBy('createdAt', 'desc'),
      limit(20)
    );

    const unsubNotif = onSnapshot(notifQuery, (snapshot) => {
      const newNotifs = snapshot.docs.map(doc => ({ id: doc.id, ...doc.data() } as Notification));
      
      // Check for strictly NEW unread notifications to show toasts
      snapshot.docChanges().forEach(change => {
        if (change.type === 'added') {
          const notif = { id: change.doc.id, ...change.doc.data() } as Notification;
          // Filter out existing ones on first load by comparing timestamps if needed, 
          // or just assume if it's unread and userSettings.notifications is on.
          // For simplicity, we only show toast if the doc was added AFTER the listener started
          if (userSettings.notifications && !notif.read) {
             // Avoid showing too many on first load
             const createdAt = notif.createdAt?.toDate?.() || new Date();
             if (Date.now() - createdAt.getTime() < 10000) {
                addToast(notif);
             }
          }
        }
      });

      setNotifications(newNotifs);
    });

    return () => {
      unsubNotes();
      unsubActivity();
      unsubUser();
      unsubNotif();
    };
  }, [user]);

  const filteredNotes = notes.filter(n => {
    const matchesSearch = searchQuery === '' || 
      n.title.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.content.toLowerCase().includes(searchQuery.toLowerCase()) ||
      n.tags.some((t: string) => t.toLowerCase().includes(searchQuery.toLowerCase()));
    
    // Only filter by topic if we aren't searching globally
    const matchesTopic = (activeTopic === null || searchQuery !== '') || n.suggestedTopic === activeTopic;
    
    // If activeTopic is set and no search query, only show that topic
    if (activeTopic && searchQuery === '') {
      return n.suggestedTopic === activeTopic;
    }

    return matchesSearch;
  });

  const handleLogin = async () => {
    const provider = new GoogleAuthProvider();
    try {
      const result = await signInWithPopup(auth, provider);
      if (result.user) {
        // We can't use handleCreateNotif here directly because user state might not be updated yet
        // But we can use the result.user
        await addDoc(collection(db, 'notifications'), {
          userId: result.user.uid,
          title: "System Online",
          message: "Welcome back to the Insight Engine. Neural links established.",
          type: "update",
          read: false,
          createdAt: serverTimestamp()
        });
      }
    } catch (error) {
      console.error("Login failed", error);
    }
  };

  const handleLogout = () => signOut(auth);

  const handleUpdateGoals = async (goals: string) => {
    if (!user) return;
    try {
      await updateDoc(doc(db, 'users', user.uid), { studyGoals: goals });
      setUserGoals(goals);
      
      // Trigger notification for new goals
      await handleCreateNotif({
        title: "Goals Updated",
        message: "Your neural study priorities have been recalibrated. Lexi will optimize for these now.",
        type: "update"
      });
    } catch (err) {
      console.error(err);
    }
  };

  const handleCreateNotif = async ({ title, message, type }: { title: string, message: string, type: 'insight' | 'update' | 'reminder' }) => {
    if (!user) return;
    try {
      await addDoc(collection(db, 'notifications'), {
        userId: user.uid,
        title,
        message,
        type,
        read: false,
        createdAt: serverTimestamp()
      });
    } catch (err) {
      console.error("Failed to create notification", err);
    }
  };

  const handleMarkNotifRead = async (id: string) => {
    try {
      await updateDoc(doc(db, 'notifications', id), { read: true });
    } catch (err) {
      console.error(err);
    }
  };

  const addToast = (notif: Notification) => {
    const id = Math.random().toString(36).substr(2, 9);
    setToasts(prev => [...prev, { ...notif, toastId: id }]);
    
    // Attempt Browser Notification
    if (userSettings.notifications && "Notification" in window && Notification.permission === "granted") {
      new Notification(notif.title, {
        body: notif.message,
        icon: "/favicon.ico"
      });
    }

    setTimeout(() => {
      setToasts(prev => prev.filter(t => t.toastId !== id));
    }, 5000);
  };

  const handleClearNotif = async (id: string) => {
    try {
      await deleteDoc(doc(db, 'notifications', id));
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearAllNotifs = async () => {
    if (notifications.length === 0) return;
    try {
      const batch = writeBatch(db);
      notifications.forEach(n => {
        batch.delete(doc(db, 'notifications', n.id));
      });
      await batch.commit();
    } catch (err) {
      console.error(err);
    }
  };

  const handleClearActivities = async () => {
    if (activities.length === 0) return;
    try {
      const batch = writeBatch(db);
      // We only clear the loaded activities (usually last 10-20)
      activities.forEach(a => {
        batch.delete(doc(db, 'activity', a.id));
      });
      await batch.commit();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteTopic = async (topicName: string) => {
    const notesToDelete = notes.filter(n => n.suggestedTopic === topicName);
    if (notesToDelete.length === 0) return;
    
    if (confirm(`CRITICAL WARNING: Purge all ${notesToDelete.length} knowledge nodes in cluster "${topicName}"?`)) {
      try {
        const batch = writeBatch(db);
        notesToDelete.forEach(n => {
          batch.delete(doc(db, 'notes', n.id));
        });
        await batch.commit();
        setActiveTopic(null);
      } catch (err) {
        console.error(err);
      }
    }
  };

  const handleDeleteNote = async (id: string, e?: React.MouseEvent) => {
    if (e) {
      e.stopPropagation();
      e.preventDefault();
    }
    
    if (confirm("Delete this discovery forever?")) {
      try {
        await deleteDoc(doc(db, 'notes', id));
        if (selectedNote?.id === id) setSelectedNote(null);
        
        handleCreateNotif({
          title: "Discovery Purged",
          message: "A knowledge node has been removed from the neural network.",
          type: "update"
        });
      } catch (err) {
        console.error("Failed to delete note", err);
        handleCreateNotif({
          title: "Deletion Failed",
          message: "The knowledge node resists purging. System integrity check required.",
          type: "reminder"
        });
      }
    }
  };

  const handleRemoveNoteMedia = async (id: string) => {
    if (confirm("Purge the attached media payload? This node will become a text-only entity.")) {
      try {
        await updateDoc(doc(db, 'notes', id), {
          mediaUrl: "",
          type: "text"
        });
        if (selectedNote?.id === id) {
          setSelectedNote(prev => prev ? { ...prev, mediaUrl: "", type: "text" } : null);
        }
      } catch (err) {
        console.error("Failed to remove media", err);
      }
    }
  };

  const handleUpdateNote = async (id: string, updates: Partial<Note>) => {
    try {
      await updateDoc(doc(db, 'notes', id), {
        ...updates,
        updatedAt: serverTimestamp()
      });
      if (selectedNote?.id === id) {
        setSelectedNote(prev => prev ? { ...prev, ...updates } : null);
      }
    } catch (err) {
      console.error("Failed to update note", err);
    }
  };

  const handleWipeAllNotes = async () => {
    if (!user || notes.length === 0) return;
    if (confirm("CRITICAL WARNING: This will permanently evaporate your entire knowledge base. Confirm sector wipe?")) {
      try {
        const batch = writeBatch(db);
        notes.forEach((note) => {
          batch.delete(doc(db, 'notes', note.id));
        });
        await batch.commit();
        alert("Sector wipe complete. Knowledge base is now void.");
      } catch (err) {
        console.error("Wipe failed", err);
        alert("System error during wipe process.");
      }
    }
  };

  const loadDemoData = async () => {
    if (!user) return;
    
    // Check if user already has notes to avoid duplicates
    const q = query(collection(db, 'notes'), where('userId', '==', user.uid), limit(1));
    const snap = await getDocs(q);
    if (!snap.empty) {
      alert("Demo data already loaded or base is not empty.");
      return;
    }

    const demoNotes = [
      {
        title: "Deep Learning Fundamentals",
        content: "Neural networks are inspired by the biological structure of brains. Key components include input layers, hidden layers, and output layers. Backpropagation is the core algorithm used to adjust weights.",
        type: "pdf",
        summary: "Introduction to neural architecture and weight adjustment algorithms.",
        tags: ["AI", "Neural Networks", "CS101"],
        suggestedTopic: "Computer Science",
        mediaUrl: "https://example.com/deep-learning-intro.pdf"
      },
      {
        title: "React Design Patterns",
        content: "Composition is a powerful way to reuse code between components. Instead of inheritance, use children props to nest components inside each other. Higher Order Components (HOCs) are another pattern for cross-cutting concerns.",
        type: "text",
        summary: "Core architectural concepts for building scalable React applications.",
        tags: ["WebDev", "React", "Frontend"],
        suggestedTopic: "Programming",
        mediaUrl: ""
      },
      {
        title: "Quantum Computing Explained",
        content: "Qubits can exist in a state of superposition, meaning they can be both 0 and 1 simultaneously. Entanglement allows qubits to be linked so that the state of one instantly influences the other.",
        type: "video",
        summary: "High-level overview of superposition and entanglement in quantum mechanics.",
        tags: ["Physics", "Quantum", "FutureTech"],
        suggestedTopic: "Science",
        mediaUrl: "https://www.youtube.com/watch?v=JhHMJCUmq28"
      }
    ];

    for (const note of demoNotes) {
      await addDoc(collection(db, 'notes'), {
        ...note,
        userId: user.uid,
        createdAt: serverTimestamp(),
        updatedAt: serverTimestamp()
      });
    }

    alert("Sample Knowledge Hub Initialized!");
  };

  if (isBooting) {
    return <BootSequence onComplete={() => setIsBooting(false)} />;
  }

  if (loading) {
    return (
      <div className="h-screen w-full flex items-center justify-center bg-bg-site">
        <motion.div 
          animate={{ scale: [1, 1.1, 1], opacity: [0.5, 1, 0.5] }}
          transition={{ duration: 2, repeat: Infinity }}
          className="flex flex-col items-center gap-4"
        >
          <div className="w-12 h-12 border-4 border-accent border-t-transparent rounded-full animate-spin"></div>
          <span className="font-medium text-text-muted">Initializing Insight Engine...</span>
        </motion.div>
      </div>
    );
  }

  if (!user) {
    return (
      <div className="h-screen w-full flex flex-col items-center justify-center bg-[#05070A] p-4 text-center relative overflow-hidden font-mono">
        <div className="cyber-bg"><div className="cyber-grid" /></div>
        
        <div className="absolute top-10 left-10 text-[10px] text-accent/40 text-left space-y-1 select-none">
          <p>SYSTEM_AUTH: PENDING</p>
          <p>GEO_LOC: {Math.random() > 0.5 ? 'ASIA' : 'USA'}_CLUSTER</p>
          <p>ENCRYPTION: AES_256_GCM</p>
        </div>

        <motion.div 
          initial={{ y: 30, opacity: 0, scale: 0.9 }}
          animate={{ y: 0, opacity: 1, scale: 1 }}
          className="max-w-md w-full bg-[#0A0F1A]/80 backdrop-blur-xl p-12 rounded-[3.5rem] shadow-2xl border border-white/10 relative z-10 overflow-hidden"
        >
          <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-accent to-transparent opacity-50" />
          
          <div className="w-24 h-24 bg-accent-soft/10 border border-accent/30 rounded-[2.5rem] flex items-center justify-center mx-auto mb-10 shadow-[0_0_30px_rgba(99,102,241,0.2)] animate-glow">
            <BrainCircuit className="w-12 h-12 text-accent" />
          </div>
          
          <h1 className="text-4xl font-black text-white mb-4 tracking-tighter uppercase italic">
            Insight_<span className="text-accent">Engine</span>
          </h1>
          
          <p className="text-text-muted mb-12 text-[11px] uppercase tracking-[0.2em] font-bold leading-relaxed">
            Neural Knowledge Mapping <br/> & Analytical Scrutiny System
          </p>

          <button 
            onClick={handleLogin}
            className="w-full py-5 bg-accent text-white rounded-[2rem] font-black uppercase tracking-widest flex items-center justify-center gap-4 hover:opacity-90 transition-all shadow-xl shadow-accent/20 active:scale-95 group"
          >
            <div className="bg-white p-1 rounded-lg group-hover:rotate-12 transition-transform">
              <img src="https://www.gstatic.com/firebasejs/ui/2.0.0/images/auth/google.svg" className="w-5 h-5" alt="Google" />
            </div>
            Initialize Session
          </button>

          <p className="mt-8 text-[9px] text-text-muted opacity-40 uppercase tracking-widest">
            Ready to synchronize with neural nodes?
          </p>
        </motion.div>

        <div className="absolute bottom-10 flex gap-12 text-[9px] font-bold text-text-muted/40 uppercase tracking-[0.3em]">
           <span>Engineering Edition</span>
           <span>Code: Alpha_v4</span>
           <span>Status: Secure</span>
        </div>
      </div>
    );
  }

  return (
    <div className="h-screen w-full bg-bg-site flex overflow-hidden font-sans text-text-main relative transition-colors duration-500">
      <div className="cyber-bg"><div className="cyber-grid" /></div>
      
      {/* Sidebar */}
      <motion.aside 
        animate={{ width: isSidebarOpen ? 240 : 80 }}
        className="h-full bg-sidebar border-r border-border-theme flex flex-col z-20 relative overflow-hidden"
      >
        <div className="scanline" />
        <div className="p-6 flex items-center gap-3 relative z-10">
          <div className="min-w-[40px] h-10 bg-accent rounded-xl flex items-center justify-center shadow-lg shadow-accent/20">
            <Sparkles className="w-5 h-5 text-white" />
          </div>
          {isSidebarOpen && <span className="font-extrabold text-xl text-accent tracking-tight">Insight Engine</span>}
        </div>

        <nav className="flex-1 px-4 space-y-6">
          <div>
            {isSidebarOpen && <p className="text-[11px] uppercase tracking-wider text-text-muted font-bold mb-3 px-3">Main</p>}
            <div className="space-y-1">
              <NavItem 
                id="dashboard" 
                active={activeTab === 'dashboard'} 
                onClick={() => {
                  setSearchQuery('');
                  setActiveTab('dashboard');
                }} 
                icon={<LayoutDashboard size={18} />} 
                label="Dashboard" 
                isOpen={isSidebarOpen} 
              />
              <NavItem 
                id="notes" 
                active={activeTab === 'notes' && !activeTopic} 
                onClick={() => {
                  setSearchQuery('');
                  setActiveTopic(null);
                  setActiveTab('notes');
                }} 
                icon={<Library size={18} />} 
                label="All Notes" 
                isOpen={isSidebarOpen} 
              />
              <NavItem 
                id="quiz" 
                active={activeTab === 'quiz'} 
                onClick={() => setActiveTab('quiz')} 
                icon={<Zap size={18} />} 
                label="Revision Mode" 
                isOpen={isSidebarOpen} 
              />
              <NavItem 
                id="plan" 
                active={activeTab === 'plan'} 
                onClick={() => setActiveTab('plan')} 
                icon={<Compass size={18} />} 
                label="Study Plan" 
                isOpen={isSidebarOpen} 
              />
              <NavItem 
                id="chat" 
                active={activeTab === 'chat'} 
                onClick={() => setActiveTab('chat')} 
                icon={<MessageSquare size={18} />} 
                label="Lexi Chat" 
                isOpen={isSidebarOpen} 
              />
            </div>
          </div>

          <div>
            {isSidebarOpen && <p className="text-[11px] uppercase tracking-wider text-text-muted font-bold mb-3 px-3">Knowledge Categories</p>}
            <div className="space-y-1">
              {[...new Set(notes.map(n => n.suggestedTopic))].sort().map((topic, idx) => {
                const colors = ['bg-red-500', 'bg-emerald-500', 'bg-amber-500', 'bg-indigo-500', 'bg-pink-500', 'bg-sky-500'];
                const colorClass = colors[idx % colors.length];
                return (
                  <NavItem 
                    key={topic}
                    id={topic} 
                    active={activeTopic === topic} 
                    onClick={() => {
                      setActiveTopic(topic);
                      setActiveTab('notes');
                    }} 
                    icon={<Folder size={16} className={activeTopic === topic ? 'text-white' : 'text-text-muted'} />} 
                    label={topic} 
                    isOpen={isSidebarOpen} 
                  />
                );
              })}
              {notes.length === 0 && isSidebarOpen && (
                <p className="px-3 text-[10px] text-text-muted italic">No categories yet</p>
              )}
            </div>
          </div>
        </nav>

        <div className="p-4 border-t border-border-theme">
          {/* Subtle Activity Indicator */}
          <div className="flex items-center gap-1 mb-4 h-1 px-3">
            {[1, 2, 3, 4, 5, 6].map(i => (
              <motion.div 
                key={i}
                animate={{ opacity: [0.2, 1, 0.2] }}
                transition={{ duration: 1.5, repeat: Infinity, delay: i * 0.2 }}
                className="flex-1 h-full bg-accent rounded-full"
              />
            ))}
          </div>

          {isSidebarOpen && (
            <div className="space-y-1 mb-4">
              <NavItem 
                id="settings" 
                active={activeTab === 'settings'} 
                onClick={() => setActiveTab('settings')} 
                icon={<ChevronRight size={14} className={activeTab === 'settings' ? 'rotate-90' : ''} />} 
                label="Settings" 
                isOpen={isSidebarOpen} 
                className="opacity-70 text-xs" 
              />
              <NavItem 
                id="help" 
                active={activeTab === 'help'} 
                onClick={() => setActiveTab('help')} 
                icon={<ChevronRight size={14} className={activeTab === 'help' ? 'rotate-90' : ''} />} 
                label="Help Center" 
                isOpen={isSidebarOpen} 
                className="opacity-70 text-xs" 
              />
            </div>
          )}
          <div className="flex items-center gap-3 p-2 bg-accent-soft rounded-xl border border-border-theme">
            <img src={user.photoURL || ''} className="w-8 h-8 rounded-full border border-border-theme" />
            {isSidebarOpen && (
              <div className="flex-1 min-w-0">
                <p className="text-sm font-semibold text-text-main truncate">{user.displayName}</p>
                <button onClick={handleLogout} className="text-xs text-text-muted hover:text-red-500 flex items-center gap-1 transition-colors">
                  <LogOut size={12} /> Sign out
                </button>
              </div>
            )}
          </div>
        </div>
      </motion.aside>

      {/* Main Content */}
      <main className="flex-1 h-full overflow-hidden flex flex-col relative px-8">
        <header className="h-[70px] flex items-center justify-between border-b border-border-theme shrink-0">
          <div className="flex items-center gap-4">
            <button onClick={() => setIsSidebarOpen(!isSidebarOpen)} className="p-2 hover:bg-slate-50 rounded-lg text-text-muted">
              <ChevronRight className={`transition-transform duration-300 ${isSidebarOpen ? 'rotate-180' : ''}`} />
            </button>
            <div className="relative group/search">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 text-text-muted w-4 h-4 group-focus-within/search:text-accent transition-colors" />
              <input 
                type="text" 
                placeholder="Search node titles, content, or tags..." 
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                className="pl-10 pr-10 py-2.5 bg-accent-soft border border-border-theme rounded-2xl text-sm w-96 focus:ring-2 focus:ring-accent outline-none transition-all text-text-main placeholder:text-text-muted/50 shadow-sm"
              />
              {searchQuery && (
                <button 
                  onClick={() => setSearchQuery('')}
                  className="absolute right-3 top-1/2 -translate-y-1/2 text-text-muted hover:text-accent p-1"
                >
                  <X size={14} />
                </button>
              )}
            </div>
          </div>
          
          <div className="user-actions flex items-center gap-4">
            <button 
              onClick={() => setIsNotifOpen(true)}
              className="p-2.5 bg-accent-soft text-accent rounded-xl hover:bg-accent-soft/80 transition-all border border-border-theme shadow-sm relative"
              title="Notifications"
            >
              <Bell size={18} />
              {notifications.filter(n => !n.read).length > 0 && (
                <span className="absolute -top-1 -right-1 w-4 h-4 bg-red-500 text-white text-[10px] font-bold rounded-full flex items-center justify-center border-2 border-white dark:border-slate-800">
                  {notifications.filter(n => !n.read).length}
                </span>
              )}
            </button>
            <button 
              onClick={() => setUserSettings(prev => ({ ...prev, darkMode: !prev.darkMode }))}
              className="p-2.5 bg-accent-soft text-accent rounded-xl hover:bg-accent-soft/80 transition-all border border-border-theme shadow-sm"
              title={userSettings.darkMode ? "Switch to Light Mode" : "Switch to Dark Mode"}
            >
              {userSettings.darkMode ? <Sun size={18} /> : <Moon size={18} />}
            </button>
            <button 
              onClick={() => setIsEditorOpen(true)}
              className="bg-accent text-white px-5 py-2.5 rounded-xl text-sm font-bold flex items-center gap-2 hover:opacity-90 shadow-lg shadow-accent/20 transition-all active:scale-95"
            >
              <Plus size={18} /> Upload Content
            </button>
            <img src={user.photoURL || ''} className="w-9 h-9 rounded-full border-2 border-white dark:border-slate-800 shadow-md" />
          </div>
        </header>

        <div className="flex-1 overflow-y-auto py-8">
          <AnimatePresence mode="wait">
            {activeTab === 'dashboard' && (
              <Dashboard 
                user={user} 
                notes={filteredNotes} 
                activities={activities} 
                onNavigate={setActiveTab} 
                onSelectNote={setSelectedNote} 
                onDeleteNote={handleDeleteNote} 
                onClearActivities={handleClearActivities}
                searchQuery={searchQuery}
                onNotify={handleCreateNotif}
              />
            )}
            {activeTab === 'chat' && <AIChat user={user} notes={filteredNotes} />}
            {activeTab === 'notes' && (
              <KnowledgeBase 
                user={user} 
                notes={filteredNotes} 
                loadDemoData={loadDemoData} 
                activeTopic={activeTopic}
                searchQuery={searchQuery}
                onSelectTopic={setActiveTopic}
                onSelectNote={setSelectedNote}
                onDeleteNote={handleDeleteNote}
                onDeleteTopic={handleDeleteTopic}
              />
            )}
            {activeTab === 'quiz' && <RevisionMode user={user} notes={filteredNotes} onDeleteNote={handleDeleteNote} />}
            {activeTab === 'plan' && (
              <StudyPath 
                user={user} 
                notes={filteredNotes} 
                activities={activities} 
                userGoals={userGoals} 
                onUpdateGoals={handleUpdateGoals} 
                onNavigate={setActiveTab}
                onSelectNote={setSelectedNote}
                onNotify={handleCreateNotif}
              />
            )}
            {activeTab === 'graph' && <GraphExplorer user={user} notes={filteredNotes} />}
            {activeTab === 'settings' && (
              <Settings 
                user={user} 
                settings={userSettings} 
                updateSetting={(key, val) => setUserSettings(prev => ({ ...prev, [key]: val }))}
                onEditProfile={() => setIsProfileModalOpen(true)}
                onWipeAll={handleWipeAllNotes}
              />
            )}
            {activeTab === 'help' && <HelpCentre />}
          </AnimatePresence>
        </div>

        <EditProfileModal 
          isOpen={isProfileModalOpen} 
          onClose={() => setIsProfileModalOpen(false)} 
          user={user} 
        />

        <NoteAnalyzerModal 
          note={selectedNote} 
          onClose={() => setSelectedNote(null)} 
          onDeleteNote={handleDeleteNote}
          onRemoveMedia={handleRemoveNoteMedia}
          onUpdateNote={handleUpdateNote}
        />

        <AnimatePresence>
          {isNotifOpen && (
            <NotificationCenter 
              notifications={notifications}
              onMarkRead={handleMarkNotifRead}
              onClear={handleClearNotif}
              onClearAll={handleClearAllNotifs}
              onClose={() => setIsNotifOpen(false)}
            />
          )}
        </AnimatePresence>

        {isEditorOpen && (
          <NoteEditor 
            userId={user.uid} 
            onClose={() => setIsEditorOpen(false)} 
            onSaved={() => setActiveTab('notes')}
            onNotify={handleCreateNotif}
          />
        )}

        <AIAssistant notes={notes} />

        {/* Global Toasts */}
        <div className="fixed bottom-8 right-8 z-[200] flex flex-col gap-3 pointer-events-none">
          <AnimatePresence>
            {toasts.map((toast) => (
               <motion.div 
                 key={toast.toastId}
                 initial={{ opacity: 0, x: 20, scale: 0.9 }}
                 animate={{ opacity: 1, x: 0, scale: 1 }}
                 exit={{ opacity: 0, x: 20, scale: 0.9 }}
                 className="p-4 bg-white dark:bg-slate-900 border border-accent shadow-2xl rounded-2xl flex items-center gap-3 min-w-[280px] max-w-sm pointer-events-auto"
               >
                 <div className="w-10 h-10 bg-accent-soft rounded-xl flex items-center justify-center text-accent shrink-0">
                   <Bell size={20} />
                 </div>
                 <div className="flex-1 min-w-0">
                    <p className="text-[10px] font-mono font-bold text-accent uppercase tracking-widest">{toast.type}</p>
                    <p className="text-xs font-bold text-text-main truncate">{toast.title}</p>
                 </div>
                 <button 
                   onClick={() => setToasts(prev => prev.filter(t => t.toastId !== toast.toastId))}
                   className="p-1 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-lg transition-colors"
                 >
                   <X size={14} className="text-text-muted" />
                 </button>
               </motion.div>
            ))}
          </AnimatePresence>
        </div>
      </main>
    </div>
  );
}

function NoteAnalyzerModal({ note, onClose, onDeleteNote, onRemoveMedia, onUpdateNote }: { 
  note: Note | null, 
  onClose: () => void, 
  onDeleteNote: (id: string, e?: any) => void, 
  onRemoveMedia: (id: string) => void,
  onUpdateNote: (id: string, updates: Partial<Note>) => void
}) {
  if (!note) return null;
  const [summarizing, setSummarizing] = useState(false);

  const handleDeepSummarize = async () => {
    setSummarizing(true);
    try {
      const summary = await summarizeNote(note.content);
      onUpdateNote(note.id, { summary });
    } catch (err) {
      console.error(err);
    } finally {
      setSummarizing(false);
    }
  };

  return (
    <motion.div 
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      className="fixed inset-0 z-[60] flex items-center justify-center bg-black/60 backdrop-blur-xl p-4"
    >
      <motion.div 
        initial={{ scale: 0.9, y: 40 }}
        animate={{ scale: 1, y: 0 }}
        className="bg-white dark:bg-slate-900 w-full max-w-5xl h-[85vh] rounded-[3rem] shadow-2xl flex flex-col border border-border-theme overflow-hidden relative"
      >
        <div className="absolute inset-0 tech-grid opacity-5 pointer-events-none" />
        
        <header className="p-8 border-b border-border-theme flex items-center justify-between relative z-10 bg-white/50 dark:bg-slate-900/50 backdrop-blur-md">
          <div className="flex items-center gap-4">
            <div className="w-14 h-14 bg-accent rounded-3xl flex items-center justify-center shadow-lg shadow-accent/20">
               <Activity className="text-white w-7 h-7" />
            </div>
            <div>
              <div className="flex items-center gap-3">
                <h3 className="font-black text-text-main text-2xl tracking-tighter uppercase italic">{note.title}</h3>
                <span className={`px-2 py-0.5 rounded text-[10px] font-mono font-bold uppercase tracking-[0.2em] border ${
                  note.complexity === 'Advanced' ? 'bg-red-500/10 text-red-500 border-red-500/20' :
                  note.complexity === 'Intermediate' ? 'bg-amber-500/10 text-amber-500 border-amber-500/20' :
                  'bg-success/10 text-success border-success/20'
                }`}>
                  {note.complexity || 'SCRUTINY_ACTIVE'}
                </span>
              </div>
              <p className="text-[10px] text-text-muted font-mono uppercase tracking-widest mt-1">
                ANALYSIS_REPORT // ID_{note.id.slice(0, 8)} // SEMANTIC_SCAN: COMPLETE
              </p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button 
              onClick={(e) => {
                onDeleteNote(note.id, e);
                onClose();
              }}
              className="p-3 text-text-muted hover:text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-all"
              title="Delete Discovery"
            >
              <Trash2 size={20} />
            </button>
            <button onClick={onClose} className="p-3 hover:bg-accent-soft rounded-full transition-all hover:rotate-90">
              <X size={20} className="text-text-muted" />
            </button>
          </div>
        </header>

        <div className="flex-1 overflow-y-auto p-10 relative z-10">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
            {/* Left Column: Core Insight */}
            <div className="lg:col-span-4 space-y-10">
              <section className="space-y-4">
                <div className="flex items-center justify-between">
                  <h4 className="text-[10px] font-mono font-bold text-accent uppercase tracking-[0.3em] border-l-2 border-accent pl-2">Executive_Summary</h4>
                  <button 
                    onClick={handleDeepSummarize}
                    disabled={summarizing}
                    className="flex items-center gap-1.5 text-[9px] font-mono font-bold text-accent hover:text-indigo-400 disabled:opacity-50 transition-colors uppercase tracking-widest"
                  >
                    {summarizing ? <div className="w-2 h-2 border border-accent border-t-transparent rounded-full animate-spin" /> : <Sparkles size={10} />}
                    {summarizing ? 'Analyzing...' : 'Deep Scan'}
                  </button>
                </div>
                <div className="p-6 bg-accent-soft border border-accent/10 rounded-[2rem] relative overflow-hidden group min-h-[120px]">
                   <div className="absolute top-0 right-0 p-2 opacity-10 group-hover:opacity-100 transition-opacity">
                      <Sparkles size={20} className="text-accent" />
                   </div>
                   <p className="text-sm text-text-main leading-relaxed italic font-medium whitespace-pre-wrap">
                     {summarizing ? "Expanding neural connections for deeper understanding..." : `"${note.summary || 'Initial scan complete. Summary field empty.'}"`}
                   </p>
                </div>
              </section>

              <section className="space-y-4">
                 <h4 className="text-[10px] font-mono font-bold text-accent uppercase tracking-[0.3em] border-l-2 border-accent pl-2">Semantic_Taxonomy</h4>
                 <div className="flex flex-wrap gap-2">
                    {note.tags.map(tag => (
                      <span key={tag} className="px-4 py-2 bg-white dark:bg-slate-800 border border-border-theme rounded-xl text-xs font-mono font-bold text-text-muted hover:text-accent hover:border-accent transition-all">
                        #{tag.toUpperCase()}
                      </span>
                    ))}
                    <span className="px-4 py-2 bg-accent text-white rounded-xl text-xs font-mono font-bold uppercase tracking-widest">
                       {note.suggestedTopic.toUpperCase()}
                    </span>
                 </div>
              </section>

              <section className="space-y-4">
                 <h4 className="text-[10px] font-mono font-bold text-accent uppercase tracking-[0.3em] border-l-2 border-accent pl-2">Metrics_Matrix</h4>
                 <div className="grid grid-cols-2 gap-4">
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-border-theme">
                       <BarChart size={14} className="text-accent mb-2" />
                       <p className="text-[9px] font-mono text-text-muted uppercase">Keyword_Density</p>
                       <p className="text-lg font-black text-text-main tracking-tighter">HIGH</p>
                    </div>
                    <div className="p-4 bg-slate-50 dark:bg-slate-800/50 rounded-2xl border border-border-theme">
                       <Award size={14} className="text-amber-500 mb-2" />
                       <p className="text-[9px] font-mono text-text-muted uppercase">Retention_Potential</p>
                       <p className="text-lg font-black text-text-main tracking-tighter">89.2%</p>
                    </div>
                 </div>
              </section>

              {note.mediaUrl && (
                <section className="space-y-4">
                  <h4 className="text-[10px] font-mono font-bold text-accent uppercase tracking-[0.3em] border-l-2 border-accent pl-2">Media_Payload</h4>
                  <div className="p-4 bg-accent-soft border border-accent/10 rounded-2xl flex items-center justify-between">
                     <div className="flex items-center gap-3 overflow-hidden">
                        <div className="p-2 bg-white dark:bg-slate-700 rounded-lg shadow-sm shrink-0">
                           {note.type === 'image' ? <ImageIcon size={20} className="text-accent" /> : 
                            note.type === 'video' ? <Video size={20} className="text-accent" /> : 
                            <FileText size={20} className="text-accent" /> }
                        </div>
                        <div className="overflow-hidden">
                           <p className="text-xs font-bold text-text-main truncate">{note.mediaUrl.split('/').pop()}</p>
                           <p className="text-[9px] text-accent uppercase font-mono tracking-widest">{note.type} source</p>
                        </div>
                     </div>
                     <button 
                       onClick={() => onRemoveMedia(note.id)}
                       className="p-2 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-lg transition-all shrink-0"
                       title="Purge Media Content"
                     >
                       <Trash2 size={16} />
                     </button>
                  </div>
                  {['video', 'link'].includes(note.type) && (
                    <div className="mt-4">
                      <MediaPreview url={note.mediaUrl} type={note.type} />
                    </div>
                  )}
                </section>
              )}
            </div>

            {/* Right Column: Deep Analysis */}
            <div className="lg:col-span-8 space-y-10">
               <section className="space-y-6">
                 <div className="flex items-center justify-between">
                    <h4 className="text-[10px] font-mono font-bold text-accent uppercase tracking-[0.3em] border-l-2 border-accent pl-2">Critical_Learning_Nodes</h4>
                    <span className="text-[9px] font-mono text-text-muted">Total_Found: {(note.keyPoints || []).length}</span>
                 </div>
                 <div className="grid grid-cols-1 gap-4">
                    {(note.keyPoints && note.keyPoints.length > 0 ? note.keyPoints : [
                      "Semantic parser still processing detailed points...",
                      "Key concept nodes identified in main body.",
                      "Knowledge relationship mapping in progress."
                    ]).map((point, i) => (
                      <motion.div 
                        key={i}
                        initial={{ opacity: 0, x: 20 }}
                        animate={{ opacity: 1, x: 0 }}
                        transition={{ delay: i * 0.1 }}
                        className="flex items-start gap-4 p-5 bg-white dark:bg-slate-800 border border-border-theme rounded-2xl group hover:border-accent transition-all cursor-crosshair"
                      >
                        <div className="w-8 h-8 rounded-xl bg-accent-soft flex items-center justify-center text-accent font-mono font-bold text-xs shrink-0 group-hover:bg-accent group-hover:text-white transition-all">
                          0{i + 1}
                        </div>
                        <div className="space-y-1">
                          <p className="text-sm font-bold text-text-main leading-snug">{point}</p>
                          <div className="flex items-center gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                             <CheckCircle2 size={10} className="text-success" />
                             <span className="text-[8px] font-mono text-text-muted uppercase">Validated_Node</span>
                          </div>
                        </div>
                      </motion.div>
                    ))}
                 </div>
               </section>

               <section className="space-y-4">
                 <h4 className="text-[10px] font-mono font-bold text-accent uppercase tracking-[0.3em] border-l-2 border-accent pl-2">Raw_Data_Insight</h4>
                 <div className="p-6 bg-slate-900 rounded-[2rem] border border-slate-800 font-mono text-xs text-slate-300 leading-relaxed max-h-[250px] overflow-y-auto scrollbar-hide">
                    {note.content}
                 </div>
               </section>
            </div>
          </div>
        </div>

        <footer className="p-8 border-t border-border-theme bg-slate-50/50 dark:bg-slate-800/20 backdrop-blur-md flex justify-between items-center relative z-10">
          <div className="flex items-center gap-6">
             <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
                <span className="text-[10px] font-mono font-bold text-text-muted uppercase">Protocol: Active</span>
             </div>
             <div className="flex items-center gap-2">
                <LayoutDashboard size={14} className="text-accent" />
                <span className="text-[10px] font-mono font-bold text-text-muted uppercase">Cluster: {note.suggestedTopic}</span>
             </div>
          </div>
          <button 
            onClick={onClose}
            className="px-8 py-3 bg-accent text-white rounded-xl font-bold text-sm hover:opacity-90 shadow-lg shadow-accent/20 transition-all active:scale-95 flex items-center gap-2"
          >
            Acknowledge Analysis
          </button>
        </footer>
      </motion.div>
    </motion.div>
  );
}

function BootSequence({ onComplete }: { onComplete: () => void }) {
  const [logs, setLogs] = useState<string[]>([]);
  const [progress, setProgress] = useState(0);

  const messages = [
    "[SYSTEM] INITIATING_CORE_DIRECTIVES...",
    "[KERNEL] MOUNTING_SEMANTIC_NODES...",
    "[NETWORK] ESTABLISHING_ENCRYPTED_HANDSHAKE...",
    "[GRAPH] CALCULATING_RELATIONSHIP_VECTORS...",
    "[AI] AWAKENING_GEMINI_CORTEX...",
    "[SECURITY] BIOMETRIC_SCAN_SUCCESS",
    "[UI] RENDERING_NEURAL_INTERFACE...",
    "ACCESS_GRANTED. WELCOME_COMMANDER."
  ];

  useEffect(() => {
    let current = 0;
    const interval = setInterval(() => {
      if (current < messages.length) {
        setLogs(prev => [...prev, messages[current]]);
        current++;
        setProgress(Math.floor((current / messages.length) * 100));
      } else {
        clearInterval(interval);
        setTimeout(onComplete, 1000);
      }
    }, 400);
    return () => clearInterval(interval);
  }, []);

  return (
    <div className="h-screen w-full bg-bg-site flex items-center justify-center font-mono overflow-hidden relative">
      <div className="cyber-bg"><div className="cyber-grid" /></div>
      
      <div className="max-w-xl w-full p-8 z-10">
        <div className="mb-12 flex items-center gap-4">
           <div className="w-16 h-16 bg-accent rounded-2xl flex items-center justify-center animate-glow">
              <Terminal className="text-white w-8 h-8" />
           </div>
           <div>
              <h1 className="text-2xl font-black text-white italic tracking-tighter uppercase">Insight Engine</h1>
              <div className="flex items-center gap-2">
                 <div className="w-2 h-2 rounded-full bg-success animate-pulse" />
                 <span className="text-[10px] text-accent font-bold uppercase tracking-widest">Version Alpha 4.0 // 2026</span>
              </div>
           </div>
        </div>

        <div className="space-y-3 mb-10 min-h-[160px]">
          {logs.map((log, i) => (
            <motion.div 
              key={i} 
              initial={{ opacity: 0, x: -10 }} 
              animate={{ opacity: 1, x: 0 }}
              className="flex items-center gap-3 text-xs"
            >
              <span className="text-accent-glow font-bold opacity-50">{">"}</span>
              <span className={i === logs.length - 1 ? 'text-white' : 'text-slate-500'}>{log}</span>
              {i === logs.length - 1 && <div className="w-2 h-4 bg-accent animate-pulse" />}
            </motion.div>
          ))}
        </div>

        <div className="space-y-4">
           <div className="flex justify-between items-end">
              <span className="text-[10px] text-slate-500 font-bold uppercase tracking-widest">Neural_Load_Sync</span>
              <span className="text-accent font-bold">{progress}%</span>
           </div>
           <div className="h-1 bg-slate-900 rounded-full overflow-hidden border border-white/5">
              <motion.div 
                className="h-full bg-accent shadow-[0_0_10px_var(--color-accent)]"
                initial={{ width: 0 }}
                animate={{ width: `${progress}%` }}
              />
           </div>
        </div>
      </div>
    </div>
  );
}
function NavItem({ active, icon, label, onClick, isOpen, className = "" }: any) {
  return (
    <button 
      onClick={onClick}
      className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-xl transition-all group overflow-hidden relative ${
        active 
          ? 'bg-accent text-white shadow-lg shadow-accent/20' 
          : 'text-text-main hover:bg-white/5 dark:hover:bg-white/5 border border-transparent hover:border-border-theme dark:hover:border-accent/20'
      } ${className}`}
    >
      <span className={`${active ? 'text-white' : 'text-text-muted group-hover:text-accent'} transition-colors relative z-10`}>{icon}</span>
      {isOpen && <span className="text-xs font-mono font-bold uppercase tracking-wider relative z-10">{label}</span>}
      {active && isOpen && <div className="ml-auto w-1 h-4 bg-white/40 rounded-full relative z-10" />}
      {active && (
        <motion.div 
          layoutId="nav-glow"
          className="absolute inset-0 bg-accent z-0"
        />
      )}
    </button>
  );
}

// Placeholder Components
function Dashboard({ user, notes, activities, onNavigate, onSelectNote, onDeleteNote, onClearActivities, searchQuery = '', onNotify }: { 
  user: User, 
  notes: Note[], 
  activities: any[], 
  onNavigate: (tab: Tab) => void, 
  onSelectNote: (note: Note) => void, 
  onDeleteNote: (id: string, e: any) => void,
  onClearActivities: () => void,
  searchQuery?: string,
  onNotify?: (payload: { title: string, message: string, type: 'insight' | 'update' | 'reminder' }) => void
}) {
  // Real-time Calculations for Progress Report
  const today = new Date().toISOString().split('T')[0];
  
  // 1. Daily Goal Progress (based on actions today)
  const actionsToday = activities.filter(a => {
    const d = a.timestamp?.toDate ? a.timestamp.toDate() : null;
    return d && d.toISOString().split('T')[0] === today;
  }).length;
  const docsCreatedToday = notes.filter(n => {
    const d = n.createdAt?.toDate ? n.createdAt.toDate() : null;
    return d && d.toISOString().split('T')[0] === today;
  }).length;
  
  const totalActionsToday = actionsToday + docsCreatedToday;
  const dailyGoal = 6; 
  const progressPercent = Math.min((totalActionsToday / dailyGoal) * 100, 100);

  // 2. Active Flashcards (assuming 5 cards potential per note)
  const flashcardsCount = notes.length * 5;

  // 3. Smart Insights (Sum of AI generated tags and summaries)
  const totalTagsCount = notes.reduce((sum, n) => sum + (n.tags?.length || 0), 0);
  const totalSummariesCount = notes.filter(n => n.summary).length;
  const insightsScore = totalTagsCount + totalSummariesCount;
  const hasNotified = React.useRef(false);

  // 4. Achievement Trigger
  useEffect(() => {
    if (totalActionsToday >= dailyGoal && onNotify && !hasNotified.current) {
      onNotify({
        title: "Daily Goal Secured",
        message: `Strategic threshold reached! You've documented ${totalActionsToday} nodes today. Lexi is impressed.`,
        type: "update"
      });
      hasNotified.current = true;
    }
  }, [totalActionsToday]);

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-10 pb-12"
    >
      <div className="content-grid grid grid-cols-1 lg:grid-cols-[1fr,320px] gap-8">
        <div className="main-feed space-y-8">
          <div className="section-title flex justify-between items-center">
             <h3 className="text-lg font-bold">Recent Auto-Organized Notes</h3>
             <span className="text-xs text-accent font-semibold cursor-pointer py-1 px-3 bg-accent-soft rounded-lg" onClick={() => onNavigate('notes')}>View Library</span>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            {notes.length > 0 ? (
              notes.slice(0, 4).map((note) => (
                <NoteCard key={note.id} note={note} onSelect={onSelectNote} onDelete={onDeleteNote} searchQuery={searchQuery} />
              ))
            ) : (
              <div className="col-span-full py-12 px-6 bg-accent-soft rounded-[2rem] border border-dashed border-accent/20 flex flex-col items-center justify-center text-center space-y-3">
                 <Search className="w-8 h-8 text-accent/30" />
                 <div>
                    <p className="text-text-main font-bold">No nodes match your query</p>
                    <p className="text-text-muted text-[11px] font-mono uppercase tracking-widest mt-1">RETRY_PARAMETER_OR_WIDEN_SCAN</p>
                 </div>
              </div>
            )}
          </div>

          <div className="pt-4">
            <h3 className="text-lg font-bold mb-6">Learning Intelligence</h3>
            <DashboardCharts notes={notes} />
          </div>
        </div>

        <div className="insight-panel space-y-6">
          <div className="flex items-center justify-between">
            <h3 className="text-sm font-mono font-bold uppercase tracking-[0.2em] text-accent">SYSTEM_LOGS_V3</h3>
            {activities.length > 0 && (
              <button 
                onClick={onClearActivities}
                className="text-[9px] font-mono font-bold text-red-500/50 hover:text-red-500 transition-colors uppercase"
              >
                Clear_Logs
              </button>
            )}
          </div>
          <div className="chat-box bg-slate-900 border border-slate-800 p-6 rounded-[2rem] flex flex-col justify-between h-[450px] shadow-2xl relative overflow-hidden group">
             {/* Decorative background grid for the panel */}
             <div className="absolute inset-0 tech-grid opacity-10 pointer-events-none" />
             
             <div className="flex-1 overflow-y-auto space-y-4 mb-4 scrollbar-hide font-mono text-[11px] relative z-10">
               {activities.length === 0 ? (
                 <div className="text-accent opacity-50 flex items-center gap-2">
                    <span className="font-bold">SYSTEM:</span> Waiting for neural activity...
                 </div>
               ) : (
                 activities.map((a, i) => (
                   <div key={a.id || i} className="flex items-start gap-2 text-text-main dark:text-slate-300 group">
                      <span className="opacity-30 shrink-0">[{a.timestamp?.toDate ? a.timestamp.toDate().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' }) : '00:00'}]</span>
                      <div className="flex-1 min-w-0">
                         <span className={`font-bold uppercase ${
                           a.type?.includes('add') ? 'text-success' : 
                           a.type?.includes('delete') ? 'text-red-500' : 'text-accent'
                         }`}>
                           {a.type || 'EVENT'}:
                         </span>
                         <span className="ml-1 opacity-80">{a.metadata?.title || 'Knowledge node synchronized'}</span>
                      </div>
                   </div>
                 ))
               )}
               
               <motion.div 
                 animate={{ opacity: [1, 0] }}
                 transition={{ repeat: Infinity, duration: 1 }}
                 className="flex items-start gap-2 text-accent"
               >
                 <span className="opacity-30">[{new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}]</span>
                 <span className="font-bold">STREAMS:</span> _
               </motion.div>
             </div>

             <div className="space-y-4 relative z-10">
               <div className="p-4 bg-accent/10 rounded-2xl border border-accent/20 backdrop-blur-sm">
                  <div className="flex justify-between items-center mb-2">
                    <p className="text-[10px] font-mono font-bold text-accent uppercase tracking-widest">Neural Load</p>
                    <span className="text-[10px] font-mono font-bold text-accent">87.4%</span>
                  </div>
                  <div className="h-1.5 bg-accent/20 rounded-full overflow-hidden">
                    <motion.div 
                      animate={{ width: ['0%', '87%', '82%', '87%'] }}
                      transition={{ duration: 10, repeat: Infinity }}
                      className="h-full bg-accent" 
                    />
                  </div>
               </div>
               
               <div className="relative">
                 <input 
                   type="text" 
                   className="chat-input p-4 pr-12 bg-slate-800/50 border border-slate-700 rounded-2xl text-[11px] font-mono w-full text-white placeholder:text-slate-600 focus:ring-2 focus:ring-accent outline-none" 
                   placeholder="Execute command..." 
                 />
                 <Terminal size={14} className="absolute right-4 top-1/2 -translate-y-1/2 text-accent" />
               </div>
             </div>
          </div>
        </div>
      </div>

      <footer className="footer-dashboard grid grid-cols-1 md:grid-cols-3 gap-8 py-8 border-t border-border-theme">
        <FooterStat 
          value={`${totalActionsToday}/${dailyGoal}`} 
          label="Daily Goal Progress" 
          sub={`${totalActionsToday} actions documented today`} 
          progress={progressPercent} 
        />
        <FooterStat 
          value={flashcardsCount} 
          label="Active Flashcards" 
          sub="Prepared for active recall" 
          color="success" 
        />
        <FooterStat 
          value={insightsScore} 
          label="Smart Insights" 
          sub="Calculated from your knowledge" 
          color="warning" 
        />
      </footer>
    </motion.div>
  );
}

function FooterStat({ value, label, sub, progress, color = 'accent' }: any) {
  const borderColor = color === 'success' ? 'border-success' : color === 'warning' ? 'border-warning' : 'border-accent';
  return (
    <div className="stat-card flex items-center gap-5">
      <div className={`stat-circle w-14 h-14 rounded-full border-4 ${borderColor} flex items-center justify-center font-bold text-xs shrink-0`}>
        {value}
      </div>
      <div className="stat-info flex-1">
        <h4 className="text-sm font-bold text-text-main">{label}</h4>
        <p className="text-xs text-text-muted">{sub}</p>
        {progress !== undefined && (
          <div className="progress-bar h-1.5 bg-slate-200 rounded-full mt-2 w-full overflow-hidden">
            <div className="progress-fill h-full bg-accent" style={{ width: `${progress}%` }} />
          </div>
        )}
      </div>
    </div>
  );
}

function KnowledgeBase({ 
  user, 
  notes, 
  loadDemoData, 
  activeTopic, 
  onSelectTopic, 
  onSelectNote, 
  onDeleteNote,
  onDeleteTopic,
  searchQuery = ''
}: { 
  user: User, 
  notes: Note[], 
  loadDemoData: () => Promise<void>, 
  activeTopic: string | null, 
  onSelectTopic: (topic: string | null) => void, 
  onSelectNote: (note: Note) => void, 
  onDeleteNote: (id: string, e: any) => void,
  onDeleteTopic: (topic: string) => void,
  searchQuery?: string
}) {
  const folders = [...new Set(notes.map(n => n.suggestedTopic))].sort();

  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="space-y-8 pb-20"
    >
      <div className="flex flex-col gap-4">
        {activeTopic && (
          <button 
            onClick={() => onSelectTopic(null)}
            className="flex items-center gap-2 text-accent hover:text-indigo-700 font-bold transition-all group w-fit"
          >
            <div className="w-8 h-8 rounded-full bg-accent-soft flex items-center justify-center group-hover:scale-110 transition-transform">
              <ChevronLeft size={16} />
            </div>
            <span className="text-xs uppercase tracking-widest">Back to Knowledge Map</span>
          </button>
        )}
        
        <div className="flex items-end justify-between">
          <div>
            <h2 className="text-3xl font-black text-text-main tracking-tighter uppercase italic">
              {activeTopic ? activeTopic : "Knowledge Clusters"}
            </h2>
            <p className="text-text-muted text-xs font-mono mt-1">
              {activeTopic ? `CLUSTER_ID: "${activeTopic.toUpperCase()}"` : "ACCESSING_MULTIDIMENSIONAL_DATA..."}
            </p>
          </div>
          <div className="flex items-center gap-4">
            {activeTopic && (
              <button 
                onClick={() => onDeleteTopic(activeTopic)}
                className="p-2.5 text-red-500 hover:bg-red-50 dark:hover:bg-red-950/30 rounded-xl transition-all border border-transparent hover:border-red-500/20"
                title={`Purge cluster "${activeTopic}"`}
              >
                <Trash2 size={20} />
              </button>
            )}
            <span className="text-[10px] font-mono font-bold text-accent bg-accent-soft border border-accent/20 px-3 py-1 rounded-full uppercase tracking-widest">{notes.length} NODES_ACTIVE</span>
          </div>
        </div>
      </div>

      {!activeTopic && notes.length > 0 ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
          {folders.map(folder => {
            const count = notes.filter(n => n.suggestedTopic === folder).length;
            return (
              <motion.div 
                key={folder}
                whileHover={{ y: -5, scale: 1.02 }}
                onClick={() => onSelectTopic(folder)}
                className="bg-white dark:bg-slate-800 p-6 rounded-[2.5rem] border border-border-theme shadow-card cursor-pointer group hover:border-accent transition-all relative overflow-hidden"
              >
                <div className="absolute inset-0 tech-grid opacity-5 pointer-events-none" />
                <div className="relative z-10 space-y-4">
                  <div className="w-12 h-12 bg-accent-soft rounded-2xl flex items-center justify-center text-accent group-hover:bg-accent group-hover:text-white transition-all">
                    <Folder size={24} />
                  </div>
                  <div>
                    <h3 className="font-mono font-black text-text-main uppercase text-lg truncate group-hover:text-accent transition-colors">
                      <HighlightText text={folder} highlight={searchQuery} />
                    </h3>
                    <p className="text-[10px] font-mono text-text-muted mt-1 uppercase tracking-widest">{count} Document{count !== 1 ? 's' : ''}</p>
                  </div>
                  <div className="flex justify-end pt-2">
                    <ChevronRight size={16} className="text-accent transform transition-transform group-hover:translate-x-1" />
                  </div>
                </div>
              </motion.div>
            );
          })}
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8">
          {notes.length > 0 ? notes.map((note) => (
            <NoteCard 
              key={note.id}
              note={note}
              onDelete={onDeleteNote}
              onSelect={onSelectNote}
              searchQuery={searchQuery}
            />
          )) : (
            <div className="col-span-full py-20 bg-accent-soft rounded-[3rem] border border-dashed border-accent/20 flex flex-col items-center justify-center text-center">
               <Library className="w-12 h-12 text-accent/20 mb-4" />
               <p className="text-text-main font-bold text-lg mb-1">Sector Empty.</p>
               <p className="text-text-muted text-sm mb-8">No specific data streams found in this knowledge sector.</p>
               <div className="flex flex-col sm:flex-row gap-4">
                 {activeTopic && (
                   <button 
                     onClick={() => onSelectTopic(null)}
                     className="bg-accent text-white px-8 py-3 rounded-xl font-bold text-sm shadow-sm hover:translate-y-[-2px] transition-all"
                   >
                     Scan All Sectors
                   </button>
                 )}
                 <button 
                   onClick={loadDemoData}
                   className="bg-white text-accent border border-accent/20 px-8 py-3 rounded-xl font-bold text-sm shadow-card hover:bg-accent-soft transition-all"
                 >
                   Inject Test Stream
                 </button>
               </div>
            </div>
          )}
        </div>
      )}
    </motion.div>
  );
}

function RevisionMode({ user, notes, onDeleteNote }: { user: User, notes: Note[], onDeleteNote: (id: string, e?: any) => void }) {
  const [selectedNoteId, setSelectedNoteId] = useState<string | null>(notes.length > 0 ? notes[0].id : null);
  const [loading, setLoading] = useState(false);
  const [flashcards, setFlashcards] = useState<any[]>([]);
  const [currentCard, setCurrentCard] = useState(0);
  const [showAnswer, setShowAnswer] = useState(false);

  useEffect(() => {
    // Sync selection if notes change or current note is deleted
    if (selectedNoteId && !notes.find(n => n.id === selectedNoteId)) {
      setSelectedNoteId(notes.length > 0 ? notes[0].id : null);
      setFlashcards([]);
    }
  }, [notes, selectedNoteId]);

  const handleGenerate = async () => {
    if (!selectedNoteId) return;
    const note = notes.find(n => n.id === selectedNoteId);
    if (!note) return;

    setLoading(true);
    setFlashcards([]);
    setCurrentCard(0);
    setShowAnswer(false);
    
    try {
      const cards = await generateFlashcards(note.content);
      setFlashcards(cards);
    } catch (e) {
      console.error(e);
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="flex flex-col items-center max-w-4xl mx-auto space-y-12 pb-20">
      <div className="text-center space-y-4 pt-10">
        <div className="w-20 h-20 bg-amber-50 rounded-[2.5rem] flex items-center justify-center mx-auto mb-4 border border-amber-100 shadow-sm">
          <Zap className="text-amber-500 w-10 h-10" />
        </div>
        <h2 className="text-3xl font-extrabold tracking-tight">Revision Master</h2>
        <p className="text-text-muted max-w-md mx-auto">Transform your discoveries into active recall challenges.</p>
      </div>

      <div className="w-full max-w-md bg-white p-2 rounded-2xl border border-border-theme flex gap-2 shadow-sm">
        <select 
          value={selectedNoteId || ''} 
          onChange={(e) => setSelectedNoteId(e.target.value)}
          className="flex-1 bg-transparent border-none rounded-xl px-4 py-2 outline-none focus:ring-0 text-sm font-bold text-text-main"
        >
          {notes.length === 0 && <option value="">No notes available</option>}
          {notes.map(n => <option key={n.id} value={n.id}>{n.title}</option>)}
        </select>
        
        {selectedNoteId && (
          <button 
            onClick={(e) => {
              onDeleteNote(selectedNoteId, e);
            }}
            className="p-3 text-text-muted hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
            title="Delete this note"
          >
            <Trash2 size={18} />
          </button>
        )}

        <button 
          onClick={handleGenerate}
          disabled={loading || !selectedNoteId}
          className="px-6 py-3 bg-accent text-white rounded-xl font-bold flex items-center gap-2 hover:bg-opacity-90 disabled:opacity-50 transition-all text-xs uppercase tracking-widest"
        >
          {loading ? (
            <div className="w-4 h-4 border-2 border-white border-t-transparent rounded-full animate-spin" />
          ) : 'New Quiz'}
        </button>
      </div>

      <AnimatePresence mode="wait">
        {flashcards.length > 0 ? (
          <motion.div 
            key="quiz-deck"
            initial={{ opacity: 0, scale: 0.95 }}
            animate={{ opacity: 1, scale: 1 }}
            className="w-full grid grid-cols-1 lg:grid-cols-3 gap-8"
          >
            {/* Main Flashcard */}
            <div className="lg:col-span-2 space-y-6">
              <div className="bg-white aspect-video rounded-[3rem] border-2 border-border-theme shadow-lg flex flex-col items-center justify-center p-12 text-center relative overflow-hidden group">
                <div className="absolute top-8 left-8 text-[11px] font-bold uppercase tracking-widest text-text-muted">
                  Question {currentCard + 1} of {flashcards.length}
                </div>
                
                <h3 className="text-2xl font-bold text-text-main leading-tight max-w-lg">
                  {showAnswer ? flashcards[currentCard].answer : flashcards[currentCard].question}
                </h3>

                <button 
                   onClick={() => setShowAnswer(!showAnswer)}
                   className="mt-12 px-10 py-4 bg-slate-900 text-white rounded-2xl font-bold hover:bg-accent transition-all shadow-lg active:scale-95"
                >
                  {showAnswer ? 'Show Question' : 'Reveal Answer'}
                </button>

                <div className="absolute bottom-8 flex gap-4">
                   <button 
                      onClick={() => {
                        setCurrentCard(prev => Math.max(0, prev - 1));
                        setShowAnswer(false);
                      }}
                      className="p-3 bg-slate-50 rounded-xl hover:bg-slate-100 disabled:opacity-30"
                      disabled={currentCard === 0}
                   >
                     <ChevronRight size={20} className="rotate-180" />
                   </button>
                   <button 
                      onClick={() => {
                        setCurrentCard(prev => Math.min(flashcards.length - 1, prev + 1));
                        setShowAnswer(false);
                      }}
                      className="p-3 bg-slate-50 rounded-xl hover:bg-slate-100 disabled:opacity-30"
                      disabled={currentCard === flashcards.length - 1}
                   >
                     <ChevronRight size={20} />
                   </button>
                </div>
              </div>
            </div>

            {/* Sidebar Stats */}
            <div className="space-y-6">
               <div className="bg-success/5 p-8 rounded-[2rem] border border-success/10 space-y-4">
                  <h4 className="text-sm font-bold text-success flex items-center gap-2">
                    <Sparkles size={16} /> Mastery Goal
                  </h4>
                  <p className="text-xs text-slate-600 leading-relaxed">Complete this session to strengthen your neural pathways for "{notes.find(n => n.id === selectedNoteId)?.title}".</p>
                  <div className="h-2 bg-slate-100 rounded-full overflow-hidden">
                    <motion.div 
                      className="h-full bg-success"
                      initial={{ width: 0 }}
                      animate={{ width: `${((currentCard + 1) / flashcards.length) * 100}%` }}
                    />
                  </div>
               </div>

               <div className="neon-card bg-white p-8 rounded-[2rem] border border-border-theme shadow-sm">
                  <h4 className="text-sm font-bold text-text-main mb-4 flex items-center gap-2">
                     <div className="w-1.5 h-1.5 rounded-full bg-accent" />
                     Study Tips
                  </h4>
                  <ul className="space-y-3">
                    <li className="text-[11px] text-text-muted flex gap-3">
                       <div className="w-5 h-5 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] font-bold text-accent shrink-0 border border-border-theme">1</div>
                       Don't peek! Active recall is most effective when you struggle a bit to remember.
                    </li>
                    <li className="text-[11px] text-text-muted flex gap-3">
                       <div className="w-5 h-5 rounded-lg bg-slate-100 dark:bg-slate-800 flex items-center justify-center text-[10px] font-bold text-accent shrink-0 border border-border-theme">2</div>
                       Relate the answer to something you already know.
                    </li>
                  </ul>
               </div>
            </div>
          </motion.div>
        ) : !loading && (
          <motion.div 
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            className="w-full text-center py-20 bg-accent-soft rounded-[3rem] border border-dashed border-accent/20"
          >
            <BotIcon className="w-16 h-16 text-accent/20 mx-auto mb-4" />
            <p className="text-text-muted font-bold">Select a note and hit 'New Quiz' to begin.</p>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}

function GraphExplorer({ user, notes }: { user: User, notes: Note[] }) {
  const visibleNotes = notes.slice(0, 12);
  
  return (
    <div className="flex flex-col items-center justify-center min-h-[85vh] text-center space-y-8 relative overflow-hidden bg-slate-900 rounded-[4rem] border border-white/5 shadow-2xl group">
      {/* Cinematic Starfield Background */}
      <div className="absolute inset-0 z-0 overflow-hidden">
        <div className="cyber-grid opacity-20" />
        {Array.from({ length: 40 }).map((_, i) => (
          <motion.div
            key={i}
            className="absolute rounded-full bg-white"
            style={{
              width: Math.random() * 2 + 1,
              height: Math.random() * 2 + 1,
              top: `${Math.random() * 100}%`,
              left: `${Math.random() * 100}%`,
            }}
            animate={{
              opacity: [0.2, 1, 0.2],
              scale: [1, 1.5, 1],
            }}
            transition={{
              duration: Math.random() * 3 + 2,
              repeat: Infinity,
              delay: Math.random() * 10,
            }}
          />
        ))}
      </div>

      {/* Decorative Rotating Rings */}
      <motion.div 
        animate={{ rotate: 360 }}
        transition={{ duration: 40, repeat: Infinity, ease: 'linear' }}
        className="absolute w-[800px] h-[800px] border border-accent/10 rounded-full pointer-events-none"
      />
      <motion.div 
        animate={{ rotate: -360 }}
        transition={{ duration: 60, repeat: Infinity, ease: 'linear' }}
        className="absolute w-[600px] h-[600px] border border-accent/5 rounded-full pointer-events-none"
      />

      {/* Background HUD decorative elements */}
      <div className="absolute top-12 left-12 text-[10px] font-mono text-accent/60 text-left space-y-2 hidden md:block select-none z-10 backdrop-blur-sm p-4 rounded-xl border border-white/5">
        <p className="flex items-center gap-2"><div className="w-1 h-1 bg-accent" /> SYSTEM: KNOWLEDGE_GRAPH_PRO_V3</p>
        <p className="flex items-center gap-2 font-black text-white/40 tracking-widest leading-none mt-2 opacity-30">
          {Array.from({length: 4}).map((_, i) => <div key={i} className="w-2 h-0.5 bg-accent" />)}
        </p>
        <p>STATUS: NEURAL_MAPPING_NOMINAL</p>
        <p>ACTIVE_NODES: {notes.length}</p>
        <p>RELATION_DENSITY: {((notes.length * 3.4) || 0).toFixed(1)}x</p>
      </div>
      
      <div className="absolute bottom-12 right-12 text-[10px] font-mono text-accent/60 text-right space-y-2 hidden md:block select-none z-10 p-4">
        <div className="flex justify-end gap-1 mb-2">
           {Array.from({length: 8}).map((_, i) => <div key={i} className={`w-1 h-3 bg-accent ${i > 4 ? 'opacity-20' : 'animate-pulse'}`} />)}
        </div>
        <p>COORD_VEC_Z: {Math.random().toFixed(6)}</p>
        <p>UPTIME: {Math.floor(Date.now() / 1000) % 10000}s</p>
        <p>LOC: ASIA_PACIFIC_NODE_7</p>
      </div>

      <div className="relative perspective-[1500px] w-full h-[600px] flex items-center justify-center">
         {/* Connecting Lines Layer */}
         <svg className="absolute inset-0 w-full h-full pointer-events-none">
           {visibleNotes.map((_, i) => (
             <motion.line 
               key={`line-${i}`}
               initial={{ pathLength: 0, opacity: 0 }}
               animate={{ pathLength: 1, opacity: 0.3 }}
               transition={{ duration: 2, delay: i * 0.1 }}
               x1="50%" 
               y1="50%" 
               x2={`${50 + 40 * Math.cos(i * (Math.PI * 2 / visibleNotes.length))}%`}
               y2={`${50 + 40 * Math.sin(i * (Math.PI * 2 / visibleNotes.length))}%`}
               stroke="url(#lineGradient)"
               strokeWidth="0.5"
             />
           ))}
           <defs>
              <linearGradient id="lineGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                <stop offset="0%" stopColor="var(--color-accent)" stopOpacity="1" />
                <stop offset="100%" stopColor="var(--color-accent)" stopOpacity="0" />
              </linearGradient>
           </defs>
         </svg>

         {/* Center Neural Core */}
         <motion.div 
           animate={{ 
             rotateY: [0, 360],
             rotateX: [15, -15, 15],
             scale: [1, 1.1, 1]
           }} 
           transition={{ 
             rotateY: { duration: 25, repeat: Infinity, ease: 'linear' },
             rotateX: { duration: 8, repeat: Infinity, ease: 'easeInOut' },
             scale: { duration: 5, repeat: Infinity, ease: 'easeInOut' }
           }}
           className="relative z-10 preserve-3d"
         >
            {/* Multi-layered holographic core */}
            <div className="w-40 h-40 relative flex items-center justify-center">
               <div className="absolute inset-0 rounded-[2.5rem] bg-accent/20 blur-3xl animate-pulse" />
               <div className="absolute inset-1 rounded-[2.5rem] border border-white/20 animate-spin" style={{ animationDuration: '8s' }} />
               <div className="absolute inset-4 rounded-[2.5rem] border border-accent/40 animate-spin" style={{ animationDuration: '12s', direction: 'reverse' }} />
               
               <div className="w-24 h-24 bg-accent shadow-[0_0_50px_var(--color-accent)] rounded-[2rem] flex items-center justify-center border-4 border-white/10 transform rotate-45 group cursor-wait hover:scale-110 transition-transform">
                  <BrainCircuit className="text-white w-10 h-10 -rotate-45" />
                  <div className="absolute -inset-1 border-2 border-white/20 rounded-[2rem] animate-ping opacity-20" />
               </div>
            </div>
         </motion.div>

         {/* Floating Node Spheres */}
         {visibleNotes.map((n, i) => {
           const angle = i * (Math.PI * 2 / visibleNotes.length);
           const radius = 260 + Math.sin(i) * 30; // Varied radius for organic look
           const x = radius * Math.cos(angle);
           const y = radius * Math.sin(angle);
           
           return (
             <motion.div 
               key={n.id}
               initial={{ opacity: 0, scale: 0 }}
               animate={{ 
                 opacity: 1, 
                 scale: 1,
                 y: [0, (i % 2 === 0 ? 10 : -10), 0]
               }}
               transition={{ 
                 opacity: { delay: i * 0.05 },
                 scale: { delay: i * 0.05 },
                 y: { duration: 4 + i, repeat: Infinity, ease: 'easeInOut' }
               }}
               className="absolute z-20"
               style={{ top: `calc(50% + ${y}px)`, left: `calc(50% + ${x}px)` }}
             >
               <motion.div 
                 whileHover={{ scale: 1.25, zIndex: 40 }}
                 className="group"
               >
                  <div className="relative">
                     {/* Node Glow */}
                     <div className="absolute inset-0 bg-accent rounded-xl blur-lg opacity-0 group-hover:opacity-40 transition-opacity" />
                     
                     <div className="bg-slate-800/80 backdrop-blur-md px-5 py-3 rounded-2xl border border-white/10 flex flex-col items-center gap-2 group-hover:border-accent transition-all min-w-[120px]">
                        <div className="w-1.5 h-1.5 rounded-full bg-accent animate-pulse" />
                        <span className="text-[10px] font-mono font-black text-white uppercase tracking-widest">{n.title.slice(0, 15)}</span>
                        <div className="flex gap-1 opacity-20 group-hover:opacity-100 transition-opacity translate-y-2 group-hover:translate-y-0 duration-300">
                           {Array.from({length: 4}).map((_, j) => <div key={j} className="w-1 h-1 bg-accent rounded-full" />)}
                        </div>
                     </div>
                  </div>
               </motion.div>
             </motion.div>
           );
         })}
      </div>

      <motion.div 
        initial={{ y: 20, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        className="space-y-4 z-10 pb-12"
      >
        <h2 className="text-4xl font-black text-white tracking-tighter uppercase italic drop-shadow-2xl">
           Neural_Core Hub
        </h2>
        <div className="flex items-center justify-center gap-4 text-xs font-mono font-bold text-slate-400">
           <span className="flex items-center gap-1"><div className="w-3 h-3 bg-accent rounded-sm" /> NODES_SYNCED</span>
           <span className="flex items-center gap-1 opacity-40 italic">#ENGINEERING_STUDENT_MODE_ON</span>
        </div>
      </motion.div>
    </div>
  );
}

// Mini Components
function StatCard({ icon, label, value, trend }: any) {
  return (
    <motion.div 
      whileHover={{ scale: 1.05, y: -5 }}
      className="neon-card bg-white p-6 rounded-[2.5rem] border border-border-theme shadow-card space-y-3 relative overflow-hidden group"
    >
      <div className="absolute inset-0 tech-grid opacity-5 pointer-events-none" />
      <div className="flex items-center justify-between relative z-10">
        <div className="p-3 rounded-2xl bg-accent-soft text-accent group-hover:bg-accent group-hover:text-white transition-colors">{icon}</div>
        <span className="text-[10px] font-mono font-bold text-success bg-success/10 px-2 py-1 rounded-md border border-success/20 tracking-tighter">{trend}</span>
      </div>
      <div className="relative z-10">
        <p className="text-[10px] font-mono font-bold text-text-muted uppercase tracking-widest">{label}</p>
        <p className="text-3xl font-black text-text-main tracking-tighter">{value}</p>
      </div>
    </motion.div>
  );
}

function ActivityItem({ label, time }: any) {
  return (
    <div className="flex items-center justify-between p-3 hover:bg-accent-soft rounded-xl transition-colors cursor-pointer group">
      <div className="flex items-center gap-3">
        <div className="w-2 h-2 rounded-full bg-accent" />
        <span className="text-sm text-text-main font-medium">{label}</span>
      </div>
      <span className="text-xs text-text-muted group-hover:text-text-main">{time}</span>
    </div>
  );
}

function HelpCentre() {
  return (
    <motion.div 
      initial={{ opacity: 0, scale: 0.98 }}
      animate={{ opacity: 1, scale: 1 }}
      className="max-w-4xl mx-auto space-y-10 pb-20"
    >
      <div className="text-center space-y-4 pt-10">
        <div className="w-16 h-16 bg-accent-soft rounded-2xl flex items-center justify-center mx-auto text-accent shadow-sm">
          <BookOpen size={32} />
        </div>
        <h2 className="text-3xl font-bold tracking-tight">Insight Engine Help Centre</h2>
        <p className="text-text-muted max-w-lg mx-auto">Master your personal knowledge hub with these quick guides and tips.</p>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-8">
        <HelpCard 
          title="Getting Started" 
          desc="Learn how to upload your first discoveries and let Lexi AI organize them."
          icon={<Zap className="text-amber-500" size={20} />}
        />
        <HelpCard 
          title="Revision Mode" 
          desc="Generating flashcards and quizzes from your notes to master topics."
          icon={<BrainCircuit className="text-accent" size={20} />}
        />
        <HelpCard 
          title="AI Assistant" 
          desc="How to chat with your knowledge base and link distant concepts."
          icon={<Sparkles className="text-success" size={20} />}
        />
        <HelpCard 
          title="Knowledge Graph" 
          desc="Visualizing connections between topics using the Concept Explorer."
          icon={<Network className="text-indigo-400" size={20} />}
        />
      </div>

      <div className="bg-slate-50 p-10 rounded-[2.5rem] text-center space-y-6">
        <h3 className="text-xl font-bold">Still have questions?</h3>
        <p className="text-text-muted">Our AI Assistant is available 24/7 to help you navigate your library.</p>
        <button className="bg-accent text-white px-8 py-3 rounded-xl font-bold hover:bg-opacity-90 transition-all">
          Chat with Assistant
        </button>
      </div>
    </motion.div>
  );
}

function HelpCard({ title, desc, icon }: any) {
  return (
    <div className="bg-white p-8 rounded-[2rem] border border-border-theme shadow-card hover:shadow-md transition-all cursor-pointer group">
      <div className="flex items-start gap-5">
        <div className="p-3 bg-slate-50 rounded-xl group-hover:bg-accent-soft transition-colors text-slate-400 group-hover:text-accent">
          {icon}
        </div>
        <div className="space-y-2">
          <h4 className="font-bold text-lg group-hover:text-accent transition-colors">{title}</h4>
          <p className="text-sm text-text-muted leading-relaxed">{desc}</p>
        </div>
      </div>
    </div>
  );
}

function Settings({ user, settings, updateSetting, onEditProfile, onWipeAll }: { 
  user: User, 
  settings: any, 
  updateSetting: (key: string, val: boolean) => void,
  onEditProfile: () => void,
  onWipeAll: () => void
}) {
  return (
    <motion.div 
      initial={{ opacity: 0, x: 20 }}
      animate={{ opacity: 1, x: 0 }}
      className="max-w-2xl mx-auto space-y-12"
    >
      <header className="space-y-2 pt-10">
        <h2 className="text-3xl font-bold">Settings</h2>
        <p className="text-text-muted">Manage your knowledge experience and account.</p>
      </header>

      <section className="space-y-6">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-text-muted">Account Profile</h3>
        <div className="bg-white p-8 rounded-[2rem] border border-border-theme flex items-center justify-between">
          <div className="flex items-center gap-5">
            <img src={user.photoURL || ''} className="w-16 h-16 rounded-2xl shadow-sm border border-border-theme" />
            <div>
              <p className="font-bold text-lg">{user.displayName}</p>
              <p className="text-sm text-text-muted">{user.email}</p>
            </div>
          </div>
          <button 
            onClick={onEditProfile}
            className="text-sm font-bold text-accent px-6 py-2 bg-accent-soft rounded-lg hover:bg-accent hover:text-white transition-all"
          >
            Edit Profile
          </button>
        </div>
      </section>

      <section className="space-y-6">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-text-muted">AI Configuration</h3>
        <div className="bg-white dark:bg-[#0A0F1E] rounded-[2rem] border border-border-theme overflow-hidden shadow-sm">
          <SettingItem 
            label="Auto-Tagging" 
            enabled={settings.autoTagging} 
            onChange={(val) => updateSetting('autoTagging', val)}
            desc="Automatically generate tags using Insight Engine AI."
          />
          <SettingItem 
            label="Semantic Linking" 
            enabled={settings.semanticLinking} 
            onChange={(val) => updateSetting('semanticLinking', val)}
            desc="Find distant connections between your discoveries."
          />
          <SettingItem 
            label="Public Knowledge Base" 
            enabled={settings.publicKB} 
            onChange={(val) => updateSetting('publicKB', val)}
            desc="Allow others to explore your published notes."
          />
          <SettingItem 
            label="Dark Mode" 
            enabled={settings.darkMode} 
            onChange={(val) => updateSetting('darkMode', val)}
            desc="Switch to a dark geometric theme."
          />
          <SettingItem 
            label="Neural Notifications" 
            enabled={settings.notifications} 
            onChange={(val) => updateSetting('notifications', val)}
            desc="Enable toast and system alerts for new insights and goals."
          />
        </div>
      </section>

      <section className="space-y-6 pb-20">
        <h3 className="text-[11px] font-bold uppercase tracking-widest text-text-muted">Danger Zone</h3>
        <div className="bg-red-50 dark:bg-red-950/20 p-6 rounded-[2rem] border border-red-100 dark:border-red-900/30 flex items-center justify-between">
          <div>
            <p className="font-bold text-red-900 dark:text-red-400">Erase All Discoveries</p>
            <p className="text-xs text-red-700 dark:text-red-500/70">Warning: This action is irreversible.</p>
          </div>
          <button 
            onClick={onWipeAll}
            className="px-6 py-2 bg-white dark:bg-red-900/20 border border-red-200 dark:border-red-900/40 text-red-600 rounded-lg text-sm font-bold hover:bg-red-600 hover:text-white transition-all shadow-sm"
          >
            Wipe Base
          </button>
        </div>
      </section>
    </motion.div>
  );
}

function SettingItem({ label, enabled, onChange, desc }: { label: string, enabled: boolean, onChange: (val: boolean) => void, desc?: string }) {
  return (
    <div className="flex items-center justify-between p-6 border-b border-slate-50 dark:border-slate-800 last:border-0 hover:bg-slate-50/50 transition-colors">
      <div className="space-y-1">
        <span className="font-semibold text-sm text-text-main">{label}</span>
        {desc && <p className="text-[11px] text-text-muted">{desc}</p>}
      </div>
      <button 
        onClick={() => onChange(!enabled)}
        className={`w-12 h-6 min-w-[48px] rounded-full transition-colors relative ${enabled ? 'bg-accent' : 'bg-slate-200 dark:bg-slate-700'}`}
      >
        <div className={`absolute top-1 w-4 h-4 bg-white rounded-full transition-all ${enabled ? 'left-7' : 'left-1'}`} />
      </button>
    </div>
  );
}

function EditProfileModal({ isOpen, onClose, user }: { isOpen: boolean, onClose: () => void, user: User | null }) {
  const [name, setName] = useState(user?.displayName || '');
  const [loading, setLoading] = useState(false);

  if (!isOpen || !user) return null;

  const handleSave = async () => {
    setLoading(true);
    try {
      await updateProfile(user, { displayName: name });
      onClose();
    } catch (e) {
      console.error(e);
      alert("Failed to update profile");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
      <motion.div 
        initial={{ opacity: 0 }} 
        animate={{ opacity: 1 }} 
        className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm" 
        onClick={onClose} 
      />
      <motion.div 
        initial={{ opacity: 0, scale: 0.9, y: 20 }}
        animate={{ opacity: 1, scale: 1, y: 0 }}
        className="relative bg-white dark:bg-slate-900 p-8 rounded-[2.5rem] border border-border-theme shadow-2xl w-full max-w-md space-y-6"
      >
        <div className="flex justify-between items-center">
          <h3 className="text-xl font-bold">Edit Profile</h3>
          <button onClick={onClose} className="p-2 hover:bg-slate-100 dark:hover:bg-slate-800 rounded-xl transition-colors">
            <X size={20} />
          </button>
        </div>

        <div className="space-y-4">
          <div className="space-y-1.5">
            <label className="text-xs font-bold text-text-muted uppercase tracking-wider px-1">Display Name</label>
            <input 
              type="text" 
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full bg-slate-50 dark:bg-slate-800 border border-border-theme rounded-2xl px-4 py-3 text-sm outline-none focus:ring-2 focus:ring-accent-soft transition-all"
              placeholder="Your name"
            />
          </div>
          <div className="space-y-1.5 opacity-50 cursor-not-allowed">
            <label className="text-xs font-bold text-text-muted uppercase tracking-wider px-1">Email (Immutable)</label>
            <input 
              type="email" 
              value={user.email || ''}
              readOnly
              className="w-full bg-slate-100 dark:bg-slate-900 border border-border-theme rounded-2xl px-4 py-3 text-sm outline-none cursor-not-allowed"
            />
          </div>
        </div>

        <div className="pt-2 flex gap-3">
          <button 
            onClick={onClose} 
            className="flex-1 py-3 text-sm font-bold text-text-muted hover:text-text-main transition-colors"
          >
            Cancel
          </button>
          <button 
            onClick={handleSave}
            disabled={loading || !name.trim()}
            className="flex-1 py-3 bg-accent text-white rounded-2xl font-bold transition-all shadow-lg shadow-accent/20 active:scale-95 disabled:opacity-50"
          >
            {loading ? 'Saving...' : 'Save Changes'}
          </button>
        </div>
      </motion.div>
    </div>
  );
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

function NoteCard({ note, onDelete, onSelect, searchQuery = '' }: any) {
  const { id, title, suggestedTopic: category, tags, summary, type, complexity, mediaUrl } = note;
  const [isHovered, setIsHovered] = React.useState(false);
  
  const getIcon = () => {
    if (type === 'video') return <Video size={14} className="text-accent" />;
    if (type === 'link') return <Youtube size={14} className="text-accent" />;
    if (type === 'image') return <ImageIcon size={14} className="text-accent" />;
    return <FileText size={14} className="text-accent" />;
  };

  return (
    <motion.div 
      whileHover={{ scale: 1.02, rotateX: 2, rotateY: -2 }}
      onMouseEnter={() => setIsHovered(true)}
      onMouseLeave={() => setIsHovered(false)}
      onClick={() => onSelect(note)}
      className="perspective-1000 cursor-pointer h-full"
    >
      <div className="neon-card bg-white p-5 rounded-[2rem] border border-border-theme shadow-card hover:shadow-xl transition-all relative group h-full preserve-3d">
        <div className="absolute top-4 right-4 flex gap-2 z-10">
          {complexity && (
            <span className={`px-2 py-0.5 rounded text-[7px] font-bold uppercase tracking-widest ${
              complexity === 'Advanced' ? 'bg-red-500/10 text-red-500 border border-red-500/20' :
              complexity === 'Intermediate' ? 'bg-amber-500/10 text-amber-500 border border-amber-500/20' :
              'bg-success/10 text-success border border-success/20'
            }`}>
              {complexity}
            </span>
          )}
          {onDelete && (
            <button 
              onClick={(e) => {
                e.stopPropagation();
                e.preventDefault();
                onDelete(id, e);
              }}
              className="p-2 text-text-muted/40 hover:text-red-500 transition-all rounded-xl hover:bg-red-50 dark:hover:bg-red-950/30 hover:shadow-md hover:scale-110 active:scale-90 z-20"
              title="Delete Discovery"
            >
              <Trash2 size={16} />
            </button>
          )}
        </div>

        <div className="space-y-4">
          <div className="doc-meta flex justify-between items-center text-[10px]">
            <div className="flex items-center gap-2">
              <span className="tag px-2 py-1 bg-accent/10 rounded-md font-mono font-bold uppercase tracking-widest text-accent border border-accent/20">
                <HighlightText text={category} highlight={searchQuery} />
              </span>
              <div className="p-1 bg-accent-soft rounded-md">{getIcon()}</div>
            </div>
            <span className="doc-type opacity-60 font-mono text-text-muted">_v0.1</span>
          </div>
          
          <div className="space-y-2">
            <h4 className="doc-title font-bold text-text-main text-[16px] leading-tight group-hover:text-accent font-mono uppercase tracking-tight transition-colors">
              <HighlightText text={title} highlight={searchQuery} />
            </h4>
            
            {mediaUrl && (type === 'video' || type === 'link' || type === 'image') && (
              <div className={`relative overflow-hidden rounded-2xl bg-slate-50 dark:bg-slate-900/40 transition-all duration-500 border-0 ${isHovered ? 'max-h-48 my-4 border border-border-theme' : 'max-h-0'}`}>
                <div className={`p-0.5 transition-all origin-top ${isHovered ? 'scale-100' : 'scale-95'}`}>
                  {isHovered && (
                    type === 'image' ? (
                      <img 
                        src={mediaUrl} 
                        alt={title} 
                        referrerPolicy="no-referrer"
                        className="w-full aspect-video object-cover rounded-xl shadow-sm"
                      />
                    ) : (
                      <MediaPreview url={mediaUrl} type={type} />
                    )
                  )}
                </div>
              </div>
            )}

            <div className="doc-summary text-[11px] text-text-muted line-clamp-2 leading-relaxed font-medium">
              <HighlightText text={summary || 'No semantic summary generated.'} highlight={searchQuery} />
            </div>
          </div>

          <div className="pt-2 flex items-center justify-between border-t border-border-theme">
            <div className="flex flex-wrap gap-1 max-w-[70%]">
              {tags.slice(0, 3).map((t: string, i: number) => (
                <div key={i} className="px-2 py-0.5 rounded bg-accent/5 border border-accent/10 text-[8px] font-mono font-bold text-accent uppercase">
                  <HighlightText text={t} highlight={searchQuery} />
                </div>
              ))}
            </div>
            <div className="flex items-center gap-1 text-accent">
               <span className="text-[10px] font-mono font-bold opacity-0 group-hover:opacity-100 transition-opacity">EXECUTE</span>
               <ChevronRight size={14} className="transition-all transform translate-x-[-4px] group-hover:translate-x-0" />
            </div>
          </div>
        </div>
      </div>
    </motion.div>
  );
}

function HighlightText({ text, highlight }: { text: string; highlight: string }) {
  if (!highlight || !highlight.trim()) {
    return <>{text}</>;
  }
  const escapedHighlight = highlight.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  const regex = new RegExp(`(${escapedHighlight})`, 'gi');
  const parts = text.split(regex);

  return (
    <>
      {parts.map((part, i) => (
        regex.test(part) ? (
          <mark key={i} className="bg-amber-300 dark:bg-amber-500/40 text-black dark:text-white rounded-sm px-0.5 font-bold">
            {part}
          </mark>
        ) : (
          <span key={i}>{part}</span>
        )
      ))}
    </>
  );
}
