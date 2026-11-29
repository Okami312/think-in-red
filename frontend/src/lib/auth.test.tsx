import { act, renderHook } from "@testing-library/react"
import { getToken, setToken } from "@/lib/api"
import { AuthProvider, useAuth } from "@/lib/auth"
import { jsonResponse, mockFetch } from "@/test/utils"

/** Unsigned JWT-shaped token with the given expiry (seconds since epoch). */
function fakeJwt(exp: number) {
  const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "")
  return `${b64({ alg: "HS256" })}.${b64({ sub: 1, exp })}.sig`
}
const admin = { id: 1, email: "admin@example.com", name: "Admin User" }
const adminAccount = { ...admin, role: "admin" }
const bob = { id: 7, email: "bob@example.com", name: "Bob", role: "user" }
const setup = () => renderHook(() => useAuth(), { wrapper: AuthProvider })
const validToken = () => fakeJwt(Date.now() / 1000 + 3600)

describe("auth", () => {
  it("starts signed out", () => {
    const { result } = setup()
    expect(result.current.isAuthenticated).toBe(false)
    expect(result.current.isAdmin).toBe(false)
  })

  it("logs an admin in, stores the session, and logs out", async () => {
    const token = validToken()
    const fetchMock = mockFetch().mockReturnValue(jsonResponse({ access_token: token, admin }))
    const { result } = setup()

    await act(() => result.current.login("admin@example.com", "admin123"))
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/auth/login", expect.objectContaining({ method: "POST" }))
    expect(result.current.account).toEqual(adminAccount)
    expect(result.current.isAdmin).toBe(true)
    expect(getToken()).toBe(token)

    act(() => result.current.logout())
    expect(result.current.isAuthenticated).toBe(false)
    expect(getToken()).toBeNull()
    expect(localStorage.getItem("ecommerce.account")).toBeNull()
  })

  it("signs a user in: authenticated, but not an admin", async () => {
    const fetchMock = mockFetch().mockReturnValue(jsonResponse({ access_token: validToken(), user: bob }))
    const { result } = setup()
    await act(() => result.current.signIn("bob@example.com", "correct horse"))
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/auth/signin", expect.anything())
    expect(result.current.account).toEqual(bob)
    expect(result.current.isAuthenticated).toBe(true)
    expect(result.current.isAdmin).toBe(false)
  })

  it("registers a user and signs them in", async () => {
    const fetchMock = mockFetch().mockReturnValue(jsonResponse({ access_token: validToken(), user: bob }, 201))
    const { result } = setup()
    await act(() => result.current.register("Bob", "bob@example.com", "correct horse"))
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("http://api.test/auth/register")
    expect(JSON.parse(init!.body as string)).toEqual({ name: "Bob", email: "bob@example.com", password: "correct horse" })
    expect(result.current.account).toEqual(bob)
  })

  it("surfaces the API error on bad credentials", async () => {
    mockFetch().mockReturnValue(jsonResponse({ message: "Invalid credentials" }, 401))
    const { result } = setup()
    await expect(act(() => result.current.login("admin@example.com", "nope"))).rejects.toThrow("Invalid credentials")
    expect(result.current.isAuthenticated).toBe(false)
  })

  it("restores a valid session from storage", () => {
    setToken(validToken())
    localStorage.setItem("ecommerce.account", JSON.stringify(bob))
    expect(setup().result.current.account).toEqual(bob)
  })

  it("keeps admins signed in from before accounts had roles", () => {
    setToken(validToken())
    localStorage.setItem("ecommerce.admin", JSON.stringify(admin))
    const { result } = setup()
    expect(result.current.account).toEqual(adminAccount)
    expect(result.current.isAdmin).toBe(true)
  })

  it("drops an expired session on load", () => {
    setToken(fakeJwt(Date.now() / 1000 - 60))
    localStorage.setItem("ecommerce.account", JSON.stringify(bob))
    expect(setup().result.current.isAuthenticated).toBe(false)
    expect(getToken()).toBeNull()
  })

  it("treats a valid token without saved account details as signed out", () => {
    setToken(validToken())
    expect(setup().result.current.isAuthenticated).toBe(false)
  })

  it("accepts tokens without an expiry claim", () => {
    const b64 = (o: object) => btoa(JSON.stringify(o)).replace(/=+$/, "")
    setToken(`${b64({ alg: "HS256" })}.${b64({ sub: 1 })}.sig`)
    localStorage.setItem("ecommerce.account", JSON.stringify(adminAccount))
    expect(setup().result.current.isAuthenticated).toBe(true)
  })

  it("throws a helpful error outside the provider", () => {
    jest.spyOn(console, "error").mockImplementation(() => {})
    expect(() => renderHook(() => useAuth())).toThrow("useAuth must be used inside <AuthProvider>")
    jest.restoreAllMocks()
  })
})
