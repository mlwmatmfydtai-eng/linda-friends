
import React from 'react';
import { Language } from '../types';
import { TRANSLATIONS } from '../constants';

interface Props {
  streak: number;
  stars: number;
  level: number;
  lang: Language;
}

const StreakBadge: React.FC<Props> = ({ streak, stars, level, lang }) => {
  const t = TRANSLATIONS[lang];
  return (
    <div className={`flex flex-col gap-1 ${lang === 'ar' ? 'items-start' : 'items-end'}`}>
      <div className="flex items-center gap-3">
        {/* Level Badge */}
        <div className="bg-yellow-400 text-white px-3 py-0.5 rounded-full text-xs font-black shadow-sm border-2 border-white">
          {t.lvl} {level}
        </div>
        
        {/* Streak Counter */}
        <div className="flex items-center gap-1.5 bg-orange-100 px-3 py-1 rounded-full border-2 border-orange-200 shadow-sm">
          <i className="fa-solid fa-fire text-orange-500 animate-pulse"></i>
          <span className="font-bold text-orange-600 text-sm">{streak} {t.dayStreak}</span>
        </div>
      </div>
      
      {/* Stars Progress */}
      <div className="flex items-center gap-1 px-2">
        <i className="fa-solid fa-star text-yellow-500 text-xs"></i>
        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-tighter">
          {stars} {t.totalStars}
        </span>
      </div>
    </div>
  );
};

export default StreakBadge;
