import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { ErrorBoundary } from "@/components/error-boundary"
import { ServerErrorPage } from "@/pages/server-error-page"

afterEach(() => jest.restoreAllMocks())

describe("ServerErrorPage", () => {
  it("shows branded 500 content, a home link and a working retry action", async () => {
    const user = userEvent.setup()
    const onRetry = jest.fn()
    render(<ServerErrorPage onRetry={onRetry} />)

    expect(screen.getByRole("main")).toBeInTheDocument()
    expect(screen.getByRole("img", { name: "ThinkInRed" })).toBeInTheDocument()
    expect(screen.getByText("500")).toBeInTheDocument()
    expect(screen.getByRole("heading", { name: "Something went wrong." })).toBeInTheDocument()
    expect(screen.getByText(/browser-saved cart, wishlist and history/)).toBeInTheDocument()
    expect(screen.getByRole("link", { name: "Back to Home" })).toHaveAttribute("href", "/")

    await user.click(screen.getByRole("button", { name: "Try Again" }))
    expect(onRetry).toHaveBeenCalledTimes(1)
  })
})

describe("ErrorBoundary", () => {
  it("replaces a render failure with the 500 page and recovers on retry", async () => {
    const user = userEvent.setup()
    const consoleError = jest.spyOn(console, "error").mockImplementation(() => {})
    let shouldThrow = true

    function MaybeBomb() {
      if (shouldThrow) throw new Error("Boom")
      return <p>Safe content</p>
    }

    render(
      <ErrorBoundary>
        <MaybeBomb />
      </ErrorBoundary>,
    )

    expect(screen.getByRole("heading", { name: "Something went wrong." })).toBeInTheDocument()
    expect(screen.queryByText("Safe content")).not.toBeInTheDocument()
    expect(consoleError).toHaveBeenCalled()

    shouldThrow = false
    await user.click(screen.getByRole("button", { name: "Try Again" }))
    expect(screen.getByText("Safe content")).toBeInTheDocument()
    expect(screen.queryByRole("heading", { name: "Something went wrong." })).not.toBeInTheDocument()
  })
})
