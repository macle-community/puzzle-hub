/**
 * @fileoverview Layer 3 composable for ludoarena.
 *
 * Wraps the pure domain engine (engine.ts) with infrastructure adapters
 * (GameStore persistence, IHaptics, IAudio). Returns an IViewComposable surface
 * that views consume via createViewGuard.
 *
 * No uni.* API calls here — delegates to injected adapters.
 */

import { shallowRef } from "vue";
import type { GameEvent, IGameEngine, IGamePersistence, IHaptics, IAudio } from "@/games/contracts";
import type { Token, TokenLayout, BoardCell, BaseConfig, DiceFaceConfig, ColorTheme } from "./types";
import {
  COLORS,
  NAMES,
  COLOR_THEMES,
  TRACK,
  START,
  SAFE,
  HOME,
  BASE,
  SPOTS,
  GOAL,
  FINISH,
  BOARD_CELLS,
  BASE_CONFIGS,
  DICE_FACES,
  DICE_SHOW,
  createInitialTokens,
  computeTokenLayouts,
  getMovableTokens,
  getVictims,
  isPlayerFinished,
  getRemainingPlayers,
  getNextActivePlayer,
  rollDieValue,
  chooseBestMove,
  DICE_SHOW as DICE_SHOW_CONST,
} from "./engine";

class LudoArenaEngineAdapter {
  private players: SeatKind[] = ['human', 'cpu', 'cpu', 'cpu'];
  private tokens: Token[] = [];
  private turn: number = 0;
  private diceValue: number = 1;
  private sixes: number = 0;
  private winners: number[] = [];
  private phase: 'menu' | 'roll' | 'busy' | 'choose' = 'menu';
  private statusInfo: string = 'Choose players to begin';
  private movableKeys: string[] = [];
  private isDiceRolling: boolean = false;
  private cubeTransform: string = 'perspective(420px) translateZ(-22px) rotateX(-14deg) rotateY(18deg)';
  private gameId: number = 0;
  private spinX: number = 0;
  private spinY: number = 0;

  constructor() {
    // Initialize with default: human + 3 cpu
    this.players = ['human', 'cpu', 'cpu', 'cpu'];
    this.tokens = createInitialTokens(this.players);
    this.turn = this.players.findIndex((k) => k !== 'off');
    this.beginTurn();
  }

  get state(): any {
    return {
      players: this.players,
      tokens: this.tokens,
      turn: this.turn,
      diceValue: this.diceValue,
      sixes: this.sixes,
      winners: this.winners,
      phase: this.phase,
      statusInfo: this.statusInfo,
      movableKeys: this.movableKeys,
      isDiceRolling: this.isDiceRolling,
      cubeTransform: this.cubeTransform,
    };
  }

  initialize(saved?: unknown): any {
    if (saved && typeof saved === 'object') {
      const s = saved as any;
      if (s.players) this.players = s.players;
      if (s.tokens) this.tokens = s.tokens;
      if (s.turn !== undefined) this.turn = s.turn;
      if (s.diceValue !== undefined) this.diceValue = s.diceValue;
      if (s.sixes !== undefined) this.sixes = s.sixes;
      if (s.winners) this.winners = s.winners;
      if (s.phase) this.phase = s.phase;
      if (s.statusInfo) this.statusInfo = s.statusInfo;
      if (s.movableKeys) this.movableKeys = s.movableKeys;
    }
    return this.state;
  }

  private beginTurn(): void {
    this.phase = 'roll';
    this.movableKeys = [];
    const isCpu = this.players[this.turn] === 'cpu';
    this.statusInfo = isCpu ? 'Computer is rolling...' : 'Tap the dice to roll';
    if (isCpu) {
      const id = this.gameId;
      setTimeout(() => {
        if (id === this.gameId) this.roll();
      }, 580);
    }
  }

  private roll(forced?: number): void {
    if (this.phase !== 'roll') return;
    this.phase = 'busy';
    const id = this.gameId;

    const rolled = rollDieValue(forced);
    this.diceValue = rolled;
    this.animateDice(rolled);

    setTimeout(() => {
      if (id === this.gameId) {
        this.sixes = rolled === 6 ? this.sixes + 1 : 0;
        if (this.sixes === 3) {
          this.statusInfo = 'Three sixes in a row. Turn lost.';
          this.endTurn(false);
          return;
        }

        const options = getMovableTokens(this.tokens, this.turn, rolled);
        if (options.length === 0) {
          this.statusInfo = `Rolled ${rolled}. No legal move.`;
          this.endTurn(rolled === 6);
          return;
        }

        if (new Set(options.map((t) => t.progress)).size === 1) {
          this.moveToken(options[0]);
          return;
        }

        if (this.players[this.turn] === 'cpu') {
          setTimeout(() => {
            if (id === this.gameId) {
              this.moveToken(chooseBestMove(this.tokens, options, rolled));
            }
          }, 340);
          return;
        }

        this.phase = 'choose';
        this.statusInfo = `Rolled ${rolled}. Choose a token.`;
        this.movableKeys = options.map((t) => t.key);
      }
    }, 700);
  }

