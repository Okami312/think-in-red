import { screen } from "@testing-library/react"
import { MotionConfig } from "motion/react"
import { ReceiptPrinter } from "@/components/receipt-printer"
import { renderWithProviders } from "@/test/utils"

describe("ReceiptPrinter", () => {
  it("still confirms the order when animations are turned off", async () => {
    renderWithProviders(
      <MotionConfig reducedMotion="always">
        <ReceiptPrinter screen="2 items" receipt="The receipt" />
      </MotionConfig>,
    )
    expect(screen.getByText("The receipt")).toBeInTheDocument()
    expect(await screen.findByText("Order confirmed")).toBeInTheDocument()
  })
})
