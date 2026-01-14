import React, { useState, useRef, useEffect } from 'react';
import { translateToGameTerms, TranslationResult } from '../services/geminiService';
import { CopyIcon } from './CopyIcon';

export const FloatingTranslator: React.FC = () => {
  const [position, setPosition] = useState({ x: window.innerWidth - 340, y: window.innerHeight - 450 });
  const [isDragging, setIsDragging] = useState(false);
  const [dragOffset, setDragOffset] = useState({ x: 0, y: 0 });
  const [isMinimized, setIsMinimized] = useState(false);
  
  const [query, setQuery] = useState('');
  const [result, setResult] = useState<TranslationResult | null>(null);
  const [loading, setLoading] = useState(false);
  const [copied, setCopied] = useState(false);

  const panelRef = useRef<HTMLDivElement>(null);

  // Handle Dragging Logic
  const handleMouseDown = (e: React.MouseEvent) => {
    if (panelRef.current) {
      setIsDragging(true);
      setDragOffset({
        x: e.clientX - position.x,
        y: e.clientY - position.y
      });
    }
  };

  useEffect(() => {
    const handleMouseMove = (e: MouseEvent) => {
      if (isDragging) {
        const newX = Math.max(10, Math.min(window.innerWidth - 330, e.clientX - dragOffset.x));
        const newY = Math.max(10, Math.min(window.innerHeight - (isMinimized ? 60 : 400), e.clientY - dragOffset.y));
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
  }, [isDragging, dragOffset, isMinimized]);

  const handleTranslate = async () => {
    if (!query.trim()) return;
    setLoading(true);
    try {
      const res = await translateToGameTerms(query);
      setResult(res);
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const copyToClipboard = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div 
      ref={panelRef}
      style={{ left: `${position.x}px`, top: `${position.y}px` }}
      className={`fixed z-[100] w-80 bg-gray-950 border border-gray-800 rounded-xl shadow-2xl overflow-hidden backdrop-blur-md bg-opacity-95 select-none transition-shadow ${isDragging ? 'shadow-blue-900/40 ring-1 ring-blue-500/50' : ''}`}
    >
      {/* Header / Drag Handle */}
      <div 
        onMouseDown={handleMouseDown}
        className="bg-gray-900 px-4 py-2 flex items-center justify-between cursor-move active:cursor-grabbing border-b border-gray-800"
      >
        <div className="flex items-center gap-2">
          <div className="grid grid-cols-2 gap-0.5 opacity-30">
            {[...Array(4)].map((_, i) => <div key={i} className="w-1 h-1 bg-white rounded-full"></div>)}
          </div>
          <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">Game Lexicon</span>
        </div>
        <button 
          onClick={() => setIsMinimized(!isMinimized)}
          className="text-gray-500 hover:text-white transition-colors"
        >
          {isMinimized ? (
             <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 8V4m0 0h4M4 4l5 5m11-1V4m0 0h-4m4 0l-5 5M4 16v4m0 0h4m-4 0l5-5m11 5l-5-5m5 5v-4m0 4h-4" /></svg>
          ) : (
            <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor"><path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M18 12H6" /></svg>
          )}
        </button>
      </div>

      {/* Content Area */}
      {!isMinimized && (
        <div className="p-4 space-y-4">
          <div className="relative">
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              onKeyDown={(e) => e.key === 'Enter' && handleTranslate()}
              placeholder="Translate Chinese term..."
              className="w-full bg-black border border-gray-800 rounded-lg py-2.5 px-3 text-sm text-gray-200 focus:outline-none focus:border-blue-600 transition-colors placeholder:text-gray-700"
            />
            <button 
              onClick={handleTranslate}
              disabled={loading || !query.trim()}
              className="absolute right-2 top-2 text-blue-500 hover:text-blue-400 disabled:opacity-30"
            >
              {loading ? <div className="h-5 w-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" /> : (
                <svg xmlns="http://www.w3.org/2000/svg" className="h-6 w-6" viewBox="0 0 20 20" fill="currentColor">
                  <path fillRule="evenodd" d="M10.293 3.293a1 1 0 011.414 0l6 6a1 1 0 010 1.414l-6 6a1 1 0 01-1.414-1.414L14.586 11H3a1 1 0 110-2h11.586l-4.293-4.293a1 1 0 010-1.414z" clipRule="evenodd" />
                </svg>
              )}
            </button>
          </div>

          {result ? (
            <div className="bg-gray-900 border border-gray-800 rounded-lg p-3 space-y-3 animate-in fade-in zoom-in-95 duration-200">
              <div className="flex justify-between items-start">
                <div>
                  <p className="text-[9px] text-gray-600 font-bold uppercase tracking-widest mb-1">Standard Term</p>
                  <p className="text-white font-mono text-base font-bold bg-blue-900/20 px-2 py-1 rounded inline-block">{result.term}</p>
                </div>
                <button onClick={() => copyToClipboard(result.term)} className="text-gray-600 hover:text-blue-400 p-1">
                  {copied ? <span className="text-[10px] text-green-500">✓</span> : <CopyIcon className="h-4 w-4" />}
                </button>
              </div>
              
              {result.synonyms.length > 0 && (
                <div className="border-t border-gray-800 pt-3">
                  <p className="text-[9px] text-gray-600 font-bold uppercase tracking-widest mb-2">Variations</p>
                  <div className="flex flex-wrap gap-2">
                    {result.synonyms.map((s, i) => (
                      <span 
                        key={i} 
                        onClick={() => copyToClipboard(s)}
                        className="bg-black border border-gray-800 text-blue-400 text-[10px] font-mono px-2 py-1 rounded cursor-pointer hover:border-blue-500 hover:text-white transition-all active:scale-95"
                      >
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              )}
            </div>
          ) : (
            <div className="py-8 flex flex-col items-center justify-center opacity-20">
               <svg xmlns="http://www.w3.org/2000/svg" className="h-10 w-10 mb-2" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1} d="M3 5h12M9 3v2m1.048 9.5A18.022 18.022 0 016.412 9m6.088 0h7M11 21l5-10 5 10M12.751 5C11.783 10.77 8.07 15.61 3 18.129" />
              </svg>
              <p className="text-[10px] uppercase font-bold tracking-widest">Ready to Localize</p>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
