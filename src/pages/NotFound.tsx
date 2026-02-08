import { useLocation, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import { motion, useReducedMotion } from "framer-motion";
import { Home, ArrowLeft, Search, Command, Delete } from "lucide-react";
import { Button } from "@/components/ui/button";

const RECENT_PAGES_KEY = "openclaw_recent_pages";
const MAX_RECENT_PAGES = 5;

function useRecentPages(currentPath: string) {
  const [recentPages, setRecentPages] = useState<string[]>([]);

  useEffect(() => {
    try {
      const stored = sessionStorage.getItem(RECENT_PAGES_KEY);
      const pages: string[] = stored ? JSON.parse(stored) : [];
      // Filter out current path and invalid paths
      const filtered = pages.filter(
        (p) => p !== currentPath && p.startsWith("/") && p !== "/404"
      );
      setRecentPages(filtered.slice(0, MAX_RECENT_PAGES));
    } catch {
      setRecentPages([]);
    }
  }, [currentPath]);

  return recentPages;
}

const NotFound = () => {
  const location = useLocation();
  const reduceMotion = useReducedMotion();
  const recentPages = useRecentPages(location.pathname);
  const isMac = typeof navigator !== "undefined" && /Mac/.test(navigator.platform);

  useEffect(() => {
    console.error(
      "404 Error: User attempted to access non-existent route:",
      location.pathname
    );
  }, [location.pathname]);

  // Keyboard shortcut for back navigation
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (
        e.key === "Backspace" &&
        document.activeElement?.tagName !== "INPUT" &&
        document.activeElement?.tagName !== "TEXTAREA" &&
        !(document.activeElement as HTMLElement)?.isContentEditable
      ) {
        e.preventDefault();
        window.history.back();
      }
    };
    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, []);


  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4 relative overflow-hidden">
      {/* Subtle background pattern */}
      <div
        className="absolute inset-0 opacity-[0.03]"
        style={{
          backgroundImage: `radial-gradient(circle at 1px 1px, currentColor 1px, transparent 0)`,
          backgroundSize: "32px 32px",
        }}
        aria-hidden="true"
      />

      <motion.div
        className="text-center max-w-md relative z-10"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {/* Animated mascot with floating effect */}
        <motion.div
          className="text-8xl mb-6 inline-block"
          initial={{ scale: 0, rotate: -180 }}
          animate={
            reduceMotion
              ? { scale: 1, rotate: 0 }
              : {
                  scale: 1,
                  rotate: 0,
                  y: [0, -10, 0],
                }
          }
          transition={
            reduceMotion
              ? { type: "spring", stiffness: 200, damping: 15, delay: 0.2 }
              : {
                  scale: { type: "spring", stiffness: 200, damping: 15, delay: 0.2 },
                  rotate: { type: "spring", stiffness: 200, damping: 15, delay: 0.2 },
                  y: { duration: 3, repeat: Infinity, ease: "easeInOut" },
                }
          }
          aria-hidden="true"
        >
          🦞
        </motion.div>

        <motion.h1
          className="text-7xl font-bold text-foreground mb-4"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.3 }}
        >
          404
        </motion.h1>

        <motion.p
          className="text-xl text-muted-foreground mb-2"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.4 }}
        >
          Oops! This page swam away
        </motion.p>

        <motion.p
          className="text-sm text-muted-foreground mb-8"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.5 }}
        >
          The page at{" "}
          <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-xs">
            {location.pathname}
          </code>{" "}
          could not be found.
        </motion.p>

        <motion.div
          className="flex flex-col sm:flex-row items-center justify-center gap-3"
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ delay: 0.6 }}
        >
          <Button asChild variant="default" size="lg" className="gap-2 min-h-[44px]">
            <Link to="/">
              <Home className="h-4 w-4" aria-hidden="true" />
              Go to Dashboard
            </Link>
          </Button>

          <Button
            variant="outline"
            size="lg"
            className="gap-2 min-h-[44px]"
            onClick={() => window.history.back()}
          >
            <ArrowLeft className="h-4 w-4" aria-hidden="true" />
            Go Back
          </Button>
        </motion.div>

        {/* Keyboard shortcut hint */}
        <motion.div
          className="mt-6"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.65 }}
        >
          <p className="text-xs text-muted-foreground flex items-center justify-center gap-1.5">
            <span>Press</span>
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-muted font-mono text-[10px] border border-border">
              <Delete className="h-3 w-3" aria-hidden="true" />
              <span>Backspace</span>
            </kbd>
            <span>to go back</span>
          </p>
        </motion.div>

        {/* Suggested links */}
        <motion.div
          className="mt-8 pt-6 border-t border-border"
          initial={{ opacity: 0 }}
          animate={{ opacity: 1 }}
          transition={{ delay: 0.7 }}
        >
          <p className="text-sm text-muted-foreground mb-4 flex items-center justify-center gap-2">
            <Search className="h-4 w-4" aria-hidden="true" />
            Try these instead:
          </p>
          <div className="flex flex-wrap justify-center gap-2">
            <Link
              to="/?tab=overview"
              className="text-sm text-primary hover:underline px-3 py-1 rounded-full bg-primary/5 hover:bg-primary/10 transition-colors"
            >
              Overview
            </Link>
            <Link
              to="/?tab=missions"
              className="text-sm text-primary hover:underline px-3 py-1 rounded-full bg-primary/5 hover:bg-primary/10 transition-colors"
            >
              Missions
            </Link>
            <Link
              to="/?tab=skills"
              className="text-sm text-primary hover:underline px-3 py-1 rounded-full bg-primary/5 hover:bg-primary/10 transition-colors"
            >
              Skills
            </Link>
            <Link
              to="/?tab=approvals"
              className="text-sm text-primary hover:underline px-3 py-1 rounded-full bg-primary/5 hover:bg-primary/10 transition-colors"
            >
              Approvals
            </Link>
          </div>

          {/* Recent pages if available */}
          {recentPages.length > 0 && (
            <div className="mt-4">
              <p className="text-xs text-muted-foreground mb-2">Recent pages:</p>
              <div className="flex flex-wrap justify-center gap-2">
                {recentPages.map((page) => (
                  <Link
                    key={page}
                    to={page}
                    className="text-xs text-muted-foreground hover:text-foreground px-2 py-0.5 rounded bg-muted/50 hover:bg-muted transition-colors font-mono"
                  >
                    {page}
                  </Link>
                ))}
              </div>
            </div>
          )}

          {/* Cmd+K hint */}
          <motion.p
            className="mt-6 text-xs text-muted-foreground flex items-center justify-center gap-1.5"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            transition={{ delay: 0.8 }}
          >
            <span>Or search with</span>
            <kbd className="inline-flex items-center gap-0.5 px-1.5 py-0.5 rounded bg-muted font-mono text-[10px] border border-border">
              {isMac ? (
                <Command className="h-3 w-3" aria-hidden="true" />
              ) : (
                <span>Ctrl</span>
              )}
              <span>K</span>
            </kbd>
          </motion.p>
        </motion.div>
      </motion.div>
    </div>
  );
};

export default NotFound;
