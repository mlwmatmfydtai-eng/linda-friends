
import { CharacterType, CharacterConfig, Language, Achievement } from './types';

export const CHARACTERS: Record<CharacterType, CharacterConfig> = {
  Panda: {
    name: { en: 'Pandi', ar: 'باندي' },
    emoji: '🐼',
    color: 'text-gray-800',
    bg: 'bg-white',
    description: { 
      en: 'The super wise panda who loves bamboo and books!', 
      ar: 'الباندا الحكيم الذي يحب الخيزران والكتب!' 
    },
    voiceName: 'Charon'
  },
  Astronaut: {
    name: { en: 'Astro', ar: 'أسترو' },
    emoji: '👨‍🚀',
    color: 'text-blue-600',
    bg: 'bg-blue-100',
    description: { 
      en: 'An explorer from the stars here to help you learn!', 
      ar: 'مستكشف من النجوم هنا لمساعدتك في التعلم!' 
    },
    voiceName: 'Zephyr'
  },
  Fox: {
    name: { en: 'Foxy', ar: 'فوكسي' },
    emoji: '🦊',
    color: 'text-orange-500',
    bg: 'bg-orange-100',
    description: { 
      en: 'The cleverest fox in the forest, ready for study time!', 
      ar: 'أذكى ثعلب في الغابة، مستعد لوقت الدراسة!' 
    },
    voiceName: 'Puck'
  }
};

export const AVAILABLE_VOICES = [
  { id: 'Puck', label: { en: 'Energetic', ar: 'نشيط' } },
  { id: 'Charon', label: { en: 'Gentle', ar: 'لطيف' } },
  { id: 'Kore', label: { en: 'Cheerful', ar: 'مبتهج' } },
  { id: 'Fenrir', label: { en: 'Brave', ar: 'شجاع' } },
  { id: 'Zephyr', label: { en: 'Calm', ar: 'هادئ' } },
];

export const BUBBLE_COLORS = [
  { name: 'White', bg: 'bg-white', text: 'text-gray-800', border: 'border-sky-100' },
  { name: 'Pink', bg: 'bg-pink-100', text: 'text-pink-900', border: 'border-pink-200' },
  { name: 'Green', bg: 'bg-green-100', text: 'text-green-900', border: 'border-green-200' },
  { name: 'Yellow', bg: 'bg-yellow-100', text: 'text-yellow-900', border: 'border-yellow-200' },
  { name: 'Blue', bg: 'bg-blue-100', text: 'text-blue-900', border: 'border-blue-200' },
  { name: 'Purple', bg: 'bg-purple-100', text: 'text-purple-900', border: 'border-purple-200' },
];

export const INITIAL_POINTS = 5;
export const TOP_UP_COST = '5 SAR';