  private async moveToken(token: Token): Promise<void> {
    this.phase = 'busy';
    this.movableKeys = [];
    const id = this.gameId;
    this.statusInfo = `Rolled ${this.diceValue}. Moving...`;

    const target = token.progress < 0 ? 0 : token.progress + this.diceValue;
    while (token.progress < target) {
      token.progress++;
      await new Promise((resolve) => setTimeout(resolve, 155));
      if (id !== this.gameId) return;
    }

    const hit = getVictims(this.tokens, token, token.progress);
    if (hit.length > 0) {
      hit.forEach((o) => {
        o.progress = -1;
      });
      this.statusInfo = `${NAMES[this.turn]} captured ${NAMES[hit[0].player]}!`;
      await new Promise((resolve) => setTimeout(resolve, 480));
      if (id !== this.gameId) return;
    }

    const arrived = token.progress === FINISH;
    if (arrived) {
      if (isPlayerFinished(this.tokens, this.turn)) {
        this.winners = [...this.winners, this.turn];
        const remaining = getRemainingPlayers(this.players, this.winners);
        if (remaining.length === 1) {
          this.finishGame(remaining[0]);
          return;
        }
        this.statusInfo = `${NAMES[this.turn]} finished #${this.winners.length}!`;
        this.endTurn(false);
        return;
      }
    }

    this.endTurn(this.diceValue === 6 || hit.length > 0 || arrived);
  }

  private async endTurn(extraTurn: boolean): Promise<void> {
    const id = this.gameId;
    await new Promise((resolve) => setTimeout(resolve, 550));
    if (id !== this.gameId) return;
    if (!extraTurn) {
      this.sixes = 0;
      this.turn = getNextActivePlayer(this.players, this.winners, this.turn);
    }
    this.beginTurn();
  }

  private finishGame(lastPlayer: number): void {
    this.phase = 'menu';
    const order = [...this.winners, lastPlayer];
    const medals = ['1st', '2nd', '3rd', '4th'];
    this.statusInfo = `${NAMES[order[0]]} wins!`;
    // results would be exposed via state
  }

  mutate(action: { type: string; payload?: unknown }): {
    state: any;
    events: GameEvent[];
  } {
    const events: GameEvent[] = [];

    switch (action.type) {
      case 'roll': {
        this.roll();
        events.push({ type: 'move' });
        break;
      }
      case 'move-token': {
        const { key } = (action.payload ?? {}) as { key: string };
        const token = this.tokens.find((t) => t.key === key);
        if (token && this.movableKeys.includes(key)) {
          this.moveToken(token).catch(() => {});
        }
        break;
      }
      case 'restart': {
        this.players = [...this.players];
        this.tokens = createInitialTokens(this.players);
        this.winners = [];
        this.sixes = 0;
        this.movableKeys = [];
        this.turn = this.players.findIndex((k) => k !== 'off');
        this.beginTurn();
        events.push({ type: 'restart' });
        break;
      }
      case 'start-game': {
        const { players } = (action.payload ?? {}) as { players: SeatKind[] };
        if (players.filter((k) => k !== 'off').length < 2) break;
        this.gameId++;
        this.players = players;
        this.tokens = createInitialTokens(players);
        this.winners = [];
        this.sixes = 0;
        this.movableKeys = [];
        this.turn = players.findIndex((k) => k !== 'off');
        this.beginTurn();
        events.push({ type: 'start-game' });
        break;
      }
      default:
        throw new Error(`Unknown ludoarena action: ${action.type}`);
    }

    return { state: this.state, events };
  }

  toPersistable(state: any): unknown {
    return JSON.parse(JSON.stringify(state));
  }

  fromPersistable(data: unknown): any {
    if (data && typeof data === 'object') {
      this.initialize(data);
    }
    return this.state;
  }

  // Getters for standalone view
  getPlayers(): SeatKind[] {
    return this.players;
  }

  getTokens(): Token[] {
    return this.tokens;
  }

  getTurn(): number {
    return this.turn;
  }

  getDiceValue(): number {
    return this.diceValue;
  }

  getSixes(): number {
    return this.sixes;
  }

  getWinners(): number[] {
    return this.winners;
  }

  getPhase(): string {
    return this.phase;
  }

  getStatusInfo(): string {
    return this.statusInfo;
  }

  getMovableKeys(): string[] {
    return this.movableKeys;
  }

  getIsDiceRolling(): boolean {
    return this.isDiceRolling;
  }

  getCubeTransform(): string {
    return this.cubeTransform;
  }

  getMovableKeySet(): Set<string> {
    return new Set(this.movableKeys);
  }
}

export function useLudoArenaGame(deps: {
  persistence: IGamePersistence;
  haptics: IHaptics;
  audio: IAudio;
}) {
  const { persistence, haptics, audio } = deps;
  const engine = new LudoArenaEngineAdapter();
  const state = shallowRef(engine.initialize(persistence.load("ludoarena")));

  const listeners = new Map<string, Set<(e: any) => void>>();

  const emit = (event: GameEvent) => {
    const set = listeners.get(event.type);
    if (set) {
      for (const handler of set) {
        handler(event.payload);
      }
    }
  };

  const actions = {
    roll: () => {
      engine.roll();
      state.value = engine.state;
      emit({ type: 'move', payload: null });
    },

    moveToken: (key: string) => {
      engine.moveToken(key).catch(() => {});
      state.value = engine.state;
      emit({ type: 'move', payload: null });
    },

    startGame: (players: SeatKind[]) => {
      const { state: next, events } = engine.mutate({
        type: 'start-game',
        payload: { players },
      });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    restart: () => {
      const { state: next, events } = engine.mutate({ type: 'restart' });
      state.value = next;
      for (const e of events) emit(e);
      return events;
    },

    save: () => {
      persistence.save("ludoarena", engine.state, 0, 0);
    },
  };

  return {
    state: state as Readonly<any>,
    actions,
    events: {
      on: (type: string, handler: (e: any) => void) => {
        if (!listeners.has(type)) listeners.set(type, new Set());
        listeners.get(type)!.add(handler);
      },
      off: (type: string, handler: (e: any) => void) => {
        listeners.get(type)?.delete(handler);
      },
    },
  };
}
