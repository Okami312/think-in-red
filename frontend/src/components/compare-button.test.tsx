import { fireEvent, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { toast } from "sonner"
import { CompareButton } from "@/components/compare-button"
import { ProductCard } from "@/components/product-card"
import { makeProduct, renderWithProviders } from "@/test/utils"

jest.mock("sonner", () => ({ toast: Object.assign(jest.fn(), { success: jest.fn(), error: jest.fn(), info: jest.fn() }) }))

const product = makeProduct({ id: 8, name: "ThinkPad X220" })

describe("CompareButton", () => {
  beforeEach(() => jest.clearAllMocks())

  it("lets a guest add and remove a card product with a stable toggle name", async () => {
    const user = userEvent.setup()
    renderWithProviders(<ProductCard product={product} />)

    await user.click(screen.getByRole("button", { name: "Compare ThinkPad X220" }))
    const selected = screen.getByRole("button", { name: "Compare ThinkPad X220" })
    expect(selected).toHaveAttribute("aria-pressed", "true")
    expect(toast.success).toHaveBeenCalledWith("Added ThinkPad X220 to comparison")
    await waitFor(() => {
      expect(JSON.parse(localStorage.getItem("ecommerce.compare")!)).toEqual([
        expect.objectContaining({ id: 8 }),
      ])
    })

    await user.click(selected)
    expect(screen.getByRole("button", { name: "Compare ThinkPad X220" })).toHaveAttribute("aria-pressed", "false")
    expect(toast.success).toHaveBeenCalledWith("Removed ThinkPad X220 from comparison")
  })

  it("keeps the visible label inside the accessible name before and after selection", async () => {
    const user = userEvent.setup()
    renderWithProviders(<CompareButton product={product} showLabel />)
    const button = screen.getByRole("button", { name: "Compare ThinkPad X220" })
    expect(button).toHaveTextContent("Compare")

    await user.click(button)
    expect(screen.getByRole("button", { name: "Compare ThinkPad X220" })).toHaveTextContent("Compare")
    expect(screen.getByRole("button", { name: "Compare ThinkPad X220" })).toHaveAttribute("aria-pressed", "true")
  })

  it("rejects a fourth product without changing the selection", async () => {
    const user = userEvent.setup()
    const selected = [1, 2, 3].map((id) => makeProduct({ id, name: `Product ${id}` }))
    localStorage.setItem("ecommerce.compare", JSON.stringify(selected))
    renderWithProviders(<ProductCard product={makeProduct({ id: 4, name: "Product 4" })} />)

    await user.click(screen.getByRole("button", { name: "Compare Product 4" }))
    expect(toast.error).toHaveBeenCalledWith("You can compare up to 3 products. Remove one first.")
    expect(screen.getByRole("button", { name: "Compare Product 4" })).toHaveAttribute("aria-pressed", "false")
    expect(JSON.parse(localStorage.getItem("ecommerce.compare")!).map((item: { id: number }) => item.id)).toEqual([
      1, 2, 3,
    ])
  })

  it("does not derive toast counts from batched render state", () => {
    renderWithProviders(
      <>
        <CompareButton product={makeProduct({ id: 1, name: "Product 1" })} />
        <CompareButton product={makeProduct({ id: 2, name: "Product 2" })} />
      </>,
    )
    fireEvent.click(screen.getByRole("button", { name: "Compare Product 1" }))
    fireEvent.click(screen.getByRole("button", { name: "Compare Product 2" }))

    expect(toast.success).toHaveBeenNthCalledWith(1, "Added Product 1 to comparison")
    expect(toast.success).toHaveBeenNthCalledWith(2, "Added Product 2 to comparison")
    expect(JSON.parse(localStorage.getItem("ecommerce.compare")!).map((item: { id: number }) => item.id)).toEqual([1, 2])
  })
})
