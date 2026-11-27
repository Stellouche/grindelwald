"use client";

import { useState } from "react";
import type { Messages } from "./i18n/messages";

export function StoryChapters({ copy }: { copy: Messages["story"] }) {
  const [active, setActive] = useState(0);
  const last = active === copy.chapters.length - 1;

  return (
    <div className="story-copy" data-chapter={active + 1}>
      <div className="story-progress" role="group" aria-label={copy.progress}>
        {copy.chapters.map(({ title }, index) => (
          <button key={index} type="button" aria-label={title} aria-controls="story-chapters"
            aria-current={index === active ? "step" : undefined} onClick={() => setActive(index)} />
        ))}
      </div>
      <span className="sr-only" role="status">{copy.chapters[active].title}</span>
      <div className="story-chapters" id="story-chapters">
        {copy.chapters.map(({ title, introduction, journey }, index) => (
          <div className="story-chapter" key={index} aria-hidden={index !== active}>
            <h2 id={index === active ? "story-title" : undefined}>{title}</h2>
            <span className="story-divider" aria-hidden="true" />
            <p>{introduction}</p>
            <span className="story-divider" aria-hidden="true" />
            <p>{journey}</p>
          </div>
        ))}
      </div>
      <span className="story-divider" aria-hidden="true" />
      <button type="button" className="story-button" aria-controls="story-chapters" onClick={() => setActive(last ? 0 : active + 1)}>
        <svg className="story-button-shape" viewBox="0 0 208 44" aria-hidden="true" focusable="false">
          <polygon className="story-button-outline" points="3,22 21,2 187,2 205,22 187,42 21,42" />
          <polygon className="story-button-fill" points="9.05,22 23,6.5 185,6.5 198.95,22 185,37.5 23,37.5" />
        </svg>
        <span>{last ? copy.restart : copy.discover}</span>
      </button>
    </div>
  );
}
