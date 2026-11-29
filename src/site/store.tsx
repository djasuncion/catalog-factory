import { type ReactNode, createContext, useContext, useMemo, useState } from "react";
import { type Decision, applyDecision } from "../core/pipeline";
import { RECORDED, SETS } from "./data";
import { buildBase, buildShop } from "./model";
import { loadDecisions, saveDecisions } from "./storage";

const base = buildBase(SETS);

type Store = ReturnType<typeof buildShop> & {
  mine: Decision[];
  decide: (decision: Decision) => { ok: true } | { ok: false; error: string; needsConfirm?: true };
  reset: () => void;
};

const Context = createContext<Store | null>(null);

export function StoreProvider({ children }: { children: ReactNode }) {
  const [mine, setMine] = useState<Decision[]>(() => loadDecisions());
  const state = useMemo(() => buildShop(base, [...RECORDED.decisions, ...mine]), [mine]);

  const store: Store = {
    ...state,
    mine,
    decide: (decision) => {
      const result = applyDecision(state.products, decision);
      if (!result.ok) return result;
      const next = [...mine, decision];
      setMine(next);
      saveDecisions(next);
      return { ok: true };
    },
    reset: () => {
      setMine([]);
      saveDecisions([]);
    },
  };
  return <Context.Provider value={store}>{children}</Context.Provider>;
}

export function useStore(): Store {
  const store = useContext(Context);
  if (!store) throw new Error("useStore needs StoreProvider");
  return store;
}
