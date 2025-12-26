
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { RitualState } from './types';
import StarBackground from './components/StarBackground';
import { analyzeMovementAndRead, generateAnimeVision } from './services/geminiService';

// 音乐资产库：根据占卜 VIBE 切换
const AUDIO_ASSETS: Record<string, string> = {
  CHIME: "https://assets.mixkit.co/active_storage/sfx/2568/2568-preview.mp3",
  HEALING: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-2.mp3", 
  MYSTIC: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-17.mp3", 
  WARNING: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-8.mp3",
  EMPOWERING: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-1.mp3",
  CALM: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-15.mp3",
  INTENSE: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-4.mp3",
  MELANCHOLY: "https://www.soundhelix.com/examples/mp3/SoundHelix-Song-10.mp3"
};

const App: React.FC = () => {
  const [state, setState] = useState<RitualState>(RitualState.IDLE);
  const [question, setQuestion] = useState('');
  const [reading, setReading] = useState<string | null>(null);
  const [animeImage, setAnimeImage] = useState<string | null>(null);
  const [loadingMessage, setLoadingMessage] = useState('');
  const [captureProgress, setCaptureProgress] = useState(0);
  const [isDownloading, setIsDownloading] = useState(false);
  
  const videoRef = useRef<HTMLVideoElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const framesRef = useRef<string[]>([]);
  
  const musicRef = useRef<HTMLAudioElement | null>(null);
  const chimeRef = useRef<HTMLAudioElement | null>(null);
  const [activeStream, setActiveStream] = useState<MediaStream | null>(null);

  useEffect(() => {
    chimeRef.current = new Audio(AUDIO_ASSETS.CHIME);
    return () => stopAllMedia();
  }, []);

  const stopAllMedia = () => {
    if (activeStream) {
      activeStream.getTracks().forEach(t => t.stop());
      setActiveStream(null);
    }
    if (musicRef.current) {
      musicRef.current.pause();
      musicRef.current = null;
    }
  };

  useEffect(() => {
    if (videoRef.current && activeStream) {
      videoRef.current.srcObject = activeStream;
    }
  }, [activeStream]);

  const playDynamicMusic = (text: string) => {
    if (musicRef.current) musicRef.current.pause();
    let vibeUrl = AUDIO_ASSETS.MYSTIC;
    const vibes = Object.keys(AUDIO_ASSETS).filter(k => k !== 'CHIME');
    for (const v of vibes) {
      if (text.includes(`[VIBE: ${v}]`)) {
        vibeUrl = AUDIO_ASSETS[v];
        break;
      }
    }
    const newMusic = new Audio(vibeUrl);
    newMusic.loop = true;
    newMusic.volume = 0;
    musicRef.current = newMusic;
    newMusic.play().then(() => {
      let vol = 0;
      const fadeIn = setInterval(() => {
        if (vol < 0.25) {
          vol += 0.01;
          if (musicRef.current) musicRef.current.volume = vol;
        } else clearInterval(fadeIn);
      }, 100);
    }).catch(e => console.warn("Music play blocked", e));
    if (chimeRef.current) chimeRef.current.play().catch(() => {});
  };

  const startRitual = async () => {
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: true, audio: false });
      setActiveStream(stream);
      setState(RitualState.PREPARING);
    } catch (err) {
      alert('请开启摄像头权限以连接命运之镜。');
    }
  };

  const captureFrame = useCallback(() => {
    if (videoRef.current && canvasRef.current && state === RitualState.CONCENTRATING) {
      const ctx = canvasRef.current.getContext('2d');
      if (ctx) {
        ctx.drawImage(videoRef.current, 0, 0, canvasRef.current.width, canvasRef.current.height);
        const frameData = canvasRef.current.toDataURL('image/jpeg', 0.5);
        framesRef.current.push(frameData);
        setCaptureProgress(prev => Math.min(prev + 2.5, 100));
        if (framesRef.current.length > 40) framesRef.current.shift();
      }
    }
  }, [state]);

  useEffect(() => {
    let interval: number;
    if (state === RitualState.CONCENTRATING) interval = window.setInterval(captureFrame, 120);
    return () => clearInterval(interval);
  }, [state, captureFrame]);

  const resetRitual = () => {
    stopAllMedia();
    setReading(null);
    setAnimeImage(null);
    setQuestion('');
    setCaptureProgress(0);
    framesRef.current = [];
    setState(RitualState.IDLE);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const handleDraw = async () => {
    if (captureProgress < 20) return alert("请在镜头前多停留片刻。");
    setState(RitualState.DRAWING);
    setLoadingMessage('正在解析命运轨迹与灵觉...');
    try {
      const lastFrame = framesRef.current[framesRef.current.length - 1];
      const movementFrames = framesRef.current.filter((_, i) => i % 6 === 0);
      const [readingResult, animeResult] = await Promise.all([
        analyzeMovementAndRead(question, movementFrames, 'SINGLE'),
        generateAnimeVision(lastFrame)
      ]);
      setReading(readingResult);
      setAnimeImage(animeResult);
      setState(RitualState.READING);
      playDynamicMusic(readingResult);
      stopAllMedia(); // 结果出来后彻底关闭相机
    } catch (error) {
      alert("灵性连接中断，请重置。");
      resetRitual();
    }
  };

  const extractSection = (text: string | null, pattern: RegExp, fallback: string = "等待真理显现...") => {
    if (!text) return fallback;
    const clean = text.replace(/[*#>`]/g, '').replace(/\[VIBE:.*?\]/g, '');
    const match = clean.match(pattern);
    return match ? match[1].trim() : fallback;
  };

  const handleDownload = async () => {
    if (!reading || !animeImage || isDownloading) return;
    setIsDownloading(true);
    try {
      const cardName = extractSection(reading, /牌名：(.+?)\s*(\n|$)/);
      const position = extractSection(reading, /位置：(.+?)\s*(\n|$)/);
      const mirrorText = extractSection(reading, /【🪞 这张牌在回应你什么】\s*([\s\S]+?)(?=\n【✨|$)/);
      const pathText = extractSection(reading, /【✨ 给你的指引】\s*([\s\S]+?)(?=\n【🌙|$)/);
      const blessing = extractSection(reading, /【🌙 一句话祝福】\s*([\s\S]+?)(?=\n\[VIBE|$)/);

      const canvas = document.createElement('canvas');
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      const width = 1000;
      const padding = 80;
      const contentWidth = width - padding * 2;
      
      const measureWrapText = (text: string, fontSize: number, fontFace: string, maxWidth: number) => {
        ctx.font = `${fontSize}px ${fontFace}`;
        const chars = text.split('');
        let lines: string[] = [];
        let currentLine = '';
        for (let char of chars) {
          let testLine = currentLine + char;
          if (ctx.measureText(testLine).width > maxWidth) {
            lines.push(currentLine);
            currentLine = char;
          } else currentLine = testLine;
        }
        lines.push(currentLine);
        return lines;
      };

      const mirrorLines = measureWrapText(mirrorText, 32, 'Noto Serif SC', contentWidth - 60);
      const pathLines = measureWrapText(pathText, 32, 'Noto Serif SC', contentWidth - 60);
      const blessingLines = measureWrapText(blessing, 44, 'Ma Shan Zheng', contentWidth);

      let totalHeight = 150 + 750 + 180;
      totalHeight += 80 + mirrorLines.length * 48 + 80;
      totalHeight += 80 + pathLines.length * 48 + 80;
      totalHeight += blessingLines.length * 75 + 180;

      canvas.width = width;
      canvas.height = totalHeight;

      // Render mystical background
      const grad = ctx.createLinearGradient(0, 0, 0, canvas.height);
      grad.addColorStop(0, '#020617'); grad.addColorStop(0.5, '#0f172a'); grad.addColorStop(1, '#020617');
      ctx.fillStyle = grad; ctx.fillRect(0, 0, width, totalHeight);
      
      ctx.fillStyle = '#fff';
      for(let i=0; i<150; i++) {
        ctx.globalAlpha = Math.random() * 0.4; ctx.beginPath();
        ctx.arc(Math.random()*width, Math.random()*totalHeight, Math.random()*2, 0, Math.PI*2);
        ctx.fill();
      }
      ctx.globalAlpha = 1.0;

      ctx.textAlign = 'center'; ctx.fillStyle = '#fbbf24'; ctx.font = 'bold 50px Ma Shan Zheng';
      ctx.fillText('Tarot Vision · 命运之镜', width / 2, 90);

      const img = new Image(); img.crossOrigin = "anonymous"; img.src = animeImage;
      await new Promise(res => img.onload = res);
      ctx.shadowBlur = 40; ctx.shadowColor = 'rgba(251, 191, 36, 0.4)'; ctx.strokeStyle = '#fbbf24'; ctx.lineWidth = 4;
      ctx.strokeRect(width/2 - 365, 155, 730, 730); ctx.shadowBlur = 0;
      ctx.drawImage(img, width/2 - 360, 160, 720, 720);

      let y = 1020;
      ctx.fillStyle = '#fff'; ctx.font = 'bold 85px Ma Shan Zheng'; ctx.fillText(cardName, width/2, y);
      y += 65; ctx.fillStyle = '#fbbf24'; ctx.font = '30px Noto Serif SC'; ctx.fillText(`— ${position} —`, width/2, y);
      y += 120;

      const drawBlock = (title: string, lines: string[], color: string, icon: string) => {
        const h = 80 + lines.length * 48 + 40;
        ctx.fillStyle = 'rgba(255,255,255,0.04)'; ctx.roundRect(padding, y - 50, contentWidth, h, 40); ctx.fill();
        ctx.textAlign = 'left'; ctx.fillStyle = color; ctx.font = 'bold 40px Ma Shan Zheng'; ctx.fillText(`${icon} ${title}`, padding + 50, y);
        y += 70; ctx.fillStyle = '#cbd5e1'; ctx.font = '32px Noto Serif SC';
        lines.forEach(l => { ctx.fillText(l, padding + 50, y); y += 48; });
        y += 80;
      };

      drawBlock('当下之镜', mirrorLines, '#fde68a', '🪞');
      drawBlock('予你之径', pathLines, '#93c5fd', '✨');

      y += 20; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(251, 191, 36, 0.9)'; ctx.font = 'italic 46px Ma Shan Zheng';
      blessingLines.forEach(l => { ctx.fillText(l, width/2, y); y += 75; });
      ctx.globalAlpha = 0.2; ctx.fillStyle = '#fff'; ctx.font = '22px monospace';
      ctx.fillText('NEURAL FATE ENGINE • DESTINY VISION', width/2, totalHeight - 60);

      const link = document.createElement('a'); link.download = `Destiny_${cardName}.png`;
      link.href = canvas.toDataURL('image/png'); link.click();
    } catch (e) { alert("保存失败，请稍后重试。"); } finally { setIsDownloading(false); }
  };

  return (
    <div className="min-h-screen flex flex-col items-center p-4 md:p-8 selection:bg-amber-500/30 text-slate-200">
      <StarBackground />
      <header className="text-center mb-10 pt-4 animate-fade-in relative z-10 w-full">
        <h1 className="text-5xl md:text-6xl font-bold chinese-font tracking-[0.2em] text-amber-200 drop-shadow-[0_0_20px_rgba(251,191,36,0.5)]">Tarot Vision · 命运之镜</h1>
        <p className="mt-2 text-[10px] tracking-[0.8em] text-slate-500 uppercase font-mono opacity-50">Neural Mirroring Oracle</p>
      </header>

      <main className={`w-full max-w-6xl transition-all duration-700 relative z-10 ${state === RitualState.READING ? 'max-w-4xl' : ''}`}>
        <div className={`bg-[#020617]/90 backdrop-blur-3xl border border-white/5 rounded-[3.5rem] overflow-hidden shadow-2xl flex flex-col transition-all duration-1000 ${state === RitualState.READING ? 'items-center p-12' : 'md:flex-row min-h-[750px]'}`}>
          
          {state !== RitualState.READING && (
            <div className="w-full md:w-1/2 p-8 md:p-12 flex flex-col gap-10 border-b md:border-b-0 md:border-r border-white/5 bg-white/[0.01]">
              {state === RitualState.IDLE ? (
                <div className="flex-1 flex flex-col items-center justify-center text-center space-y-12 animate-fade-in">
                  <div className="relative group cursor-pointer" onClick={startRitual}>
                    <div className="w-52 h-52 rounded-full border border-amber-500/10 flex items-center justify-center bg-amber-500/5 shadow-2xl group-hover:border-amber-500/30 transition-all duration-1000">
                      <span className="text-8xl group-hover:scale-110 transition-transform duration-1000">🔮</span>
                    </div>
                  </div>
                  <button onClick={startRitual} className="px-16 py-5 bg-gradient-to-r from-amber-600 to-amber-400 text-slate-950 font-black rounded-full hover:scale-105 transition-all tracking-[0.3em] shadow-xl uppercase text-sm">开启仪式</button>
                </div>
              ) : (
                <div className="flex-1 flex flex-col gap-8">
                  <div className="relative rounded-[3rem] overflow-hidden aspect-video md:aspect-[4/3] bg-black border border-white/10 shadow-2xl group">
                    <video ref={videoRef} autoPlay muted playsInline className={`w-full h-full object-cover scale-x-[-1] transition-all duration-1000 ${state === RitualState.DRAWING ? 'blur-[80px] opacity-20' : ''}`} />
                    <canvas ref={canvasRef} className="hidden" width={640} height={480} />
                    {state === RitualState.CONCENTRATING && <div className="absolute inset-0 border-4 border-amber-500/20 rounded-[3rem] animate-pulse"></div>}
                    {state === RitualState.DRAWING && (
                      <div className="absolute inset-0 flex flex-col items-center justify-center text-amber-200 animate-fade-in">
                        <div className="w-16 h-16 border-2 border-amber-500 border-t-transparent rounded-full animate-spin mb-6"></div>
                        <p className="font-light tracking-[0.6em] text-2xl chinese-font">{loadingMessage}</p>
                      </div>
                    )}
                  </div>
                  {state === RitualState.PREPARING && (
                    <div className="space-y-6 animate-fade-in-up">
                      <textarea value={question} onChange={e => setQuestion(e.target.value)} placeholder="在意识中映照出你的困惑..." className="w-full bg-white/5 p-6 rounded-[2rem] border border-white/10 focus:outline-none h-32 text-xl font-light leading-relaxed placeholder:text-slate-800 resize-none" />
                      <button onClick={() => setState(RitualState.CONCENTRATING)} className="w-full py-6 bg-white text-black font-black rounded-[2rem] tracking-[0.4em] shadow-2xl">凝聚心智</button>
                    </div>
                  )}
                  {state === RitualState.CONCENTRATING && (
                    <div className="space-y-10 py-4 animate-fade-in">
                      <div className="text-center space-y-3"><p className="chinese-font text-3xl text-amber-100 tracking-widest">“在镜前描绘你的灵觉”</p></div>
                      <div className="h-[3px] bg-white/5 rounded-full overflow-hidden mx-12 border border-white/5"><div className="h-full bg-amber-400 shadow-[0_0_15px_rgba(251,191,36,0.6)]" style={{ width: `${captureProgress}%` }} /></div>
                      <div className="flex justify-center"><button onClick={handleDraw} disabled={captureProgress < 20} className={`px-24 py-5 rounded-full font-black tracking-[0.5em] transition-all transform active:scale-95 ${captureProgress < 20 ? 'bg-slate-900 opacity-50 cursor-not-allowed' : 'bg-amber-500 text-black shadow-2xl'}`}>完成捕捉</button></div>
                    </div>
                  )}
                </div>
              )}
            </div>
          )}

          <div className={`flex flex-col relative transition-all duration-1000 ${state === RitualState.READING ? 'w-full space-y-20 items-center' : 'w-full md:w-1/2 bg-black/70 p-10'}`}>
            {state === RitualState.READING ? (
              <div className="flex-1 w-full max-w-2xl space-y-20 flex flex-col items-center animate-fade-in">
                {animeImage && (
                  <div className="w-full aspect-square max-w-[400px] rounded-[4rem] overflow-hidden border border-white/5 shadow-2xl relative group">
                    <img src={animeImage} alt="Vision" className="w-full h-full object-cover transition-transform duration-[8s] group-hover:scale-110" />
                    <div className="absolute inset-0 bg-gradient-to-t from-black/80 to-transparent"></div>
                    <div className="absolute bottom-6 left-0 w-full text-center"><span className="text-[10px] uppercase tracking-[0.4em] text-amber-200 font-bold px-6 py-2 bg-black/50 backdrop-blur-xl rounded-full border border-white/10">灵识成像 · Vision Result</span></div>
                  </div>
                )}

                <div className="card-container w-64 aspect-[2/3] relative z-50 drop-shadow-2xl">
                   <div className="card-inner w-full h-full is-flipped">
                      <div className="card-front rounded-[2.5rem] bg-[#020617] border border-amber-500/10 flex items-center justify-center"><span className="text-6xl opacity-5 chinese-font">命</span></div>
                      <div className="card-back rounded-[2.5rem] bg-gradient-to-br from-[#111827] to-[#020617] border-2 border-amber-400/50 flex flex-col items-center justify-center p-8 shadow-2xl overflow-hidden shimmer">
                         <div className="text-[9px] tracking-[0.6em] text-amber-500/40 mb-5 uppercase font-black font-mono">Neural Oracle</div>
                         <div className="text-4xl font-bold text-amber-100 mb-3 chinese-font text-center leading-snug">{extractSection(reading, /牌名：(.+?)\s*(\n|$)/)}</div>
                         <div className="text-[11px] px-6 py-2 bg-amber-500/10 rounded-full text-amber-400 border border-amber-500/20 mb-10 font-black tracking-widest uppercase">{extractSection(reading, /位置：(.+?)\s*(\n|$)/)}</div>
                      </div>
                   </div>
                </div>

                <div className="w-full space-y-16">
                  <section className="bg-amber-500/[0.03] p-10 rounded-[3rem] border border-amber-500/10 backdrop-blur-xl space-y-6">
                    <div className="flex items-center gap-4 text-amber-200 font-bold chinese-font text-2xl tracking-widest"><span>🖐️</span> 命运轨迹记录</div>
                    <div className="pl-5 border-l-2 border-amber-500/20 space-y-4">
                      <p className="text-slate-100 text-lg leading-relaxed">{extractSection(reading, /动作捕捉：(.+?)\s*\n/)}</p>
                      <p className="italic text-amber-200/80 text-base">“{extractSection(reading, /灵性分析：(.+?)\s*\n/)}”</p>
                    </div>
                  </section>
                  <section className="space-y-6">
                    <div className="flex items-center gap-4 text-amber-100 font-bold chinese-font text-3xl"><span>🪞</span> 当下之镜</div>
                    <p className="text-slate-300 leading-relaxed text-lg border-l border-white/5 pl-6">{extractSection(reading, /【🪞 这张牌在回应你什么】\s*([\s\S]+?)(?=\n【✨|$)/)}</p>
                  </section>
                  <section className="space-y-6">
                    <div className="flex items-center gap-4 text-blue-100 font-bold chinese-font text-3xl"><span>✨</span> 予你之径</div>
                    <p className="text-slate-300 leading-relaxed text-lg border-l border-blue-500/10 pl-6">{extractSection(reading, /【✨ 给你的指引】\s*([\s\S]+?)(?=\n【🌙|$)/)}</p>
                  </section>
                  <div className="py-20 border-t border-white/5 text-center space-y-12">
                    <p className="text-amber-200 italic chinese-font text-4xl tracking-widest px-8">{extractSection(reading, /【🌙 一句话祝福】\s*([\s\S]+?)(?=\n\[VIBE|$)/)}</p>
                    <div className="flex flex-col sm:flex-row gap-6 justify-center items-center">
                      <button onClick={handleDownload} disabled={isDownloading} className="px-12 py-5 bg-white/5 hover:bg-white/10 border border-white/10 rounded-full text-amber-200 transition-all text-[11px] tracking-[0.5em] font-black uppercase shadow-2xl">{isDownloading ? '生成中...' : '保存命运图卷'}</button>
                      <button onClick={resetRitual} className="text-slate-600 hover:text-amber-200 text-[11px] tracking-[0.6em] uppercase font-mono transition-all">Reset Ritual</button>
                    </div>
                  </div>
                </div>
              </div>
            ) : (
              <div className="flex-1 flex flex-col items-center justify-center opacity-20 animate-pulse min-h-[500px]"><span className="text-[10rem] font-thin">✦</span><p className="tracking-[1em] uppercase text-xs font-mono">Syncing Aether</p></div>
            )}
          </div>
        </div>
      </main>
      <footer className="mt-12 text-center text-slate-900 text-[10px] tracking-[1em] uppercase opacity-40 font-mono pb-8">Tarot Vision © Fate Mirror Engine</footer>
    </div>
  );
};

export default App;
