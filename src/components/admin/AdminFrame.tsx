"use client";
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useState,
  type ReactNode,
} from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  LayoutDashboard,
  FolderTree,
  FilePenLine,
  BookOpen,
  Images,
  Trash2,
  Settings,
  ArrowUpRight,
} from "lucide-react";
import { api } from "./api";
import { AdminLogout } from "./AdminLogout";
import { AdminNavigationStatus } from "./AdminNavigationStatus";
import type { ContentNode } from "@/server/content/admin";
export interface DashboardData {
  nodes: (Omit<ContentNode, "deletedAt"> & { deletedAt: string | null })[];
  entries: {
    pageId: string;
    title: string;
    description: string;
    version: number;
    updatedAt: string;
    published: boolean;
    unpublishedChanges: boolean;
    publishedAt: string | null;
    path: string;
  }[];
  stats: {
    subjects: number;
    chapters: number;
    published: number;
    drafts: number;
    media: number;
  };
}
const Context = createContext<{
  data: DashboardData | null;
  refresh: () => Promise<void>;
  error: string;
}>({ data: null, refresh: async () => {}, error: "" });
export const useAdminData = () => useContext(Context);
const navigation = [
  ["Dashboard", "/admin", LayoutDashboard],
  ["Content Library", "/admin/content", FolderTree],
  ["Drafts", "/admin/drafts", FilePenLine],
  ["Published", "/admin/published", BookOpen],
  ["Media Library", "/admin/media", Images],
  ["Recycle Bin", "/admin/recycle", Trash2],
  ["Settings", "/admin/settings", Settings],
] as const;
export function AdminFrame({ children }: { children: ReactNode }) {
  const path = usePathname();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const refresh = useCallback(async () => {
    try {
      setData(await api<DashboardData>("/dashboard"));
      setError("");
    } catch (e) {
      setError(e instanceof Error ? e.message : "Unable to load the CMS.");
    }
  }, []);
  useEffect(() => {
    void Promise.resolve().then(refresh);
  }, [refresh]);
  if (path.startsWith("/admin/preview/")) return children;
  return (
    <Context.Provider value={{ data, refresh, error }}>
      <main id="main" className="cms-shell dark-grid grid-surface">
        <aside className="cms-sidebar">
          <Link href="/admin" className="cms-wordmark type-subheading">
            MATH/OS<span>AUTHOR SPACE</span>
          </Link>
          <nav aria-label="Admin navigation">
            {navigation.map(([title, href, Icon]) => (
              <Link
                key={href}
                href={href}
                aria-label={title}
                aria-current={path === href ? "page" : undefined}
              >
                <Icon size={17} />
                {title}
                <AdminNavigationStatus />
              </Link>
            ))}
          </nav>
          <div className="cms-sidebar-bottom">
            <Link href="/library" className="type-label">
              VIEW PUBLIC ARCHIVE <ArrowUpRight size={15} />
            </Link>
            <AdminLogout />
          </div>
        </aside>
        <div className="cms-workspace">
          <div className="cms-system-strip type-label">
            <span>PRIVATE WORKSPACE / SINGLE AUTHOR</span>
            <span>
              <i className="online-dot" /> AUTHENTICATED
            </span>
          </div>
          {error && (
            <div className="cms-error" role="alert">
              {error} <button onClick={() => void refresh()}>Retry</button>
            </div>
          )}
          {children}
        </div>
      </main>
    </Context.Provider>
  );
}
