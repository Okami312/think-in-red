import { useState } from "react"
import { screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { SearchAutocomplete } from "@/components/search-autocomplete"
import { jsonResponse, makeProduct, mockFetch, pageOf, renderWithProviders } from "@/test/utils"

const products = [
  makeProduct({ id: 1, name: "ThinkPad T470", price: 199 }),
  makeProduct({ id: 2, name: "ThinkPad W530", price: 219, condition: "refurbished" }),
  makeProduct({ id: 3, name: "ThinkPad Bluetooth Silent Mouse", category: "mice", price: 22 }),
]
const emptySearch = {}

function Harness({ onCommit }: { onCommit: (value: string) => void }) {
  const [value, setValue] = useState("")
  return (
    <SearchAutocomplete
      search={emptySearch}
      value={value}
      onValueChange={setValue}
      onCommit={(next) => {
        setValue(next)
        onCommit(next)
      }}
    />
  )
}

function renderAutocomplete() {
  const onCommit = jest.fn()
  mockFetch().mockImplementation((url) => {
    const u = new URL(String(url))
    const q = (u.searchParams.get("q") ?? "").toLowerCase()
    const limit = Number(u.searchParams.get("limit") ?? 6)
    const matches = products.filter((product) =>
      `${product.name} ${JSON.stringify(product.specs)}`.toLowerCase().includes(q),
    )
    return jsonResponse(pageOf(matches.slice(0, limit), { limit, total: matches.length }))
  })
  renderWithProviders(<Harness onCommit={onCommit} />)
  return onCommit
}

describe("SearchAutocomplete", () => {
  it("shows product suggestions and commits a mouse selection", async () => {
    const user = userEvent.setup()
    const onCommit = renderAutocomplete()
    const input = screen.getByRole("combobox", { name: "Search products" })

    await user.type(input, "w530")
    expect(input).toHaveAttribute("aria-expanded", "true")
    const option = await screen.findByRole("option", { name: /ThinkPad W530/ }, { timeout: 3000 })
    expect(screen.getByRole("listbox", { name: "Product suggestions" })).toBeInTheDocument()

    await user.click(option)
    expect(onCommit).toHaveBeenCalledWith("ThinkPad W530")
    expect(input).toHaveValue("ThinkPad W530")
    expect(input).toHaveAttribute("aria-expanded", "false")
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
  })

  it("supports arrow keys, active descendant and Enter selection", async () => {
    const user = userEvent.setup()
    const onCommit = renderAutocomplete()
    const input = screen.getByRole("combobox", { name: "Search products" })

    await user.type(input, "thinkpad")
    const first = await screen.findByRole("option", { name: /ThinkPad T470/ }, { timeout: 3000 })
    const options = screen.getAllByRole("option")

    await user.keyboard("{ArrowDown}")
    expect(first).toHaveAttribute("aria-selected", "true")
    expect(input).toHaveAttribute("aria-activedescendant", first.id)
    await user.keyboard("{ArrowDown}")
    expect(options[1]).toHaveAttribute("aria-selected", "true")
    await user.keyboard("{ArrowUp}")
    expect(first).toHaveAttribute("aria-selected", "true")

    await user.keyboard("{Enter}")
    expect(onCommit).toHaveBeenCalledWith("ThinkPad T470")
    expect(input).toHaveValue("ThinkPad T470")
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
  })

  it("closes with Escape and commits the typed query with Enter when nothing is active", async () => {
    const user = userEvent.setup()
    const onCommit = renderAutocomplete()
    const input = screen.getByRole("combobox", { name: "Search products" })

    await user.type(input, "t470")
    await screen.findByRole("option", { name: /ThinkPad T470/ }, { timeout: 3000 })
    await user.keyboard("{Escape}")
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
    expect(onCommit).not.toHaveBeenCalled()

    await user.keyboard("{Enter}")
    expect(onCommit).toHaveBeenCalledWith("t470")
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
  })

  it("shows an empty state and closes on an outside press", async () => {
    const user = userEvent.setup()
    renderAutocomplete()
    const input = screen.getByRole("combobox", { name: "Search products" })

    await user.type(input, "nothing")
    expect(await screen.findByText(/No products found for/, {}, { timeout: 3000 })).toBeInTheDocument()
    await user.click(document.body)
    expect(screen.queryByRole("listbox")).not.toBeInTheDocument()
  })
})
