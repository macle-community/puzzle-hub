/**
 * @fileoverview ViewGuard — runtime enforcement for thin view layers.
 *
 * Wraps a game composable so the view layer receives a read-only state
 * surface and a bound action surface. Views cannot attach new properties,
 * mutate state directly, or call engine internals.
 *
 * Usage:
   const view = createViewGuard(composable, {
     allowedStateKeys: ["state"],
     allowedActions: ["onCellTap", "restart"],
   });
   // view.state is read-only
   // view.actions.onCellTap is bound
   // view.foo = ...  -> TypeError (frozen)
 */

/**
 * Creates a frozen, read-only view of a composable.
 *
 * @param composable - The full composable object returned by use<Game>Game
 * @param options.allowedStateKeys - Keys to expose as read-only getters
 * @param options.allowedActions - Action names to expose as bound functions
 * @returns A frozen proxy-safe object safe to pass into Vue templates
 */
export function createViewGuard<T extends Record<string, any>>(
  composable: T,
  options: { allowedStateKeys?: string[]; allowedActions?: string[] } = {}
): T {
  const { allowedStateKeys = [], allowedActions = [] } = options;

  const guarded: Record<string, any> = {};

  // Expose state keys as read-only getters
  for (const key of allowedStateKeys) {
    if (key in composable) {
      Object.defineProperty(guarded, key, {
        get: () => {
          const val = composable[key];
          // Unwrap Vue refs so templates see the actual value, not the Ref object
          return val && typeof val === "object" && "value" in val
            ? val.value
            : val;
        },
        set: () => {
          throw new Error(
            `[ViewGuard] Cannot set "${key}" — view state is read-only. ` +
              "Use actions to mutate state through the composable."
          );
        },
        enumerable: true,
        configurable: false,
      });
    }
  }

  // Expose actions as bound functions
  for (const action of allowedActions) {
    const value = composable[action];
    if (typeof value === "function") {
      guarded[action] = value.bind(composable);
    } else {
      guarded[action] = value;
    }
  }

  // Copy over events if present (on/off)
  if (composable.events && typeof composable.events === "object") {
    guarded.events = {
      on: composable.events.on?.bind(composable.events),
      off: composable.events.off?.bind(composable.events),
    };
  }

  // Freeze so views cannot attach new properties at runtime
  return Object.freeze(guarded) as T;
}
