"use client";

import { useState, useEffect } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

export function KeyboardShortcutsModal() {
  const [open, setOpen] = useState(false);

  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === "?" && !open) {
        e.preventDefault();
        setOpen(true);
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [open]);

  const shortcuts = [
    { key: "?", description: "Show this help dialog" },
    { key: "Escape", description: "Close current modal or dialog" },
    { key: "Left/Right", description: "Navigate between documents (in viewer)" },
    { key: "B", description: "Toggle bookmark on current document" },
    { key: "G", description: "Open network graph" },
    { key: "P", description: "Open people index" },
    { key: "T", description: "Toggle dark/light theme" },
  ];

  return (
    <>
      <Dialog open={open} onOpenChange={setOpen}>
        <DialogContent className="sm:max-w-md">
          <DialogHeader>
            <DialogTitle>KEYBOARD SHORTCUTS</DialogTitle>
          </DialogHeader>
          <div className="space-y-3 max-h-96 overflow-y-auto">
            {shortcuts.map((shortcut, idx) => (
              <div key={idx} className="flex items-center justify-between gap-4">
                <kbd className="px-3 py-1.5 bg-secondary border border-border rounded-lg font-mono text-sm font-medium text-foreground">
                  {shortcut.key}
                </kbd>
                <span className="text-sm text-muted-foreground">
                  {shortcut.description}
                </span>
              </div>
            ))}
          </div>
        </DialogContent>
      </Dialog>
    </>
  );
}
