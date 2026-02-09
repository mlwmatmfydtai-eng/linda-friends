
import React, { useState, useEffect, useRef } from 'react';
import { CharacterType, Message, GameState, UserProgress, Language, Achievement } from './types';
import { CHARACTERS, INITIAL_POINTS, TOP_UP_COST, EXAMPLE_TASKS, TRANSLATIONS, ACHIEVEMENTS, BUBBLE_COLORS, AVAILABLE_VOICES } from './constants';
import CharacterCard from './components/CharacterCard';
import PointDisplay from './components/PointDisplay';
import StreakBadge from './components/StreakBadge';
import { chatWithCharacter, verifyTask, generateSpeech, decodeBase64, decodeAudioData, VerificationResult } from './services/geminiService';
import { sounds } from './services/soundService';

type AnimationState = 'idle' | 'thinking' | 'success' | 'shake' | 'peek' | 'waiting';

interface UndoState {
  messageIds: string[];
  pointsRevert: number;
  starsRevert: number;
}

const UNDO_DURATION = 7000;

const CONGRATS_KEYWORDS = [
  'congratulations', 'well done', 'bravo', 'amazing', 'great job', 'stellar', 'fantastic', 'excellent', 'congrats',
  'مبروك', 'أحسنت', 'عمل رائع', 'ممتاز', 'رائع', 'تهانينا', 'مذهل', 'بطل', 'ذكية'
];

const CelebrationOverlay: React.FC = () => {
  const stars = Array.from({ length: 40 });
  const colors = ['text-yellow-400', 'text-orange-400', 'text-pink-400', 'text-blue-400', 'text-green-400', 'text-purple-400'];
  
  return (
    <div className="fixed inset-0 pointer-events-none z-[60] overflow-hidden">
      {stars.map((_, i) => {
        const left = Math.random() * 100;
        const delay = Math.random() * 2;
        const size = 1 + Math.random() * 2;
        const color = colors[Math.floor(Math.random() * colors.length)];
        return (
          <div
            key={i}
            className={`absolute top-0 animate-star-fall ${color}`}
            style={{
              left: `${left}%`,
              animationDelay: `${delay}s`,
              fontSize: `${size}rem`
            }}
          >
            <i className="fa-solid fa-star"></i>
          </div>
        );
      })}
    </div>
  );
};

