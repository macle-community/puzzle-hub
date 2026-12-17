export type PlayerColor = 'red' | 'blue' | 'yellow' | 'green';
export type SeatKind = 'human' | 'cpu' | 'off';
export type GamePhase = 'menu' | 'roll' | 'busy' | 'choose';

export interface Token {
    key: string;
    player: number;
    id: number;
    /** -1 = base, 0..50 = shared track, 51..55 = home stretch, 56 = finished */
    progress: number;
}

export interface TokenLayout {
    key: string;
    leftPct: number;
    topPct: number;
    sizePct: number;
    stacked: boolean;
}

export interface BoardCell {
    id: string;
    col: number;
    row: number;
    kind: 'track' | 'start' | 'safe' | 'home';
    owner: number; // -1 for neutral
}

export interface BaseConfig {
    player: number;
    color: PlayerColor;
    name: string;
    col: number;
    row: number;
    spots: Array<{ leftPct: number; topPct: number }>;
}

export interface DiceFaceConfig {
    value: number;
    transform: string;
    pips: Array<{ row: number; col: number }>;
}

export interface ColorTheme {
    main: string;
    light: string;
    dark: string;
    text: string;
}

export const COLORS: readonly PlayerColor[] = ['red', 'blue', 'yellow', 'green'];
export const NAMES: readonly string[] = ['Red', 'Blue', 'Yellow', 'Green'];

export const COLOR_THEMES: Record<PlayerColor, ColorTheme> = {
    red: { main: '#ef233c', light: '#ff6b7d', dark: '#a41328', text: '#ff8fa0' },
    blue: { main: '#2563eb', light: '#60a5fa', dark: '#1d4ed8', text: '#93c5fd' },
    yellow: { main: '#f59e0b', light: '#fde047', dark: '#b45309', text: '#fde047' },
    green: { main: '#10b981', light: '#6ee7b7', dark: '#047857', text: '#6ee7b7' },
};

/* ---------- Board geometry on a 15x15 grid ([column, row]) ---------- */
export const TRACK: ReadonlyArray<readonly [number, number]> = [
    [1, 6], [2, 6], [3, 6], [4, 6], [5, 6],
    [6, 5], [6, 4], [6, 3], [6, 2], [6, 1], [6, 0],
    [7, 0], [8, 0],
    [8, 1], [8, 2], [8, 3], [8, 4], [8, 5],
    [9, 6], [10, 6], [11, 6], [12, 6], [13, 6], [14, 6],
    [14, 7], [14, 8],
    [13, 8], [12, 8], [11, 8], [10, 8], [9, 8],
    [8, 9], [8, 10], [8, 11], [8, 12], [8, 13], [8, 14],
    [7, 14], [6, 14],
    [6, 13], [6, 12], [6, 11], [6, 10], [6, 9],
    [5, 8], [4, 8], [3, 8], [2, 8], [1, 8], [0, 8],
    [0, 7], [0, 6],
];

export const START: readonly number[] = [0, 13, 26, 39];
export const SAFE: ReadonlySet<number> = new Set([0, 8, 13, 21, 26, 34, 39, 47]);

export const HOME: ReadonlyArray<ReadonlyArray<readonly [number, number]>> = [
    [[1, 7], [2, 7], [3, 7], [4, 7], [5, 7]],
    [[7, 1], [7, 2], [7, 3], [7, 4], [7, 5]],
    [[13, 7], [12, 7], [11, 7], [10, 7], [9, 7]],
    [[7, 13], [7, 12], [7, 11], [7, 10], [7, 9]],
];

export const BASE: ReadonlyArray<readonly [number, number]> = [
    [0, 0],
    [9, 0],
    [9, 9],
    [0, 9],
];

export const SPOTS: ReadonlyArray<readonly [number, number]> = [
    [1.95, 1.82],
    [4.05, 1.82],
    [1.95, 3.82],
    [4.05, 3.82],
];

export const GOAL: ReadonlyArray<readonly [number, number]> = [
    [6.55, 7.5],
    [7.5, 6.55],
    [8.45, 7.5],
    [7.5, 8.45],
];

export const FINISH = 56;

