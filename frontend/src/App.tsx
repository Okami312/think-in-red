import { QueryClientProvider } from "@tanstack/react-query"
import { MotionConfig } from "motion/react"
import { HelmetProvider } from "react-helmet-async"
import { createBrowserRouter, Navigate, Outlet, RouterProvider } from "react-router"
import { ErrorBoundary } from "@/components/error-boundary"
import { RouteLoadingBar } from "@/components/route-loading-bar"
import { ThemeProvider } from "@/components/theme-provider"
import { StoreLayout } from "@/components/store-layout"
import { Toaster } from "@/components/ui/sonner"
import { AuthProvider, useAuth } from "@/lib/auth"
import { AuthDialogProvider } from "@/lib/auth-dialog"
import { CartProvider, useCart } from "@/lib/cart"
import { CompareProvider } from "@/lib/compare"
import { WishlistProvider } from "@/lib/wishlist"
import { RecentlyViewedProvider } from "@/lib/recently-viewed"
import { createQueryClient } from "@/lib/query-client"
import { useMediaQuery } from "@/lib/use-media-query"
import { HomePage } from "@/pages/home-page"

/** The landing page is for guests; signed-in visitors go straight to the catalog. */
function GuestHomePage() {
  const { isAuthenticated } = useAuth()
  if (isAuthenticated) return <Navigate to="/shop" replace />
  return <HomePage />
}

const queryClient = createQueryClient()

const router = createBrowserRouter([
  {
    element: (
      <>
        <RouteLoadingBar />
        <Outlet />
      </>
    ),
    children: [
      {
        element: <StoreLayout />,
        children: [
          // Home is in the main bundle: it's the landing page and renders the LCP.
          // The other pages load on navigation, keeping the first download small.
          { index: true, element: <GuestHomePage /> },
          { path: "shop", lazy: async () => ({ Component: (await import("@/pages/shop-page")).ShopPage }) },
          { path: "products/:id", lazy: async () => ({ Component: (await import("@/pages/product-page")).ProductPage }) },
          { path: "sellers/:id", lazy: async () => ({ Component: (await import("@/pages/seller-page")).SellerPage }) },
          { path: "wishlist", lazy: async () => ({ Component: (await import("@/pages/wishlist-page")).WishlistPage }) },
          { path: "compare", lazy: async () => ({ Component: (await import("@/pages/compare-page")).ComparePage }) },
          { path: "sell", lazy: async () => ({ Component: (await import("@/pages/sell-page")).SellPage }) },
          { path: "checkout", lazy: async () => ({ Component: (await import("@/pages/checkout-page")).CheckoutPage }) },
          { path: "orders", lazy: async () => ({ Component: (await import("@/pages/orders-page")).OrdersPage }) },
          { path: "*", lazy: async () => ({ Component: (await import("@/pages/not-found-page")).NotFoundPage }) },
        ],
      },
      // Admin is code-split: loaded only when someone opens /admin.
      { path: "admin/login", lazy: async () => ({ Component: (await import("@/pages/login-page")).LoginPage }) },
      {
        path: "admin",
        lazy: async () => ({ Component: (await import("@/components/admin-layout")).AdminLayout }),
        children: [
          {
            index: true,
            lazy: async () => ({ Component: (await import("@/pages/admin-products-page")).AdminProductsPage }),
          },
        ],
      },
    ],
  },
])

export default function App() {
  return (
    // reducedMotion="user": Motion drops transform/layout animation for prefers-reduced-motion
    <ErrorBoundary>
      <HelmetProvider>
        <MotionConfig reducedMotion="user">
          <ThemeProvider>
            <QueryClientProvider client={queryClient}>
              <AuthProvider>
                <AuthDialogProvider>
                  <CartProvider>
                    <CompareProvider>
                      <WishlistProvider>
                        <RecentlyViewedProvider>
                          <RouterProvider router={router} />
                          <AppToaster />
                        </RecentlyViewedProvider>
                      </WishlistProvider>
                    </CompareProvider>
                  </CartProvider>
                </AuthDialogProvider>
              </AuthProvider>
            </QueryClientProvider>
          </ThemeProvider>
        </MotionConfig>
      </HelmetProvider>
    </ErrorBoundary>
  )
}

function AppToaster() {
  // Phones get a bottom-center toast; wider screens use the bottom-right corner.
  const phone = useMediaQuery("(max-width: 639px)")
  const { count } = useCart()
  // Keep toasts clear of the bottom cart pill when the phone cart has items.
  const offset = phone && count > 0 ? { bottom: "5.25rem" } : undefined
  return <Toaster richColors position={phone ? "bottom-center" : "bottom-right"} offset={offset} mobileOffset={offset} />
}
