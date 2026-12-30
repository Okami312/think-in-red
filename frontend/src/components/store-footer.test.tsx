import { screen, within } from "@testing-library/react"
import { StoreFooter } from "@/components/store-footer"
import { renderWithProviders } from "@/test/utils"

describe("StoreFooter", () => {
  it("puts the email in the main CTA and separates navigation from contact", () => {
    renderWithProviders(<StoreFooter />)
    const footer = screen.getByRole("contentinfo")

    const emailLink = within(footer).getByRole("link", { name: "thinkinred@gmail.com" })
    expect(emailLink).toHaveAttribute("href", "mailto:baltaglaurentiu99@gmail.com")
    const emailArrow = within(footer).getByRole("link", { name: "Email thinkinred@gmail.com" })
    expect(emailArrow).toHaveAttribute("href", "mailto:baltaglaurentiu99@gmail.com")
    expect(emailLink).toHaveClass("text-[clamp(1.65rem,5vw,4rem)]")
    expect(emailLink.parentElement).toHaveClass("flex", "items-center")
    expect(emailLink.parentElement).not.toHaveClass("flex-col")
    expect(emailArrow).not.toHaveClass("mt-2")
    const label = within(footer).getByText("Get in touch")
    expect(emailLink.compareDocumentPosition(label) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(within(footer).getByRole("navigation", { name: "Navigation" })).toBeInTheDocument()
    expect(within(footer).getByRole("region", { name: "Contact" })).toBeInTheDocument()
    expect(within(footer).queryByRole("heading", { name: "Navigation" })).not.toBeInTheDocument()
    expect(within(footer).queryByRole("heading", { name: "Contact" })).not.toBeInTheDocument()
  })

  it("limits navigation to the requested links and places the centered legal text last", () => {
    renderWithProviders(<StoreFooter />)
    const footer = screen.getByRole("contentinfo")
    const navigation = within(footer).getByRole("navigation", { name: "Navigation" })
    const links = within(navigation).getAllByRole("link")

    expect(links.map((link) => link.textContent)).toEqual([
      "Shop All",
      "Laptops",
      "Desktops",
      "Monitors",
      "Others",
      "Sell an Item",
    ])
    expect(links.map((link) => link.getAttribute("href"))).toEqual([
      "/shop",
      "/shop?category=laptops",
      "/shop?category=desktops",
      "/shop?category=monitors",
      "/shop?category=other",
      "/sell",
    ])
    const homeLink = within(footer).getByRole("link", { name: "ThinkInRed home" })
    const legal = within(footer).getByText(/ThinkInRed is a portfolio project/)
    expect(homeLink).toHaveClass("footer-logo")
    expect(footer.querySelector(".footer-logo-text")).toHaveTextContent("THINK IN RED")
    expect(legal).toHaveClass("text-center")
    expect(homeLink.compareDocumentPosition(legal) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(footer.lastElementChild).toBe(legal)
  })

  it("places the newsletter below Send a message without the divider or description", () => {
    renderWithProviders(<StoreFooter />)
    const footer = screen.getByRole("contentinfo")
    const contact = within(footer).getByRole("region", { name: "Contact" })
    const sendMessage = within(contact).getByRole("link", { name: "Send a message" })
    const newsletter = within(footer).getByRole("region", { name: "Newsletter" })
    const form = within(newsletter).getByRole("form", { name: "Newsletter signup" })
    const newsletterLabel = within(form).getByText("Newsletter")
    const emailLabel = within(form).getByText("Email address")
    const legal = within(footer).getByText(/ThinkInRed is a portfolio project/)

    expect(sendMessage.compareDocumentPosition(newsletter) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(contact.parentElement).toBe(newsletter.parentElement)
    expect(newsletter.compareDocumentPosition(legal) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy()
    expect(newsletter).not.toHaveClass("border-t")
    expect(newsletterLabel.parentElement).toBe(emailLabel.parentElement)
    expect(emailLabel.parentElement).toHaveClass("flex")
    expect(within(form).getByLabelText("Email address")).toBeInTheDocument()
    expect(within(form).getByRole("button", { name: "Subscribe" })).toBeInTheDocument()
    expect(within(footer).queryByText("Restock alerts, occasionally.")).not.toBeInTheDocument()
    expect(within(footer).queryByText(/New arrivals and price drops/)).not.toBeInTheDocument()
    expect(within(footer).queryByText(/Demo signup only—no emails are sent/)).not.toBeInTheDocument()
  })
})
