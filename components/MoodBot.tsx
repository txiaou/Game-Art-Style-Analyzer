import React, { useState, useEffect, useCallback, useRef } from 'react';

interface Mood {
  face: string;
  color: string;
}

const MOODS: Mood[] = [
  { face: '( ^▽^ )', color: 'text-green-400' },
  { face: '( ˘ω˘ )', color: 'text-blue-400' },
  { face: '(๑•̀ㅂ•́)و', color: 'text-yellow-400' },
  { face: '( ͡° ͜ʖ ͡°)', color: 'text-purple-400' },
  { face: 'Σ(⊙▽⊙")', color: 'text-red-400' },
  { face: ' (◕‿◕) ', color: 'text-pink-400' },
  { face: 'ᕦ(ò_ó)ᕤ', color: 'text-orange-400' },
  { face: ' (╯°□°）╯', color: 'text-red-500' },
];

const DIALOGUES = [
  "主人，你这审美，策划看了都要磕头。",
  "像素级完美！你就是未来的主美。",
  "画累了吗？喝口水，我在这儿帮你盯着显存。",
  "这图要是发到ArtStation，服务器得炸。",
  "别改了别改了，第一版就是最好的！",
  "五彩斑斓的黑？没问题，我懂你。",
  "正在为您注入艺术灵魂... 100% 完成！",
  "辛苦了，您的右手还好吗？",
  "这线条，比我的人生规划还清晰。",
  "主人加油，做完这版我们就去发布世界！",
  "甲方要求再改改？别理他，你是艺术家。",
  "我在你的代码里发现了一颗星星，它在发光。"
];

export const MoodBot: React.FC = () => {
  const [mood, setMood] = useState(MOODS[0]);
  const [dialogue, setDialogue] = useState(DIALOGUES[0]);
  const [isVisible, setIsVisible] = useState(true);
  const [isAnimating, setIsAnimating] = useState(false);
  
  // Positioning and Dragging State
  const [position, setPosition] = useState({ x: 40, y: window.innerHeight - 150 });
  const [isDragging, setIsDragging] = useState(false);
  const dragStartPos = useRef({ x: 0, y: 0 });
  const initialPos = useRef({ x: 0, y: 0 });
  const hasMoved = useRef(false);

  const refreshBot = useCallback(() => {
    setIsAnimating(true);
    setTimeout(() => {
      setMood(MOODS[Math.floor(Math.random() * MOODS.length)]);
      setDialogue(DIALOGUES[Math.floor(Math.random() * DIALOGUES.length)]);
      setIsAnimating(false);
    }, 300);
  }, []);

  // Periodic refresh
  useEffect(() => {
    const interval = setInterval(() => {
      if (!isDragging) refreshBot();
    }, 15000);
    return () => clearInterval(interval);
  }, [refreshBot, isDragging]);

  // Drag Event Handlers
  const handleMouseDown = (e: React.MouseEvent) => {
    setIsDragging(true);
    hasMoved.current = false;
    dragStartPos.current = { x: e.clientX, y: e.clientY };
    initialPos.current = { x: position.x, y: position.y };
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const dx = e.clientX - dragStartPos.current.x;
        const dy = e.clientY - dragStartPos.current.y;
        
        if (Math.abs(dx) > 5 || Math.abs(dy) > 5) {
          hasMoved.current = true;
        }

        const newX = Math.max(10, Math.min(window.innerWidth - 100, initialPos.current.x + dx));
        const newY = Math.max(10, Math.min(window.innerHeight - 100, initialPos.current.y + dy));
        
        setPosition({ x: newX, y: newY });
      }
    };

    const handleMouseUp = () => {
      setIsDragging(false);
    };

    if (isDragging) {
      window.addEventListener('mousemove', handleMouseMove);
      window.addEventListener('mouseup', handleMouseUp);
    }
    return () => {
      window.removeEventListener('mousemove', handleMouseMove);
      window.removeEventListener('mouseup', handleMouseUp);
    };
  }, [isDragging]);

  const handleClick = (e: React.MouseEvent) => {
    // Only refresh if it wasn't a significant drag
    if (!hasMoved.current) {
      refreshBot();
    }
  };

  if (!isVisible) return null;

  return (
    <div 
      onMouseDown={handleMouseDown}
      onClick={handleClick}
      style={{ 
        left: `${position.x}px`, 
        top: `${position.y}px`,
        transition: isDragging ? 'none' : 'all 0.2s ease-out'
      }}
      className={`fixed z-[120] select-none cursor-grab active:cursor-grabbing group`}
    >
      <div className={`
        relative flex flex-col items-center gap-2
        ${isAnimating ? 'scale-90 opacity-0' : 'scale-100 opacity-100'}
        ${isDragging ? 'scale-110' : 'hover:translate-y-[-5px]'}
        transition-all duration-300
      `}>
        {/* Dialogue Bubble */}
        <div className="bg-gray-900/90 border border-gray-800 backdrop-blur-md px-4 py-2 rounded-2xl rounded-bl-none shadow-xl max-w-[200px] pointer-events-none">
          <p className="text-[11px] text-gray-300 leading-relaxed font-medium">
            {dialogue}
          </p>
        </div>

        {/* Bot Character */}
        <div className="flex flex-col items-center">
          <div className={`
            bg-black border-2 border-gray-800 rounded-lg px-3 py-1.5 shadow-lg
            ${isDragging ? 'border-blue-500 shadow-blue-500/20' : 'group-hover:border-blue-500/50'}
            transition-colors duration-300 relative overflow-hidden
          `}>
            {/* Screen Glow Effect */}
            <div className={`absolute inset-0 opacity-10 bg-gradient-to-br from-white to-transparent pointer-events-none`}></div>
            
            <span className={`font-mono text-sm font-bold ${mood.color} drop-shadow-[0_0_8px_rgba(255,255,255,0.3)]`}>
              {mood.face}
            </span>
          </div>
          <div className="flex gap-4 mt-1 opacity-20">
             <div className="w-1 h-3 bg-gray-500 rounded-full animate-bounce" style={{animationDelay: '0s'}}></div>
             <div className="w-1 h-3 bg-gray-500 rounded-full animate-bounce" style={{animationDelay: '0.2s'}}></div>
          </div>
        </div>

        {/* Close Button */}
        <button 
          onMouseDown={(e) => e.stopPropagation()}
          onClick={(e) => { e.stopPropagation(); setIsVisible(false); }}
          className="absolute -top-2 -right-2 bg-gray-800 text-gray-500 hover:text-white rounded-full p-0.5 opacity-0 group-hover:opacity-100 transition-opacity shadow-lg border border-gray-700"
        >
          <svg xmlns="http://www.w3.org/2000/svg" className="h-3 w-3" fill="none" viewBox="0 0 24 24" stroke="currentColor">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
          </svg>
        </button>
      </div>

      {/* Subtle interaction shadow */}
      <div className={`absolute -bottom-1 left-1/2 -translate-x-1/2 w-8 h-1 bg-black/40 blur-md rounded-full transition-opacity ${isDragging ? 'opacity-0' : 'opacity-100'}`}></div>
    </div>
  );
};
