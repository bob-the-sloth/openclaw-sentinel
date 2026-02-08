import { Menu } from "lucide-react";
import { useState, useCallback } from "react";
import { Button } from "@/components/ui/button";
import {
  Sheet,
  SheetContent,
  SheetHeader,
  SheetTitle,
  SheetDescription,
} from "@/components/ui/sheet";
import { AgentSidebar } from "./AgentSidebar";
import type { Agent } from "@/types/openclaw";

interface MobileAgentDrawerProps {
  agents: Agent[];
  selectedAgentId?: string;
  onSelectAgent?: (agentId: string) => void;
}

export function MobileAgentDrawer({
  agents,
  selectedAgentId,
  onSelectAgent,
}: MobileAgentDrawerProps) {
  const [open, setOpen] = useState(false);

  const handleSelectAgent = useCallback(
    (agentId: string) => {
      onSelectAgent?.(agentId);
      setOpen(false);
    },
    [onSelectAgent]
  );

  return (
    <>
      <Button
        variant="ghost"
        size="icon"
        onClick={() => setOpen(true)}
        className="h-10 w-10 touch-target"
        aria-label="Open agent menu"
      >
        <Menu className="h-5 w-5" />
      </Button>

      <Sheet open={open} onOpenChange={setOpen}>
        <SheetContent side="left" className="w-[300px] p-0">
          <SheetHeader className="sr-only">
            <SheetTitle>Agents</SheetTitle>
            <SheetDescription>
              Select an agent to view their details
            </SheetDescription>
          </SheetHeader>
          <AgentSidebar
            agents={agents}
            selectedAgentId={selectedAgentId}
            onSelectAgent={handleSelectAgent}
            defaultCollapsed={false}
          />
        </SheetContent>
      </Sheet>
    </>
  );
}
