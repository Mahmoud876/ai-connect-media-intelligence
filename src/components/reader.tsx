import { ArrowLeft, Bookmark, Check, Copy, FileText, Link2, Maximize2, Minimize2, Newspaper, Square, SquareCheck, Video } from "lucide-react";
import { useEffect, useRef, useState } from "react";
import { formatReference, locatorOf, type PassageTarget } from "@/lib/citations";
import { sourceEvidence } from "@/lib/evidence";
import { directionOf } from "@/lib/report-labels";
import type { Source } from "@/lib/source";
import { sourceLink } from "@/lib/workspace";
import { dateOf, IconButton, Illustration } from "./ui";

export const mediaIcons = { Article: Newspaper, "Video transcript": Video, Document: FileText };

export function Reader({ target, source, saved, save, selected, select, expanded, expand, back }: {
  target?: PassageTarget;
  selected: boolean; select: () => void;
  source: Source; saved: boolean; save: () => void; expanded: boolean; expand: () => void; back: () => void;
}) {
  const [copy, setCopy] = useState("");
  const body = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!target) return;
    const frame = requestAnimationFrame(() => {
      const passage = body.current?.querySelector<HTMLElement>("[data-cited=true]");
      passage?.focus({ preventScroll: true });
      passage?.scrollIntoView({ block: "center" });
    });
    return () => cancelAnimationFrame(frame);
  }, [target]);
  const Icon = mediaIcons[source.kind];
  async function copySource(link: boolean) {
    try {
      const passage = target && sourceEvidence(source).passages.find(row => locatorOf(row) === target.locator);
      const reference = passage ? formatReference(source.id, passage) : `[${source.id}] ${source.title} — ${source.publisher}, ${source.date} (synthetic)`;
      await navigator.clipboard.writeText(link ? sourceLink(location.href, source.id) : reference);
      setCopy(link ? "Link copied" : "Reference copied");
    } catch {
      setCopy("Clipboard unavailable");
    }
    window.setTimeout(() => setCopy(""), 2000);
  }
  return (
    <section className="reader flex min-w-0 flex-1 flex-col" aria-label="Source reader" tabIndex={-1}>
      <div className="reader-bar flex items-center">
        <IconButton label="Back to sources" icon={ArrowLeft} onClick={back} className="back" />
        <Icon size={16} /><span className="kind">{source.kind}</span><span className="slash">/</span><span>{source.id}</span>
        <div className="ml-auto flex items-center gap-1">
          <IconButton label={selected ? "Remove from selection" : "Add to selection"}
            icon={selected ? SquareCheck : Square} aria-pressed={selected} onClick={select} className={selected ? "active" : ""} />
          <IconButton label={saved ? "Remove from saved" : "Save source"} icon={Bookmark} onClick={save}
            aria-pressed={saved} className={saved ? "bookmarked" : ""} />
          <IconButton label="Copy reference" icon={copy === "Reference copied" ? Check : Copy} onClick={() => copySource(false)} />
          <IconButton label="Copy source link" icon={copy === "Link copied" ? Check : Link2} onClick={() => copySource(true)} />
          <IconButton label={expanded ? "Exit focus mode" : "Expand reader"} icon={expanded ? Minimize2 : Maximize2}
            className="expand" onClick={expand} />
        </div>
      </div>
      {copy && <div role="status" className="hint toast">{copy}</div>}
      <div className="min-h-0 overflow-y-auto">
        <article>
          <div className="topic">{source.topic}<span className="sample-label"> · Synthetic source</span></div>
          <h1 dir={directionOf(source.language)} lang={source.language}>{source.title}</h1>
          <div className="byline flex flex-wrap items-center gap-x-3 gap-y-1">
            <bdi lang={source.language}>{source.publisher}</bdi><span>·</span>
            <time dateTime={source.date}>{dateOf(source, true)}</time><span>·</span>
            {source.language === "ar" ? "Arabic" : "English"}
          </div>
          <Illustration index={source.illustration} large />
          <div ref={body} className="body-text" lang={source.language} dir={source.language === "ar" ? "rtl" : "ltr"}>
            {source.kind === "Video transcript" ? source.segments.map(segment => (
              <div className="segment" key={segment.at} data-cited={target?.locator === segment.at} tabIndex={-1}>
                <span dir="ltr">{segment.at}</span>
                <div><strong>{segment.speaker}</strong><p>{segment.text}</p></div>
              </div>
            )) : source.paragraphs.map((paragraph, i) => (
              <p key={i} data-cited={target?.locator === "§" + (i + 1)} tabIndex={-1}>{paragraph}</p>
            ))}
          </div>
          <footer>This source and its illustration are synthetic.</footer>
        </article>
      </div>
    </section>
  );
}