const App: React.FC = () => {
  const [lang, setLang] = useState<Language>(() => {
    const saved = localStorage.getItem('superstudy_lang');
    return (saved as Language) || 'en';
  });
  const [points, setPoints] = useState(INITIAL_POINTS);
  const [gameState, setGameState] = useState<GameState>(GameState.CHARACTER_SELECT);
  const [character, setCharacter] = useState<CharacterType | null>(null);
  const [selectedVoice, setSelectedVoice] = useState<string>('Charon');
  const [messages, setMessages] = useState<Message[]>([]);
  const [inputText, setInputText] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState<string | null>(null);
  const [showPayment, setShowPayment] = useState(false);
  const [showParentGate, setShowParentGate] = useState(false);
  const [parentGateQuestion, setParentGateQuestion] = useState({ q: '', a: 0 });
  const [parentGateInput, setParentGateInput] = useState('');
  const [parentGateError, setParentGateError] = useState(false);
  const [animState, setAnimState] = useState<AnimationState>('idle');
  const [showAchievementToast, setShowAchievementToast] = useState<string | null>(null);
  const [showColorPicker, setShowColorPicker] = useState(false);
  const [showVoicePicker, setShowVoicePicker] = useState(false);
  const [bubbleColorIdx, setBubbleColorIdx] = useState(0);
  const [showCelebration, setShowCelebration] = useState(false);
  const [impactedChar, setImpactedChar] = useState<CharacterType | null>(null);
  const [choosingVoiceAfterChar, setChoosingVoiceAfterChar] = useState(false);
  
  const [undoData, setUndoData] = useState<UndoState | null>(null);
  const undoTimerRef = useRef<any>(null);
  const recognitionRef = useRef<any>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const typingTimeoutRef = useRef<any>(null);

  const [progress, setProgress] = useState<UserProgress>(() => {
    const saved = localStorage.getItem('superstudy_progress');
    if (saved) {
      const parsed = JSON.parse(saved);
      return {
        unlockedAchievements: [],
        consecutiveTasks: 0,
        ...parsed
      };
    }
    return { stars: 0, streak: 0, lastDate: null, level: 1, unlockedAchievements: [], consecutiveTasks: 0 };
  });

  const messagesEndRef = useRef<HTMLDivElement>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const t = TRANSLATIONS[lang];

  useEffect(() => {
    localStorage.setItem('superstudy_progress', JSON.stringify(progress));
  }, [progress]);

  useEffect(() => {
    localStorage.setItem('superstudy_lang', lang);
    document.documentElement.dir = lang === 'ar' ? 'rtl' : 'ltr';
    document.documentElement.lang = lang;
  }, [lang]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  useEffect(() => {
    if (animState === 'success' || animState === 'shake' || (animState === 'peek' && !inputText)) {
      if (animState !== 'peek') {
        const timer = setTimeout(() => setAnimState('idle'), 1000);
        return () => clearTimeout(timer);
      }
    }
  }, [animState]);

  useEffect(() => {
    if (inputText.length > 0 && !isLoading && animState !== 'thinking') {
      setAnimState('peek');
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        setAnimState('idle');
      }, 2000);
    } else if (inputText.length === 0 && animState === 'peek') {
      setAnimState('idle');
    }
  }, [inputText]);

  useEffect(() => {
    if (animState === 'idle') {
      const interval = setInterval(() => {
        if (Math.random() > 0.7) {
          setAnimState('waiting');
          setTimeout(() => setAnimState('idle'), 4000);
        }
      }, 10000);
      return () => clearInterval(interval);
    }
  }, [animState]);

  useEffect(() => {
    const SpeechRecognition = (window as any).SpeechRecognition || (window as any).webkitSpeechRecognition;
    if (SpeechRecognition) {
      recognitionRef.current = new SpeechRecognition();
      recognitionRef.current.continuous = false;
      recognitionRef.current.interimResults = false;
      recognitionRef.current.lang = lang === 'ar' ? 'ar-SA' : 'en-US';

      recognitionRef.current.onresult = (event: any) => {
        const transcript = event.results[0][0].transcript;
        setInputText(prev => (prev ? `${prev} ${transcript}` : transcript));
        setIsListening(false);
        sounds.playReceive();
      };

      recognitionRef.current.onerror = () => setIsListening(false);
      recognitionRef.current.onend = () => setIsListening(false);
    }
  }, [lang]);

  const initAudioContext = () => {
    if (!audioContextRef.current) {
      audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)({ sampleRate: 24000 });
    }
    if (audioContextRef.current.state === 'suspended') {
      audioContextRef.current.resume();
    }
    return audioContextRef.current;
  };

  const playAIResponse = async (text: string, messageId?: string) => {
    if (!character) return;
    if (messageId) setIsSpeaking(messageId);
    
    try {
      const base64Audio = await generateSpeech(text, selectedVoice);
      if (base64Audio) {
        const ctx = initAudioContext();
        const audioBuffer = await decodeAudioData(decodeBase64(base64Audio), ctx, 24000, 1);
        const source = ctx.createBufferSource();
        source.buffer = audioBuffer;
        source.connect(ctx.destination);
        source.onended = () => {
          if (messageId) setIsSpeaking(null);
        };
        source.start();
      } else {
        if (messageId) setIsSpeaking(null);
      }
    } catch (e) {
      console.error("Audio playback error", e);
      if (messageId) setIsSpeaking(null);
    }
  };

  const triggerCelebration = () => {
    setShowCelebration(true);
    sounds.playSuccess();
    setTimeout(() => setShowCelebration(false), 5000);
  };

  const checkCelebrationKeywords = (text: string) => {
    const lowerText = text.toLowerCase();
    if (CONGRATS_KEYWORDS.some(kw => lowerText.includes(kw))) {
      triggerCelebration();
    }
  };

  const generateParentGateQuestion = () => {
    const num1 = Math.floor(Math.random() * 10) + 7;
    const num2 = Math.floor(Math.random() * 10) + 7;
    setParentGateQuestion({ q: `${num1} + ${num2}`, a: num1 + num2 });
    setParentGateInput('');
    setParentGateError(false);
  };

  const handleOpenParentGate = () => {
    generateParentGateQuestion();
    setShowParentGate(true);
  };

  const handleVerifyParentGate = () => {
    sounds.playClick();
    if (parseInt(parentGateInput) === parentGateQuestion.a) {
      setShowParentGate(false);
      setShowPayment(true);
    } else {
      setParentGateError(true);
      setAnimState('shake');
      sounds.playReceive();
    }
  };

  const checkAchievements = (updatedProgress: UserProgress) => {
    const newAchievements: string[] = [];
    
    if (updatedProgress.streak >= 7 && !updatedProgress.unlockedAchievements.includes('streak_7')) {
      newAchievements.push('streak_7');
    }
    if (updatedProgress.consecutiveTasks >= 5 && !updatedProgress.unlockedAchievements.includes('tasks_5')) {
      newAchievements.push('tasks_5');
    }
    if (updatedProgress.stars >= 50 && !updatedProgress.unlockedAchievements.includes('stars_50')) {
      newAchievements.push('stars_50');
    }
    if (updatedProgress.stars >= 1 && !updatedProgress.unlockedAchievements.includes('first_task')) {
      newAchievements.push('first_task');
    }

    if (newAchievements.length > 0) {
      setProgress(prev => ({
        ...prev,
        unlockedAchievements: [...prev.unlockedAchievements, ...newAchievements]
      }));
      setShowAchievementToast(newAchievements[0]);
      setTimeout(() => setShowAchievementToast(null), 4000);
      sounds.playSuccess();
    }
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
      setIsListening(false);
    } else {
      sounds.playClick();
      sounds.playSend();
      try {
        recognitionRef.current?.start();
        setIsListening(true);
      } catch (e) {
        console.error("Failed to start recognition", e);
      }
    }
  };

  const updateStreakAndStars = (isRevert: boolean = false) => {
    const today = new Date().toDateString();
    let newProgress: UserProgress;

    setProgress(prev => {
      if (isRevert) {
        const newStars = Math.max(0, prev.stars - 1);
        newProgress = { 
          ...prev, 
          stars: newStars, 
          level: Math.floor(newStars / 5) + 1,
          consecutiveTasks: Math.max(0, prev.consecutiveTasks - 1)
        };
        return newProgress;
      }
      let newStreak = prev.streak;
      if (prev.lastDate !== today) {
        if (prev.lastDate === new Date(Date.now() - 86400000).toDateString()) {
          newStreak += 1;
        } else if (!prev.lastDate || prev.lastDate !== today) {
          newStreak = 1;
        }
      }
      const newStars = prev.stars + 1;
      const newLevel = Math.floor(newStars / 5) + 1;
      newProgress = { 
        ...prev, 
        stars: newStars, 
        streak: newStreak, 
        lastDate: today, 
        level: newLevel,
        consecutiveTasks: prev.consecutiveTasks + 1
      };
      
      setTimeout(() => checkAchievements(newProgress), 100);
      
      return newProgress;
    });
  };

  const startUndoWindow = (messageIds: string[], pointsRevert: number = 0, starsRevert: number = 0) => {
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setUndoData({ messageIds, pointsRevert, starsRevert });
    undoTimerRef.current = setTimeout(() => setUndoData(null), UNDO_DURATION);
  };

  const handleUndo = () => {
    if (!undoData) return;
    sounds.playClick();
    sounds.playSend(); 
    setMessages(prev => prev.filter(m => !undoData.messageIds.includes(m.id)));
    if (undoData.pointsRevert) setPoints(prev => Math.min(5, prev + undoData.pointsRevert));
    if (undoData.starsRevert) updateStreakAndStars(true);
    setUndoData(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
    setAnimState('idle');
    setIsLoading(false);
  };

  const handleSelectCharacter = (type: CharacterType) => {
    setImpactedChar(type);
    sounds.playSuccess();
    setTimeout(() => {
      setCharacter(type);
      setSelectedVoice(CHARACTERS[type].voiceName);
      setChoosingVoiceAfterChar(true);
    }, 600);
  };

  const handleStartWithVoice = () => {
    if (!character) return;
    sounds.playClick();
    setGameState(GameState.IDLE);
    setAnimState('success');
    setChoosingVoiceAfterChar(false);
    
    const introText = lang === 'ar' 
      ? `أهلاً بك! أنا ${CHARACTERS[character].name.ar}. ماذا سنتعلم اليوم؟ يمكنك اختيار فكرة من الأسفل أو كتابة فكرتك الخاصة!`
      : `Hi there! I'm ${CHARACTERS[character].name.en}. What are we learning today? You can pick one of the ideas below or type your own!`;

    const introId = Date.now().toString();
    setMessages([{
      id: introId,
      sender: 'ai',
      text: introText
    }]);

    playAIResponse(introText, introId);
  };

  const handleGoHome = () => {
    sounds.playClick();
    setGameState(GameState.CHARACTER_SELECT);
    setCharacter(null);
    setImpactedChar(null);
    setChoosingVoiceAfterChar(false);
    setMessages([]);
    setUndoData(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  };

  const handleChangeCharacter = () => {
    sounds.playClick();
    setGameState(GameState.CHARACTER_SELECT);
    setImpactedChar(null);
    setChoosingVoiceAfterChar(false);
    setUndoData(null);
    if (undoTimerRef.current) clearTimeout(undoTimerRef.current);
  };

  const handleSendMessage = async (textOverride?: string) => {
    const textToSend = textOverride || inputText;
    if (!textToSend.trim() || !character || isLoading) return;
    if (points <= 0) {
      setGameState(GameState.OUT_OF_POINTS);
      handleOpenParentGate();
      return;
    }
    sounds.playSend();
    const userMsgId = Date.now().toString();
    setMessages(prev => [...prev, { id: userMsgId, sender: 'user', text: textToSend }]);
    setInputText('');
    setIsLoading(true);
    setAnimState('thinking');
    startUndoWindow([userMsgId]);
    try {
      const response = await chatWithCharacter(CHARACTERS[character].name[lang], textToSend, messages.map(m => ({
        role: m.sender === 'ai' ? 'model' as const : 'user' as const,
        parts: [{ text: m.text }]
      })), lang);
      setMessages(currentMessages => {
        if (!currentMessages.some(m => m.id === userMsgId)) return currentMessages;
        sounds.playReceive();
        setAnimState('success');
        const aiMsgId = (Date.now() + 1).toString();
        startUndoWindow([userMsgId, aiMsgId]);
        playAIResponse(response, aiMsgId);
        checkCelebrationKeywords(response);
        return [...currentMessages, { id: aiMsgId, sender: 'ai', text: response }];
      });
    } catch (e) { setAnimState('shake'); } finally { setIsLoading(false); }
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || !character) return;
    sounds.playSend();
    setIsLoading(true);
    setAnimState('thinking');
    const reader = new FileReader();
    reader.onloadend = async () => {
      const base64 = (reader.result as string).split(',')[1];
      setPoints(prev => Math.max(0, prev - 1));
      const result = await verifyTask("homework", base64, lang);
      const cameraMsgId = Date.now().toString();
      const feedbackMsgId = (Date.now() + 2).toString();
      const questionMsgId = (Date.now() + 3).toString();
      
      setMessages(prev => [...prev, { id: cameraMsgId, sender: 'ai', text: t.cameraCheck, image: reader.result as string }]);
      
      if (result.success) {
        sounds.playSuccess();
        updateStreakAndStars();
        setAnimState('success');
        
        let feedback = `🌟 ${result.feedback}`;
        if (result.hasText && result.topic) {
          const topicPrompt = lang === 'ar' ? `رائع! أرى أنك تدرس عن ${result.topic}.` : `Cool! I see you are studying about ${result.topic}.`;
          feedback = `🌟 ${topicPrompt} ${result.feedback}`;
        }
        
        setMessages(prev => [...prev, { id: feedbackMsgId, sender: 'ai', text: feedback }]);
        playAIResponse(feedback, feedbackMsgId);
        triggerCelebration(); 
        setPoints(prev => Math.min(5, prev + 1));

        if (result.questions && result.questions.length > 0) {
          setTimeout(() => {
            const questionText = result.questions![0];
            setMessages(prev => [...prev, { id: questionMsgId, sender: 'ai', text: questionText }]);
            playAIResponse(questionText, questionMsgId);
          }, 2000);
        }

        startUndoWindow([cameraMsgId, feedbackMsgId, questionMsgId], 0, 1); 
      } else {
        sounds.playReceive();
        setAnimState('shake');
        const feedback = `Hmm... ${result.feedback}`;
        setMessages(prev => [...prev, { id: feedbackMsgId, sender: 'ai', text: feedback }]);
        playAIResponse(feedback, feedbackMsgId);
        setProgress(p => ({ ...p, consecutiveTasks: 0 })); 
        startUndoWindow([cameraMsgId, feedbackMsgId], 1, 0);
      }
      setIsLoading(false);
    };
    reader.readAsDataURL(file);
  };

  const handleBuyPoints = () => {
    sounds.playClick();
    sounds.playSuccess();
    setAnimState('success');
    setPoints(5);
    setShowPayment(false);
    setGameState(GameState.IDLE);
  };

  const getAvatarAnimationClass = () => {
    switch(animState) {
      case 'thinking': return 'animate-thinking';
      case 'success': return 'animate-jump';
      case 'shake': return 'animate-shake';
      case 'peek': return 'animate-peek';
      case 'waiting': return 'animate-wobble';
      default: return 'animate-float';
    }
  };

  const currentBubbleColor = BUBBLE_COLORS[bubbleColorIdx];

  if (gameState === GameState.CHARACTER_SELECT) {
    if (choosingVoiceAfterChar && character) {
      const char = CHARACTERS[character];
      return (
        <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-br from-blue-400 to-purple-500 text-center">
          <div className="bg-white rounded-[40px] p-10 max-w-md w-full shadow-2xl animate-pop border-4 border-white/30">
            <span className="text-8xl mb-6 inline-block animate-float">{char.emoji}</span>
            <h2 className="text-4xl font-extrabold text-gray-800 mb-2">{char.name[lang]}</h2>
            <p className="text-gray-500 mb-8 font-medium">{t.chooseVoice}</p>
            
            <div className="grid grid-cols-2 gap-3 mb-10">
              {AVAILABLE_VOICES.map(voice => (
                <button
                  key={voice.id}
                  onClick={() => {
                    sounds.playClick();
                    setSelectedVoice(voice.id);
                  }}
                  className={`py-3 px-4 rounded-2xl border-2 transition-all font-bold ${selectedVoice === voice.id ? 'bg-blue-500 text-white border-blue-500 shadow-lg scale-105' : 'bg-gray-50 text-gray-500 border-gray-100 hover:border-blue-200'}`}
                >
                  {voice.label[lang]}
                </button>
              ))}
            </div>

            <button
              onClick={handleStartWithVoice}
              className="w-full bg-gradient-to-r from-green-400 to-blue-500 hover:from-green-500 hover:to-blue-600 text-white text-xl font-bold py-5 rounded-3xl shadow-xl transform active:scale-95 transition-all"
            >
              {t.startLearning}
            </button>
          </div>
        </div>
      );
    }

    return (
      <div className="min-h-screen flex flex-col items-center justify-center p-6 bg-gradient-to-br from-blue-400 to-purple-500 text-center overflow-y-auto">
        <div className="fixed top-6 left-6 right-6 flex justify-between items-center">
          <div className="flex gap-2">
            <button onClick={() => { sounds.playClick(); setLang('en'); }} className={`w-12 h-12 rounded-full border-2 transition-all font-bold ${lang === 'en' ? 'bg-white text-blue-500 border-white' : 'bg-transparent text-white border-white/50'}`}>EN</button>
            <button onClick={() => { sounds.playClick(); setLang('ar'); }} className={`w-12 h-12 rounded-full border-2 transition-all font-bold ${lang === 'ar' ? 'bg-white text-blue-500 border-white' : 'bg-transparent text-white border-white/50'}`}>AR</button>
          </div>
          <button onClick={() => { sounds.playClick(); setGameState(GameState.ACHIEVEMENTS); }} className="w-12 h-12 bg-yellow-400 text-white rounded-full flex items-center justify-center shadow-lg active:scale-95 transition-all">
            <i className="fa-solid fa-trophy text-xl"></i>
          </button>
        </div>
        
        <div className="mb-4 animate-float flex flex-col items-center">
          <div className="w-32 h-32 bg-green-500 rounded-[40px] shadow-2xl flex items-center justify-center border-4 border-white/30 relative overflow-hidden group">
            <div className="absolute inset-0 bg-gradient-to-tr from-green-600/20 to-transparent"></div>
            <svg viewBox="0 0 100 100" className="w-24 h-24 drop-shadow-md">
              <path d="M50,10 C25,10 10,35 10,55 C10,75 30,90 50,90 C70,90 90,75 90,55 C90,35 75,10 50,10" fill="#a3e635" />
              <circle cx="35" cy="45" r="8" fill="white" />
              <circle cx="35" cy="45" r="4" fill="#0f172a" />
              <circle cx="65" cy="45" r="8" fill="white" />
              <circle cx="65" cy="45" r="4" fill="#0f172a" />
              <path d="M45,60 Q50,70 55,60" fill="none" stroke="#f59e0b" strokeWidth="4" strokeLinecap="round" />
            </svg>
          </div>
          <h1 className="text-5xl font-extrabold text-white mt-4 drop-shadow-lg tracking-tight">{t.title}</h1>
        </div>

        <p className="text-white/90 text-xl mb-12 font-medium">{t.choose}</p>
        <div className="grid grid-cols-1 md:grid-cols-3 gap-8 max-w-5xl w-full">
          {(Object.keys(CHARACTERS) as CharacterType[]).map(type => (
            <CharacterCard 
              key={type} 
              type={type} 
              lang={lang} 
              onSelect={handleSelectCharacter} 
              isImpacted={impactedChar === type}
            />
          ))}
        </div>
      </div>
    );
  }

  if (gameState === GameState.ACHIEVEMENTS) {
    return (
      <div className="min-h-screen bg-sky-50 flex flex-col max-w-2xl mx-auto shadow-2xl relative">
        <header className="p-6 glass-card flex items-center gap-4 sticky top-0 z-20">
          <button onClick={() => { sounds.playClick(); setGameState(character ? GameState.IDLE : GameState.CHARACTER_SELECT); }} className="w-10 h-10 bg-white rounded-xl flex items-center justify-center text-sky-500 shadow-sm border border-sky-100 active:scale-95 transition-all">
            <i className={`fa-solid ${lang === 'ar' ? 'fa-arrow-right' : 'fa-arrow-left'}`}></i>
          </button>
          <h1 className="text-2xl font-bold text-sky-800">{t.achievements}</h1>
        </header>
        <main className="flex-1 overflow-y-auto p-6 space-y-6">
          <div className="grid grid-cols-1 gap-4">
            {ACHIEVEMENTS.map(ach => {
              const isUnlocked = progress.unlockedAchievements.includes(ach.id);
              return (
                <div key={ach.id} className={`p-4 rounded-3xl border-2 flex items-center gap-4 transition-all ${isUnlocked ? `${ach.color}` : 'bg-gray-100 border-gray-200 grayscale'}`}>
                  <div className="text-4xl bg-white/50 w-16 h-16 rounded-2xl flex items-center justify-center shadow-sm">
                    {ach.icon}
                  </div>
                  <div className="flex-1">
                    <h3 className="font-bold text-lg">{ach.name[lang]}</h3>
                    <p className="text-sm opacity-80">{ach.description[lang]}</p>
                  </div>
                  <div className="text-xs font-black uppercase tracking-widest">
                    {isUnlocked ? t.unlocked : t.locked}
                  </div>
                </div>
              );
            })}
          </div>
        </main>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-sky-50 flex flex-col max-w-2xl mx-auto shadow-2xl relative">
      {showCelebration && <CelebrationOverlay />}
      {showAchievementToast && (
        <div className="fixed top-20 left-1/2 -translate-x-1/2 z-[100] bg-gray-900 text-white px-6 py-4 rounded-3xl shadow-2xl flex items-center gap-4 animate-in slide-in-from-top-4 duration-300">
          <div className="text-3xl">{ACHIEVEMENTS.find(a => a.id === showAchievementToast)?.icon}</div>
          <div>
            <div className="text-xs font-bold text-yellow-400 uppercase">{t.newAchievement}</div>
            <div className="font-bold text-lg">{ACHIEVEMENTS.find(a => a.id === showAchievementToast)?.name[lang]}</div>
          </div>
        </div>
      )}

      <header className="sticky top-0 z-10 glass-card px-6 py-4 flex flex-col gap-3 border-b-2 border-sky-100">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-3">
            <button onClick={handleGoHome} className="w-12 h-12 bg-white rounded-2xl flex items-center justify-center text-sky-500 shadow-sm border-2 border-sky-100 hover:bg-sky-50 active:scale-95 transition-all">
              <i className="fa-solid fa-house text-xl"></i>
            </button>
            <div className="relative group">
              <button 
                onClick={handleChangeCharacter}
                className={`text-4xl inline-block ${getAvatarAnimationClass()} hover:scale-110 transition-transform cursor-pointer`}
                title={t.changeCharacter}
              >
                {character && CHARACTERS[character].emoji}
              </button>
              <div className={`absolute -bottom-1 ${lang === 'ar' ? '-right-1' : '-left-1'} bg-white rounded-full w-5 h-5 flex items-center justify-center shadow-sm border border-sky-100 pointer-events-none`}>
                <i className="fa-solid fa-arrows-rotate text-[10px] text-sky-400"></i>
              </div>
            </div>
            <div>
              <div className="flex items-center gap-2">
                <h2 className="text-xl font-bold text-sky-800 leading-none">{character && CHARACTERS[character].name[lang]}</h2>
                <div className="flex gap-1">
                  <button 
                    onClick={handleChangeCharacter} 
                    className="text-[10px] font-bold text-sky-400 bg-sky-50 px-2 py-0.5 rounded-full hover:bg-sky-100 transition-colors uppercase tracking-tighter"
                  >
                    {t.changeCharacter}
                  </button>
                  <button 
                    onClick={() => { sounds.playClick(); setShowColorPicker(!showColorPicker); setShowVoicePicker(false); }}
                    className="text-[10px] font-bold text-sky-400 bg-sky-50 px-2 py-0.5 rounded-full hover:bg-sky-100 transition-colors uppercase tracking-tighter flex items-center gap-1"
                  >
                    <div className={`w-2 h-2 rounded-full border border-sky-200 ${currentBubbleColor.bg}`}></div>
                    {t.changeColor}
                  </button>
                  <button 
                    onClick={() => { sounds.playClick(); setShowVoicePicker(!showVoicePicker); setShowColorPicker(false); }}
                    className="text-[10px] font-bold text-sky-400 bg-sky-50 px-2 py-0.5 rounded-full hover:bg-sky-100 transition-colors uppercase tracking-tighter flex items-center gap-1"
                  >
                    <i className="fa-solid fa-microphone-lines"></i>
                    {t.changeVoice}
                  </button>
                </div>
              </div>
              <p className="text-xs text-green-500 font-bold uppercase tracking-wider mt-0.5">{isLoading ? t.thinking : t.readyToLearn}</p>
            </div>
          </div>
          <div className="flex items-center gap-2">
            <button onClick={() => { sounds.playClick(); setGameState(GameState.ACHIEVEMENTS); }} className="w-10 h-10 bg-yellow-400 text-white rounded-xl flex items-center justify-center shadow-md active:scale-95 transition-all">
              <i className="fa-solid fa-trophy"></i>
            </button>
            <PointDisplay points={points} />
          </div>
        </div>

        {showColorPicker && (
          <div className="bg-white/90 p-3 rounded-2xl shadow-inner border-2 border-sky-50 flex justify-center gap-3 animate-in fade-in slide-in-from-top-2 duration-200">
            {BUBBLE_COLORS.map((color, idx) => (
              <button
                key={idx}
                onClick={() => {
                  setBubbleColorIdx(idx);
                  sounds.playClick();
                }}
                className={`w-10 h-10 rounded-full border-4 transition-all shadow-sm ${color.bg} ${bubbleColorIdx === idx ? 'border-sky-400 scale-110' : 'border-white hover:scale-105'}`}
              />
            ))}
          </div>
        )}

        {showVoicePicker && (
          <div className="bg-white/90 p-3 rounded-2xl shadow-inner border-2 border-sky-50 flex flex-wrap justify-center gap-2 animate-in fade-in slide-in-from-top-2 duration-200">
            {AVAILABLE_VOICES.map(voice => (
              <button
                key={voice.id}
                onClick={() => {
                  setSelectedVoice(voice.id);
                  sounds.playClick();
                }}
                className={`px-3 py-1.5 rounded-xl border-2 text-[10px] font-bold transition-all ${selectedVoice === voice.id ? 'bg-blue-500 text-white border-blue-500 shadow-sm' : 'bg-white text-gray-400 border-gray-100 hover:border-sky-200'}`}
              >
                {voice.label[lang]}
              </button>
            ))}
          </div>
        )}

        <div className="flex items-center justify-between pt-2 border-t border-sky-50">
          <div className="flex-1 mx-4">
            <div className="flex justify-between items-end mb-1">
              <span className="text-[10px] font-black text-sky-600 uppercase">{t.nextLevel}</span>
              <span className="text-[10px] font-black text-sky-400">{progress.stars % 5} / 5</span>
            </div>
            <div className="w-full bg-sky-100 h-2 rounded-full overflow-hidden">
              <div className="h-full bg-gradient-to-r from-yellow-400 to-orange-400 transition-all duration-1000 ease-out" style={{ width: `${(progress.stars % 5) * 20}%` }}></div>
            </div>
          </div>
          <StreakBadge streak={progress.streak} stars={progress.stars} level={progress.level} lang={lang} />
        </div>
      </header>

      <main className="flex-1 overflow-y-auto p-4 space-y-4 bg-white/50">
        {messages.map((m) => (
          <div key={m.id} className={`flex ${m.sender === 'user' ? 'justify-end' : 'justify-start'}`}>
            <div className={`group flex items-start gap-2 ${m.sender === 'user' ? 'flex-row-reverse' : 'flex-row'} animate-pop`}>
              <div className={`max-w-[85%] rounded-3xl p-4 shadow-sm relative transition-colors duration-300 ${m.sender === 'user' ? 'bg-blue-500 text-white rounded-tr-none' : `${currentBubbleColor.bg} ${currentBubbleColor.text} border-2 ${currentBubbleColor.border} rounded-tl-none`}`}>
                {m.image && <img src={m.image} alt="verification" className="w-full rounded-2xl mb-2 object-cover max-h-48 border-2 border-sky-50" />}
                <p className="text-lg leading-relaxed">{m.text}</p>
              </div>
              {m.sender === 'ai' && (
                <button 
                  onClick={() => { sounds.playClick(); playAIResponse(m.text, m.id); }}
                  className={`mt-2 w-10 h-10 rounded-full flex items-center justify-center shadow-md transition-all active:scale-90 ${isSpeaking === m.id ? 'bg-blue-500 text-white animate-pulse' : 'bg-white text-blue-500 hover:bg-blue-50 border-2 border-sky-50'}`}
                  title="Listen again"
                >
                  <i className={`fa-solid ${isSpeaking === m.id ? 'fa-waveform' : 'fa-volume-high'}`}></i>
                </button>
              )}
            </div>
          </div>
        ))}
        {isLoading && <div className="flex justify-start"><div className="bg-white border-2 border-sky-100 rounded-3xl p-4 flex gap-2"><div className="w-2 h-2 bg-sky-400 rounded-full animate-bounce"></div><div className="w-2 h-2 bg-sky-400 rounded-full animate-bounce [animation-delay:-0.15s]"></div><div className="w-2 h-2 bg-sky-400 rounded-full animate-bounce [animation-delay:-0.3s]"></div></div></div>}
        <div ref={messagesEndRef} />
      </main>

      {undoData && (
        <div className="absolute bottom-32 left-1/2 -translate-x-1/2 z-20 animate-in fade-in slide-in-from-bottom-4 duration-300">
          <button onClick={handleUndo} className="flex items-center gap-2 bg-gray-800 text-white px-5 py-2.5 rounded-full shadow-2xl hover:bg-gray-700 active:scale-95 transition-all group border-2 border-gray-600">
            <i className="fa-solid fa-rotate-left group-hover:rotate-[-45deg] transition-transform text-orange-400"></i>
            <span className="font-bold text-sm">{t.undo}</span>
            <div className="w-5 h-5 relative flex items-center justify-center ml-1"><svg className="absolute inset-0 w-full h-full -rotate-90"><circle cx="10" cy="10" r="8" fill="none" stroke="rgba(255,255,255,0.2)" strokeWidth="2" /><circle cx="10" cy="10" r="8" fill="none" stroke="white" strokeWidth="2" strokeDasharray="50.26" className="animate-[undo-timer_7s_linear_forwards]" /></svg></div>
          </button>
        </div>
      )}

      <footer className="p-4 bg-white border-t-4 border-sky-100 space-y-4">
        {inputText.length === 0 && !isLoading && points > 0 && (
          <div className="grid grid-cols-3 gap-2">
            {EXAMPLE_TASKS.map(task => (
              <button 
                key={task.id} 
                onClick={() => handleSendMessage(`${lang === 'ar' ? 'أنا أقوم بـ ' : 'I am doing '}${task.label[lang]}!`)} 
                className={`flex-shrink-0 px-2 py-2 rounded-2xl border-2 text-[10px] font-black shadow-sm transition-all active:scale-95 leading-tight ${task.color}`}
              >
                {task.emoji}<br/>{task.label[lang]}
              </button>
            ))}
          </div>
        )}

        {points <= 0 && !showPayment && !showParentGate && (
          <div className="bg-red-50 p-3 rounded-2xl border-2 border-red-200 text-center">
            <p className="text-red-600 font-bold mb-2">{t.outOfHearts}</p>
            <button onClick={handleOpenParentGate} className="bg-pink-500 hover:bg-pink-600 text-white px-6 py-2 rounded-full font-bold shadow-lg transition-all">{t.getHearts} {TOP_UP_COST}</button>
          </div>
        )}

        <div className="flex flex-col gap-3">
          <div className="relative">
            <input 
              type="text" 
              value={inputText} 
              onChange={(e) => setInputText(e.target.value)} 
              onKeyDown={(e) => e.key === 'Enter' && handleSendMessage()} 
              placeholder={isListening ? t.listening : t.placeholder} 
              disabled={points <= 0} 
              className="w-full h-14 pl-4 pr-14 rounded-2xl border-2 border-sky-100 focus:border-blue-400 focus:outline-none text-lg disabled:bg-gray-50 placeholder:text-gray-300" 
            />
            <button 
              onClick={() => handleSendMessage()} 
              disabled={isLoading || !inputText.trim() || points <= 0} 
              className={`absolute ${lang === 'ar' ? 'left-2' : 'right-2'} top-2 w-10 h-10 bg-blue-500 hover:bg-blue-600 text-white rounded-xl flex items-center justify-center transition-all disabled:opacity-50`}
            >
              <i className="fa-solid fa-paper-plane"></i>
            </button>
          </div>

          <div className="flex gap-3">
            <button 
              onClick={() => { sounds.playClick(); fileInputRef.current?.click(); }} 
              disabled={isLoading || points <= 0} 
              className="flex-1 h-14 bg-yellow-400 hover:bg-yellow-500 text-white rounded-2xl flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50 font-bold"
              title={t.snapProgress}
            >
              <i className="fa-solid fa-camera text-xl"></i>
              <span className="text-sm">{t.snapProgress}</span>
            </button>
            
            <button 
              onClick={toggleListening} 
              disabled={isLoading || points <= 0} 
              className={`flex-1 h-14 rounded-2xl flex items-center justify-center gap-2 shadow-lg transition-all active:scale-95 disabled:opacity-50 font-bold ${isListening ? 'bg-red-500 text-white animate-pulse border-4 border-red-200' : 'bg-indigo-400 hover:bg-indigo-500 text-white'}`}
              title={t.speakToFriend}
            >
              <i className={`fa-solid ${isListening ? 'fa-microphone-slash' : 'fa-microphone'} text-xl`}></i>
              <span className="text-sm">{t.speakToFriend}</span>
            </button>
          </div>
          
          <input type="file" ref={fileInputRef} onChange={handleFileChange} accept="image/*" capture="environment" className="hidden" />
        </div>
      </footer>

      {showParentGate && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-[40px] p-8 max-w-sm w-full text-center shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="text-5xl mb-4">🔒</div>
            <h2 className="text-2xl font-extrabold text-gray-800 mb-2">{t.parentGateTitle}</h2>
            <p className="text-gray-600 mb-6 font-medium">{t.parentGateDesc}</p>
            <div className="mb-6">
              <div className="text-3xl font-black text-blue-600 mb-4 tracking-widest">{parentGateQuestion.q} = ?</div>
              <input
                type="number"
                value={parentGateInput}
                onChange={(e) => setParentGateInput(e.target.value)}
                placeholder={t.parentGateHint}
                onKeyDown={(e) => e.key === 'Enter' && handleVerifyParentGate()}
                className={`w-full text-center h-14 rounded-2xl border-2 focus:outline-none text-2xl ${parentGateError ? 'border-red-400 animate-shake' : 'border-sky-100 focus:border-blue-400'}`}
              />
              {parentGateError && <p className="text-red-500 font-bold mt-2 text-sm">{t.wrongAnswer}</p>}
            </div>
            <div className="space-y-3">
              <button onClick={handleVerifyParentGate} className="w-full bg-blue-500 hover:bg-blue-600 text-white text-xl font-bold py-4 rounded-2xl shadow-lg transform active:scale-95 transition-all">{t.confirm}</button>
              <button onClick={() => { sounds.playClick(); setShowParentGate(false); }} className="w-full text-gray-400 font-bold py-2 hover:text-gray-600 transition-colors">{t.later}</button>
            </div>
          </div>
        </div>
      )}

      {showPayment && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/60 backdrop-blur-sm">
          <div className="bg-white rounded-[40px] p-8 max-w-sm w-full text-center shadow-2xl animate-in zoom-in-95 duration-200">
            <div className="text-7xl mb-6">💖</div>
            <h2 className="text-3xl font-extrabold text-gray-800 mb-2">{t.needBoost}</h2>
            <p className="text-gray-600 mb-8 font-medium">{t.boostDesc}</p>
            <div className="space-y-3">
              <button onClick={handleBuyPoints} className="w-full bg-gradient-to-r from-pink-500 to-rose-500 hover:from-pink-600 hover:to-rose-600 text-white text-xl font-bold py-4 rounded-2xl shadow-lg transform active:scale-95 transition-all">{t.buy} {TOP_UP_COST}</button>
              <button onClick={() => { sounds.playClick(); setShowPayment(false); }} className="w-full text-gray-400 font-bold py-2 hover:text-gray-600 transition-colors">{t.later}</button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;
