export const PROGRAMMATIC_NAVIGATION_EVENT = "minikb:programmatic-navigation";

export type ProgrammaticNavigationDetail = {
  /** Runs the navigation that was held back, once the person agrees to leave. */
  proceed: () => void;
};

/**
 * Runs `navigation` unless a mounted unsaved-changes guard cancels it. A guard
 * that cancels may still run it later through `detail.proceed`, after asking.
 */
export function runGuardedNavigation(
  navigation: () => void,
  eventTarget: EventTarget = window,
) {
  const event = new CustomEvent<ProgrammaticNavigationDetail>(PROGRAMMATIC_NAVIGATION_EVENT, {
    cancelable: true,
    detail: { proceed: navigation },
  });
  if (!eventTarget.dispatchEvent(event)) return false;

  navigation();
  return true;
}
