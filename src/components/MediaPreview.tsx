import React from 'react';
import { ExternalLink, Play, Video as VideoIcon } from 'lucide-react';

interface MediaPreviewProps {
  url: string;
  type: 'video' | 'link' | string;
}

export default function MediaPreview({ url, type }: MediaPreviewProps) {
  if (!url) return null;

  // YouTube logic
  const getYouTubeId = (url: string) => {
    const regExp = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|\&v=)([^#\&\?]*).*/;
    const match = String(url).match(regExp);
    return (match && match[2].length === 11) ? match[2] : null;
  };

  const youtubeId = getYouTubeId(url);

  if (type === 'video') {
    if (youtubeId) {
      return (
        <div className="aspect-video w-full rounded-2xl overflow-hidden border border-border-theme shadow-lg group relative">
          <iframe
            width="100%"
            height="100%"
            src={`https://www.youtube.com/embed/${youtubeId}`}
            title="YouTube video player"
            frameBorder="0"
            allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
            allowFullScreen
            className="w-full h-full"
          ></iframe>
        </div>
      );
    }

    // Generic video or simulated storage
    const isDirectVideo = url.match(/\.(mp4|webm|ogg)$/i) || url.startsWith('blob:') || url.includes('simulated-storage');
    
    if (isDirectVideo) {
      return (
        <div className="aspect-video w-full rounded-2xl overflow-hidden border border-border-theme bg-black shadow-lg">
          <video controls className="w-full h-full">
            <source src={url} type="video/mp4" />
            Your browser does not support the video tag.
          </video>
        </div>
      );
    }

    // Fallback for link that claim to be video but didn't match
    return (
       <div className="p-6 bg-slate-900 border border-slate-800 rounded-2xl flex flex-col items-center justify-center text-center gap-4">
          <div className="w-12 h-12 bg-white/5 rounded-full flex items-center justify-center animate-pulse">
             <VideoIcon size={24} className="text-accent" />
          </div>
          <div className="space-y-1">
             <p className="text-xs font-bold text-white uppercase tracking-widest">Video Stream Detected</p>
             <p className="text-[10px] text-slate-400 font-mono italic">Protocol: {url.length > 30 ? url.slice(0, 30) + '...' : url}</p>
          </div>
          <a 
            href={url} 
            target="_blank" 
            rel="noopener noreferrer"
            className="px-4 py-2 bg-accent text-white text-[10px] font-bold rounded-lg uppercase tracking-widest hover:opacity-90 transition-all flex items-center gap-2"
          >
             <ExternalLink size={12} /> Open Stream
          </a>
       </div>
    );
  }

  if (type === 'link') {
    return (
      <a 
        href={url.startsWith('http') ? url : `https://${url}`} 
        target="_blank" 
        rel="noopener noreferrer"
        className="block p-6 bg-accent-soft border border-accent/20 rounded-2xl hover:border-accent transition-all group relative overflow-hidden"
      >
        <div className="absolute top-0 left-0 w-1 h-full bg-accent opacity-50" />
        <div className="flex items-center justify-between mb-4">
           <div className="flex items-center gap-3">
              <div className="w-10 h-10 bg-white dark:bg-slate-800 rounded-xl flex items-center justify-center shadow-sm border border-border-theme">
                 <ExternalLink size={20} className="text-accent" />
              </div>
              <div>
                 <p className="text-xs font-bold text-text-main">External_Knowledge_Node</p>
                 <p className="text-[10px] text-accent font-mono uppercase tracking-widest">Type: Remote_Reference</p>
              </div>
           </div>
           <div className="p-2 rounded-lg bg-accent text-white opacity-0 group-hover:opacity-100 transition-opacity">
              <Play size={12} />
           </div>
        </div>
        
        <div className="py-2">
           <p className="text-[10px] font-mono text-text-muted truncate mb-1">TARGET_URL:</p>
           <p className="text-xs font-bold text-text-main truncate max-w-full italic underline decoration-accent/30 underline-offset-4">{url}</p>
        </div>

        <div className="mt-4 pt-4 border-t border-border-theme/50 flex items-center justify-between">
            <div className="flex items-center gap-2">
               <div className="w-1.5 h-1.5 rounded-full bg-success animate-pulse" />
               <span className="text-[10px] font-mono text-text-muted uppercase">Ready_For_Extraction</span>
            </div>
            <span className="text-[10px] font-mono font-bold text-accent uppercase flex items-center gap-1">
               Visit Node <ExternalLink size={10} />
            </span>
        </div>
      </a>
    );
  }

  return null;
}
