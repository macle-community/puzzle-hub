/**
 * @fileoverview Reference implementation: Layer 3 composable for a game.
 *
 * This composable orchestrates the domain engine with injected infrastructure
 * adapters. It is the only place that knows about persistence/haptics adapters.
 */

import type { IGameEngine, IGamePersistence, IHaptics } from "../contracts";

export function useExampleGame(
  engine: IGameEngine<any>,
  persistence: IGamePersistence,
  haptics: IHaptics,
) {
  // Reactive state (Layer 3 only)
  const state = engine.state;

  // Actions delegate to engine + injected adapters
  function move(direction: string) {
    const { state: next, events } = engine.mutate({ type: "move", payload: direction });
    // state is updated by engine internally (or via setter pattern)
    events.forEach((e) => {
      if (e.type === "daily-complete") {
        // domain event handled at application layer
      }
    });
  }

  function undo() {
    engine.mutate({ type: "undo" });
    haptics.vibrate(100);
  }

  function save() {
    persistence.save("example-game", engine.state, engine.state.score, engine.state.level);
  }

  return {
    state,
    actions: { move, undo, save },
  };
}
