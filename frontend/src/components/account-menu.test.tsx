import { screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { AccountMenu } from "@/components/account-menu"
import { jsonResponse, makeProduct, mockFetch, renderWithProviders, signInAsAdmin, signInAsUser } from "@/test/utils"

const session = (name = "Bob") => ({
  access_token: "a.eyJleHAiOjk5OTk5OTk5OTl9.b",
  user: { id: 7, email: "bob@example.com", name, role: "user" },
})

describe("AccountMenu and the sign-in modal", () => {
  it("shows a Sign In button to guests that opens the modal", async () => {
    const user = userEvent.setup()
    renderWithProviders(<AccountMenu />)
    await user.click(screen.getByRole("button", { name: "Sign in" }))
    const dialog = await screen.findByRole("dialog", { name: "Sign In" })
    expect(within(dialog).getByLabelText("Email")).toBeInTheDocument()
    expect(within(dialog).getByLabelText("Password")).toBeInTheDocument()
  })

  it("signs in from the modal and turns into the account menu", async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch().mockReturnValue(jsonResponse(session("Bob Seller")))
    renderWithProviders(<AccountMenu />)
    await user.click(screen.getByRole("button", { name: "Sign in" }))
    await user.type(await screen.findByLabelText("Email"), "bob@example.com")
    await user.type(screen.getByLabelText("Password"), "correct horse")
    await user.click(screen.getByRole("button", { name: "Sign In" }))

    expect(await screen.findByRole("button", { name: "Account: Bob Seller" })).toHaveTextContent("BS")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    expect(fetchMock.mock.calls[0][0]).toBe("http://api.test/auth/signin")
  })

  it("validates the form before calling the API", async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch()
    renderWithProviders(<AccountMenu />)
    await user.click(screen.getByRole("button", { name: "Sign in" }))
    await user.click(await screen.findByRole("button", { name: "Sign In" }))
    expect(await screen.findByText("Enter a valid email")).toBeInTheDocument()
    expect(screen.getByText("Enter your password")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it("shows the server's message when sign-in fails, and stays open", async () => {
    const user = userEvent.setup()
    mockFetch().mockReturnValue(jsonResponse({ message: "Wrong email or password" }, 401))
    renderWithProviders(<AccountMenu />)
    await user.click(screen.getByRole("button", { name: "Sign in" }))
    await user.type(await screen.findByLabelText("Email"), "bob@example.com")
    await user.type(screen.getByLabelText("Password"), "nope")
    await user.click(screen.getByRole("button", { name: "Sign In" }))
    expect(await screen.findByText("Wrong email or password")).toBeInTheDocument()
    expect(screen.getByRole("dialog", { name: "Sign In" })).toBeInTheDocument()
  })

  it("switches to Create Account and registers", async () => {
    const user = userEvent.setup()
    const fetchMock = mockFetch().mockReturnValue(jsonResponse(session("Ana Pop"), 201))
    renderWithProviders(<AccountMenu />)
    await user.click(screen.getByRole("button", { name: "Sign in" }))
    await user.click(await screen.findByRole("button", { name: "Create an account" }))
    const dialog = screen.getByRole("dialog", { name: "Create an Account" })

    await user.type(within(dialog).getByLabelText("Name"), "Ana Pop")
    await user.type(within(dialog).getByLabelText("Email"), "ana@example.com")
    await user.type(within(dialog).getByLabelText("Password"), "short")
    await user.click(within(dialog).getByRole("button", { name: "Create Account" }))
    expect(await screen.findByText("Use at least 8 characters")).toBeInTheDocument()
    expect(fetchMock).not.toHaveBeenCalled()

    await user.type(within(dialog).getByLabelText("Password"), " enough")
    await user.click(within(dialog).getByRole("button", { name: "Create Account" }))
    expect(await screen.findByRole("button", { name: "Account: Ana Pop" })).toBeInTheDocument()
    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe("http://api.test/auth/register")
    expect(JSON.parse(init!.body as string)).toEqual({ name: "Ana Pop", email: "ana@example.com", password: "short enough" })
  })

  it("opens fresh in sign-in mode each time", async () => {
    const user = userEvent.setup()
    renderWithProviders(<AccountMenu />)
    await user.click(screen.getByRole("button", { name: "Sign in" }))
    await user.click(await screen.findByRole("button", { name: "Create an account" }))
    await user.keyboard("{Escape}")
    await waitFor(() => expect(screen.queryByRole("dialog")).not.toBeInTheDocument())
    await user.click(screen.getByRole("button", { name: "Sign in" }))
    expect(await screen.findByRole("dialog", { name: "Sign In" })).toBeInTheDocument()
  })

  it("gives users their listings and sign-out", async () => {
    const user = userEvent.setup()
    signInAsUser({ name: "Bob Seller" })
    localStorage.setItem("ecommerce.wishlist", JSON.stringify({ 7: [makeProduct({ id: 8 })] }))
    renderWithProviders(<AccountMenu />)
    await user.click(screen.getByRole("button", { name: "Account: Bob Seller" }))
    expect(screen.getByRole("menuitem", { name: "Order History" })).toHaveAttribute("href", "/orders")
    const wishlistLink = screen.getByRole("menuitem", { name: /Wishlist/ })
    expect(wishlistLink).toHaveAttribute("href", "/wishlist")
    expect(wishlistLink).toHaveTextContent("1")
    expect(screen.getByRole("menuitem", { name: "My Listings" })).toHaveAttribute("href", "/sell")
    expect(screen.getByRole("menuitem", { name: "Sell an Item" })).toHaveAttribute("href", "/sell?new=1")
    expect(screen.queryByRole("menuitem", { name: "Admin Panel" })).not.toBeInTheDocument()

    await user.click(screen.getByRole("menuitem", { name: "Sign Out" }))
    expect(await screen.findByRole("button", { name: "Sign in" })).toBeInTheDocument()
    expect(localStorage.getItem("ecommerce.token")).toBeNull()
  })

  it("links admins to the admin panel instead", async () => {
    const user = userEvent.setup()
    signInAsAdmin()
    renderWithProviders(<AccountMenu />)
    await user.click(screen.getByRole("button", { name: "Account: Admin User" }))
    expect(screen.getByRole("menuitem", { name: "Admin Panel" })).toHaveAttribute("href", "/admin")
    expect(screen.getByRole("menuitem", { name: "Order History" })).toHaveAttribute("href", "/orders")
    expect(screen.getByRole("menuitem", { name: "Wishlist" })).toHaveAttribute("href", "/wishlist")
    expect(screen.queryByRole("menuitem", { name: "My Listings" })).not.toBeInTheDocument()
  })
})
