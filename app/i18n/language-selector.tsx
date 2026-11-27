"use client";

import { useEffect, useId, useOptimistic, useRef, useState, useTransition } from "react";
import { setLocale } from "./actions";
import type { Locale } from "./messages";

const options = [
  { value: "en", name: "English" },
  { value: "fr", name: "Français" },
] as const;

export function LanguageSelector({ locale, label }: { locale: Locale; label: string }) {
  const id = useId();
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const panel = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const [selection, setSelection] = useOptimistic(locale);
  const [pending, startTransition] = useTransition();

  useEffect(() => {
    if (!open) return;
    panel.current?.querySelector<HTMLButtonElement>('[aria-pressed="true"]')?.focus();
    function dismissOutside(event: PointerEvent) {
      if (!root.current?.contains(event.target as Node)) setOpen(false);
    }
    document.addEventListener("pointerdown", dismissOutside);
    return () => document.removeEventListener("pointerdown", dismissOutside);
  }, [open]);

  function close() {
    trigger.current?.focus();
    setOpen(false);
  }

  function choose(value: Locale) {
    close();
    if (value === selection) return;
    startTransition(async () => {
      setSelection(value);
      await setLocale(value);
    });
  }

  return (
    <div className="language" ref={root} onKeyDown={(event) => {
      if (open && event.key === "Escape") {
        event.preventDefault();
        event.stopPropagation();
        close();
      } else if (open && (event.key === "ArrowDown" || event.key === "ArrowUp")) {
        event.preventDefault();
        const choices = panel.current?.querySelectorAll("button");
        choices?.[document.activeElement === choices[0] ? 1 : 0]?.focus();
      }
    }} onBlur={(event) => {
      if (!event.currentTarget.contains(event.relatedTarget)) setOpen(false);
    }}>
      <button ref={trigger} className="language-trigger" type="button" aria-label={label} aria-expanded={open}
        aria-controls={id} aria-busy={pending} onClick={() => setOpen(!open)}>
        <span className="diamond" aria-hidden="true"><span>{selection.toUpperCase()}</span></span>
      </button>
      <div ref={panel} id={id} role="group" aria-label={label} className="language-panel" data-open={open} inert={!open}>
        {options.map(({ value, name }) => (
          <button key={value} type="button" lang={value} aria-pressed={value === selection} onClick={() => choose(value)}>
            {name}
          </button>
        ))}
      </div>
    </div>
  );
}

