import { isRecordable, privateStartConfig, type ClarityRole } from "./policy";

type ClarityFn = ((...args: unknown[]) => void) & { q?: unknown[][]; v?: string; t?: boolean };

declare global {
  interface Window {
    clarity?: ClarityFn;
  }
}

/** A signed-in account is on a page that mounts Clarity. */
let mounted = false;
let injected = false;
/** The settings Clarity's tag started with, after `privateStartConfig`. */
let startConfig: Record<string, unknown> | null = null;

function blocked(): boolean {
  return !mounted || !isRecordable(window.location.pathname, window.location.search);
}

/**
 * Clarity restarts itself on a timer after every in-app navigation, so
 * stopping it once is not enough. It does check Global Privacy Control before
 * each start and refuses when that is on; this reports it as on for every
 * page we do not record. A browser's own setting always wins.
 */
function installGate(): boolean {
  const nav = window.navigator as Navigator & { globalPrivacyControl?: boolean };
  if (nav.globalPrivacyControl === true) return false;
  try {
    Object.defineProperty(nav, "globalPrivacyControl", { configurable: true, get: blocked });
  } catch {
    return false;
  }
  return true;
}

/** Clarity's own call queue, with the start settings replaced by ours. */
function installQueue(): void {
  const queue: ClarityFn = (...args) => {
    if (args[0] === "start" && typeof args[1] === "object" && args[1] !== null) {
      startConfig = privateStartConfig(args[1] as Record<string, unknown>);
      args = ["start", startConfig];
    }
    (queue.q ??= []).push(args);
  };
  window.clarity = queue;
}

/**
 * Stop only a loaded library (it alone sets `v`). A "stop" queued before that
 * would run after the tag's own "start" and end a recording that should be on;
 * until then the gate is what keeps private pages out.
 */
function stopIfLoaded(): void {
  if (window.clarity?.v) window.clarity("stop");
}

function inject(projectId: string): void {
  injected = true;
  // No gate, no Clarity: without it, private pages could not be kept out.
  if (!installGate()) return;
  installQueue();
  const script = document.createElement("script");
  script.async = true;
  script.src = `https://www.clarity.ms/tag/${encodeURIComponent(projectId)}`;
  document.head.appendChild(script);
}

/**
 * Call on mount and after every navigation. Starts or stops recording to match
 * the page. Each recording is tagged with the role, and Test Lab ones also with
 * a source, so both can be filtered in Clarity.
 */
export function syncClarity(
  projectId: string,
  { role, testLab = false }: { role: ClarityRole; testLab?: boolean }
): void {
  mounted = true;
  if (blocked()) {
    stopIfLoaded();
    return;
  }
  if (!injected) inject(projectId);
  // Does nothing when Clarity is already recording.
  else if (startConfig) window.clarity?.("start", startConfig);
  window.clarity?.("set", "role", role);
  if (testLab) window.clarity?.("set", "source", "test-lab");
}

/** Call when the signed-in pages unmount, such as at sign-out. */
export function stopClarity(): void {
  mounted = false;
  stopIfLoaded();
}
