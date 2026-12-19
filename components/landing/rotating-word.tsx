"use client"

import { useEffect, useState } from "react"

/** Troca a palavra a cada 1,8 s, com um deslize de baixo para cima. */
export function RotatingWord({ words }: { words: string[] }) {
  const [i, setI] = useState(0)

  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return
    const id = window.setInterval(() => setI((v) => (v + 1) % words.length), 1800)
    return () => window.clearInterval(id)
  }, [words.length])

  return (
    <span className="relative inline-grid overflow-hidden align-bottom">
      {/* A palavra mais longa reserva a largura, para o título não pular. */}
      <span className="invisible col-start-1 row-start-1" aria-hidden="true">
        {words.reduce((a, w) => (w.length > a.length ? w : a), "")}
      </span>
      <span key={i} className="landing-word col-start-1 row-start-1 text-primary">
        {words[i]}
      </span>
    </span>
  )
}
