
export type CharacterType = 'Panda' | 'Astronaut' | 'Fox';
export type Language = 'en' | 'ar';

export interface Message {
  id: string;
  sender: 'ai' | 'user';
  text: string;
  image?: string;
}

export enum GameState {
  CHARACTER_SELECT = 'CHARACTER_SELECT',
  IDLE = 'IDLE',
  VERIFYING = 'VERIFYING',
  SUCCESS = 'SUCCESS',
  OUT_OF_POINTS = 'OUT_OF_POINTS',
  ACHIEVEMENTS = 'ACHIEVEMENTS'
}

export interface CharacterConfig {
  name: Record<Language, string>;
  emoji: string;
  color: string;
  bg: string;
  description: Record<Language, string>;
  voiceName: string;
}

export interface Achievement {
  id: string;
  icon: string;
  color: string;
  name: Record<Language, string>;
  description: Record<Language, string>;
}

export interface UserProgress {
  stars: number;
  streak: number;
  lastDate: string | null;
  level: number;
  unlockedAchievements: string[];
  consecutiveTasks: number;
}
