"use client";

import { useState, useRef, useCallback } from "react";
import {
  Dialog,
  DialogContent,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";

interface ScreenshotToolProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
}

export function ScreenshotTool({ open, onOpenChange }: ScreenshotToolProps) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const [isSelecting, setIsSelecting] = useState(false);
  const [selectionStart, setSelectionStart] = useState({ x: 0, y: 0 });
  const [selectionEnd, setSelectionEnd] = useState({ x: 0, y: 0 });
  const [screenshot, setScreenshot] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement>(null);

  const handleMouseDown = (e: React.MouseEvent) => {
    if (!containerRef.current) return;
    setIsSelecting(true);
    const rect = containerRef.current.getBoundingClientRect();
    setSelectionStart({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleMouseMove = (e: React.MouseEvent) => {
    if (!isSelecting || !containerRef.current) return;
    const rect = containerRef.current.getBoundingClientRect();
    setSelectionEnd({
      x: e.clientX - rect.left,
      y: e.clientY - rect.top,
    });
  };

  const handleMouseUp = () => {
    setIsSelecting(false);
  };

  const captureSelection = useCallback(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const x = Math.min(selectionStart.x, selectionEnd.x);
    const y = Math.min(selectionStart.y, selectionEnd.y);
    const width = Math.abs(selectionEnd.x - selectionStart.x);
    const height = Math.abs(selectionEnd.y - selectionStart.y);

    if (width < 10 || height < 10) {
      alert("Please select a larger area");
      return;
    }

    // Create a new canvas with the selected area
    const croppedCanvas = document.createElement("canvas");
    croppedCanvas.width = width;
    croppedCanvas.height = height;

    const croppedCtx = croppedCanvas.getContext("2d");
    if (!croppedCtx) return;

    croppedCtx.drawImage(canvas, x, y, width, height, 0, 0, width, height);

    const dataUrl = croppedCanvas.toDataURL("image/png");
    setScreenshot(dataUrl);
  }, [selectionStart, selectionEnd]);

  const downloadScreenshot = () => {
    if (!screenshot) return;

    const a = document.createElement("a");
    a.href = screenshot;
    a.download = `epstein-screenshot-${Date.now()}.png`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
  };

  const copyToClipboard = async () => {
    if (!screenshot) return;

    try {
      const blob = await (await fetch(screenshot)).blob();
      await navigator.clipboard.write([
        new ClipboardItem({ "image/png": blob }),
      ]);
      alert("Screenshot copied to clipboard!");
    } catch (err) {
      alert("Failed to copy to clipboard");
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-2xl max-h-96">
        <DialogHeader>
          <DialogTitle>📸 Screenshot Tool</DialogTitle>
        </DialogHeader>

        <div className="space-y-4">
          <p className="text-sm text-muted-foreground">
            Select an area on the page to capture and share.
          </p>

          {screenshot ? (
            <div className="space-y-3">
              <div className="bg-secondary rounded-lg p-2">
                <img
                  src={screenshot}
                  alt="Screenshot preview"
                  className="w-full rounded border border-border"
                />
              </div>
              <div className="flex gap-2">
                <button
                  onClick={copyToClipboard}
                  className="flex-1 px-4 py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-lg text-sm font-medium transition-colors"
                >
                  📋 Copy to Clipboard
                </button>
                <button
                  onClick={downloadScreenshot}
                  className="flex-1 px-4 py-2 bg-secondary hover:bg-accent text-foreground rounded-lg text-sm font-medium transition-colors"
                >
                  ⬇️ Download
                </button>
                <button
                  onClick={() => setScreenshot(null)}
                  className="px-4 py-2 bg-secondary hover:bg-accent text-foreground rounded-lg text-sm font-medium transition-colors"
                >
                  ✕
                </button>
              </div>
            </div>
          ) : (
            <div
              ref={containerRef}
              onMouseDown={handleMouseDown}
              onMouseMove={handleMouseMove}
              onMouseUp={handleMouseUp}
              onMouseLeave={handleMouseUp}
              className="bg-secondary rounded-lg p-4 cursor-crosshair border-2 border-dashed border-border relative"
              style={{ minHeight: "200px" }}
            >
              <canvas
                ref={canvasRef}
                className="absolute inset-0 hidden"
              />

              {isSelecting && (
                <div
                  className="absolute bg-primary/20 border-2 border-primary"
                  style={{
                    left: Math.min(selectionStart.x, selectionEnd.x),
                    top: Math.min(selectionStart.y, selectionEnd.y),
                    width: Math.abs(selectionEnd.x - selectionStart.x),
                    height: Math.abs(selectionEnd.y - selectionStart.y),
                  }}
                />
              )}

              <div className="text-center text-muted-foreground text-sm">
                {isSelecting ? (
                  <div>
                    <p className="font-medium">Drag to select area</p>
                    <button
                      onClick={captureSelection}
                      className="mt-2 px-3 py-1 bg-primary text-primary-foreground rounded text-xs font-medium"
                    >
                      Capture
                    </button>
                  </div>
                ) : (
                  <p>Click and drag to select an area</p>
                )}
              </div>
            </div>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
