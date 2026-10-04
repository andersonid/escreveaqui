import { useState, useEffect, useRef } from "react"

const STORAGE_KEY = "escreveaqui-nickname"

export function getNickname(): string | null {
  return localStorage.getItem(STORAGE_KEY)
}

export function setNickname(name: string) {
  localStorage.setItem(STORAGE_KEY, name.trim())
}

interface NicknameDialogProps {
  open: boolean
  onConfirm: (nickname: string) => void
}

export default function NicknameDialog({ open, onConfirm }: NicknameDialogProps) {
  const [value, setValue] = useState("")
  const inputRef = useRef<HTMLInputElement>(null)

  useEffect(() => {
    if (open) {
      setTimeout(() => inputRef.current?.focus(), 50)
    }
  }, [open])

  if (!open) return null

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault()
    const trimmed = value.trim()
    if (trimmed.length < 1) return
    setNickname(trimmed)
    onConfirm(trimmed)
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/40 backdrop-blur-sm">
      <form
        onSubmit={handleSubmit}
        className="mx-4 w-full max-w-sm rounded-xl border border-border bg-white p-6 shadow-lg space-y-4"
      >
        <div className="space-y-1">
          <h2 className="text-lg font-semibold text-foreground">
            Como quer ser chamado?
          </h2>
          <p className="text-sm text-muted-foreground">
            Seu nome aparece para outros editores em tempo real.
          </p>
        </div>

        <input
          ref={inputRef}
          type="text"
          value={value}
          onChange={(e) => setValue(e.target.value)}
          placeholder="Nome ou apelido"
          maxLength={50}
          className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm ring-offset-background placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring focus-visible:ring-offset-2"
          autoComplete="off"
        />

        <button
          type="submit"
          disabled={value.trim().length < 1}
          className="inline-flex h-10 w-full items-center justify-center rounded-md bg-primary px-4 text-sm font-medium text-primary-foreground shadow hover:bg-primary/90 transition-colors disabled:pointer-events-none disabled:opacity-50"
        >
          Entrar
        </button>
      </form>
    </div>
  )
}
