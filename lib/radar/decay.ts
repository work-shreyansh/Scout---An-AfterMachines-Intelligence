import { DECAY_WINDOWS } from "./constants";

export function signalDecay(observedAt: Date, now = new Date()) {
  const ageDays = Math.max(0, Math.floor((now.getTime() - observedAt.getTime()) / 86400000));
  const window = DECAY_WINDOWS.find((candidate) => ageDays <= candidate.maxAgeDays) ?? DECAY_WINDOWS[DECAY_WINDOWS.length - 1];
  return { ageDays, multiplier: window.multiplier, label: window.label };
}
