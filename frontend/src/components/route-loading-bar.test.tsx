import { act, screen, waitFor } from "@testing-library/react"
import { Outlet } from "react-router"
import { RouteLoadingBar } from "@/components/route-loading-bar"
import { renderRoutes } from "@/test/utils"

describe("RouteLoadingBar", () => {
  it("appears while a lazy route loads and disappears when it is ready", async () => {
    let release!: () => void
    const gate = new Promise<void>((resolve) => {
      release = resolve
    })
    const { router } = renderRoutes([
      {
        element: (
          <>
            <RouteLoadingBar />
            <Outlet />
          </>
        ),
        children: [
          { index: true, element: <p>Home route</p> },
          {
            path: "slow",
            lazy: async () => {
              await gate
              return { Component: () => <p>Slow route</p> }
            },
          },
        ],
      },
    ])

    expect(screen.getByText("Home route")).toBeInTheDocument()
    expect(screen.queryByRole("progressbar")).not.toBeInTheDocument()

    act(() => {
      void router.navigate("/slow")
    })
    expect(await screen.findByRole("progressbar", { name: "Loading page" })).toBeInTheDocument()
    expect(screen.queryByText("Slow route")).not.toBeInTheDocument()

    await act(async () => {
      release()
      await gate
    })
    expect(await screen.findByText("Slow route")).toBeInTheDocument()
    await waitFor(() => expect(screen.queryByRole("progressbar")).not.toBeInTheDocument())
  })
})