/* ---------- Precomputed board cells & bases ---------- */
export const BOARD_CELLS: readonly BoardCell[] = [
    ...TRACK.map(([col, row], i): BoardCell => {
        const owner = START.indexOf(i);
        if (owner >= 0) {
            return { id: `track-${i}`, col, row, kind: 'start', owner };
        }
        if (SAFE.has(i)) {
            return { id: `track-${i}`, col, row, kind: 'safe', owner: -1 };
        }
        return { id: `track-${i}`, col, row, kind: 'track', owner: -1 };
    }),
    ...HOME.flatMap((cells, player) =>
        cells.map(([col, row], step): BoardCell => ({
            id: `home-${player}-${step}`,
            col,
            row,
            kind: 'home',
            owner: player,
        })),
    ),
];

export const BASE_CONFIGS: readonly BaseConfig[] = BASE.map(([col, row], player) => ({
    player,
    color: COLORS[player],
    name: NAMES[player],
    col,
    row,
    spots: SPOTS.map(([x, y]) => ({
        leftPct: (x / 6) * 100 - 11.5,
        topPct: (y / 6) * 100 - 11.5,
    })),
}));

/* ---------- 3D dice face definitions ---------- */
const PIPS: Record<number, number[]> = {
    1: [5],
    2: [1, 9],
    3: [1, 5, 9],
    4: [1, 3, 7, 9],
    5: [1, 3, 5, 7, 9],
    6: [1, 3, 4, 6, 7, 9],
};

const FACE_AT: Record<number, string> = {
    1: 'rotateY(0deg)',
    6: 'rotateY(180deg)',
    2: 'rotateY(90deg)',
    5: 'rotateY(-90deg)',
    3: 'rotateX(90deg)',
    4: 'rotateX(-90deg)',
};

export const DICE_SHOW: Record<number, readonly [number, number]> = {
    1: [0, 0],
    6: [0, 180],
    2: [0, -90],
    5: [0, 90],
    3: [-90, 0],
    4: [90, 0],
};

export const DICE_FACES: readonly DiceFaceConfig[] = [1, 2, 3, 4, 5, 6].map((value) => ({
    value,
    transform: `${FACE_AT[value]} translateZ(22px)`,
    pips: PIPS[value].map((pos) => ({
        row: Math.ceil(pos / 3),
        col: ((pos - 1) % 3) + 1,
    })),
}));

export const SEAT_VALUES: readonly SeatKind[] = ['human', 'cpu', 'off'];
export const SEAT_LABELS: readonly string[] = ['Player', 'Computer', 'Not playing'];

/* ---------- Core rules & coordinate helpers ---------- */
export function gridPct(value: number): number {
    return (value / 15) * 100;
}

export function trackIndex(player: number, progress: number): number {
    return (START[player] + progress) % 52;
}

export function cellOf(token: Token): [number, number] {
    const p = token.player;
    if (token.progress < 0) {
        return [BASE[p][0] + SPOTS[token.id][0], BASE[p][1] + SPOTS[token.id][1]];
    }
    if (token.progress === FINISH) {
        return [
            GOAL[p][0] + ((token.id % 2) - 0.5) * 0.32,
            GOAL[p][1] + (token.id > 1 ? 0.16 : -0.16),
        ];
    }
    const [c, r] =
        token.progress <= 50
            ? TRACK[trackIndex(p, token.progress)]
            : HOME[p][token.progress - 51];
    return [c + 0.5, r + 0.5];
}

export function computeTokenLayouts(tokens: readonly Token[]): Record<string, TokenLayout> {
    const groups = new Map<string, Token[]>();
    for (const t of tokens) {
        const key =
            t.progress >= 0 && t.progress < FINISH
                ? cellOf(t).join(',')
                : `solo-${t.player}-${t.id}`;
        const list = groups.get(key);
        if (list) list.push(t);
        else groups.set(key, [t]);
    }

    const layouts: Record<string, TokenLayout> = {};
    for (const group of groups.values()) {
        const stacked = group.length > 1;
        const cols = Math.ceil(Math.sqrt(group.length));
        const rows = Math.ceil(group.length / cols);

        group.forEach((t, i) => {
            let [x, y] = cellOf(t);
            if (stacked) {
                x += ((i % cols) - (cols - 1) / 2) * (0.76 / cols);
                y += (Math.floor(i / cols) - (rows - 1) / 2) * (0.76 / cols);
            }
            const sizePct = t.progress === FINISH ? 3.2 : stacked ? 3.8 : 5.5;
            layouts[t.key] = {
                key: t.key,
                leftPct: gridPct(x),
                topPct: gridPct(y),
                sizePct,
                stacked,
            };
        });
    }

    return layouts;
}

