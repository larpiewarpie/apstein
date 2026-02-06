"use client";

import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { getPeopleIndex } from "@/lib/people-data";

interface PeopleIndexModalProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function PeopleIndexModal({
  open,
  onOpenChange,
}: PeopleIndexModalProps) {
  const [searchQuery, setSearchQuery] = useState("");

  const people = useMemo(() => {
    const index = getPeopleIndex();
    if (!searchQuery) return index;

    return index.filter((person) =>
      person.name.toLowerCase().includes(searchQuery.toLowerCase())
    );
  }, [searchQuery]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-96 overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>PEOPLE INDEX - All Detected Individuals</DialogTitle>
        </DialogHeader>

        <div className="flex gap-2 mb-4">
          <input
            type="text"
            placeholder="Search people..."
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            className="flex-1 px-3 py-2 bg-secondary border border-border rounded-lg text-foreground text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
          />
        </div>

        <div className="overflow-y-auto flex-1">
          <div className="space-y-2">
            {people.map((person) => (
              <div
                key={person.name}
                className="bg-card border border-border rounded-lg p-3 hover:bg-secondary/50 transition-colors"
              >
                <div className="flex items-center justify-between mb-1">
                  <h3 className="font-semibold text-foreground">
                    {person.name}
                  </h3>
                  <span className="text-xs bg-primary/20 text-primary px-2 py-1 rounded">
                    {person.appearances} appearances
                  </span>
                </div>
                <div className="grid grid-cols-2 gap-2 text-xs text-muted-foreground">
                  <div>
                    <span className="font-medium">Avg. Confidence:</span> {person.averageConfidence.toFixed(1)}%
                  </div>
                  <div>
                    <span className="font-medium">Files:</span> {person.files.size}
                  </div>
                </div>
              </div>
            ))}
          </div>

          {people.length === 0 && (
            <div className="flex items-center justify-center py-8 text-muted-foreground">
              No people found matching "{searchQuery}"
            </div>
          )}
        </div>

        <div className="text-xs text-muted-foreground pt-4 border-t border-border">
          Total: {people.length} people detected
        </div>
      </DialogContent>
    </Dialog>
  );
}
