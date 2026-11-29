import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from "react"
import { api, getToken, setToken, setUnauthorizedHandler } from "@/lib/api"
import type { Account, Admin, LoginResponse, SessionResponse } from "@/lib/types"

const ACCOUNT_KEY = "ecommerce.account"
/** Where admin sessions were saved before user accounts existed. Still read so they stay signed in. */
const LEGACY_ADMIN_KEY = "ecommerce.admin"

type AuthState = {
  account: Account | null
  isAuthenticated: boolean
  isAdmin: boolean
  /** Admin sign-in (the /admin panel). */
  login: (email: string, password: string) => Promise<void>
  /** User sign-in (buyers and sellers). */
  signIn: (email: string, password: string) => Promise<void>
  register: (name: string, email: string, password: string) => Promise<void>
  logout: () => void
}

const AuthContext = createContext<AuthState | null>(null)

/** Reads the `exp` claim so an expired token is dropped on load. */
function isTokenExpired(token: string): boolean {
  try {
    const payload = JSON.parse(atob(token.split(".")[1].replace(/-/g, "+").replace(/_/g, "/")))
    return typeof payload.exp === "number" && payload.exp * 1000 < Date.now()
  } catch {
    return true
  }
}

function loadAccount(): Account | null {
  const token = getToken()
  if (!token || isTokenExpired(token)) {
    setToken(null)
    return null
  }
  try {
    const raw = localStorage.getItem(ACCOUNT_KEY)
    if (raw) return JSON.parse(raw) as Account
    const legacy = localStorage.getItem(LEGACY_ADMIN_KEY)
    return legacy ? { ...(JSON.parse(legacy) as Admin), role: "admin" } : null
  } catch {
    return null
  }
}

function saveAccount(account: Account | null) {
  try {
    localStorage.removeItem(LEGACY_ADMIN_KEY)
    if (account) localStorage.setItem(ACCOUNT_KEY, JSON.stringify(account))
    else localStorage.removeItem(ACCOUNT_KEY)
  } catch {
    // storage unavailable — the session just won't survive a reload
  }
}

export function AuthProvider({ children }: { children: ReactNode }) {
  const [account, setAccount] = useState<Account | null>(loadAccount)

  const logout = useCallback(() => {
    setToken(null)
    saveAccount(null)
    setAccount(null)
  }, [])

  useEffect(() => {
    setUnauthorizedHandler(logout)
    return () => setUnauthorizedHandler(null)
  }, [logout])

  const start = useCallback((token: string, next: Account) => {
    setToken(token)
    saveAccount(next)
    setAccount(next)
  }, [])

  const login = useCallback(
    async (email: string, password: string) => {
      const res = await api<LoginResponse>("/auth/login", { method: "POST", body: { email, password } })
      start(res.access_token, { ...res.admin, role: "admin" })
    },
    [start],
  )

  const signIn = useCallback(
    async (email: string, password: string) => {
      const res = await api<SessionResponse>("/auth/signin", { method: "POST", body: { email, password } })
      start(res.access_token, res.user)
    },
    [start],
  )

  const register = useCallback(
    async (name: string, email: string, password: string) => {
      const res = await api<SessionResponse>("/auth/register", { method: "POST", body: { name, email, password } })
      start(res.access_token, res.user)
    },
    [start],
  )

  const value = useMemo(
    () => ({
      account,
      isAuthenticated: account !== null,
      isAdmin: account?.role === "admin",
      login,
      signIn,
      register,
      logout,
    }),
    [account, login, signIn, register, logout],
  )
  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

// eslint-disable-next-line react-refresh/only-export-components
export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error("useAuth must be used inside <AuthProvider>")
  return ctx
}
