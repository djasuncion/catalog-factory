import { type ReactNode, createContext, useContext, useEffect, useRef, useState } from "react";
import { pageUrl } from "../data";

export type Source = { page: string; quote: string; label: string; byPerson?: boolean };
const Context = createContext<(source: Source) => void>(() => {});

export const useShowSource = () => useContext(Context);

export function SourceProvider({ children }: { children: ReactNode }) {
  const [source, setSource] = useState<Source | null>(null);
  const ref = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (source && !ref.current?.open) ref.current?.showModal();
  }, [source]);
  // Leaving the screen closes the sheet.
  useEffect(() => {
    const close = () => ref.current?.close();
    window.addEventListener("hashchange", close);
    return () => window.removeEventListener("hashchange", close);
  }, []);

  return (
    <Context.Provider value={setSource}>
      {children}
      <dialog ref={ref} className="sheet" aria-labelledby="source-title" onClose={() => setSource(null)}>
        {source && (
          <div className="p-4 sm:p-6">
            <div className="flex items-start justify-between gap-4">
              <div>
                <p className="eyebrow">Source page {source.page}</p>
                <h2 id="source-title">{source.label}</h2>
              </div>
              <button type="button" className="button" onClick={() => ref.current?.close()}>
                Close
              </button>
            </div>
            {source.byPerson && (
              <p className="mt-3 border-2 border-accent p-2">
                A person decided this value. The line below is what the page prints, which may differ.
              </p>
            )}
            <p className="eyebrow mt-4">Line the reader quoted</p>
            <p className="quote mt-1">{source.quote || "The source gives nothing for this field."}</p>
            <div className="scroll-x card mt-4" tabIndex={0} role="group" aria-label="Source page image">
              <img src={pageUrl(source.page)} alt={`Supplier page ${source.page}`} className="w-full min-w-[40rem]" />
            </div>
          </div>
        )}
      </dialog>
    </Context.Provider>
  );
}
