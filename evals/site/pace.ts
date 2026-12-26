import type { useAiChat } from "@tensorpass/aiconnect-react";
import type { Task } from "../lib/tasks";

type Refusal = ReturnType<typeof useAiChat>["refusal"];

// One case of every category in turn. A run that ends early then says a little about everything.
export function mixed(tasks: Task[]) {
  const groups = [...Map.groupBy(tasks, task => task.category).values()];
  return Array.from({ length: Math.max(0, ...groups.map(group => group.length)) }, (_, i) => groups.flatMap(group => group[i] ?? [])).flat();
}

// The SDK reports a short limit on requests and a used-up plan with the same code, so the page waits a little
// first and longer each time. Null means that a person has to act, or that about eight hours have passed.
const temporary = new Set<Refusal>(["account_limit", "provider_down", "provider_unreachable", "site_busy"]);
const minutes = [1, 2, 5, 15];
export function waitBefore(refusal: Refusal, tries: number) {
  return temporary.has(refusal) && tries < 20 ? (minutes[tries] ?? 30) * 60_000 : null;
}
