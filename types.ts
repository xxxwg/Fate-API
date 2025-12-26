
export enum RitualState {
  IDLE = 'IDLE',
  PREPARING = 'PREPARING',
  CONCENTRATING = 'CONCENTRATING',
  DRAWING = 'DRAWING',
  READING = 'READING'
}

export interface TarotCard {
  name: string;
  nameEn: string;
  isReversed: boolean;
  keywords: string[];
  meaning: string;
  guidance: string;
  blessing: string;
  imageUrl?: string;
}

export interface ReadingResult {
  cards: TarotCard[];
  summary: string;
}

export enum SpreadType {
  SINGLE = 'SINGLE',
  THREE_CARDS = 'THREE_CARDS',
  RELATIONSHIP = 'RELATIONSHIP',
  CAREER = 'CAREER'
}
