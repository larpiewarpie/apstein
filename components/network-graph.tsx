"use client";

import { useState, useMemo } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { CELEBRITY_DATA } from "@/lib/celebrity-data";

interface GraphNode {
  id: string;
  label: string;
  appearances: number;
  confidence: number;
}

interface GraphEdge {
  source: string;
  target: string;
  sharedFiles: number;
}

interface NetworkGraphProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function NetworkGraph({ open, onOpenChange }: NetworkGraphProps) {
  const [selectedNode, setSelectedNode] = useState<string | null>(null);

  const { nodes, edges } = useMemo(() => {
    const nodeMap = new Map<string, GraphNode>();
    const edgeMap = new Map<string, GraphEdge>();

    // Build nodes
    for (const celebrity of CELEBRITY_DATA) {
      nodeMap.set(celebrity.name, {
        id: celebrity.name,
        label: celebrity.name,
        appearances: celebrity.appearances.length,
        confidence:
          celebrity.appearances.reduce((sum, a) => sum + a.confidence, 0) /
          celebrity.appearances.length,
      });
    }

    // Build edges - find celebrities that appear in same documents
    const fileMap = new Map<string, Set<string>>();

    for (const celebrity of CELEBRITY_DATA) {
      for (const appearance of celebrity.appearances) {
        if (!fileMap.has(appearance.file)) {
          fileMap.set(appearance.file, new Set());
        }
        fileMap.get(appearance.file)!.add(celebrity.name);
      }
    }

    // Create edges between celebrities that share files
    for (const celebrities of fileMap.values()) {
      const celebArray = Array.from(celebrities).sort();
      for (let i = 0; i < celebArray.length; i++) {
        for (let j = i + 1; j < celebArray.length; j++) {
          const key = `${celebArray[i]}-${celebArray[j]}`;
          const existing = edgeMap.get(key);
          if (existing) {
            existing.sharedFiles++;
          } else {
            edgeMap.set(key, {
              source: celebArray[i],
              target: celebArray[j],
              sharedFiles: 1,
            });
          }
        }
      }
    }

    // Filter to show only top nodes and their connections
    const topNodes = Array.from(nodeMap.values())
      .sort((a, b) => b.appearances - a.appearances)
      .slice(0, 30);

    const topNodeIds = new Set(topNodes.map((n) => n.id));
    const filteredEdges = Array.from(edgeMap.values()).filter(
      (e) => topNodeIds.has(e.source) && topNodeIds.has(e.target)
    );

    return { nodes: topNodes, edges: filteredEdges };
  }, []);

  const selectedNodeData = nodes.find((n) => n.id === selectedNode);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-3xl max-h-96 overflow-y-auto">
        <DialogHeader>
          <DialogTitle>NETWORK GRAPH - People Connections</DialogTitle>
        </DialogHeader>
        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            This graph shows the top 30 detected individuals and their connections based on co-appearances in documents.
          </p>

          <div className="bg-secondary/30 border border-border rounded-lg p-4">
            <h3 className="font-semibold text-foreground mb-3">Top People</h3>
            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-64 overflow-y-auto">
              {nodes.map((node) => (
                <button
                  key={node.id}
                  onClick={() => setSelectedNode(node.id)}
                  className={`p-2 rounded-lg text-sm text-left transition-colors ${
                    selectedNode === node.id
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border border-border text-foreground hover:bg-secondary"
                  }`}
                >
                  <div className="font-medium truncate">{node.label}</div>
                  <div className="text-xs opacity-75">{node.appearances} appearances</div>
                </button>
              ))}
            </div>
          </div>

          {selectedNodeData && (
            <div className="bg-secondary/30 border border-border rounded-lg p-4">
              <h3 className="font-semibold text-foreground mb-3">
                {selectedNodeData.label}
              </h3>
              <div className="grid grid-cols-2 gap-3 text-sm">
                <div>
                  <p className="text-muted-foreground">Total Appearances</p>
                  <p className="text-foreground font-semibold">
                    {selectedNodeData.appearances}
                  </p>
                </div>
                <div>
                  <p className="text-muted-foreground">Avg. Confidence</p>
                  <p className="text-foreground font-semibold">
                    {selectedNodeData.confidence.toFixed(1)}%
                  </p>
                </div>
              </div>

              <div className="mt-4">
                <p className="text-muted-foreground text-sm mb-2">
                  Co-appears with:
                </p>
                <div className="flex flex-wrap gap-2">
                  {edges
                    .filter(
                      (e) =>
                        e.source === selectedNode || e.target === selectedNode
                    )
                    .map((edge, idx) => {
                      const other =
                        edge.source === selectedNode ? edge.target : edge.source;
                      return (
                        <button
                          key={idx}
                          onClick={() => setSelectedNode(other)}
                          className="px-2 py-1 bg-card border border-border rounded-lg text-xs hover:bg-secondary transition-colors"
                        >
                          {other} ({edge.sharedFiles})
                        </button>
                      );
                    })}
                </div>
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
