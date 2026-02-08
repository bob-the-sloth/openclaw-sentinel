import { useLocation, Link } from "react-router-dom";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { Home, ArrowLeft, Search } from "lucide-react";
import { Button } from "@/components/ui/button";

const NotFound = () => {
  const location = useLocation();

  useEffect(() => {
    console.error("404 Error: User attempted to access non-existent route:", location.pathname);
  }, [location.pathname]);

  return (
    <div className="flex min-h-screen items-center justify-center bg-background p-4">
      <motion.div 
        className="text-center max-w-md"
        initial={{ opacity: 0, y: 20 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.5, ease: "easeOut" }}
      >
        {/* Animated mascot */}
        <motion.div
          className="text-8xl mb-6"
          initial={{ scale: 0, rotate: -180 }}
          animate={{ scale: 1, rotate: 0 }}
          transition={{ 
            type: "spring", 
            stiffness: 200, 
            damping: 15,
            delay: 0.2 
          }}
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
          The page at <code className="px-1.5 py-0.5 rounded bg-muted font-mono text-xs">{location.pathname}</code> could not be found.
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

        {/* Suggested links */}
        <motion.div 
          className="mt-10 pt-6 border-t border-border"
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
        </motion.div>
      </motion.div>
    </div>
  );
};

export default NotFound;
