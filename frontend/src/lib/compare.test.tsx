import { fireEvent, screen, waitFor } from "@testing-library/react"
import { useCompare } from "@/lib/compare"
import { makeProduct, renderWithProviders } from "@/test/utils"

const products = [1, 2, 3, 4].map((id) => makeProduct({ id, name: `Product ${id}` }))

function Harness() {
  const { items, toggle, remove, clear } = useCompare()
  return (
    <>
      <output data-testid="ids">{items.map((product) => product.id).join(",")}</output>
      {products.map((product) => (
        <button key={product.id} onClick={() => toggle(product)}>
          Toggle {product.id}
        </button>
      ))}
      <button onClick={() => remove(2)}>Remove 2</button>
      <button onClick={clear}>Clear</button>
    </>
  )
}

describe("comparison selection", () => {
  it("adds, removes and clears products and persists the selection", async () => {
    renderWithProviders(<Harness />)
    fireEvent.click(screen.getByRole("button", { name: "Toggle 1" }))
    fireEvent.click(screen.getByRole("button", { name: "Toggle 2" }))
    expect(screen.getByTestId("ids")).toHaveTextContent("1,2")
    await waitFor(() => {
      const stored = JSON.parse(localStorage.getItem("ecommerce.compare")!)
      expect(stored.map((product: { id: number }) => product.id)).toEqual([1, 2])
    })

    fireEvent.click(screen.getByRole("button", { name: "Toggle 1" }))
    expect(screen.getByTestId("ids")).toHaveTextContent("2")
    fireEvent.click(screen.getByRole("button", { name: "Remove 2" }))
    expect(screen.getByTestId("ids")).toBeEmptyDOMElement()

    fireEvent.click(screen.getByRole("button", { name: "Toggle 3" }))
    fireEvent.click(screen.getByRole("button", { name: "Clear" }))
    expect(screen.getByTestId("ids")).toBeEmptyDOMElement()
    await waitFor(() => expect(JSON.parse(localStorage.getItem("ecommerce.compare")!)).toEqual([]))
  })

  it("loads only three unique valid products", () => {
    localStorage.setItem(
      "ecommerce.compare",
      JSON.stringify([products[0], products[0], products[1], products[2], products[3], { id: "invalid" }]),
    )
    renderWithProviders(<Harness />)
    expect(screen.getByTestId("ids")).toHaveTextContent("1,2,3")
  })

  it("rejects malformed nested specs and invalid structured fields", () => {
    const malformedSpec = { ...makeProduct({ id: 1 }), specs: [{ label: "CPU", value: null }] }
    const invalidStock = { ...makeProduct({ id: 2 }), available_quantity: Number.NaN }
    localStorage.setItem("ecommerce.compare", JSON.stringify([malformedSpec, invalidStock, products[2]]))
    renderWithProviders(<Harness />)
    expect(screen.getByTestId("ids")).toHaveTextContent("3")
  })

  it("ignores corrupt saved JSON", () => {
    localStorage.setItem("ecommerce.compare", "{not json")
    renderWithProviders(<Harness />)
    expect(screen.getByTestId("ids")).toBeEmptyDOMElement()
  })
})
