import React, { useState, useCallback, ChangeEvent, useEffect } from 'react';
import { analyzeImageStyle, ImageAnalysisResult, refinePromptWithInput, refineDescriptionWithInput, generateAssetUpgrades, AssetUpgrade, fixImageSketch, translateContent } from './services/geminiService';
import { Spinner } from './components/Spinner';
import { UploadIcon } from './components/UploadIcon';
import { CopyIcon } from './components/CopyIcon';
import { FloatingTranslator } from './components/FloatingTranslator';

interface HistoryItem {
  id: string;
  preview: string;
  base64: string;
  mimeType: string;
  analysis: ImageAnalysisResult;
  upgrades: AssetUpgrade[] | null;
}

const App: React.FC = () => {
  const [imagePreview, setImagePreview] = useState<string | null>(null);
  const [base64Image, setBase64Image] = useState<string | null>(null);
  const [mimeType, setMimeType] = useState<string | null>(null);
  const [analysisResult, setAnalysisResult] = useState<ImageAnalysisResult | null>(null);
  const [assetUpgrades, setAssetUpgrades] = useState<AssetUpgrade[] | null>(null);
  const [history, setHistory] = useState<HistoryItem[]>([]);
  
  // Translation states
  const [activeTranslation, setActiveTranslation] = useState<{ key: string; text: string } | null>(null);
  const [isTranslating, setIsTranslating] = useState<{ [key: string]: boolean }>({});

  const [isLoading, setIsLoading] = useState<boolean>(false);
  const [isUpgrading, setIsUpgrading] = useState<boolean>(false);
  const [isRefiningImage, setIsRefiningImage] = useState<boolean>(false);
  const [error, setError] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);
  
  const [refinementText, setRefinementText] = useState<string>('');
  const [isRefining, setIsRefining] = useState<boolean>(false);

  const [refinementDescText, setRefinementDescText] = useState<string>('');
  const [isRefiningDesc, setIsRefiningDesc] = useState<boolean>(false);

  const handleFileProcessing = useCallback(async (file: File) => {
    if (!file || !file.type.startsWith('image/')) {
        setError('Pasted content is not a valid image file.');
        return;
    }
    
    setIsLoading(true);
    setError(null);
    setAnalysisResult(null);
    setAssetUpgrades(null);
    setActiveTranslation(null);
    setRefinementText('');
    setRefinementDescText('');
    setMimeType(file.type);
    
    const previewUrl = URL.createObjectURL(file);
    setImagePreview(previewUrl);

    try {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onloadend = async () => {
        try {
          const b64 = (reader.result as string).split(',')[1];
          setBase64Image(b64);
          const result = await analyzeImageStyle(b64, file.type);
          setAnalysisResult(result);
          
          // Add to History
          const newItem: HistoryItem = {
            id: Date.now().toString(),
            preview: previewUrl,
            base64: b64,
            mimeType: file.type,
            analysis: result,
            upgrades: null
          };
          setHistory(prev => [newItem, ...prev.slice(0, 9)]);
        } catch (err) {
          setError(err instanceof Error ? err.message : 'Failed to analyze image.');
        } finally {
          setIsLoading(false);
        }
      };
    } catch (err) {
      setError('An unexpected error occurred.');
      setIsLoading(false);
    }
  }, []);

  const restoreHistory = (item: HistoryItem) => {
    setImagePreview(item.preview);
    setBase64Image(item.base64);
    setMimeType(item.mimeType);
    setAnalysisResult(item.analysis);
    setAssetUpgrades(item.upgrades);
    setActiveTranslation(null);
    setError(null);
  };

  const handleImageChange = useCallback((event: ChangeEvent<HTMLInputElement>) => {
    const file = event.target.files?.[0];
    if (file) handleFileProcessing(file);
  }, [handleFileProcessing]);

  useEffect(() => {
    const handleGlobalPaste = (event: ClipboardEvent) => {
      if (imagePreview) return;
      const items = event.clipboardData?.items;
      if (!items) return;
      for (let i = 0; i < items.length; i++) {
        if (items[i].type.indexOf('image') !== -1) {
          const file = items[i].getAsFile();
          if (file) {
            event.preventDefault();
            handleFileProcessing(file);
            break;
          }
        }
      }
    };
    window.addEventListener('paste', handleGlobalPaste);
    return () => window.removeEventListener('paste', handleGlobalPaste);
  }, [handleFileProcessing, imagePreview]);

  const handleInputPaste = (event: React.ClipboardEvent<HTMLInputElement>) => {
    const items = event.clipboardData?.items;
    if (!items) return;
    for (let i = 0; i < items.length; i++) {
      if (items[i].type.indexOf('image') !== -1) {
        const file = items[i].getAsFile();
        if (file) {
          event.preventDefault();
          handleFileProcessing(file);
          break;
        }
      }
    }
  };
  
  const resetState = () => {
    setImagePreview(null);
    setBase64Image(null);
    setAnalysisResult(null);
    setAssetUpgrades(null);
    setActiveTranslation(null);
    setError(null);
    setIsLoading(false);
    setRefinementText('');
    setRefinementDescText('');
  };

  const handleCopy = (text: string, key: string) => {
    navigator.clipboard.writeText(text);
    setCopiedKey(key);
    setTimeout(() => setCopiedKey(null), 2000);
  };

  const requestTranslation = async (text: string, key: string) => {
    if (activeTranslation?.key === key) {
      setActiveTranslation(null);
      return;
    }

    setIsTranslating(prev => ({ ...prev, [key]: true }));
    try {
      const translated = await translateContent(text);
      setActiveTranslation({ key, text: translated });
    } catch (err) {
      alert("Translation failed.");
    } finally {
      setIsTranslating(prev => ({ ...prev, [key]: false }));
    }
  };

  const handleRefinePrompt = async () => {
    if (!refinementText.trim() || !analysisResult) return;
    setIsRefining(true);
    try {
        const updatedPrompt = await refinePromptWithInput(analysisResult.compositionPrompt, refinementText);
        setAnalysisResult({ ...analysisResult, compositionPrompt: updatedPrompt });
        setRefinementText('');
        if (activeTranslation?.key === 'comp') setActiveTranslation(null);
    } catch (err) {
        alert("Failed to update prompt.");
    } finally {
        setIsRefining(false);
    }
  };

  const handleRefineDescription = async () => {
    if (!refinementDescText.trim() || !analysisResult) return;
    setIsRefiningDesc(true);
    try {
        const updatedDesc = await refineDescriptionWithInput(analysisResult.objectDescription, refinementDescText);
        setAnalysisResult({ ...analysisResult, objectDescription: updatedDesc });
        setRefinementDescText('');
        if (activeTranslation?.key === 'desc') setActiveTranslation(null);
    } catch (err) {
        alert("Failed to update description.");
    } finally {
        setIsRefiningDesc(false);
    }
  };

  const handleGenerateUpgrades = async () => {
    if (!base64Image || !mimeType || !analysisResult) return;
    setIsUpgrading(true);
    try {
        const upgrades = await generateAssetUpgrades(base64Image, mimeType, analysisResult.objectDescription);
        setAssetUpgrades(upgrades);
        // Update history item with upgrades
        setHistory(prev => prev.map(item => 
          item.base64 === base64Image ? { ...item, upgrades } : item
        ));
    } catch (err) {
        alert("Failed to generate upgrades.");
    } finally {
        setIsUpgrading(false);
    }
  };

  const handleFixSketch = async () => {
    if (!base64Image || !mimeType || !analysisResult) return;
    setIsRefiningImage(true);
    try {
      const fixedImageUrl = await fixImageSketch(base64Image, mimeType, analysisResult.objectDescription);
      setImagePreview(fixedImageUrl);
      const newB64 = fixedImageUrl.split(',')[1];
      setBase64Image(newB64);
      const newAnalysis = await analyzeImageStyle(newB64, 'image/png');
      setAnalysisResult(newAnalysis);
      setActiveTranslation(null);
      
      // Add new refinement to history
      const newItem: HistoryItem = {
        id: Date.now().toString(),
        preview: fixedImageUrl,
        base64: newB64,
        mimeType: 'image/png',
        analysis: newAnalysis,
        upgrades: null
      };
      setHistory(prev => [newItem, ...prev.slice(0, 9)]);
    } catch (err) {
      alert("Failed to refine sketch.");
    } finally {
      setIsRefiningImage(false);
    }
  };

  return (
    <div className="min-h-screen bg-black text-gray-300 flex p-0 font-sans overflow-hidden">
      {/* History Sidebar */}
      <aside className="w-16 sm:w-20 border-r border-gray-900 flex flex-col items-center py-6 gap-4 bg-gray-950/50 backdrop-blur-xl shrink-0">
        <div className="text-[10px] font-black text-gray-600 uppercase tracking-widest mb-2 [writing-mode:vertical-lr] rotate-180">History</div>
        {history.map((item) => (
          <button
            key={item.id}
            onClick={() => restoreHistory(item)}
            className={`w-12 h-12 sm:w-14 sm:h-14 rounded-xl overflow-hidden border-2 transition-all hover:scale-105 active:scale-95 group relative ${base64Image === item.base64 ? 'border-blue-500 shadow-[0_0_15px_rgba(59,130,246,0.5)]' : 'border-gray-800 hover:border-gray-600'}`}
          >
            <img src={item.preview} className="w-full h-full object-cover" alt="History thumbnail" />
            <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
              <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15" />
              </svg>
            </div>
          </button>
        ))}
        {history.length > 0 && (
          <button 
            onClick={() => setHistory([])}
            className="mt-auto p-2 text-gray-700 hover:text-red-500 transition-colors"
            title="Clear History"
          >
            <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
            </svg>
          </button>
        )}
      </aside>

      {/* Main Content Area */}
      <div className="flex-grow overflow-y-auto">
        <div className="max-w-[1400px] mx-auto p-4 sm:p-6 lg:p-8">
          <main className="bg-transparent rounded-lg p-4 sm:p-8 border border-gray-800">
            {!imagePreview ? (
              <div className="flex flex-col items-center justify-center max-w-4xl mx-auto py-20">
                <label htmlFor="file-upload" className="w-full cursor-pointer group">
                  <div className="flex flex-col items-center justify-center border-2 border-dashed border-gray-700 rounded-lg p-12 text-center group-hover:border-gray-500 transition-colors">
                    <UploadIcon className="w-12 h-12 text-gray-600 group-hover:text-gray-400 transition-colors mb-4" />
                    <p className="text-lg font-medium text-gray-400">Click to upload or paste image</p>
                    <p className="text-sm text-gray-600 mt-1 uppercase tracking-tighter">PNG, JPG, or WEBP</p>
                  </div>
                </label>
                <input id="file-upload" type="file" className="hidden" accept="image/*" onChange={handleImageChange} />
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-8 items-start">
                
                {/* Column 1: Image Preview */}
                <div className="relative group lg:sticky lg:top-8">
                  <div className="relative overflow-hidden rounded-lg shadow-2xl border border-gray-800">
                    <img src={imagePreview} alt="Uploaded art" className={`w-full h-auto object-cover transition-opacity duration-500 ${isRefiningImage ? 'opacity-40' : 'opacity-100'}`} />
                    {isRefiningImage && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/20 backdrop-blur-sm">
                        <Spinner />
                        <p className="mt-2 text-xs font-mono text-white bg-black/50 px-2 py-1 rounded">Refining Sketch...</p>
                      </div>
                    )}
                  </div>
                  <button onClick={resetState} className="absolute top-3 right-3 bg-black/60 text-gray-300 rounded-full p-1.5 hover:bg-black transition-all border border-white/10">
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-5 w-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                      </svg>
                  </button>

                  <div className="mt-4 flex flex-col gap-2">
                    <button 
                      onClick={handleFixSketch} 
                      disabled={isRefiningImage || isLoading}
                      className="w-full bg-blue-600 hover:bg-blue-500 text-white text-xs font-bold py-3 rounded transition-all flex items-center justify-center gap-2 disabled:opacity-50 shadow-lg shadow-blue-900/20"
                    >
                      <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z" />
                      </svg>
                      Refine Sketch (Fix Errors)
                    </button>
                  </div>
                  
                  {analysisResult && (
                    <div className="mt-6 p-4 border border-gray-800 bg-gray-950/80 rounded-lg">
                      <h3 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-3">Style Keywords</h3>
                      <div className="flex flex-wrap gap-1.5">
                        {analysisResult.keywords.map((k, i) => (
                          <span key={i} className="bg-gray-900 border border-gray-800 text-gray-400 text-[10px] font-mono px-2 py-0.5 rounded uppercase tracking-tighter">{k}</span>
                        ))}
                      </div>
                    </div>
                  )}
                </div>

                {/* Column 2: Analysis & Prompts */}
                <div className="flex flex-col min-h-[400px]">
                  {isLoading && <div className="flex flex-col items-center justify-center py-20 text-center"><Spinner /><p className="mt-4 text-md text-gray-500 font-mono animate-pulse">Decoding Art Style...</p></div>}
                  {error && <div className="text-center text-red-400 font-mono bg-red-950/20 p-4 border border-red-900 rounded-lg mb-4">{error}</div>}

                  {!isLoading && analysisResult && (
                    <div className="space-y-6">
                      <section className="relative">
                        <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                          <span className="w-1.5 h-1.5 bg-blue-500 rounded-full"></span> Object Description
                        </h2>
                         <div className="relative bg-gray-950 border border-gray-800 rounded-md p-4 pr-12 group min-h-[60px]">
                          <p className="text-gray-300 font-mono text-sm leading-relaxed">
                            {analysisResult.objectDescription}
                          </p>
                          <div className="absolute top-3 right-3 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleCopy(analysisResult.objectDescription, 'desc')} title="Copy English" className="text-gray-600 hover:text-white transition-colors">
                              {copiedKey === 'desc' ? <span className="text-green-500 text-xs font-bold">✓</span> : <CopyIcon className="h-4 w-4" />}
                            </button>
                            <button 
                              onClick={() => requestTranslation(analysisResult.objectDescription, 'desc')} 
                              title="Translate to Chinese"
                              className={`transition-colors ${activeTranslation?.key === 'desc' ? 'text-blue-500' : 'text-gray-600 hover:text-white'}`}
                            >
                              {isTranslating['desc'] ? (
                                <div className="h-4 w-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 002 2 2 2 0 012 2v.65m2.82 2.395a11.956 11.956 0 01-2.153 3.008 11.95 11.95 0 01-4.523 2.944M15 19.128v.007M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" />
                                </svg>
                              )}
                            </button>
                          </div>
                          {activeTranslation?.key === 'desc' && (
                            <div className="absolute top-full left-0 right-0 z-50 mt-2 bg-gray-900 border border-blue-500/30 backdrop-blur-md p-3 rounded shadow-2xl animate-in fade-in slide-in-from-top-1 duration-200">
                              <p className="text-xs text-blue-400 font-bold mb-1 uppercase tracking-tighter flex justify-between items-center">
                                Translation (ZH)
                                <button onClick={() => setActiveTranslation(null)} className="text-gray-500 hover:text-white">✕</button>
                              </p>
                              <p className="text-gray-200 text-sm leading-relaxed">{activeTranslation.text}</p>
                            </div>
                          )}
                        </div>
                        <div className="mt-2 flex gap-2">
                          <input 
                            type="text" 
                            value={refinementDescText} 
                            onChange={(e) => setRefinementDescText(e.target.value)} 
                            onPaste={handleInputPaste}
                            placeholder="Modify subject..." 
                            className="flex-grow bg-transparent border border-gray-800 text-gray-400 text-xs rounded px-3 py-2 focus:border-gray-600 focus:outline-none transition-colors" 
                            onKeyDown={(e) => e.key === 'Enter' && handleRefineDescription()} 
                          />
                          <button onClick={handleRefineDescription} disabled={isRefiningDesc || !refinementDescText.trim()} className="border border-gray-700 hover:border-gray-500 text-gray-400 text-xs px-3 py-2 rounded transition-all disabled:opacity-30">{isRefiningDesc ? '...' : 'Update'}</button>
                        </div>
                      </section>

                      <section className="relative">
                        <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                           <span className="w-1.5 h-1.5 bg-green-500 rounded-full"></span> Composition & Palette
                        </h2>
                         <div className="relative bg-gray-950 border border-gray-800 rounded-md p-4 pr-12 group min-h-[60px]">
                          <p className="text-gray-300 font-mono text-xs leading-relaxed">
                            {analysisResult.compositionPrompt}
                          </p>
                          <div className="absolute top-3 right-3 flex flex-col gap-2 opacity-0 group-hover:opacity-100 transition-opacity">
                            <button onClick={() => handleCopy(analysisResult.compositionPrompt, 'comp')} title="Copy English" className="text-gray-600 hover:text-white transition-colors">
                              {copiedKey === 'comp' ? <span className="text-green-500 text-xs font-bold">✓</span> : <CopyIcon className="h-4 w-4" />}
                            </button>
                            <button 
                              onClick={() => requestTranslation(analysisResult.compositionPrompt, 'comp')} 
                              title="Translate to Chinese"
                              className={`transition-colors ${activeTranslation?.key === 'comp' ? 'text-blue-500' : 'text-gray-600 hover:text-white'}`}
                            >
                               {isTranslating['comp'] ? (
                                <div className="h-4 w-5 border-2 border-blue-500 border-t-transparent rounded-full animate-spin" />
                              ) : (
                                <svg xmlns="http://www.w3.org/2000/svg" className="h-4 w-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={1.5} d="M3.055 11H5a2 2 0 012 2v1a2 2 0 002 2 2 2 0 012 2v2.945M8 3.935V5.5A2.5 2.5 0 0010.5 8h.5a2 2 0 012 2 2 2 0 002 2 2 2 0 012 2v.65m2.82 2.395a11.956 11.956 0 01-2.153 3.008 11.95 11.95 0 01-4.523 2.944M15 19.128v.007M21 12c0 4.97-4.03 9-9 9s-9-4.03-9-9 4.03-9 9-9 9 4.03 9 9z" />
                                </svg>
                              )}
                            </button>
                          </div>
                          {activeTranslation?.key === 'comp' && (
                            <div className="absolute top-full left-0 right-0 z-50 mt-2 bg-gray-900 border border-blue-500/30 backdrop-blur-md p-3 rounded shadow-2xl animate-in fade-in slide-in-from-top-1 duration-200">
                              <p className="text-xs text-blue-400 font-bold mb-1 uppercase tracking-tighter flex justify-between items-center">
                                Translation (ZH)
                                <button onClick={() => setActiveTranslation(null)} className="text-gray-500 hover:text-white">✕</button>
                              </p>
                              <p className="text-gray-200 text-sm leading-relaxed">{activeTranslation.text}</p>
                            </div>
                          )}
                        </div>
                        <div className="mt-2 flex gap-2">
                          <input 
                            type="text" 
                            value={refinementText} 
                            onChange={(e) => setRefinementText(e.target.value)} 
                            onPaste={handleInputPaste}
                            placeholder="Refine layout..." 
                            className="flex-grow bg-transparent border border-gray-800 text-gray-400 text-xs rounded px-3 py-2 focus:border-gray-600 focus:outline-none transition-colors" 
                            onKeyDown={(e) => e.key === 'Enter' && handleRefinePrompt()} 
                          />
                          <button onClick={handleRefinePrompt} disabled={isRefining || !refinementText.trim()} className="border border-gray-700 hover:border-gray-500 text-gray-400 text-xs px-3 py-2 rounded transition-all disabled:opacity-30">{isRefining ? '...' : 'Update'}</button>
                        </div>
                      </section>

                      <section>
                        <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest mb-3 flex items-center gap-2">
                           <span className="w-1.5 h-1.5 bg-purple-500 rounded-full"></span> Style & Artists
                        </h2>
                        <div className="bg-gray-950 border border-gray-800 rounded-md p-4 space-y-4">
                          <div className="relative group">
                            <p className="text-[11px] text-gray-500 font-bold mb-1 uppercase tracking-tighter">Style Prompt</p>
                            <p className="text-gray-400 font-mono text-xs pr-8">{analysisResult.stylePrompt}</p>
                            <button onClick={() => handleCopy(analysisResult.stylePrompt, 'style')} className="absolute top-5 right-0 text-gray-700 hover:text-white transition-opacity opacity-0 group-hover:opacity-100">
                              {copiedKey === 'style' ? <span className="text-green-500 text-[10px]">✓</span> : <CopyIcon className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                          <div className="relative group border-t border-gray-900 pt-3">
                            <p className="text-[11px] text-gray-500 font-bold mb-1 uppercase tracking-tighter">Influences</p>
                            <p className="text-gray-400 font-mono text-xs pr-8">{analysisResult.similarArtists.map(a => `in the style of ${a}`).join(', ')}</p>
                            <button onClick={() => handleCopy(analysisResult.similarArtists.map(a => `in the style of ${a}`).join(', '), 'artist')} className="absolute top-5 right-0 text-gray-700 hover:text-white transition-opacity opacity-0 group-hover:opacity-100">
                              {copiedKey === 'artist' ? <span className="text-green-500 text-[10px]">✓</span> : <CopyIcon className="h-3.5 w-3.5" />}
                            </button>
                          </div>
                        </div>
                      </section>
                    </div>
                  )}
                </div>

                {/* Column 3: Game Asset Upgrade Panel */}
                <div className="lg:border-l lg:border-gray-900 lg:pl-8 h-full">
                  {analysisResult && (
                    <div className="space-y-6">
                      <div className="flex flex-col gap-4">
                        <div className="flex justify-between items-center">
                          <h2 className="text-sm font-bold text-gray-500 uppercase tracking-widest">Asset Progression</h2>
                          <span className="text-[10px] bg-blue-900/30 text-blue-400 px-2 py-0.5 rounded border border-blue-900/50">LEVEL UP</span>
                        </div>
                        
                        {!assetUpgrades && !isUpgrading && (
                          <div className="p-8 border border-gray-800 border-dashed rounded-lg flex flex-col items-center justify-center text-center">
                            <p className="text-xs text-gray-600 mb-4 font-mono">Analyze resource upgrade paths for game content.</p>
                            <button 
                              onClick={handleGenerateUpgrades}
                              className="bg-gray-200 hover:bg-white text-black text-xs font-bold py-2.5 px-6 rounded transition-all shadow-lg hover:shadow-gray-200/20"
                            >
                              Generate Upgrades
                            </button>
                          </div>
                        )}

                        {isUpgrading && (
                          <div className="p-12 flex flex-col items-center text-center animate-pulse">
                            <div className="w-8 h-8 border-b-2 border-blue-500 rounded-full animate-spin mb-4"></div>
                            <p className="text-xs font-mono text-blue-400">Designing Upgrade Path...</p>
                          </div>
                        )}

                        {assetUpgrades && (
                          <div className="space-y-4">
                            {assetUpgrades.map((upgrade, idx) => (
                              <div key={idx} className="relative bg-gray-950 border border-gray-800 rounded-lg p-4 group overflow-hidden transition-all hover:border-gray-700 shadow-xl">
                                <div className="absolute top-0 left-0 w-1 h-full bg-blue-500/50"></div>
                                <div className="flex justify-between items-start mb-2">
                                  <span className="text-[10px] font-black text-blue-500 uppercase tracking-widest">{upgrade.level}</span>
                                  <button onClick={() => handleCopy(upgrade.description, `upgrade-${idx}`)} className="text-gray-700 hover:text-white transition-opacity opacity-0 group-hover:opacity-100">
                                    {copiedKey === `upgrade-${idx}` ? <span className="text-green-500 text-[10px]">COPIED</span> : <CopyIcon className="h-3.5 w-3.5" />}
                                  </button>
                                </div>
                                <p className="text-gray-400 text-xs font-mono leading-relaxed">{upgrade.description}</p>
                              </div>
                            ))}
                            <button 
                              onClick={handleGenerateUpgrades}
                              className="w-full border border-gray-800 hover:border-gray-600 text-gray-500 hover:text-gray-300 text-[10px] font-bold py-2 rounded transition-all"
                            >
                              Regenerate Variations
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  )}
                </div>
              </div>
            )}
          </main>
        </div>
        <FloatingTranslator />
      </div>
    </div>
  );
};

export default App;