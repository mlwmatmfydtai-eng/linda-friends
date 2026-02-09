
import React from 'react';

interface Props {
  points: number;
}

const PointDisplay: React.FC<Props> = ({ points }) => {
  return (
    <div className="flex items-center gap-2 bg-white/90 px-4 py-2 rounded-full shadow-md border-2 border-pink-200">
      <div className="flex gap-1">
        {[...Array(5)].map((_, i) => (
          <i
            key={i}
            className={`fa-solid fa-heart text-xl transition-all duration-300 ${
              i < points ? 'text-pink-500 scale-110' : 'text-gray-300'
            }`}
          />
        ))}
      </div>
      <span className="font-bold text-pink-600 ml-1">{points}/5</span>
    </div>
  );
};

export default PointDisplay;
