export type WeatherType = 'sun' | 'drizzle' | 'storm' | 'strike';

export type TransportMode = 'walk' | 'bus' | 'metro' | 'car_uber';

export type GamePhase =
  | 'title'
  | 'endless_arcade'
  | 'morning'
  | 'weekend'
  | 'commute_runner'
  | 'commute_bus_chase'
  | 'commute_metro'
  | 'commute_car_traffic'
  | 'work'
  | 'event'
  | 'night'
  | 'day_summary'
  | 'victory'
  | 'gameover';

export type CarolMood = 'neutral' | 'happy' | 'stressed' | 'gelato' | 'coffee' | 'panic';

export type UpgradeId =
  | 'umbrella'
  | 'sneakers'
  | 'bilhete_unico'
  | 'decoy_phone'
  | 'car_insurance'
  | 'noise_cancel';

export interface GameStats {
  energy: number; // 0..100
  sanity: number; // 0..100
  money: number; // can go negative down to -300
  rhLives: number; // 0..3
}

export interface RunCounters {
  gelatosEaten: number;
  coffeesDrunk: number;
  busesCaught: number;
  carHitsSurvived: number;
  assaultsDodged: number;
  perfectWorkDays: number;
  stormsSurvived: number;
  totalMoneySpent: number;
  weekendBarVisits?: number;
}

export interface GameState {
  day: number;
  endlessMode: boolean;
  phase: GamePhase;
  weather: WeatherType;
  stats: GameStats;
  upgrades: Record<UpgradeId, boolean>;
  counters: RunCounters;
  activeEventId: string | null;
  usedEventIds: string[];
  dayLog: string[];
  lastTransport: TransportMode | null;
  carolMood: CarolMood;
  carolQuote: string;
  gameOverReason: string | null;
  score: number;
  bestDay: number;
  bestScore: number;
  unlockedAchievements: string[];
  boughtTonightCount: number;
}

export interface MinigameResult {
  success: boolean;
  score: number;
  energyDelta: number;
  sanityDelta: number;
  moneyDelta: number;
  rhDelta: number;
  summary: string;
  perfect?: boolean;
}

export interface ShopItem {
  id: string;
  name: string;
  category: 'gelateria' | 'cafeteria' | 'upgrades';
  price: number;
  description: string;
  emoji: string;
  energyDelta?: number;
  sanityDelta?: number;
  upgradeId?: UpgradeId;
  moodOnBuy?: CarolMood;
  quoteOnBuy?: string;
}

export interface EventChoice {
  label: string;
  hint: string;
  requiresUpgrade?: UpgradeId;
  consumeUpgrade?: UpgradeId;
  minMoney?: number;
  energyDelta: number;
  sanityDelta: number;
  moneyDelta: number;
  rhDelta?: number;
  outcomeText: string;
  mood?: CarolMood;
  counterKey?: keyof RunCounters;
}

export interface GameEvent {
  id: string;
  title: string;
  emoji: string;
  description: string;
  weatherFilter?: WeatherType[];
  minDay?: number;
  choices: EventChoice[];
}

export interface Achievement {
  id: string;
  title: string;
  description: string;
  emoji: string;
}

export interface EndlessRunRecord {
  meters: number;
  score: number;
  zone: string;
}
