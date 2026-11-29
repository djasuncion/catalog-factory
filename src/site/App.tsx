import { useEffect, useRef } from "react";
import { SHOP_NAME } from "./data";
import { SourceProvider } from "./parts/SourceSheet";
import { type Route, useRoute } from "./router";
import { ProductScreen } from "./screens/Product";
import { Report } from "./screens/Report";
import { Review } from "./screens/Review";
import { Shop } from "./screens/Shop";
import { Sources } from "./screens/Sources";
import { Start } from "./screens/Start";
import { StoreProvider } from "./store";

export const DEMO_LABEL = "Demo. Invented store, suppliers and products.";

const NAV = [
  ["start", "Start"],
  ["sources", "Sources"],
  ["review", "Review desk"],
  ["shop", "Shop"],
  ["report", "Report"],
] as const;

function Screen({ route }: { route: Route }) {
  if (route.screen === "product") return <ProductScreen id={route.id} />;
  if (route.screen === "sources") return <Sources />;
  if (route.screen === "review") return <Review />;
  if (route.screen === "shop") return <Shop />;
  if (route.screen === "report") return <Report />;
  return <Start />;
}

export function App() {
  const route = useRoute();
  const key = route.screen === "product" ? `product/${route.id}` : route.screen;
  const main = useRef<HTMLElement>(null);
  const shown = useRef(key);

  useEffect(() => {
    const label = NAV.find(([id]) => id === route.screen)?.[1] ?? "Product";
    document.title = `${label} · Catalog Factory demo`;
    // Move focus after a change of screen, not on the first load.
    if (shown.current !== key) {
      shown.current = key;
      window.scrollTo(0, 0);
      main.current?.focus({ preventScroll: true });
    }
  }, [key, route.screen]);

  return (
    <StoreProvider>
      <SourceProvider>
        <button type="button" className="button sr-only focus:not-sr-only" onClick={() => main.current?.focus()}>
          Skip to content
        </button>
        <p className="bg-ink px-4 py-1 text-center font-mono text-xs text-paper">{DEMO_LABEL}</p>
        <header className="border-b-2 border-ink">
          <div className="page flex flex-wrap items-center justify-between gap-x-6 py-2">
            <a href="#/" className="font-display text-xl font-black no-underline">
              {SHOP_NAME}
            </a>
            <nav aria-label="Main">
              <ul className="flex flex-wrap gap-x-4">
                {NAV.map(([id, label]) => (
                  <li key={id}>
                    <a
                      href={id === "start" ? "#/" : `#/${id}`}
                      className="inline-block py-2 aria-[current=page]:font-semibold aria-[current=page]:text-accent aria-[current=page]:decoration-2"
                      aria-current={route.screen === id ? "page" : undefined}
                    >
                      {label}
                    </a>
                  </li>
                ))}
              </ul>
            </nav>
          </div>
        </header>
        <main ref={main} tabIndex={-1} className="page py-6 outline-none">
          <Screen route={route} />
        </main>
        <footer className="page border-t border-rule py-4 text-sm text-soft">
          Catalog Factory is a portfolio demo. There is no cart, checkout or tracking. {DEMO_LABEL}
        </footer>
      </SourceProvider>
    </StoreProvider>
  );
}
