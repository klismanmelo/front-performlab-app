"use client"

import { useId } from "react"

/** Escala de esforço de 1 a 10. São opções de rádio de verdade: as setas do teclado mudam a nota. */
export function RpeScale({ value, onChange }: { value: number | null; onChange: (value: number) => void }) {
  const id = useId()
  return (
    <fieldset className="flex flex-col gap-2" aria-describedby={`${id}-ajuda`}>
      <legend className="mb-2 text-sm leading-none font-medium">Esforço percebido (RPE)</legend>
      <div className="grid grid-cols-5 gap-2">
        {Array.from({ length: 10 }, (_, i) => i + 1).map((n) => (
          <label
            key={n}
            className="relative grid h-(--control) place-items-center rounded-lg border bg-input/30 font-heading text-base font-semibold tabular-nums transition-colors hover:bg-input/50 has-checked:border-primary has-checked:bg-primary has-checked:text-primary-foreground has-focus-visible:ring-3 has-focus-visible:ring-ring/50"
          >
            <input
              type="radio"
              name={id}
              value={n}
              checked={value === n}
              onChange={() => onChange(n)}
              className="absolute inset-0 size-full cursor-pointer opacity-0"
            />
            {n}
          </label>
        ))}
      </div>
      <p id={`${id}-ajuda`} className="text-xs text-muted-foreground">
        Escolha de 1 (muito leve) a 10 (máximo)
      </p>
    </fieldset>
  )
}
