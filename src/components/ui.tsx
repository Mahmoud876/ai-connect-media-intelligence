import * as Tooltip from "@radix-ui/react-tooltip";
import * as Menu from "@radix-ui/react-dropdown-menu";
import { Check, type LucideIcon } from "lucide-react";
import { forwardRef, Fragment, type ComponentPropsWithoutRef } from "react";
import type { Source } from "@/lib/source";
import { directionOf } from "../lib/report-labels";

type Language = Source["language"];
const runs = {
  en: /[\p{Script=Arabic}\p{M}]+(?:\s+[\p{Script=Arabic}\p{M}]+)*/gu,
  ar: /\p{Script=Latin}[\p{Script=Latin}\p{N}’'&-]*(?:\s+\p{Script=Latin}[\p{Script=Latin}\p{N}’'&-]*)*/gu,
};

// Pairs of plain text and the run of the other script that follows it.
export function mixedRuns(text: string, language: Language): [string, string][] {
  const parts: [string, string][] = [];
  let from = 0;
  for (const match of text.matchAll(runs[language])) {
    parts.push([text.slice(from, match.index), match[0]]);
    from = match.index + match[0].length;
  }
  return [...parts, [text.slice(from), ""]];
}

// The paragraph takes the direction of its own language, not of its first letter, and names in
// the other script cannot drag the numbers and punctuation beside them along.
export function MixedText({ text, language }: { text: string; language: Language }) {
  const other = language === "ar" ? "en" : "ar";
  return mixedRuns(text, language).map(([plain, run], i) => (
    <Fragment key={i}>{plain}{run && <bdi lang={other} dir={directionOf(other)}>{run}</bdi>}</Fragment>
  ));
}

type ButtonProps = ComponentPropsWithoutRef<"button"> & { label: string; icon: LucideIcon };

export const IconButton = forwardRef<HTMLButtonElement, ButtonProps>(function IconButton(
  { label, icon: Icon, className = "", ...props }, ref,
) {
  return (
    <Tooltip.Root>
      <Tooltip.Trigger asChild>
        <button ref={ref} type="button" aria-label={label} className={`icon-button ${className}`} {...props}>
          <Icon size={17} />
        </button>
      </Tooltip.Trigger>
      <Tooltip.Portal>
        <Tooltip.Content className="hint" sideOffset={5}>{label}</Tooltip.Content>
      </Tooltip.Portal>
    </Tooltip.Root>
  );
});

export function ChoiceMenu<T extends string>({ label, icon, options, value, onChange, active }: {
  label: string; icon: LucideIcon; options: readonly T[]; value: T; onChange: (option: T) => void; active: boolean;
}) {
  return (
    <Menu.Root>
      <Menu.Trigger asChild><IconButton label={label} icon={icon} className={active ? "active" : ""} /></Menu.Trigger>
      <Menu.Portal>
        <Menu.Content className="popup" align="end" sideOffset={6}>
          <Menu.Label>{label}</Menu.Label>
          <Menu.RadioGroup value={value}>
            {options.map(option => (
              <Menu.RadioItem value={option} key={option} onSelect={() => onChange(option)}>
                {option}<Menu.ItemIndicator><Check size={15} /></Menu.ItemIndicator>
              </Menu.RadioItem>
            ))}
          </Menu.RadioGroup>
        </Menu.Content>
      </Menu.Portal>
    </Menu.Root>
  );
}

export function Illustration({ index, large = false }: { index: number; large?: boolean }) {
  return (
    <div aria-hidden className={large ? "cover" : "preview"}>
      <div style={{ backgroundPosition: `${index % 2 * 100}% ${Math.floor(index / 2) * 50}%` }} />
    </div>
  );
}

export function dateOf(source: Source, full = false) {
  return new Date(source.date).toLocaleDateString("en-US", {
    month: full ? "long" : "short", day: "numeric", year: full ? "numeric" : undefined, timeZone: "UTC",
  });
}
