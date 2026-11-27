"use client";

import Image from "next/image";
import { useRef, useState } from "react";
import grindelwald from "../public/images/world-grindelwald.webp";
import niffler from "../public/images/niffler.webp";
import wand from "../public/images/elder-wand.webp";
import type { Messages } from "./i18n/messages";

const artworks = [
  { id: "characters", image: grindelwald },
  { id: "creatures", image: niffler },
  { id: "wands", image: wand },
  { id: "spells", image: null },
] as const;

function Incendio() {
  return (
    <svg className="incendio" viewBox="0 0 180 160" aria-hidden="true">
      <g fill="none" stroke="#d2bf8e" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round">
        <path d="M28 113 89 24 151 114m-17-7 17 7-1-18M143 124c-27 22-66 25-100 5m14-3-14 3 8 12" />
        <circle cx="26" cy="116" r="3.4" fill="#d2bf8e" />
      </g>
      <g className="incendio-glow">
        <circle cx="53" cy="77" r="16" fill="#926ac2" opacity=".24" />
        <path d="m45 90 9-14-3-8 7-7m-4 15 10 1 5-7m-16 10-9-1-4 5" fill="none" stroke="#be9ae6" strokeWidth=".9" />
      </g>
    </svg>
  );
}

export function FantasyCarousel({ copy }: { copy: Messages["world"] }) {
  const [active, setActive] = useState(1);
  const gesture = useRef<{ x: number; y: number } | null>(null);
  const swiped = useRef(false);

  function move(direction: number) {
    setActive((index) => (index + direction + artworks.length) % artworks.length);
  }

  return (
    <div className="world-carousel" role="group" aria-label={copy.label} tabIndex={0}
      onKeyDown={(event) => {
        if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
        event.preventDefault();
        move(event.key === "ArrowRight" ? 1 : -1);
      }}
      onPointerDown={(event) => {
        swiped.current = false;
        gesture.current = event.pointerType === "touch" ? { x: event.clientX, y: event.clientY } : null;
      }}
      onPointerCancel={() => { gesture.current = null; }}
      onPointerUp={(event) => {
        const start = gesture.current;
        gesture.current = null;
        if (!start) return;
        const dx = event.clientX - start.x;
        const dy = event.clientY - start.y;
        if (Math.abs(dx) < 40 || Math.abs(dx) <= Math.abs(dy)) return;
        swiped.current = true;
        move(dx < 0 ? 1 : -1);
      }}
      onClickCapture={(event) => {
        if (!swiped.current) return;
        swiped.current = false;
        event.stopPropagation();
        event.preventDefault();
      }}>
      <div className="world-stage">
        <svg className="world-hallows" viewBox="0 0 42 38" fill="none" stroke="currentColor" strokeWidth="1.5" aria-hidden="true">
          <path d="M21 3 39 35H3L21 3v32" /><circle cx="21" cy="24" r="10.5" />
        </svg>
        {artworks.map(({ id, image }, index) => {
          const distance = (index - active + artworks.length) % artworks.length;
          const slot = distance === 3 ? -1 : distance;
          const category = copy.categories[index];
          return (
            <button className="world-slide" type="button" key={id} data-artwork={id} data-slot={slot}
              aria-label={category.category} aria-disabled={slot === 0 ? true : undefined} tabIndex={Math.abs(slot) === 1 ? 0 : -1}
              onClick={() => { if (slot !== 0) setActive(index); }}>
              <span className="world-illustration">
                {image ? <Image src={image} alt="" unoptimized loading="lazy" fetchPriority="low" draggable={false} /> : <Incendio />}
              </span>
              <span className="world-category" aria-hidden="true">{category.category}</span>
            </button>
          );
        })}
      </div>
      <span className="sr-only" role="status">{copy.categories[active].title}</span>
      <div className="world-captions">
        {copy.categories.map(({ title, description }, index) => (
          <div className="world-caption" key={artworks[index].id} aria-hidden={index !== active}>
            <h2>{title}</h2>
            <p>{description}</p>
          </div>
        ))}
      </div>
      <div className="world-indicators" role="group" aria-label={copy.label}>
        {copy.categories.map(({ category }, index) => (
          <button key={artworks[index].id} type="button" aria-label={category}
            aria-current={index === active ? "true" : undefined} onClick={() => setActive(index)} />
        ))}
      </div>
    </div>
  );
}
