import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { NewsletterForm } from "@/components/newsletter-form"

jest.mock("sonner", () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }) }))

describe("NewsletterForm", () => {
  beforeEach(() => jest.clearAllMocks())

  it("shows an error toast and keeps the address when it is invalid", async () => {
    const user = userEvent.setup()
    render(<NewsletterForm />)
    const input = screen.getByLabelText("Email address")

    await user.type(input, "not-an-email")
    await user.click(screen.getByRole("button", { name: "Subscribe" }))

    expect(toast.error).toHaveBeenCalledWith("Enter a valid email address.")
    expect(toast.success).not.toHaveBeenCalled()
    expect(input).toHaveValue("not-an-email")
  })

  it("shows a demo success toast and clears a valid address", async () => {
    const user = userEvent.setup()
    render(<NewsletterForm />)
    const input = screen.getByLabelText("Email address")
    expect(screen.getByRole("form", { name: "Newsletter signup" })).toBeInTheDocument()

    await user.type(input, "reader@example.com")
    await user.click(screen.getByRole("button", { name: "Subscribe" }))

    expect(toast.success).toHaveBeenCalledWith("You’re on the demo list — no emails will be sent.")
    expect(toast.error).not.toHaveBeenCalled()
    expect(input).toHaveValue("")
  })
})