export function createInitialTokens(players: readonly SeatKind[]): Token[] {
    const result: Token[] = [];
    players.forEach((kind, player) => {
        if (kind === 'off') return;
        for (let id = 0; id < 4; id++) {
            result.push({
                key: `${player}-${id}`,
                player,
                id,
                progress: -1,
            });
        }
    });
    return result;
}

export function getMovableTokens(
    tokens: readonly Token[],
    player: number,
    diceValue: number,
): Token[] {
    return tokens.filter(
        (t) =>
            t.player === player &&
            (t.progress < 0
                ? diceValue === 6
                : t.progress < FINISH && t.progress + diceValue <= FINISH),
    );
}

export function getVictims(
    tokens: readonly Token[],
    mover: Token,
    targetProgress: number,
): Token[] {
    if (
        targetProgress < 0 ||
        targetProgress > 50 ||
        SAFE.has(trackIndex(mover.player, targetProgress))
    ) {
        return [];
    }
    const cell = trackIndex(mover.player, targetProgress);
    return tokens.filter(
        (o) =>
            o.player !== mover.player &&
            o.progress >= 0 &&
            o.progress <= 50 &&
            trackIndex(o.player, o.progress) === cell,
    );
}

export function isPlayerFinished(tokens: readonly Token[], player: number): boolean {
    const own = tokens.filter((t) => t.player === player);
    return own.length > 0 && own.every((t) => t.progress === FINISH);
}

export function getRemainingPlayers(
    players: readonly SeatKind[],
    winners: readonly number[],
): number[] {
    const remaining: number[] = [];
    players.forEach((kind, i) => {
        if (kind !== 'off' && !winners.includes(i)) {
            remaining.push(i);
        }
    });
    return remaining;
}

export function getNextActivePlayer(
    players: readonly SeatKind[],
    winners: readonly number[],
    currentTurn: number,
): number {
    let next = currentTurn;
    for (let i = 0; i < 4; i++) {
        next = (next + 1) % 4;
        if (players[next] !== 'off' && !winners.includes(next)) {
            return next;
        }
    }
    return currentTurn;
}

/* ---------- Computer AI ---------- */
export function getDangerScore(
    tokens: readonly Token[],
    player: number,
    progress: number,
): number {
    if (progress < 0 || progress > 50 || SAFE.has(trackIndex(player, progress))) {
        return 0;
    }
    const cell = trackIndex(player, progress);
    return tokens.filter((o) => {
        if (o.player === player || o.progress < 0 || o.progress > 50) return false;
        const gap = (cell - trackIndex(o.player, o.progress) + 52) % 52;
        return gap >= 1 && gap <= 6 && o.progress + gap <= 50;
    }).length;
}

export function chooseBestMove(
    tokens: readonly Token[],
    options: readonly Token[],
    diceValue: number,
): Token {
    const score = (t: Token): number => {
        const to = t.progress < 0 ? 0 : t.progress + diceValue;
        let s =
            to * 0.3 +
            getDangerScore(tokens, t.player, t.progress) * 25 -
            getDangerScore(tokens, t.player, to) * 30;
        if (t.progress < 0) s += 40;
        if (getVictims(tokens, t, to).length > 0) s += 100;
        if (to === FINISH) s += 70;
        if (to > 50 && t.progress <= 50) s += 35;
        if (to <= 50 && SAFE.has(trackIndex(t.player, to))) s += 20;
        return s;
    };
    return options.reduce((best, t) => (score(t) > score(best) ? t : best));
}

export function rollDieValue(forced?: number): number {
    return forced && forced >= 1 && forced <= 6
        ? forced
        : 1 + Math.floor(Math.random() * 6);
}
