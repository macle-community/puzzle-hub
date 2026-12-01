import wordsData from "./words.json";

export type WordleLang = "en" | "am";
export type LetterEval = "correct" | "present" | "absent" | "empty";

export interface WordleState {
  lang: WordleLang;
  level: number;
  target: string;
  wordLength: number;
  maxGuesses: number;
  guesses: string[];
  currentGuess: string;
  won: boolean;
  gameOver: boolean;
}

const WORDS = wordsData as Record<WordleLang, string[]>;

export const EN_KEYBOARD_ROWS = [
  ["Q", "W", "E", "R", "T", "Y", "U", "I", "O", "P"],
  ["A", "S", "D", "F", "G", "H", "J", "K", "L"],
  ["Z", "X", "C", "V", "B", "N", "M"],
];

export const AM_KEYBOARD_ROWS = [
  ["ሰ", "ላ", "ም", "ታ", "ብ", "ር", "ሃ", "ን"],
  ["በ", "ረ", "ከ", "ት", "መ", "ል", "ካ", "ደ"],
  ["ስ", "ው", "ተ", "ራ", "ፍ", "ቅ", "ው", "በ"],
];

export function createWordleGame(lang: WordleLang, level: number): WordleState {
  const pool = WORDS[lang];
  const target = pool[(Math.max(1, level) - 1) % pool.length];
  const chars = Array.from(target);

  return {
    lang,
    level: Math.max(1, level),
    target,
    wordLength: chars.length,
    maxGuesses: 6,
    guesses: [],
    currentGuess: "",
    won: false,
    gameOver: false,
  };
}

/**
 * Evaluates a submitted guess against the target word using standard
 * Wordle duplicate-letter accounting.
 */
export function evaluateWordleGuess(
  guess: string,
  target: string
): LetterEval[] {
  const gChars = Array.from(guess);
  const tChars = Array.from(target);
  const result: LetterEval[] = Array(tChars.length).fill("absent");
  const remaining: Record<string, number> = {};

  for (let i = 0; i < tChars.length; i += 1) {
    if (gChars[i] === tChars[i]) {
      result[i] = "correct";
    } else {
      remaining[tChars[i]] = (remaining[tChars[i]] || 0) + 1;
    }
  }

  for (let i = 0; i < tChars.length; i += 1) {
    if (result[i] === "correct") continue;
    const ch = gChars[i];
    if (ch && remaining[ch] && remaining[ch] > 0) {
      result[i] = "present";
      remaining[ch] -= 1;
    }
  }

  return result;
}

export function appendWordleChar(state: WordleState, char: string): WordleState {
  if (state.won || state.gameOver) return state;
  const currentChars = Array.from(state.currentGuess);
  if (currentChars.length >= state.wordLength) return state;
  return {
    ...state,
    currentGuess: state.currentGuess + char,
  };
}

export function backspaceWordle(state: WordleState): WordleState {
  if (state.won || state.gameOver) return state;
  const currentChars = Array.from(state.currentGuess);
  if (currentChars.length === 0) return state;
  return {
    ...state,
    currentGuess: currentChars.slice(0, -1).join(""),
  };
}

export function submitWordleGuess(state: WordleState): {
  state: WordleState;
  submitted: boolean;
} {
  if (state.won || state.gameOver) return { state, submitted: false };
  const currentChars = Array.from(state.currentGuess);
  if (currentChars.length !== state.wordLength) {
    return { state, submitted: false };
  }

  const nextGuesses = [...state.guesses, state.currentGuess];
  const won = state.currentGuess === state.target;
  const gameOver = won || nextGuesses.length >= state.maxGuesses;

  return {
    submitted: true,
    state: {
      ...state,
      guesses: nextGuesses,
      currentGuess: "",
      won,
      gameOver,
    },
  };
}

export function revealWordleHintLetter(state: WordleState): {
  index: number;
  char: string;
} | null {
  const tChars = Array.from(state.target);
  const gChars = Array.from(state.currentGuess);
  for (let i = 0; i < tChars.length; i += 1) {
    if (gChars[i] !== tChars[i]) {
      return { index: i, char: tChars[i] };
    }
  }
  return null;
}
