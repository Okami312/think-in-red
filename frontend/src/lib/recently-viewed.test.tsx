import { fireEvent, screen } from "@testing-library/react"
import { useRecentlyViewed } from "@/lib/recently-viewed"
import { makeProduct, renderWithProviders } from "@/test/utils"

function Harness() {
  const { items, record } = useRecentlyViewed()
  return (
    <>
      <output data-testid="ids">{items.map((product) => product.id).join(",")}</output>
      {Array.from({ length: 9 }, (_, index) => {
        const id = index + 1
        return (
          <button key={id} onClick={() => record(makeProduct({ id, name: `Product ${id}` }))}>
            Record {id}
          </button>
        )
      })}
    </>
  )
}

describe("recently viewed history", () => {
  it("keeps the newest 8 products, deduplicates and persists them", () => {
    renderWithProviders(<Harness />)
    for (let id = 1; id <= 9; id += 1) fireEvent.click(screen.getByRole("button", { name: `Record ${id}` }))
    expect(screen.getByTestId("ids")).toHaveTextContent("9,8,7,6,5,4,3,2")

    fireEvent.click(screen.getByRole("button", { name: "Record 1" }))
    expect(screen.getByTestId("ids")).toHaveTextContent("1,9,8,7,6,5,4,3")
    const stored = JSON.parse(localStorage.getItem("ecommerce.recentlyViewed")!)
    expect(stored.map((product: { id: number }) => product.id)).toEqual([1, 9, 8, 7, 6, 5, 4, 3])
  })
})
