"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import dynamic from "next/dynamic";
import { Search, Menu } from "lucide-react";
import Link from "next/link";
const SearchPanel = dynamic(
  () =>
    import("@/components/navigation/SearchPanel").then(
      (module) => module.SearchPanel,
    ),
  { ssr: false },
);
const SearchContext = createContext<() => void>(() => {});
export const useSearch = () => useContext(SearchContext);
export function SearchTrigger({ compact = false }: { compact?: boolean }) {
  const open = useSearch();
  return (
    <button
      type="button"
      className="search-trigger"
      onClick={open}
      aria-label="Search notes"
    >
      <Search size={15} />
      <span>{compact ? "Search Notes" : "Search notes, code, proofs..."}</span>
      <kbd>Ctrl K</kbd>
    </button>
  );
}
import { LibraryDrawer } from "@/components/navigation/LibraryDrawer";
const LibraryContext = createContext<() => void>(() => {});
export const useLibrary = () => useContext(LibraryContext);
export function SiteHeader({ open }: { open: () => void }) {
  return (
    <header className="site-header">
      <Link href="/" className="text-wordmark" aria-label="MATH/OS home">
        MATH/OS <span className="version-pill">v0.1.0</span>
        <small>TECHNICAL LIBRARY</small>
      </Link>
      <nav aria-label="Main navigation">
        <Link href="/library">Library</Link>
        <Link href="/#disciplines">Subjects</Link>
      </nav>
      <div className="header-actions">
        <SearchTrigger />
        <Link className="admin-portal" href="/admin">
          <i />
          Admin
        </Link>
        <button
          className="directory-trigger"
          onClick={open}
          aria-label="LIBRARY"
        >
          <Menu size={17} />
          <span>Directory</span>
        </button>
      </div>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-footer dark-grid">
      <Link href="/" className="type-label">
        MATH/OS © {new Date().getFullYear()}
      </Link>
      <span className="type-label">MATHEMATICS / COMPUTING / ENGINEERING</span>
      <p className="footer-credit type-label">
        Made by —{" "}
        <a
          href="https://www.linkedin.com/in/bhavya-sahni/"
          target="_blank"
          rel="noopener noreferrer"
        >
          Bhavya Sahni
        </a>
      </p>
      <a href="#top" className="type-label">
        BACK TO TOP ↑
      </a>
    </footer>
  );
}
export function SiteShell({ children }: { children: ReactNode }) {
  const [open, setOpen] = useState(false);
  const [search, setSearch] = useState(false);
  const searchOpener = useRef<HTMLElement | null>(null);
  const openSearch = useCallback(() => {
    searchOpener.current = document.activeElement as HTMLElement | null;
    setSearch(true);
  }, []);
  const closeSearch = useCallback(() => {
    setSearch(false);
    requestAnimationFrame(() => searchOpener.current?.focus());
  }, []);
  useEffect(() => {
    const key = (event: KeyboardEvent) => {
      if ((event.metaKey || event.ctrlKey) && event.key.toLowerCase() === "k") {
        event.preventDefault();
        openSearch();
      }
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, [openSearch]);
  const opener = useRef<HTMLElement | null>(null);
  const openLibrary = useCallback(() => {
    opener.current = document.activeElement as HTMLElement | null;
    setOpen(true);
  }, []);
  const closeLibrary = useCallback(() => {
    setOpen(false);
    requestAnimationFrame(() => opener.current?.focus());
  }, []);
  return (
    <SearchContext.Provider value={openSearch}>
      <LibraryContext.Provider value={openLibrary}>
        <div id="top" inert={open}>
          <a className="skip-link" href="#main">
            Skip to content
          </a>
          <SiteHeader open={openLibrary} />
          {children}
          <Footer />
        </div>
        <LibraryDrawer open={open} onClose={closeLibrary} />
        {search && <SearchPanel close={closeSearch} />}
      </LibraryContext.Provider>
    </SearchContext.Provider>
  );
}
