"use client";
import {
  createContext,
  useCallback,
  useContext,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { ArrowUpRight, Menu } from "lucide-react";
import Link from "next/link";
import { BrandLogo } from "@/components/branding/BrandLogo";
import { StatusIndicator } from "@/components/ui/system";
import { LibraryDrawer } from "@/components/navigation/LibraryDrawer";
const LibraryContext = createContext<() => void>(() => {});
export const useLibrary = () => useContext(LibraryContext);
export function SiteHeader({ open }: { open: () => void }) {
  return (
    <header className="site-header light-grid grid-surface">
      <BrandLogo />
      <nav aria-label="Main navigation">
        <StatusIndicator />
        <Link className="nav-button type-button" href="/#about">
          ABOUT <ArrowUpRight size={15} />
        </Link>
        <button
          className="nav-button library-button type-button"
          onClick={open}
        >
          LIBRARY <Menu size={18} />
        </button>
      </nav>
    </header>
  );
}
export function Footer() {
  return (
    <footer className="site-footer dark-grid">
      <Link href="/" className="type-label">
        MATH/OS © {new Date().getFullYear()}
      </Link>
      <span className="type-label">BUILT ON CURIOSITY. OPEN BY DESIGN.</span>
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
    </LibraryContext.Provider>
  );
}
