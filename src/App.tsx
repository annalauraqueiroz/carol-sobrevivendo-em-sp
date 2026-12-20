import { useCallback, useEffect, useState } from 'react';
import {
  CarolMood,
  EndlessRunRecord,
  EventChoice,
  GameEvent,
  GameState,
  MinigameResult,
  RunCounters,
  ShopItem,
  TransportMode,
  UpgradeId,
  WeatherType,
} from './types/game';
import { GAME_EVENTS } from './data/events';
import { ACHIEVEMENTS } from './data/achievements';
import { audio } from './engine/audio';
import { HudBar } from './components/HudBar';
import { TitleScreen } from './components/TitleScreen';
import { MorningScreen } from './components/MorningScreen';
import { WeekendScreen, WeekendChoiceResult } from './components/WeekendScreen';
import { EventScreen } from './components/EventScreen';
import { NightHub } from './components/NightHub';
import { EndScreen } from './components/EndScreen';
import { FariaLimaRunner } from './components/minigames/FariaLimaRunner';
import { BusMapChase } from './components/minigames/BusMapChase';
import { MetroSurvival } from './components/minigames/MetroSurvival';
import { CarTraffic } from './components/minigames/CarTraffic';
import { OfficeChaos } from './components/minigames/OfficeChaos';
import { DesktopChaos } from './components/minigames/DesktopChaos';
import { EndlessFariaLima } from './components/minigames/EndlessFariaLima';

const SAVE_KEY = 'carol_sp_save_v1';
const META_KEY = 'carol_sp_meta_v1';

interface MetaSave {
  bestDay: number;
  bestScore: number;
  bestDistance: number;
  bestDesktopTasks: number;
  topRuns: EndlessRunRecord[];
  unlockedAchievements: string[];
}

function loadMeta(): MetaSave {
  try {
    const raw = localStorage.getItem(META_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as Partial<MetaSave>;
      return {
        bestDay: parsed.bestDay || 1,
        bestScore: parsed.bestScore || 0,
        bestDistance: parsed.bestDistance || 0,
        bestDesktopTasks: parsed.bestDesktopTasks || 0,
        topRuns: parsed.topRuns || [],
        unlockedAchievements: parsed.unlockedAchievements || [],
      };
    }
  } catch {
    // ignore
  }
  return { bestDay: 1, bestScore: 0, bestDistance: 0, bestDesktopTasks: 0, topRuns: [], unlockedAchievements: [] };
}

function saveMeta(meta: MetaSave) {
  try {
    localStorage.setItem(META_KEY, JSON.stringify(meta));
  } catch {
    // ignore
  }
}

