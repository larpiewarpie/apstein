"use client";

import { useState } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { FileItem } from "@/lib/cache";

interface MetadataComparisonProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  files: FileItem[];
}

export function MetadataComparison({
  open,
  onOpenChange,
  files,
}: MetadataComparisonProps) {
  const [selectedIndices, setSelectedIndices] = useState<number[]>([0]);

  const toggleFileSelection = (index: number) => {
    setSelectedIndices((prev) => {
      if (prev.includes(index)) {
        return prev.filter((i) => i !== index);
      }
      if (prev.length < 3) {
        return [...prev, index].sort((a, b) => a - b);
      }
      return prev;
    });
  };

  const getFileId = (key: string): string => {
    const match = key.match(/EFTA\d+/);
    return match ? match[0] : key;
  };

  const formatDate = (dateString: string): string => {
    const date = new Date(dateString);
    return date.toLocaleDateString("en-US", {
      month: "short",
      day: "numeric",
      year: "numeric",
    });
  };

  const formatFileSize = (bytes: number): string => {
    if (bytes === 0) return "0 B";
    const k = 1024;
    const sizes = ["B", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  const selectedFiles = selectedIndices.map((i) => files[i]);

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-4xl max-h-96 overflow-hidden flex flex-col">
        <DialogHeader>
          <DialogTitle>METADATA COMPARISON</DialogTitle>
        </DialogHeader>

        <div className="flex-1 overflow-y-auto">
          <div className="space-y-3 mb-4">
            <p className="text-xs text-muted-foreground">
              Select up to 3 files to compare (total: {files.length} files)
            </p>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-2 max-h-32 overflow-y-auto">
              {files.slice(0, 20).map((file, idx) => (
                <button
                  key={idx}
                  onClick={() => toggleFileSelection(idx)}
                  className={`p-2 rounded-lg text-xs text-left transition-colors ${
                    selectedIndices.includes(idx)
                      ? "bg-primary text-primary-foreground"
                      : "bg-card border border-border text-foreground hover:bg-secondary"
                  }`}
                >
                  {getFileId(file.key)}
                </button>
              ))}
            </div>
          </div>

          {selectedFiles.length > 0 && (
            <div className="bg-card border border-border rounded-lg p-4">
              <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
                {selectedFiles.map((file, idx) => (
                  <div key={idx} className="space-y-2">
                    <h3 className="font-semibold text-foreground text-sm">
                      {getFileId(file.key)}
                    </h3>
                    <div className="text-xs space-y-1 text-muted-foreground">
                      <div>
                        <span className="font-medium text-foreground">Size:</span>{" "}
                        {formatFileSize(file.size)}
                      </div>
                      <div>
                        <span className="font-medium text-foreground">
                          Uploaded:
                        </span>{" "}
                        {formatDate(file.uploaded)}
                      </div>
                      <div>
                        <span className="font-medium text-foreground">Path:</span>{" "}
                        <div className="truncate mt-0.5 font-mono text-foreground/70">
                          {file.key}
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>

              {selectedFiles.length > 1 && (
                <div className="mt-4 pt-4 border-t border-border">
                  <div className="text-xs space-y-2 text-muted-foreground">
                    <div>
                      <span className="font-medium text-foreground">
                        Total Size:
                      </span>{" "}
                      {formatFileSize(
                        selectedFiles.reduce((sum, f) => sum + f.size, 0)
                      )}
                    </div>
                    <div>
                      <span className="font-medium text-foreground">
                        Date Range:
                      </span>{" "}
                      {formatDate(
                        selectedFiles.reduce((min, f) =>
                          new Date(f.uploaded) < new Date(min.uploaded) ? f : min
                        ).uploaded
                      )}{" "}
                      to{" "}
                      {formatDate(
                        selectedFiles.reduce((max, f) =>
                          new Date(f.uploaded) > new Date(max.uploaded) ? f : max
                        ).uploaded
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
