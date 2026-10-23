import { useParams } from "react-router-dom"
import { useState, useEffect, useRef, useMemo, useCallback } from "react"
import { Lock } from "lucide-react"
import CodeEditor from "@/components/CodeEditor"
import CollaborativeEditor from "@/components/CollaborativeEditor"
import PresenceBadge from "@/components/PresenceBadge"
import NicknameDialog, { getNickname, setNickname as persistNickname } from "@/components/NicknameDialog"
import { notaService } from "@/services/notaService"
import NoteSettings, { ttlMinutesFromParts, type NoteSettingsState } from "@/components/NoteSettings"
import NoteAttachments from "@/components/NoteAttachments"
import AccessDialog from "@/components/AccessDialog"
import ExpiredNoteDialog from "@/components/ExpiredNoteDialog"
import type { Nota } from "@/interface/nota"
import debounce from "lodash.debounce"
import type { DebouncedFunc } from "lodash"

const INACTIVITY_TIMEOUT = 2000
const AUTO_SAVE_DELAY = 1000

export default function Editor() {
  const { key } = useParams<{ key: string }>()
  const slug = key?.trim() ?? ""

  const [text, setText] = useState("")
  const [isTyping, setIsTyping] = useState(false)
  const [noteMeta, setNoteMeta] = useState<Pick<Nota, "ttlMinutes" | "expiresAt" | "isProtected">>({
    ttlMinutes: null,
    expiresAt: null,
    isProtected: false,
  })
  const [accessToken, setAccessToken] = useState<string | undefined>()
  const [needsAuth, setNeedsAuth] = useState(false)
  const [authError, setAuthError] = useState<string | null>(null)
  const [loaded, setLoaded] = useState(false)
  const [readOnly, setReadOnly] = useState(false)
  const [authLoading, setAuthLoading] = useState(false)
  const [noteExpired, setNoteExpired] = useState(false)
  const [allowNewOnSlug, setAllowNewOnSlug] = useState(false)
  const [useCollab, setUseCollab] = useState(true)
  const [onlineCount, setOnlineCount] = useState(0)
  const [nickname, setNickname] = useState<string | null>(getNickname())
  const [showNicknameDialog, setShowNicknameDialog] = useState(false)

  const typingTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null)
  const settingsRef = useRef({ ttlMinutes: null as number | null, accessToken: undefined as string | undefined })

  const textRef = useRef(text)
  textRef.current = text

  const loadNote = useCallback(
    async (token?: string) => {
      if (!slug) return
      try {
        const nota = await notaService.getBySlug(slug, token)
        setNoteMeta({
          ttlMinutes: nota.ttlMinutes,
          expiresAt: nota.expiresAt,
          isProtected: nota.isProtected,
        })
        settingsRef.current.ttlMinutes = nota.ttlMinutes

        if (nota.expired && !allowNewOnSlug) {
          setNoteExpired(true)
          setText("")
          setNeedsAuth(false)
          setReadOnly(true)
          setLoaded(true)
          return
        }

        setNoteExpired(false)

        if (nota.isProtected && nota.content === null) {
          setText("")
          setNeedsAuth(true)
          setReadOnly(true)
          setLoaded(true)
          return
        }

        setNeedsAuth(false)
        setAuthError(null)
        setReadOnly(false)
        if (nota.content !== null && nota.content !== undefined) {
          if (nota.content !== textRef.current) {
            setText(nota.content)
          }
        }
        setLoaded(true)
      } catch (err) {
        if (notaService.isForbidden(err)) {
          setText("")
          setAuthError("Senha incorreta")
          setNeedsAuth(true)
          setReadOnly(true)
          setAccessToken(undefined)
          setLoaded(true)
        } else {
          console.error("Erro ao carregar nota:", err)
        }
      }
    },
    [slug, allowNewOnSlug]
  )

  useEffect(() => {
    if (!slug) return
    sessionStorage.removeItem(`escreveaqui:token:${slug}`)
    setAccessToken(undefined)
    setAllowNewOnSlug(false)
    setNoteExpired(false)
    setLoaded(false)
    void loadNote()
  }, [slug, loadNote])

  useEffect(() => {
    if (useCollab) return
    if (!slug || !loaded || needsAuth || isTyping || (noteExpired && !allowNewOnSlug)) return

    const interval = setInterval(() => {
      void loadNote(accessToken)
    }, 2000)
    return () => clearInterval(interval)
  }, [slug, loaded, needsAuth, isTyping, noteExpired, allowNewOnSlug, accessToken, loadNote, useCollab])

  const saveToBackend: DebouncedFunc<(content: string) => void> = useMemo(
    () =>
      debounce((content: string) => {
        if (!slug || readOnly) return
        notaService
          .upsert(slug, content, { token: accessToken })
          .catch((err) => console.error("Falha ao salvar no banco:", err))
      }, AUTO_SAVE_DELAY),
    [slug, readOnly, accessToken]
  )

  useEffect(() => {
    return () => {
      saveToBackend.cancel()
    }
  }, [saveToBackend])

  const handleCreateNewOnSlug = () => {
    setAllowNewOnSlug(true)
    setNoteExpired(false)
    setReadOnly(false)
    setText("")
    settingsRef.current.ttlMinutes = null
    setNoteMeta({ ttlMinutes: null, expiresAt: null, isProtected: false })
  }

  const handleChange = useCallback(
    (newText: string) => {
      if (readOnly) return
      setText(newText)
      setIsTyping(true)

      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current)
      typingTimeoutRef.current = setTimeout(() => {
        setIsTyping(false)
      }, INACTIVITY_TIMEOUT)

      saveToBackend(newText)
    },
    [readOnly, saveToBackend]
  )

  const handleAuthSubmit = async (token: string) => {
    if (!slug) return
    setAuthLoading(true)
    setAuthError(null)
    setText("")
    try {
      const nota = await notaService.getBySlug(slug, token)
      if (nota.expired) {
        setNoteExpired(true)
        setAllowNewOnSlug(false)
        setText("")
        setReadOnly(true)
        setNeedsAuth(false)
        setLoaded(true)
        return
      }
      if (nota.isProtected && nota.content === null) {
        setAuthError("Senha incorreta")
        setNeedsAuth(true)
        setReadOnly(true)
        return
      }
      setNoteExpired(false)
      setAccessToken(token)
      setNoteMeta({
        ttlMinutes: nota.ttlMinutes,
        expiresAt: nota.expiresAt,
        isProtected: nota.isProtected,
      })
      settingsRef.current.ttlMinutes = nota.ttlMinutes
      setNeedsAuth(false)
      setReadOnly(false)
      setText(nota.content ?? "")
      setLoaded(true)
    } catch (err) {
      setText("")
      setAccessToken(undefined)
      if (notaService.isForbidden(err)) {
        setAuthError("Senha incorreta")
      } else {
        setAuthError(notaService.getErrorMessage(err))
      }
      setNeedsAuth(true)
      setReadOnly(true)
    } finally {
      setAuthLoading(false)
    }
  }

  const handleSettingsApply = async (settings: NoteSettingsState) => {
    if (!slug) return

    const ttlMinutes = ttlMinutesFromParts(
      settings.expirationEnabled,
      settings.ttlValue,
      settings.ttlUnit
    )
    settingsRef.current.ttlMinutes = ttlMinutes

    let accessTokenPayload: string | null | undefined = undefined
    if (!settings.protectionEnabled) {
      if (noteMeta.isProtected) {
        accessTokenPayload = ""
      }
    } else if (settings.accessPassword.trim()) {
      accessTokenPayload = settings.accessPassword.trim()
    }

    const authToken =
      accessTokenPayload && accessTokenPayload.length > 0
        ? accessTokenPayload
        : accessToken

    if (noteMeta.isProtected && !authToken) {
      throw new Error("Esta nota está protegida. Informe a senha atual para alterar as configurações.")
    }

    try {
      await notaService.upsert(slug, text, {
        configureExpiration: true,
        ttlMinutes,
        accessToken: accessTokenPayload,
        token: authToken,
      })
    } catch (err) {
      throw new Error(notaService.getErrorMessage(err))
    }

    if (accessTokenPayload && accessTokenPayload.length > 0) {
      setAccessToken(accessTokenPayload)
    } else if (accessTokenPayload === "") {
      setAccessToken(undefined)
    }

    await loadNote(
      accessTokenPayload && accessTokenPayload.length > 0
        ? accessTokenPayload
        : accessToken
    )
  }

  const handleNicknameChange = (name: string) => {
    persistNickname(name)
    setNickname(name)
  }

  useEffect(() => {
    if (loaded && !needsAuth && !noteExpired && !nickname) {
      setShowNicknameDialog(true)
    }
  }, [loaded, needsAuth, noteExpired, nickname])

  useEffect(() => {
    const titleText = slug.substring(0, 10)
    document.title = titleText ? `${titleText} | escreveaqui` : "escreveaqui"
  }, [slug])

  if (!slug) {
    return null
  }

  const showEditor = !needsAuth && !(noteExpired && !allowNewOnSlug)

  return (
    <div className="w-full h-screen bg-background relative">
      <NoteSettings
        slug={slug}
        initialTtlMinutes={noteMeta.ttlMinutes}
        initialProtected={noteMeta.isProtected}
        expiresAt={noteMeta.expiresAt}
        disabled={noteExpired && !allowNewOnSlug}
        initialNickname={nickname}
        onNicknameChange={handleNicknameChange}
        onApply={handleSettingsApply}
      />

      <NoteAttachments
        slug={slug}
        accessToken={accessToken}
        disabled={!loaded || needsAuth || (noteExpired && !allowNewOnSlug)}
        ttlMinutes={noteMeta.ttlMinutes}
        expiresAt={noteMeta.expiresAt}
      />

      {noteMeta.isProtected && !needsAuth && !noteExpired && (
        <div
          className="fixed top-3 right-3 z-20 flex items-center gap-1.5 rounded-md border border-red-200 bg-red-50 px-2.5 py-1 text-xs font-medium text-red-700 shadow-sm backdrop-blur dark:border-red-900/60 dark:bg-red-950/40 dark:text-red-300"
          role="status"
          aria-label="Nota protegida por senha"
        >
          <Lock className="h-3.5 w-3.5 shrink-0" aria-hidden />
          Protegida
        </div>
      )}

      {showEditor && onlineCount > 0 && <PresenceBadge count={onlineCount} />}

      <NicknameDialog
        open={showNicknameDialog}
        onConfirm={(name) => {
          setNickname(name)
          setShowNicknameDialog(false)
        }}
      />

      <div className="absolute inset-0 pt-14">
        {showEditor && useCollab ? (
          <CollaborativeEditor
            slug={slug}
            token={accessToken}
            nickname={nickname ?? undefined}
            readOnly={readOnly}
            placeholder={`Escrevendo em: ${slug}`}
            autoFocus
            onFallback={() => {
              setUseCollab(false)
              setOnlineCount(0)
              void loadNote(accessToken)
            }}
            onContentChange={(content) => {
              textRef.current = content
              setText(content)
            }}
            onPresenceChange={setOnlineCount}
          />
        ) : showEditor ? (
          <CodeEditor
            value={text}
            onChange={handleChange}
            readOnly={readOnly}
            placeholder={`Escrevendo em: ${slug}`}
            autoFocus
          />
        ) : null}
      </div>

      <AccessDialog
        slug={slug}
        open={needsAuth}
        error={authError}
        loading={authLoading}
        onSubmit={handleAuthSubmit}
      />

      <ExpiredNoteDialog
        slug={slug}
        open={noteExpired && !allowNewOnSlug}
        onCreateNew={handleCreateNewOnSlug}
      />
    </div>
  )
}