export const TRANSLATIONS = {
  en: {
    title: "Linda Friends",
    choose: "Choose your study companion:",
    hearts: "Hearts",
    undo: "Undo last message",
    outOfHearts: "Oh no! You're out of hearts!",
    getHearts: "Get More Hearts for",
    needBoost: "Need a Boost?",
    boostDesc: "Get 5 Hearts to keep playing and learning with your friend!",
    buy: "Buy for",
    later: "Maybe later",
    listening: "Listening...",
    placeholder: "Tell me what you're doing...",
    readyToLearn: "Ready to Learn!",
    thinking: "Thinking...",
    dayStreak: "Day Streak",
    totalStars: "Total Stars",
    lvl: "LVL",
    snapProgress: "Snap your progress!",
    speakToFriend: "Speak to your friend!",
    cameraCheck: "Camera Check!",
    verifying: "Verifying...",
    nextLevel: "Progress to Next Level",
    achievements: "Achievements",
    locked: "Locked",
    unlocked: "Unlocked!",
    goBack: "Go Back",
    newAchievement: "New Achievement Unlocked!",
    parentGateTitle: "Parents Only",
    parentGateDesc: "Please solve this math problem to continue:",
    parentGateHint: "Enter the answer",
    confirm: "Confirm",
    wrongAnswer: "Oops! Try again.",
    changeCharacter: "Change Friend",
    changeColor: "Bubble Color",
    changeVoice: "Voice",
    startLearning: "Start Learning!",
    chooseVoice: "Pick a Voice:"
  },
  ar: {
    title: "ليندا فريندز",
    choose: "اختر رفيق الدراسة الخاص بك:",
    hearts: "قلوب",
    undo: "تراجع عن الرسالة الأخيرة",
    outOfHearts: "أوه لا! لقد نفدت القلوب!",
    getHearts: "احصل على المزيد من القلوب بـ",
    needBoost: "هل تحتاج إلى دفعة؟",
    boostDesc: "احصل على 5 قلوب لمواصلة اللعب والتعلم مع صديقك!",
    buy: "شراء بـ",
    later: "ربما لاحقاً",
    listening: "جاري الاستماع...",
    placeholder: "أخبرني ماذا تفعل الآن...",
    readyToLearn: "مستعد للتعلم!",
    thinking: "جاري التفكير...",
    dayStreak: "أيام متتالية",
    totalStars: "إجمالي النجوم",
    lvl: "مستوى",
    snapProgress: "صور تقدمك!",
    speakToFriend: "تحدث مع صديقك!",
    cameraCheck: "فحص الكاميرا!",
    verifying: "جاري التحقق...",
    nextLevel: "التقدم للمستوى التالي",
    achievements: "الإنجازات",
    locked: "مغلق",
    unlocked: "تم الفتح!",
    goBack: "العودة",
    newAchievement: "تم فتح إنجاز جديد!",
    parentGateTitle: "للآباء فقط",
    parentGateDesc: "يرجى حل هذه المسألة الرياضية للمتابعة:",
    parentGateHint: "أدخل الإجابة",
    confirm: "تأكيد",
    wrongAnswer: "عذراً! حاول مرة أخرى.",
    changeCharacter: "تغيير الصديق",
    changeColor: "لون الفقاعة",
    changeVoice: "الصوت",
    startLearning: "ابدأ التعلم!",
    chooseVoice: "اختر صوتاً:"
  }
};

export const ACHIEVEMENTS: Achievement[] = [
  {
    id: 'streak_7',
    icon: '🔥',
    color: 'bg-orange-100 border-orange-200 text-orange-600',
    name: { en: 'Week Warrior', ar: 'محارب الأسبوع' },
    description: { en: 'Maintain a 7-day streak', ar: 'حافظ على سلسلة لمدة 7 أيام' }
  },
  {
    id: 'tasks_5',
    icon: '🎯',
    color: 'bg-blue-100 border-blue-200 text-blue-600',
    name: { en: 'High Five', ar: 'هاي فايف' },
    description: { en: 'Complete 5 tasks in a row', ar: 'أكمل 5 مهام متتالية' }
  },
  {
    id: 'stars_50',
    icon: '⭐',
    color: 'bg-yellow-100 border-yellow-200 text-yellow-600',
    name: { en: 'Star Master', ar: 'سيد النجوم' },
    description: { en: 'Earn 50 total stars', ar: 'اكسب 50 نجمة إجمالاً' }
  },
  {
    id: 'first_task',
    icon: '🚀',
    color: 'bg-green-100 border-green-200 text-green-600',
    name: { en: 'Lift Off', ar: 'الانطلاق' },
    description: { en: 'Complete your first study verification', ar: 'أكمل أول عملية تحقق من الدراسة' }
  }
];

export const EXAMPLE_TASKS = [
  { id: 'math', label: { en: 'Math Homework', ar: 'واجب الرياضيات' }, emoji: '➗', color: 'bg-blue-100 text-blue-600 border-blue-200' },
  { id: 'reading', label: { en: 'Reading a Book', ar: 'قراءة كتاب' }, emoji: '📖', color: 'bg-green-100 text-green-600 border-green-200' },
  { id: 'writing', label: { en: 'Writing Practice', ar: 'تدريب الكتابة' }, emoji: '✍️', color: 'bg-purple-100 text-purple-600 border-purple-200' },
  { id: 'science', label: { en: 'Science Project', ar: 'مشروع العلوم' }, emoji: '🧪', color: 'bg-yellow-100 text-yellow-600 border-yellow-200' },
  { id: 'drawing', label: { en: 'Drawing Art', ar: 'رسم فني' }, emoji: '🎨', color: 'bg-pink-100 text-pink-600 border-pink-200' },
  { id: 'coding', label: { en: 'Coding Games', ar: 'برمجة ألعاب' }, emoji: '💻', color: 'bg-sky-100 text-sky-600 border-sky-200' },
];
