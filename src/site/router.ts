import { useSyncExternalStore } from "react";

// Hash routes work on any static host with no rewrite rules.
export type Route = { screen: "start" | "sources" | "review" | "shop" | "report" } | { screen: "product"; id: string };

export function parseRoute(hash: string): Route {
  const [screen = "", id = ""] = hash.replace(/^#\/?/, "").split("/");
  if (screen === "product" && /^[a-z0-9-]+$/.test(id)) return { screen: "product", id };
  if (screen === "sources" || screen === "review" || screen === "shop" || screen === "report") return { screen };
  return { screen: "start" };
}

const subscribe = (onChange: () => void) => {
  window.addEventListener("hashchange", onChange);
  return () => window.removeEventListener("hashchange", onChange);
};

export function useRoute(): Route {
  return parseRoute(useSyncExternalStore(subscribe, () => window.location.hash, () => ""));
}
