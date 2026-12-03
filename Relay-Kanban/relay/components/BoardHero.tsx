"use client";
import { useLayoutEffect, useEffect, useRef, useState } from "react";
import { Columns3, Layers3 } from "lucide-react";
import OrbScene from "./OrbScene";

function Gauge({ value }: { value: number }) {
  return (
    <svg className="gauge" viewBox="0 0 80 46" aria-hidden="true">
      {Array.from({ length: 15 }, (_, i) => {
        const point = (angle: number) =>
          [40 + 33 * Math.cos(angle), 40 - 33 * Math.sin(angle)].join(" ");
        const start = Math.PI * (1 - i / 15),
          end = start - Math.PI / 18;
        return (
          <path
            key={i}
            d={`M ${point(start)} A 33 33 0 0 1 ${point(end)}`}
            fill="none"
            stroke={i < 5 ? "#ff6258" : i < 10 ? "#599bff" : "#f5b21a"}
            opacity={i < Math.ceil(value * 0.15) ? 1 : 0.28}
            strokeWidth="5"
          />
        );
      })}
      <g
        style={{
          transform: `rotate(${value * 1.8}deg)`,
          transformOrigin: "40px 40px",
        }}
      >
        <path d="M 12 40 L 40 38 L 40 42 Z" fill="#f4f7ff" />
      </g>
      <circle cx="40" cy="40" r="3" fill="#fff" />
    </svg>
  );
}
function StatCard({
  value,
  label,
  kind,
}: {
  value: number;
  label: string;
  kind: "lists" | "cards" | "completion";
}) {
  const [display, setDisplay] = useState(0);
  const current = useRef(0);
  useEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) {
      current.current = value;
      setDisplay(value);
      return;
    }
    const from = current.current,
      start = performance.now();
    let frame = 0;
    function step(now: number) {
      const t = Math.min(1, (now - start) / 520);
      current.current = Math.round(from + (value - from) * (1 - (1 - t) ** 3));
      setDisplay(current.current);
      if (t < 1) frame = requestAnimationFrame(step);
    }
    frame = requestAnimationFrame(step);
    return () => cancelAnimationFrame(frame);
  }, [value]);
  return (
    <div
      className={"stat " + kind}
      aria-label={value + (kind === "completion" ? "% complete" : " " + label)}
    >
      <div className="stat-data">
        <b>
          {display}
          {kind === "completion" && <small>%</small>}
        </b>
        <span>
          <i />
          {label}
        </span>
      </div>
      {kind === "completion" ? (
        <Gauge value={display} />
      ) : kind === "lists" ? (
        <Columns3 size={17} />
      ) : (
        <Layers3 size={17} />
      )}
    </div>
  );
}
function BoardTitle({ title }: { title: string }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useLayoutEffect(() => {
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const words = Array.from(ref.current!.querySelectorAll("span"));
    const tops = [...new Set(words.map((w) => w.offsetTop))];
    const animations = words.map((word) =>
      word.animate(
        [
          { opacity: 0, transform: "translateY(10px)" },
          { opacity: 1, transform: "none" },
        ],
        {
          duration: 400,
          delay: tops.indexOf(word.offsetTop) * 65,
          fill: "backwards",
          easing: "ease-out",
        },
      ),
    );
    return () => animations.forEach((a) => a.cancel());
  }, [title]);
  const words = title.split(/\s+/);
  return (
    <h1 ref={ref} aria-label={title}>
      {words.map((word, i) => (
        <span className="hero-word" key={i}>
          {word}
          {i < words.length - 1 ? "\u00a0" : ""}
        </span>
      ))}
    </h1>
  );
}
export default function BoardHero({
  title,
  lists,
  cards,
  percent,
}: {
  title: string;
  lists: number;
  cards: number;
  percent: number;
}) {
  return (
    <section className="banner">
      <div className="hero-grid" />
      <OrbScene />
      <div className="hero-copy">
        <div className="eyebrow">
          <i />
          Project board
        </div>
        <BoardTitle title={title} />
      </div>
      <div className="stats">
        <StatCard
          value={lists}
          label={lists === 1 ? "List" : "Lists"}
          kind="lists"
        />
        <StatCard
          value={cards}
          label={cards === 1 ? "Card" : "Cards"}
          kind="cards"
        />
        <StatCard value={percent} label="Completion" kind="completion" />
      </div>
    </section>
  );
}