function loadSavedRun(): GameState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (raw) {
      const parsed = JSON.parse(raw) as GameState;
      if (
        parsed &&
        parsed.day >= 1 &&
        parsed.phase !== 'gameover' &&
        parsed.phase !== 'title' &&
        parsed.phase !== 'endless_arcade'
      ) {
        return parsed;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

function clamp(val: number, min: number, max: number) {
  return Math.max(min, Math.min(max, val));
}

function isWeekendDay(day: number): boolean {
  return day % 7 === 6 || day % 7 === 0;
}

function rollWeather(day: number): WeatherType {
  if (day === 12 || day === 19 || day === 30) return 'storm';
  if (day === 26) return 'strike';
  const r = Math.random();
  if (day <= 5) {
    if (r < 0.55) return 'sun';
    if (r < 0.9) return 'drizzle';
    return 'storm';
  }
  if (r < 0.34) return 'sun';
  if (r < 0.66) return 'drizzle';
  if (r < 0.88) return 'storm';
  return 'strike';
}

function getMorningQuote(day: number, weather: WeatherType, sanity: number, energy: number): { quote: string; mood: CarolMood } {
  if (sanity <= 30) {
    return { quote: 'Minha sanidade tá por um fio... hoje eu PRECISO de um gelato ou café!', mood: 'stressed' };
  }
  if (energy <= 30) {
    return { quote: 'Dormi pouco e já tô só o pó. Um espresso na cafeteria cairia muito bem...', mood: 'stressed' };
  }
  if (day === 1) {
    return { quote: 'Dia 1 do mês! Óculos vermelhos limpos, camisa social passada. Bora encarar a Faria Lima!', mood: 'happy' };
  }
  if (day === 15) {
    return { quote: 'Dia 15! Caiu a quinzena na conta! Hoje dá até pra passar na gelateria sem culpa!', mood: 'happy' };
  }
  if (weather === 'storm') {
    return { quote: 'Céu preto em São Paulo... alerta total de enchente na Faria Lima!', mood: 'panic' };
  }
  if (weather === 'strike') {
    return { quote: 'Greve e trânsito travado em SP! Hoje vai ser teste de sobrevivência nível hard!', mood: 'stressed' };
  }
  if (weather === 'drizzle') {
    return { quote: 'Clássica garoa paulistana. Bom dia pra tomar um cafezinho antes de sair.', mood: 'neutral' };
  }
  return { quote: 'Solzinho em SP (por enquanto, daqui 20 min pode chover). Como vamos trabalhar hoje?', mood: 'neutral' };
}

function createFreshState(meta: MetaSave): GameState {
  const weather: WeatherType = 'sun';
  const morning = getMorningQuote(1, weather, 85, 90);
  return {
    day: 1,
    endlessMode: false,
    phase: 'morning',
    weather,
    stats: {
      energy: 90,
      sanity: 85,
      money: 1100,
      rhLives: 3,
    },
    upgrades: {
      umbrella: false,
      sneakers: false,
      bilhete_unico: false,
      decoy_phone: false,
      car_insurance: false,
      noise_cancel: false,
    },
    counters: {
      gelatosEaten: 0,
      coffeesDrunk: 0,
      busesCaught: 0,
      carHitsSurvived: 0,
      assaultsDodged: 0,
      perfectWorkDays: 0,
      stormsSurvived: 0,
      totalMoneySpent: 0,
      weekendBarVisits: 0,
    },
    activeEventId: null,
    usedEventIds: [],
    dayLog: [],
    lastTransport: null,
    carolMood: morning.mood,
    carolQuote: morning.quote,
    gameOverReason: null,
    score: 0,
    bestDay: meta.bestDay,
    bestScore: meta.bestScore,
    unlockedAchievements: meta.unlockedAchievements,
    boughtTonightCount: 0,
  };
}

function pickRandomEvent(state: GameState): GameEvent {
  // Prioritize Carol's iconic "car_hit" event if she took car/uber or around day 5-8 and hasn't seen it yet
  if (
    !state.usedEventIds.includes('car_hit') &&
    ((state.lastTransport === 'car_uber' && Math.random() < 0.65) || (state.day >= 5 && Math.random() < 0.35))
  ) {
    const carHit = GAME_EVENTS.find((e) => e.id === 'car_hit');
    if (carHit) return carHit;
  }

  let pool = GAME_EVENTS.filter((ev) => {
    if (ev.minDay && state.day < ev.minDay) return false;
    if (ev.weatherFilter && !ev.weatherFilter.includes(state.weather)) return false;
    return !state.usedEventIds.includes(ev.id);
  });

  if (pool.length === 0) {
    pool = GAME_EVENTS.filter((ev) => !ev.weatherFilter || ev.weatherFilter.includes(state.weather));
  }
  return pool[Math.floor(Math.random() * pool.length)];
}

function checkGameOver(stats: GameState['stats']): string | null {
  if (stats.energy <= 0) {
    return 'BURNOUT PAULISTANO! A energia da Carol zerou no meio da Faria Lima e ela cochilou na mesa do escritório.';
  }
  if (stats.sanity <= 0) {
    return 'CORINGOU NA FARIA LIMA! A sanidade chegou a 0% — Carol largou o Excel, comprou um pote de gelato e foi morar na praia.';
  }
  if (stats.money < -300) {
    return 'NOME NO SERASA! O cheque especial estourou o limite de -R$ 300 com tantos boletos, dinâmica e cafés superfaturados.';
  }
  if (stats.rhLives <= 0) {
    return 'DEMITIDA POR "FIT CULTURAL"! Depois de 3 advertências do RH, Carol recebeu o famoso convite para uma call rápida de desligamento.';
  }
  return null;
}

export default function App() {
  const [meta, setMeta] = useState<MetaSave>(() => loadMeta());
  const [savedRun, setSavedRun] = useState<GameState | null>(() => loadSavedRun());
  const [state, setState] = useState<GameState>(() => ({
    ...createFreshState(loadMeta()),
    phase: 'title',
  }));
  const [muted, setMuted] = useState<boolean>(() => audio.isMuted());
  const [toast, setToast] = useState<string | null>(null);
  const [showAchievements, setShowAchievements] = useState(false);
  const [workMode, setWorkMode] = useState<'choose' | 'office' | 'endless'>('choose');

  const handleRecordDistance = useCallback((record: EndlessRunRecord) => {
    setMeta((prev) => {
      const nextTop = [...prev.topRuns, record]
        .sort((a, b) => b.meters - a.meters)
        .slice(0, 5);
      const updated: MetaSave = {
        ...prev,
        bestDistance: Math.max(prev.bestDistance, record.meters),
        bestScore: Math.max(prev.bestScore, record.score),
        topRuns: nextTop,
      };
      saveMeta(updated);
      return updated;
    });
  }, []);

  const handleRecordDesktopTasks = useCallback((tasks: number, score: number) => {
    setMeta((prev) => {
      const updated: MetaSave = {
        ...prev,
        bestDesktopTasks: Math.max(prev.bestDesktopTasks, tasks),
        bestScore: Math.max(prev.bestScore, score),
      };
      saveMeta(updated);
      return updated;
    });
  }, []);

  const showToast = useCallback((msg: string) => {
    setToast(msg);
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 3200);
    return () => clearTimeout(t);
  }, [toast]);

  // Persist active run & check achievements whenever state updates
  const evaluateAndPersist = useCallback(
    (next: GameState): GameState => {
      const unlocked = new Set(next.unlockedAchievements);
      const newlyUnlocked: string[] = [];

      const unlock = (id: string) => {
        if (!unlocked.has(id)) {
          unlocked.add(id);
          newlyUnlocked.push(id);
        }
      };

      if (next.counters.gelatosEaten >= 4) unlock('sommelier_gelato');
      if (next.counters.coffeesDrunk >= 4) unlock('cafeina_pura');
      if (next.day >= 30 && (next.phase === 'victory' || next.endlessMode)) unlock('sobrevivente_sp');
      if (next.counters.carHitsSurvived >= 1) unlock('seguro_em_dia');
      if (next.counters.assaultsDodged >= 1) unlock('ninja_assalto');
      if (next.counters.perfectWorkDays >= 5) unlock('semana_perfeita');
      if ((next.counters.weekendBarVisits || 0) >= 1) unlock('role_barzinho');
      if (next.day >= 35) unlock('lenda_infinita');

      const bestDay = Math.max(next.bestDay, next.day);
      const bestScore = Math.max(next.bestScore, next.score);
      const unlockedList = Array.from(unlocked);

      const finalState: GameState = {
        ...next,
        bestDay,
        bestScore,
        unlockedAchievements: unlockedList,
      };

      const updatedMeta: MetaSave = {
        bestDay,
        bestScore,
        bestDistance: meta.bestDistance,
        bestDesktopTasks: meta.bestDesktopTasks,
        topRuns: meta.topRuns,
        unlockedAchievements: unlockedList,
      };
      setMeta(updatedMeta);
      saveMeta(updatedMeta);

      if (newlyUnlocked.length > 0) {
        const ach = ACHIEVEMENTS.find((a) => a.id === newlyUnlocked[0]);
        if (ach) {
          audio.playVictory();
          showToast(`🏆 CONQUISTA: ${ach.emoji} ${ach.title}!`);
        }
      }

      if (finalState.phase !== 'title' && finalState.phase !== 'gameover') {
        try {
          localStorage.setItem(SAVE_KEY, JSON.stringify(finalState));
          setSavedRun(finalState);
        } catch {
          // ignore
        }
      } else if (finalState.phase === 'gameover') {
        try {
          localStorage.removeItem(SAVE_KEY);
          setSavedRun(null);
        } catch {
          // ignore
        }
      }

      return finalState;
    },
    [showToast, meta.bestDistance, meta.bestDesktopTasks, meta.topRuns]
  );

  const applyAndCheck = useCallback(
    (updater: (prev: GameState) => GameState) => {
      setState((prev) => {
        const updated = updater(prev);
        const failReason =
          updated.phase !== 'title' && updated.phase !== 'gameover' && updated.phase !== 'victory'
            ? checkGameOver(updated.stats)
            : null;
        if (failReason) {
          audio.playGameOver();
          return evaluateAndPersist({
            ...updated,
            phase: 'gameover',
            gameOverReason: failReason,
            carolMood: 'panic',
          });
        }
        return evaluateAndPersist(updated);
      });
    },
    [evaluateAndPersist]
  );

  const handleToggleMute = () => {
    const nextMuted = audio.toggleMute();
    setMuted(nextMuted);
    if (!nextMuted) audio.playClick();
  };

  const handleStartNew = () => {
    audio.playClick();
    const fresh = createFreshState(meta);
    setState(evaluateAndPersist(fresh));
  };

  const handleContinue = () => {
    if (!savedRun) return;
    audio.playClick();
    // If saved mid-minigame, return cleanly to morning/work/night
    const safePhase =
      savedRun.phase === 'commute_runner' ||
      savedRun.phase === 'commute_bus_chase' ||
      savedRun.phase === 'commute_metro' ||
      savedRun.phase === 'commute_car_traffic'
        ? 'morning'
        : savedRun.phase;
    setState({ ...savedRun, phase: safePhase });
  };

  const handleMorningCoffee = (price: number, energy: number, sanity: number, name: string) => {
    audio.playBuy();
    applyAndCheck((prev) => ({
      ...prev,
      stats: {
        ...prev.stats,
        money: prev.stats.money - price,
        energy: clamp(prev.stats.energy + energy, 0, 100),
        sanity: clamp(prev.stats.sanity + sanity, 0, 100),
      },
      counters: {
        ...prev.counters,
        coffeesDrunk: prev.counters.coffeesDrunk + 1,
        totalMoneySpent: prev.counters.totalMoneySpent + price,
      },
      dayLog: [...prev.dayLog, `☕ ${name} antes do trampo (-R$ ${price}, +${energy}⚡, +${sanity}🧠)`],
      carolMood: 'coffee',
      carolQuote: `Delícia! ${name} pago e aprovado. Agora sim tô pronta pra Faria Lima!`,
    }));
  };

  const handleSelectTransport = (mode: TransportMode) => {
    audio.playClick();
    const discount = state.upgrades.bilhete_unico ? 0.6 : 1;
    const busPrice = Math.max(2, Math.round(5 * discount));
    const metroPrice = Math.max(2, Math.round(5 * discount));
    const uberPrice = state.weather === 'storm' || state.weather === 'strike' ? 52 : state.weather === 'drizzle' ? 36 : 28;

    if (mode === 'walk') {
      applyAndCheck((prev) => ({
        ...prev,
        lastTransport: 'walk',
        phase: 'commute_runner',
      }));
      return;
    }

    if (mode === 'metro') {
      applyAndCheck((prev) => ({
        ...prev,
        lastTransport: 'metro',
        stats: { ...prev.stats, money: prev.stats.money - metroPrice },
        counters: { ...prev.counters, totalMoneySpent: prev.counters.totalMoneySpent + metroPrice },
        dayLog: [...prev.dayLog, `🚇 Passagem do Metrô Linha Amarela (-R$ ${metroPrice})`],
        phase: 'commute_metro',
      }));
      return;
    }

    if (mode === 'bus') {
      applyAndCheck((prev) => ({
        ...prev,
        lastTransport: 'bus',
        stats: { ...prev.stats, money: prev.stats.money - busPrice },
        counters: { ...prev.counters, totalMoneySpent: prev.counters.totalMoneySpent + busPrice },
        dayLog: [...prev.dayLog, `🚌 Saiu de casa correndo pro ônibus (-R$ ${busPrice})`],
        phase: 'commute_bus_chase',
      }));
      return;
    }

    // car_uber -> animated São Paulo traffic jam!
    applyAndCheck((prev) => ({
      ...prev,
      lastTransport: 'car_uber',
      stats: {
        ...prev.stats,
        money: prev.stats.money - uberPrice,
      },
      counters: { ...prev.counters, totalMoneySpent: prev.counters.totalMoneySpent + uberPrice },
      dayLog: [...prev.dayLog, `🚗 Foi de Carro/App pela Marginal (-R$ ${uberPrice}).`],
      phase: 'commute_car_traffic',
    }));
  };

  const handleCommuteComplete = useCallback(
    (result: MinigameResult) => {
      applyAndCheck((prev) => ({
        ...prev,
        stats: {
          energy: clamp(prev.stats.energy + result.energyDelta, 0, 100),
          sanity: clamp(prev.stats.sanity + result.sanityDelta, 0, 100),
          money: prev.stats.money + result.moneyDelta,
          rhLives: clamp(prev.stats.rhLives + result.rhDelta, 0, 3),
        },
        counters: {
          ...prev.counters,
          busesCaught: prev.counters.busesCaught + (prev.phase === 'commute_bus_chase' && result.success ? 1 : 0),
        },
        dayLog: [...prev.dayLog, `🚦 ${result.summary}`],
        score: prev.score + result.score,
        phase: 'work',
      }));
    },
    [applyAndCheck]
  );

  const handleWorkComplete = useCallback(
    (result: MinigameResult) => {
      applyAndCheck((prev) => {
        const nextStateBase: GameState = {
          ...prev,
          stats: {
            energy: clamp(prev.stats.energy + result.energyDelta, 0, 100),
            sanity: clamp(prev.stats.sanity + result.sanityDelta, 0, 100),
            money: prev.stats.money + result.moneyDelta,
            rhLives: clamp(prev.stats.rhLives + result.rhDelta, 0, 3),
          },
          counters: {
            ...prev.counters,
            perfectWorkDays: prev.counters.perfectWorkDays + (result.perfect ? 1 : 0),
          },
          dayLog: [...prev.dayLog, `💼 ${result.summary}`],
          score: prev.score + result.score,
        };

        // Pick a São Paulo random event for the day (85% chance every day, 100% on day 1 & special days)
        const triggerEvent = prev.day === 1 || Math.random() < 0.88;
        if (triggerEvent) {
          const ev = pickRandomEvent(nextStateBase);
          return {
            ...nextStateBase,
            activeEventId: ev.id,
            usedEventIds: [...prev.usedEventIds, ev.id],
            phase: 'event',
          };
        }

        return {
          ...nextStateBase,
          phase: 'night',
          carolMood: result.success ? 'happy' : 'stressed',
          carolQuote: result.success
            ? 'Ufa, fim de expediente! Mereço um gelato ou um café pra fechar o dia?'
            : 'Que dia pesado na Faria Lima... preciso recuperar minha sanidade antes de dormir!',
        };
      });
    },
    [applyAndCheck]
  );

  const handleEventResolve = (choice: EventChoice) => {
    applyAndCheck((prev) => {
      const nextUpgrades = { ...prev.upgrades };
      if (choice.consumeUpgrade) {
        nextUpgrades[choice.consumeUpgrade] = false;
      }
      const nextCounters: RunCounters = { ...prev.counters };
      if (choice.counterKey) {
        nextCounters[choice.counterKey] += 1;
      }
      if (choice.moneyDelta < 0) {
        nextCounters.totalMoneySpent += Math.abs(choice.moneyDelta);
      }

      return {
        ...prev,
        upgrades: nextUpgrades,
        counters: nextCounters,
        stats: {
          energy: clamp(prev.stats.energy + choice.energyDelta, 0, 100),
          sanity: clamp(prev.stats.sanity + choice.sanityDelta, 0, 100),
          money: prev.stats.money + choice.moneyDelta,
          rhLives: clamp(prev.stats.rhLives + (choice.rhDelta || 0), 0, 3),
        },
        dayLog: [...prev.dayLog, `⚡ ${choice.outcomeText}`],
        activeEventId: null,
        phase: 'night',
        carolMood: choice.mood || 'neutral',
        carolQuote:
          prev.stats.sanity + choice.sanityDelta < 45
            ? 'Tô precisando de um gelato ou uma cafeteria pra recuperar minha sanidade!'
            : 'Sobrevivi a mais um dia em São Paulo! Passar na gelateria, cafeteria ou dormir?',
      };
    });
  };

  const handleBuyItem = (item: ShopItem) => {
    audio.playBuy();
    applyAndCheck((prev) => {
      const nextUpgrades: Record<UpgradeId, boolean> = { ...prev.upgrades };
      if (item.upgradeId) {
        nextUpgrades[item.upgradeId] = true;
      }
      const nextCounters = {
        ...prev.counters,
        gelatosEaten: prev.counters.gelatosEaten + (item.category === 'gelateria' ? 1 : 0),
        coffeesDrunk: prev.counters.coffeesDrunk + (item.category === 'cafeteria' ? 1 : 0),
        totalMoneySpent: prev.counters.totalMoneySpent + item.price,
      };
      return {
        ...prev,
        upgrades: nextUpgrades,
        counters: nextCounters,
        stats: {
          ...prev.stats,
          money: prev.stats.money - item.price,
          energy: clamp(prev.stats.energy + (item.energyDelta || 0), 0, 100),
          sanity: clamp(prev.stats.sanity + (item.sanityDelta || 0), 0, 100),
        },
        dayLog: [...prev.dayLog, `${item.emoji} Comprou ${item.name} (-R$ ${item.price})`],
        carolMood: item.moodOnBuy || 'happy',
        carolQuote: item.quoteOnBuy || `Comprei ${item.name}!`,
        boughtTonightCount: prev.boughtTonightCount + 1,
      };
    });
  };

  const handleWeekendResolve = (res: WeekendChoiceResult) => {
    applyAndCheck((prev) => ({
      ...prev,
      stats: {
        ...prev.stats,
        energy: clamp(prev.stats.energy + res.energyDelta, 0, 100),
        sanity: clamp(prev.stats.sanity + res.sanityDelta, 0, 100),
        money: prev.stats.money + res.moneyDelta,
      },
      counters: {
        ...prev.counters,
        totalMoneySpent: prev.counters.totalMoneySpent + Math.abs(Math.min(0, res.moneyDelta)),
        weekendBarVisits: (prev.counters.weekendBarVisits || 0) + (res.id === 'barzinho' ? 1 : 0),
        gelatosEaten: prev.counters.gelatosEaten + (res.id === 'passeio' ? 1 : 0),
        coffeesDrunk: prev.counters.coffeesDrunk + (res.id === 'passeio' ? 1 : 0),
      },
      dayLog: [...prev.dayLog, res.logText],
      carolMood: res.mood,
      carolQuote: res.quote,
      score: prev.score + res.scoreBonus,
      phase: 'night',
    }));
  };

  const handleSleep = () => {
    applyAndCheck((prev) => {
      // Check Victory at end of Day 30 (if not already in endless mode)
      if (prev.day === 30 && !prev.endlessMode) {
        audio.playVictory();
        return {
          ...prev,
          stats: {
            ...prev.stats,
            money: prev.stats.money + 3500, // CAIU O SALÁRIO!
          },
          score: prev.score + 1000,
          phase: 'victory',
          carolMood: 'gelato',
        };
      }

      const nextDay = prev.day + 1;
      const nextWeather = rollWeather(nextDay);
      const quinzenaBonus = nextDay === 15 || (nextDay > 30 && nextDay % 15 === 0) ? 450 : 0;
      const nextEnergy = clamp(prev.stats.energy + 34, 0, 100);
      const nextSanity = clamp(prev.stats.sanity + 5, 0, 100);
      const morning = getMorningQuote(nextDay, nextWeather, nextSanity, nextEnergy);

      if (quinzenaBonus > 0) {
        audio.playVictory();
        showToast(`💰 QUINZENA NA CONTA! +R$ ${quinzenaBonus}!`);
      }

      return {
        ...prev,
        day: nextDay,
        weather: nextWeather,
        stats: {
          ...prev.stats,
          energy: nextEnergy,
          sanity: nextSanity,
          money: prev.stats.money + quinzenaBonus,
        },
        counters: {
          ...prev.counters,
          stormsSurvived: prev.counters.stormsSurvived + (prev.weather === 'storm' ? 1 : 0),
        },
        dayLog: quinzenaBonus > 0 ? [`💰 Adiantamento da Quinzena caiu! (+R$ ${quinzenaBonus})`] : [],
        lastTransport: null,
        carolMood: morning.mood,
        carolQuote: morning.quote,
        score: prev.score + 80,
        boughtTonightCount: 0,
        phase: isWeekendDay(nextDay) ? 'weekend' : 'morning',
      };
    });
  };

  const handleContinueEndless = () => {
    applyAndCheck((prev) => {
      const nextDay = prev.day + 1;
      const nextWeather = rollWeather(nextDay);
      const morning = getMorningQuote(nextDay, nextWeather, 90, 90);
      return {
        ...prev,
        day: nextDay,
        endlessMode: true,
        weather: nextWeather,
        stats: {
          ...prev.stats,
          energy: clamp(prev.stats.energy + 45, 0, 100),
          sanity: clamp(prev.stats.sanity + 35, 0, 100),
        },
        dayLog: ['👑 Modo Infinito ativado! Salário na conta, rumo ao recorde de dias em SP!'],
        carolMood: 'happy',
        carolQuote: morning.quote,
        phase: isWeekendDay(nextDay) ? 'weekend' : 'morning',
      };
    });
  };

  const activeEvent = state.activeEventId ? GAME_EVENTS.find((e) => e.id === state.activeEventId) || null : null;

  return (
    <div className="game-shell">
      {toast && <div className="toast-banner">{toast}</div>}

      {showAchievements && (
        <div
          style={{
            position: 'fixed',
            inset: 0,
            background: 'rgba(8, 7, 16, 0.86)',
            zIndex: 90,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            padding: 16,
          }}
          onClick={() => setShowAchievements(false)}
        >
          <div
            className="pixel-box"
            style={{ maxWidth: 520, width: '100%', background: '#1f1c36' }}
            onClick={(e) => e.stopPropagation()}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 12 }}>
              <div className="pixel-title" style={{ fontSize: 12, color: '#ffd166' }}>
                🏆 CONQUISTAS PAULISTANAS
              </div>
              <button className="icon-btn" onClick={() => setShowAchievements(false)}>
                ✖
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
              {ACHIEVEMENTS.map((a) => {
                const ok = state.unlockedAchievements.includes(a.id);
                return (
                  <div
                    key={a.id}
                    className="log-item"
                    style={{
                      borderLeftColor: ok ? '#06d6a0' : '#4a436b',
                      opacity: ok ? 1 : 0.55,
                    }}
                  >
                    <div className="pixel-label" style={{ color: ok ? '#06d6a0' : '#b6b0d6' }}>
                      {ok ? a.emoji : '🔒'} {a.title}
                    </div>
                    <div style={{ fontSize: 18 }}>{a.description}</div>
                  </div>
                );
              })}
            </div>
          </div>
        </div>
      )}

      {state.phase === 'title' ? (
        <TitleScreen
          hasSavedRun={Boolean(savedRun)}
          savedDay={savedRun?.day || 1}
          bestDay={meta.bestDay}
          bestScore={meta.bestScore}
          bestDistance={meta.bestDistance}
          unlockedAchievements={meta.unlockedAchievements}
          muted={muted}
          onToggleMute={handleToggleMute}
          onStartNew={() => {
            setWorkMode('choose');
            handleStartNew();
          }}
          onContinue={() => {
            setWorkMode('choose');
            handleContinue();
          }}
          onStartEndlessArcade={() => {
            audio.playClick();
            setState((prev) => ({ ...prev, phase: 'endless_arcade' }));
          }}
        />
      ) : state.phase === 'endless_arcade' ? (
        <EndlessFariaLima
          mode="arcade"
          bestDistance={meta.bestDistance}
          topRuns={meta.topRuns}
          onRecordDistance={handleRecordDistance}
          onExitArcade={() => setState((prev) => ({ ...prev, phase: 'title' }))}
        />
      ) : (
        <>
          <HudBar
            state={state}
            muted={muted}
            onToggleMute={handleToggleMute}
            onOpenAchievements={() => {
              audio.playClick();
              setShowAchievements(true);
            }}
            onReturnTitle={() => {
              audio.playClick();
              setState((prev) => ({ ...prev, phase: 'title' }));
            }}
          />

          {state.phase === 'morning' && (
            <MorningScreen
              state={state}
              onSelectTransport={handleSelectTransport}
              onMorningCoffee={handleMorningCoffee}
            />
          )}

          {state.phase === 'weekend' && (
            <WeekendScreen state={state} onResolve={handleWeekendResolve} />
          )}

          {state.phase === 'commute_runner' && (
            <FariaLimaRunner
              day={state.day}
              weather={state.weather}
              mode="walk"
              hasSneakers={state.upgrades.sneakers}
              hasUmbrella={state.upgrades.umbrella}
              onComplete={handleCommuteComplete}
            />
          )}

          {state.phase === 'commute_bus_chase' && (
            <BusMapChase
              day={state.day}
              weather={state.weather}
              hasSneakers={state.upgrades.sneakers}
              hasUmbrella={state.upgrades.umbrella}
              onComplete={handleCommuteComplete}
            />
          )}

          {state.phase === 'commute_metro' && (
            <MetroSurvival
              day={state.day}
              weather={state.weather}
              hasNoiseCancel={state.upgrades.noise_cancel}
              onComplete={handleCommuteComplete}
            />
          )}

          {state.phase === 'commute_car_traffic' && (
            <CarTraffic
              day={state.day}
              weather={state.weather}
              hasNoiseCancel={state.upgrades.noise_cancel}
              onComplete={handleCommuteComplete}
            />
          )}

          {state.phase === 'work' && workMode === 'choose' && (
            <div className="pixel-box">
              <div className="pixel-title" style={{ fontSize: 13, color: '#ffd166', marginBottom: 8 }}>
                💼 CHEGOU NA FARIA LIMA! COMO VAI SER O EXPEDIENTE?
              </div>
              <div style={{ fontSize: 19, color: '#b6b0d6', marginBottom: 12 }}>
                Escolha o <strong>Desktop do Caos (Infinito no PC!)</strong> para faturar sem limite ou o{' '}
                <strong>Quiz Rápido</strong> do escritório!
              </div>
              <div className="transport-grid">
                <button
                  className="choice-card"
                  style={{ borderColor: '#ffd166' }}
                  onClick={() => {
                    audio.playClick();
                    setWorkMode('endless');
                  }}
                >
                  <div className="choice-title">
                    <span>💻 DESKTOP DO CAOS</span>
                    <span style={{ color: '#06d6a0' }}>🏆 {meta.bestDesktopTasks}</span>
                  </div>
                  <div className="choice-desc">
                    Simulador infinito no notebook! Fornecedor cobrando NF, chefe no Slack, Excel travando e Faria Limer puxando papo pipocando na tela!
                  </div>
                  <div className="choice-tags">
                    <span className="tag good">R$ ilimitado por demanda!</span>
                    <span className="tag warn">Bata o ponto pra guardar 100%</span>
                  </div>
                </button>

                <button
                  className="choice-card"
                  onClick={() => {
                    audio.playClick();
                    setWorkMode('office');
                  }}
                >
                  <div className="choice-title">
                    <span>📋 CAOS RÁPIDO</span>
                    <span style={{ color: '#4cc9f0' }}>CLÁSSICO</span>
                  </div>
                  <div className="choice-desc">
                    Responda 1 situação por vez em ritmo acelerado (26 situações corporativas!) para ganhar seu bônus/VR diário.
                  </div>
                  <div className="choice-tags">
                    <span className="tag info">1 por vez</span>
                    <span className="tag good">Bônus +VR garantido</span>
                  </div>
                </button>
              </div>
            </div>
          )}

          {state.phase === 'work' && workMode === 'endless' && (
            <DesktopChaos
              day={state.day}
              hasNoiseCancel={state.upgrades.noise_cancel}
              bestTasks={meta.bestDesktopTasks}
              onRecordTasks={handleRecordDesktopTasks}
              onComplete={(res) => {
                setWorkMode('choose');
                handleWorkComplete(res);
              }}
            />
          )}

          {state.phase === 'work' && workMode === 'office' && (
            <OfficeChaos
              day={state.day}
              hasNoiseCancel={state.upgrades.noise_cancel}
              onComplete={(res) => {
                setWorkMode('choose');
                handleWorkComplete(res);
              }}
            />
          )}

          {state.phase === 'event' && activeEvent && (
            <EventScreen event={activeEvent} state={state} onResolve={handleEventResolve} />
          )}

          {state.phase === 'night' && (
            <NightHub state={state} onBuyItem={handleBuyItem} onSleep={handleSleep} />
          )}

          {(state.phase === 'victory' || state.phase === 'gameover') && (
            <EndScreen
              state={state}
              isVictory={state.phase === 'victory'}
              onContinueEndless={handleContinueEndless}
              onRestart={handleStartNew}
            />
          )}
        </>
      )}
    </div>
  );
}
