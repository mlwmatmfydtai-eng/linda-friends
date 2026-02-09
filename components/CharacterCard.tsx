
import React from 'react';
import { CharacterType, Language } from '../types';
import { CHARACTERS } from '../constants';
import { sounds } from '../services/soundService';

interface Props {
  type: CharacterType;
  lang: Language;
  onSelect: (type: CharacterType) => void;
  isImpacted?: boolean;
}

const CharacterCard: React.FC<Props> = ({ type, lang, onSelect, isImpacted }) => {
  const char = CHARACTERS[type];
  return (
    <button
      onClick={() => {
        if (!isImpacted) {
          sounds.playClick();
          onSelect(type);
        }
      }}
      className={`p-6 rounded-[40px] transition-all duration-300 transform ${isImpacted ? 'animate-select-flourish scale-105 border-blue-400' : 'hover:scale-105 border-transparent hover:border-blue-400'} ${char.bg} shadow-xl border-4 flex flex-col items-center text-center gap-4 relative overflow-hidden`}
    >
      {isImpacted && (
        <div className="absolute inset-0 bg-blue-400/10 pointer-events-none animate-pulse"></div>
      )}
      <span className={`text-7xl mb-2 transition-transform duration-500 ${isImpacted ? 'scale-110' : ''}`}>
        {char.emoji}
      </span>
      <div>
        <h3 className={`text-2xl font-black ${char.color}`}>{char.name[lang]}</h3>
        <p className="text-sm text-gray-600 font-medium leading-relaxed mt-2">{char.description[lang]}</p>
      </div>
    </button>
  );
};

export default CharacterCard;
