"use client";

import { useState, useMemo, useEffect, useCallback, useRef } from "react";
import { useQueryState } from "nuqs";
import { FileItem, getPdfPages, setPdfPages, getPdfManifest } from "@/lib/cache";
import {
  Popover,
  PopoverContent,
  PopoverTrigger,
} from "@/components/ui/popover";
import { cn } from "@/lib/utils";
import {
  getCelebritiesAboveConfidence,
  getFilesForCelebrity,
  CELEBRITY_DATA,
} from "@/lib/celebrity-data";
import { CelebrityCombobox } from "@/components/celebrity-combobox";
import { CelebrityDisclaimer } from "@/components/celebrity-disclaimer";
import { useFiles } from "@/lib/files-context";
import { useBookmarks } from "@/lib/bookmarks-context";

import {
  SunIcon,
  MoonIcon,
  BookmarkIcon,
  CloseIcon,
  DownloadIcon,
  ShareIcon,
  CopyIcon,
  CheckIcon,
  UserIcon,
  FileIcon,
  AlertIcon,
  ArrowIcon,
  TelegramIcon,
  WarningIcon,
  EmptyIcon,
  ChevronDownIcon,
  LinkIcon,
} from "@/components/svg-icons";

const WORKER_URL =
  process.env.NODE_ENV === "development"
    ? "https://epstein-files.rhys-669.workers.dev"
    : "https://epstein-files.rhys-669.workers.dev";

function formatFileSize(bytes: number): string {
  if (bytes === 0) return "0 B";
  const k = 1024;
  const sizes = ["B", "KB", "MB", "GB"];
  const i = Math.floor(Math.log(bytes) / Math.log(k));
  return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
}

function formatDate(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleDateString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
  });
}

function formatDateTime(dateString: string): string {
  const date = new Date(dateString);
  return date.toLocaleString("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
  });
}

function getFileId(key: string): string {
  const match = key.match(/EFTA\d+/);
  return match ? match[0] : key;
}

// Thumbnail component - loads thumbnail from R2
function Thumbnail({ fileKey }: { fileKey: string }) {
  const thumbnailUrl = `${WORKER_URL}/thumbnails/${fileKey.replace(".pdf", ".jpg")}`;

  return (
    // eslint-disable-next-line @next/next/no-img-element
    <img
      src={thumbnailUrl}
      alt="Document thumbnail"
      className="aspect-[3/4] w-full object-cover object-top bg-secondary rounded-xl"
      loading="lazy"
    />
  );
}

// File card component
function FileCard({ file, onClick, onMouseEnter }: { file: FileItem; onClick: () => void; onMouseEnter?: () => void }) {
  return (
    <button
      onClick={onClick}
      onMouseEnter={onMouseEnter}
      className="group relative hover:-translate-y-1 text-left w-full transition-all duration-200"
    >
      <div className="relative mb-2 overflow-hidden rounded-xl">
        <Thumbnail fileKey={file.key} />
        {/* Hover overlay with metadata */}
        <div className="absolute inset-0 bg-gradient-to-t from-black/70 to-transparent opacity-0 group-hover:opacity-100 transition-opacity duration-200 flex flex-col justify-end p-3">
          <p className="text-xs text-white/90 flex items-center gap-1.5">
            <FileIcon />
            {formatFileSize(file.size)}
          </p>
        </div>
        {/* Hover indicator */}
        <div className="absolute top-2 right-2 opacity-0 group-hover:opacity-100 transition-opacity">
          <div className="w-7 h-7 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center">
            <ArrowIcon />
          </div>
        </div>
      </div>

      <div className="space-y-1">
        <h3
          className="font-mono text-sm font-medium text-foreground truncate group-hover:text-primary"
          title={getFileId(file.key)}
        >
          {getFileId(file.key)}
        </h3>
      </div>
    </button>
  );
}

// Get celebrities for a specific file and page
function getCelebritiesForPage(filePath: string, pageNumber: number): { name: string; confidence: number }[] {
  const celebrities: { name: string; confidence: number }[] = [];
  
  for (const celebrity of CELEBRITY_DATA) {
    for (const appearance of celebrity.appearances) {
      if (appearance.file === filePath && appearance.page === pageNumber) {
        celebrities.push({
          name: celebrity.name,
          confidence: appearance.confidence
        });
      }
    }
  }
  
  return celebrities.sort((a, b) => b.confidence - a.confidence).filter(celeb => celeb.confidence > 99);
}

// Track in-progress prefetch operations to avoid duplicates
const prefetchingSet = new Set<string>();

// Get the image URL for a specific PDF page
function getPageImageUrl(pdfKey: string, pageNum: number): string {
  const basePath = pdfKey.replace(".pdf", "");
  const pageStr = String(pageNum).padStart(3, "0");
  return `${WORKER_URL}/pdfs-as-jpegs/${basePath}/page-${pageStr}.jpg`;
}

// Load pages from pre-rendered images
async function loadPagesFromImages(filePath: string, pageCount: number): Promise<string[]> {
  const urls: string[] = [];
  for (let i = 1; i <= pageCount; i++) {
    urls.push(getPageImageUrl(filePath, i));
  }
  return urls;
}

// Prefetch PDF pages in the background (uses pre-rendered images if available)
async function prefetchPdf(filePath: string): Promise<void> {
  if (getPdfPages(filePath) || prefetchingSet.has(filePath)) return;
  
  prefetchingSet.add(filePath);
  
  try {
    const manifest = getPdfManifest();
    const manifestEntry = manifest?.[filePath];
    
    // If we have pre-rendered images in the manifest, use those
    if (manifestEntry && manifestEntry.pages > 0) {
      const imageUrls = await loadPagesFromImages(filePath, manifestEntry.pages);
      
      // Prefetch the images by creating Image objects
      await Promise.all(
        imageUrls.map((url) => {
          return new Promise<void>((resolve) => {
            const img = new Image();
            img.onload = () => resolve();
            img.onerror = () => resolve(); // Still resolve on error
            img.src = url;
          });
        })
      );
      
      setPdfPages(filePath, imageUrls);
      return;
    }
    
    // Fallback to client-side PDF rendering if no pre-rendered images
    const fileUrl = `${WORKER_URL}/${filePath}`;
    const pdfjsLib = await import("pdfjs-dist");
    pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

    const loadingTask = pdfjsLib.getDocument(fileUrl);
    const pdf = await loadingTask.promise;

    const renderedPages: string[] = [];

    for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
      const page = await pdf.getPage(pageNum);
      const scale = 2;
      const viewport = page.getViewport({ scale });

      const canvas = document.createElement("canvas");
      const context = canvas.getContext("2d")!;
      canvas.width = viewport.width;
      canvas.height = viewport.height;

      await page.render({
        canvasContext: context,
        viewport,
        canvas,
      }).promise;

      renderedPages.push(canvas.toDataURL("image/jpeg", 0.85));
    }

    if (renderedPages.length > 0) {
      setPdfPages(filePath, renderedPages);
    }
  } catch {
    // Silently fail prefetch
  } finally {
    prefetchingSet.delete(filePath);
  }
}

// Share popover component
function SharePopover({ filePath, queryString }: { filePath: string; queryString: string }) {
  const [copied, setCopied] = useState(false);
  const [isOpen, setIsOpen] = useState(false);

  const shareUrl = typeof window !== "undefined" 
    ? `${window.location.origin}/file/${encodeURIComponent(filePath)}${queryString}`
    : `/file/${encodeURIComponent(filePath)}${queryString}`;

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      // Fallback for older browsers
      const textArea = document.createElement("textarea");
      textArea.value = shareUrl;
      document.body.appendChild(textArea);
      textArea.select();
      document.execCommand("copy");
      document.body.removeChild(textArea);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    }
  };

  return (
    <Popover open={isOpen} onOpenChange={setIsOpen}>
      <PopoverTrigger asChild>
        <button className="p-3 sm:px-4 sm:py-2 bg-secondary hover:bg-accent rounded-xl text-sm font-medium flex items-center gap-2 min-h-12 sm:min-h-auto">
          <ShareIcon />
          <span className="hidden sm:inline">Share</span>
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-3" align="end">
        <div className="space-y-3">
          <div className="flex items-center gap-2">
            <LinkIcon />
            <span className="text-sm font-medium">Share this document</span>
          </div>
          <div className="flex gap-2">
            <input
              type="text"
              value={shareUrl}
              readOnly
              className="flex-1 px-3 py-2 text-xs bg-secondary border border-border rounded-lg text-foreground truncate"
              onClick={(e) => e.currentTarget.select()}
            />
            <button
              onClick={handleCopy}
              className={cn(
                "px-3 py-2 rounded-lg text-sm font-medium flex items-center gap-1.5 transition-colors",
                copied 
                  ? "bg-green-500/20 text-green-400 border border-green-500/30" 
                  : "bg-primary hover:bg-primary/90 text-primary-foreground"
              )}
            >
              {copied ? (
                <>
                  <CheckIcon />
                  <span>Copied</span>
                </>
              ) : (
                <>
                  <CopyIcon />
                  <span>Copy</span>
                </>
              )}
            </button>
          </div>
        </div>
      </PopoverContent>
    </Popover>
  );
}

// Modal component for viewing files
function FileModal({ 
  file, 
  onClose, 
  onPrev, 
  onNext,
  hasPrev,
  hasNext,
  queryString,
  nextFiles,
  isBookmarked,
  onBookmarkToggle
}: { 
  file: FileItem; 
  onClose: () => void;
  onPrev: () => void;
  onNext: () => void;
  hasPrev: boolean;
  hasNext: boolean;
  queryString: string;
  nextFiles: FileItem[];
  isBookmarked: boolean;
  onBookmarkToggle: () => void;
}) {
  const [pages, setPages] = useState<string[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const touchStartRef = useRef<{ x: number; y: number } | null>(null);
  
  const filePath = file.key;
  const fileId = getFileId(filePath);
  const fileUrl = `${WORKER_URL}/${filePath}`;

  // Keyboard navigation
  const handleKeyDown = useCallback(
    (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        onClose();
      } else if (e.key === "ArrowLeft" && hasPrev) {
        onPrev();
      } else if (e.key === "ArrowRight" && hasNext) {
        onNext();
      } else if (e.key === "b" || e.key === "B") {
        e.preventDefault();
        onBookmarkToggle();
      }
    },
    [onClose, onPrev, onNext, hasPrev, hasNext, onBookmarkToggle]
  );

  // Touch/swipe navigation for mobile
  const handleTouchStart = useCallback((e: TouchEvent) => {
    const touch = e.touches[0];
    touchStartRef.current = { x: touch.clientX, y: touch.clientY };
  }, []);

  const handleTouchEnd = useCallback((e: TouchEvent) => {
    if (!touchStartRef.current) return;
    
    const touch = e.changedTouches[0];
    const deltaX = touch.clientX - touchStartRef.current.x;
    const deltaY = touch.clientY - touchStartRef.current.y;
    const swipeThreshold = 50;
    
    // Only trigger if horizontal swipe is dominant and exceeds threshold
    if (Math.abs(deltaX) > Math.abs(deltaY) && Math.abs(deltaX) > swipeThreshold) {
      if (deltaX > 0 && hasPrev) {
        onPrev();
      } else if (deltaX < 0 && hasNext) {
        onNext();
      }
    }
    
    touchStartRef.current = null;
  }, [hasPrev, hasNext, onPrev, onNext]);

  useEffect(() => {
    window.addEventListener("keydown", handleKeyDown);
    window.addEventListener("touchstart", handleTouchStart);
    window.addEventListener("touchend", handleTouchEnd);
    document.body.style.overflow = "hidden";
    return () => {
      window.removeEventListener("keydown", handleKeyDown);
      window.removeEventListener("touchstart", handleTouchStart);
      window.removeEventListener("touchend", handleTouchEnd);
      document.body.style.overflow = "";
    };
  }, [handleKeyDown, handleTouchStart, handleTouchEnd]);

  // Load PDF pages (uses pre-rendered images if available, falls back to PDF rendering)
  useEffect(() => {
    // Always reset state immediately when file changes
    setError(null);
    
    const cached = getPdfPages(filePath);
    
    if (cached && cached.length > 0) {
      setPages(cached);
      setLoading(false);
      return;
    }

    // Clear old pages immediately and show loading
    setPages([]);
    setLoading(true);

    let cancelled = false;

    async function loadPages() {
      try {
        const manifest = getPdfManifest();
        const manifestEntry = manifest?.[filePath];
        
        // If we have pre-rendered images in the manifest, use those
        if (manifestEntry && manifestEntry.pages > 0) {
          const imageUrls = await loadPagesFromImages(filePath, manifestEntry.pages);
          
          if (cancelled) return;
          
          // Set URLs directly - browser will load them
          setPages(imageUrls);
          setPdfPages(filePath, imageUrls);
          setLoading(false);
          return;
        }
        
        // Fallback to client-side PDF rendering
        const pdfjsLib = await import("pdfjs-dist");
        pdfjsLib.GlobalWorkerOptions.workerSrc = `https://unpkg.com/pdfjs-dist@${pdfjsLib.version}/build/pdf.worker.min.mjs`;

        const loadingTask = pdfjsLib.getDocument(fileUrl);
        const pdf = await loadingTask.promise;

        if (cancelled) return;

        const renderedPages: string[] = [];

        for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
          if (cancelled) return;

          const page = await pdf.getPage(pageNum);
          const scale = 2;
          const viewport = page.getViewport({ scale });

          const canvas = document.createElement("canvas");
          const context = canvas.getContext("2d")!;
          canvas.width = viewport.width;
          canvas.height = viewport.height;

          await page.render({
            canvasContext: context,
            viewport,
            canvas,
          }).promise;

          const dataUrl = canvas.toDataURL("image/jpeg", 0.85);
          renderedPages.push(dataUrl);

          setPages([...renderedPages]);
        }

        if (!cancelled && renderedPages.length > 0) {
          setPdfPages(filePath, renderedPages);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : "Failed to load PDF");
        }
      } finally {
        if (!cancelled) {
          setLoading(false);
        }
      }
    }

    loadPages();

    return () => {
      cancelled = true;
    };
  }, [fileUrl, filePath]);
  
  // Prefetch next PDFs - use file keys as dependency to avoid array reference issues
  const nextFileKeys = nextFiles.map(f => f.key).join(',');
  useEffect(() => {
    if (loading || !nextFileKeys) return;
    
    const keys = nextFileKeys.split(',').filter(Boolean);
    const timeoutIds: ReturnType<typeof setTimeout>[] = [];
    
    // Prefetch next 5 files with staggered delays
    keys.forEach((key, index) => {
      const timeoutId = setTimeout(() => {
        prefetchPdf(key);
      }, index * 100);
      timeoutIds.push(timeoutId);
    });
    
    return () => {
      timeoutIds.forEach(clearTimeout);
    };
  }, [loading, nextFileKeys]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center">
      {/* Backdrop */}
      <div 
        className="absolute inset-0 bg-background/95 backdrop-blur-sm"
        onClick={onClose}
      />
      
      {/* Modal content */}
      <div className="relative w-full h-full flex flex-col">
        {/* Header */}
        <header className="flex-shrink-0 border-b border-border bg-card/80 backdrop-blur-xl z-10">
          <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-3 sm:py-4 flex items-center justify-between gap-3">
            <div className="flex items-center gap-3 sm:gap-4 min-w-0">
              <button
                onClick={onClose}
                className="p-2.5 rounded-xl bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground flex-shrink-0 min-h-10 min-w-10"
                aria-label="Close"
              >
                <CloseIcon />
              </button>
              <h1 className="text-base sm:text-lg font-mono font-semibold text-foreground truncate">{fileId}</h1>
            </div>

            {/* Actions */}
            <div className="flex items-center gap-2 flex-shrink-0">
              <button
                onClick={onBookmarkToggle}
                className={cn(
                  "p-2.5 sm:px-4 sm:py-2 rounded-xl text-sm font-medium flex items-center gap-2 transition-colors min-h-10 sm:min-h-auto",
                  isBookmarked
                    ? "bg-primary/20 text-primary hover:bg-primary/30"
                    : "bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground"
                )}
                title="Bookmark (B)"
              >
                <BookmarkIcon filled={isBookmarked} />
                <span className="hidden sm:inline">{isBookmarked ? "Bookmarked" : "Bookmark"}</span>
              </button>
              <SharePopover filePath={filePath} queryString={queryString} />
              <a
                href={fileUrl}
                download
                className="p-2.5 sm:px-4 sm:py-2 bg-primary hover:bg-primary/90 text-primary-foreground rounded-xl text-sm font-medium flex items-center gap-2 shadow-lg shadow-primary/20 min-h-10 sm:min-h-auto"
              >
                <DownloadIcon />
                <span className="hidden sm:inline">Download</span>
              </a>
            </div>
          </div>
        </header>

        {/* Content - key forces remount on file change for clean transition */}
        <div key={filePath} className="flex-1 overflow-auto p-4 sm:p-6 lg:p-8 pb-24" onClick={onClose}>
          {error && (
            <div className="max-w-3xl mx-auto bg-destructive/10 border border-destructive/20 text-destructive px-5 py-4 rounded-2xl mb-6 flex items-start gap-3">
              <AlertIcon />
              <div>
                <p className="font-medium">Error loading PDF</p>
                <p className="text-sm text-destructive/80 mt-0.5">{error}</p>
              </div>
            </div>
          )}

          <div className="max-w-4xl mx-auto space-y-6">
            {pages.map((dataUrl, index) => {
              const pageCelebrities = getCelebritiesForPage(filePath, index + 1);
              return (
                <div key={`${filePath}-${index}`} className="bg-card rounded-2xl shadow-xl overflow-hidden border border-border" onClick={(e) => e.stopPropagation()}>
                  <div className="relative">
                    {pages.length > 1 && (
                      <div className="absolute top-3 left-3 px-2.5 py-1 bg-background/80 backdrop-blur-sm rounded-lg text-xs font-medium text-muted-foreground border border-border">
                        Page {index + 1}
                      </div>
                    )}
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img
                      src={dataUrl}
                      alt={`Page ${index + 1}`}
                      className="w-full h-auto md:max-h-[75vh] md:w-auto md:mx-auto"
                      style={{ maxWidth: "100%" }}
                    />
                  </div>
                  {pageCelebrities.length > 0 && (
                    <div className="bg-secondary/50 border-t border-border px-5 py-4">
                      <div className="flex items-center gap-2 mb-3">
                        <div className="w-6 h-6 rounded-full bg-primary/10 flex items-center justify-center">
                          <UserIcon />
                        </div>
                        <p className="text-sm font-medium text-foreground">Detected in this image:</p>
                      </div>
                      <div className="flex flex-wrap gap-2 mb-4">
                        {pageCelebrities.map((celeb, idx) => (
                          <span
                            key={idx}
                            className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full text-sm bg-card border border-border text-foreground"
                          >
                            <span>{celeb.name}</span>
                            <span className="text-xs text-muted-foreground">({Math.round(celeb.confidence)}%)</span>
                          </span>
                        ))}
                      </div>
                      <CelebrityDisclaimer />
                    </div>
                  )}
                </div>
              );
            })}
          </div>

          {loading && (
            <div className="flex flex-col items-center justify-center py-16 gap-5">
              <div className="relative">
                <div className="w-12 h-12 rounded-full border-2 border-secondary"></div>
                <div className="absolute inset-0 w-12 h-12 rounded-full border-2 border-primary border-t-transparent animate-spin"></div>
              </div>
              <p className="text-foreground font-medium">Loading PDF...</p>
            </div>
          )}

        </div>

        {/* Navigation bar */}
        <div className="fixed bottom-6 left-1/2 -translate-x-1/2 flex items-center gap-2 px-2 py-2 bg-card/90 backdrop-blur-sm border border-border rounded-full shadow-lg z-20">
          {hasPrev ? (
            <button
              onClick={onPrev}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary rounded-full"
            >
              <kbd className="px-2 py-0.5 bg-secondary rounded-md font-mono text-xs text-foreground">←</kbd>
              <span>Prev</span>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-muted-foreground/50 cursor-not-allowed">
              <kbd className="px-2 py-0.5 bg-secondary/50 rounded-md font-mono text-xs text-muted-foreground/50">←</kbd>
              <span>Prev</span>
            </div>
          )}
          <div className="w-px h-4 bg-border"></div>
          {hasNext ? (
            <button
              onClick={onNext}
              className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-muted-foreground hover:text-foreground hover:bg-secondary rounded-full"
            >
              <span>Next</span>
              <kbd className="px-2 py-0.5 bg-secondary rounded-md font-mono text-xs text-foreground">→</kbd>
            </button>
          ) : (
            <div className="flex items-center gap-1.5 px-3 py-1.5 text-sm text-muted-foreground/50 cursor-not-allowed">
              <span>Next</span>
              <kbd className="px-2 py-0.5 bg-secondary/50 rounded-md font-mono text-xs text-muted-foreground/50">→</kbd>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

export function FileBrowser() {
  const { files: initialFiles } = useFiles();
  const { bookmarks, isBookmarked, addBookmark, removeBookmark } = useBookmarks();

  const [collectionFilter, setCollectionFilter] = useQueryState("collection", {
    defaultValue: "All",
  });
  const [celebrityFilter, setCelebrityFilter] = useQueryState("celebrity", {
    defaultValue: "All",
  });
  const [sortBy, setSortBy] = useQueryState("sort", {
    defaultValue: "name",
  });
  const [openFile, setOpenFile] = useQueryState("file");

  // Modal states
  const [theme, setTheme] = useState<"light" | "dark">("dark");

  // Load theme preference
  useEffect(() => {
    const savedTheme = localStorage.getItem("app-theme") as "light" | "dark" | null;
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.classList.toggle("dark", savedTheme === "dark");
    }
    
    // Clear any file parameter on initial page load (start fresh)
    if (typeof window !== 'undefined' && window.location.search.includes('file=')) {
      setOpenFile(null);
    }
  }, []);

  const toggleTheme = () => {
    const newTheme = theme === "dark" ? "light" : "dark";
    setTheme(newTheme);
    localStorage.setItem("app-theme", newTheme);
    document.documentElement.classList.toggle("dark", newTheme === "dark");
  };

  // Keyboard shortcuts - minimal, just theme toggle
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Don't trigger if user is typing in an input
      if (
        e.target instanceof HTMLInputElement ||
        e.target instanceof HTMLTextAreaElement
      ) {
        return;
      }

      if (e.key === "t" || e.key === "T") {
        e.preventDefault();
        toggleTheme();
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [theme]);

  // Get celebrities with >99% confidence for the dropdown
  const celebrities = getCelebritiesAboveConfidence(99);

  // Derive filtered and sorted files from initialFiles + filters
  const filteredFiles = useMemo(() => {
    let files = initialFiles;

    // Apply collection filter
    if (collectionFilter !== "All") {
      files = files.filter((f) => f.key.startsWith(collectionFilter));
    }

    // Apply celebrity filter
    if (celebrityFilter !== "All") {
      const celebrityFileKeys = new Set(getFilesForCelebrity(celebrityFilter, 99));
      files = files.filter((f) => celebrityFileKeys.has(f.key));
    }

    // Apply sorting
    files = [...files].sort((a, b) => {
      switch (sortBy) {
        case "date-desc":
          return new Date(b.uploaded).getTime() - new Date(a.uploaded).getTime();
        case "date-asc":
          return new Date(a.uploaded).getTime() - new Date(b.uploaded).getTime();
        case "size-desc":
          return b.size - a.size;
        case "size-asc":
          return a.size - b.size;
        case "name":
        default:
          return getFileId(a.key).localeCompare(getFileId(b.key));
      }
    });

    return files;
  }, [initialFiles, collectionFilter, celebrityFilter, sortBy]);

  // Build query string to preserve filters in file links
  const queryString = useMemo(() => {
    const params = new URLSearchParams();
    if (collectionFilter !== "All") params.set("collection", collectionFilter);
    if (celebrityFilter !== "All") params.set("celebrity", celebrityFilter);
    const str = params.toString();
    return str ? `?${str}` : "";
  }, [collectionFilter, celebrityFilter]);
  
  // Modal state - find index from file key
  const selectedFileIndex = useMemo(() => {
    if (!openFile) return null;
    const index = filteredFiles.findIndex(f => f.key === openFile);
    return index >= 0 ? index : null;
  }, [openFile, filteredFiles]);
  
  const selectedFile = selectedFileIndex !== null ? filteredFiles[selectedFileIndex] : null;
  const hasPrev = selectedFileIndex !== null && selectedFileIndex > 0;
  const hasNext = selectedFileIndex !== null && selectedFileIndex < filteredFiles.length - 1;
  
  const handlePrev = useCallback(() => {
    if (selectedFileIndex !== null && selectedFileIndex > 0) {
      setOpenFile(filteredFiles[selectedFileIndex - 1].key);
    }
  }, [selectedFileIndex, filteredFiles, setOpenFile]);
  
  const handleNext = useCallback(() => {
    if (selectedFileIndex !== null && selectedFileIndex < filteredFiles.length - 1) {
      setOpenFile(filteredFiles[selectedFileIndex + 1].key);
    }
  }, [selectedFileIndex, filteredFiles, setOpenFile]);
  
  const handleClose = useCallback(() => {
    setOpenFile(null);
  }, [setOpenFile]);

  return (
    <div className="min-h-screen flex flex-col bg-background text-foreground">
      {/* Credits Banner */}
      <div className="bg-gradient-to-r from-primary/10 to-primary/5 border-b border-primary/20">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-4">
          <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-3">
            <div className="flex-1">
              <p className="text-sm font-medium text-foreground">
                [Archive] Epstein Files - Maintained by{" "}
                <a href="https://t.me/csintwarrior" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline font-semibold">
                  @csintwarrior (Telegram)
                </a>
              </p>
              <p className="text-xs text-muted-foreground mt-1">
                Built with Next.js • Powered by AWS Rekognition • Hosted on Vercel & Cloudflare
              </p>
            </div>
          </div>
        </div>
      </div>

      {/* Header */}
      <header className="border-b border-border bg-card/80 backdrop-blur-xl sticky top-0 z-10">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
          <div className="flex items-center justify-between mb-5">
            <div className="flex items-center gap-3">
              <div>
                <h1 className="text-xl sm:text-2xl font-bold text-foreground tracking-tight">
                  Epstein Files by - @csintwarrior
                </h1>
              </div>
            </div>
            <div className="flex items-center gap-2">
              <button
                onClick={toggleTheme}
                className="p-2.5 rounded-xl bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground transition-all duration-200 hover:scale-105"
                aria-label="Toggle theme (T)"
                title="Toggle theme (press T)"
              >
                {theme === "dark" ? <SunIcon /> : <MoonIcon />}
              </button>
            </div>
            <a
              href="https://t.me/csintwarrior"
              target="_blank"
              rel="noopener noreferrer"
              className="p-2.5 rounded-xl bg-secondary hover:bg-accent text-muted-foreground hover:text-foreground transition-all duration-200 hover:scale-105"
              aria-label="Contact on Telegram"
            >
              <TelegramIcon />
            </a>
          </div>

          <div className="flex gap-3 items-center flex-wrap">
            <div className="relative">
              <select
                value={collectionFilter}
                onChange={(e) => setCollectionFilter(e.target.value)}
                className="appearance-none px-4 py-2.5 pr-10 bg-secondary border border-border rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all cursor-pointer hover:bg-accent"
              >
                <option value="All">All Collections</option>
                <option value="VOL00001">Volume 1</option>
                <option value="VOL00002">Volume 2</option>
                <option value="VOL00003">Volume 3</option>
                <option value="VOL00004">Volume 4</option>
                <option value="VOL00005">Volume 5</option>
                <option value="VOL00006">Volume 6</option>
                <option value="VOL00007">Volume 7</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                <ChevronDownIcon />
              </div>
            </div>
            <CelebrityCombobox
              celebrities={celebrities}
              value={celebrityFilter}
              onValueChange={(value) => setCelebrityFilter(value)}
            />

            <div className="relative">
              <select
                value={sortBy}
                onChange={(e) => setSortBy(e.target.value)}
                className="appearance-none px-4 py-2.5 pr-10 bg-secondary border border-border rounded-xl text-foreground text-sm font-medium focus:outline-none focus:ring-2 focus:ring-primary/50 focus:border-primary transition-all cursor-pointer hover:bg-accent"
              >
                <option value="name">Sort by Name</option>
                <option value="size-desc">Largest First</option>
                <option value="size-asc">Smallest First</option>
              </select>
              <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-3">
                <ChevronDownIcon />
              </div>
            </div>

            <div className="flex items-center gap-2 px-3 py-2 bg-secondary/50 rounded-xl">
              <span className="text-sm font-medium text-muted-foreground">
                {filteredFiles.length.toLocaleString()} files
                {collectionFilter !== "All" || celebrityFilter !== "All"
                  ? <span className="text-foreground/50"> / {initialFiles.length.toLocaleString()}</span>
                  : ""}
              </span>
            </div>
          </div>
        </div>
      </header>

      {/* Main content area */}
      <div className="flex-1 flex flex-col">
        {/* Bookmarks Section */}
        {bookmarks.length > 0 && (
          <div className="border-b border-border bg-card/50 backdrop-blur-sm">
            <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-5">
              <h2 className="text-sm font-semibold text-foreground mb-3">[BOOKMARKS] ({bookmarks.length})</h2>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-6 lg:grid-cols-8 gap-3 overflow-x-auto pb-2">
                {bookmarks
                  .sort((a, b) => b.addedAt - a.addedAt)
                  .map((bookmark) => (
                    <button
                      key={bookmark.filePath}
                      onClick={() => setOpenFile(bookmark.filePath)}
                      className="flex-shrink-0 px-3 py-2 bg-secondary hover:bg-accent border border-border rounded-lg text-xs font-medium text-foreground transition-colors whitespace-nowrap text-center hover:scale-105 transform transition-transform"
                      title={`${bookmark.fileName} - Added at ${new Date(bookmark.addedAt).toLocaleDateString()}`}
                    >
                      {bookmark.fileName}
                    </button>
                  ))}
              </div>
            </div>
          </div>
        )}

        {/* Celebrity Detection Disclaimer */}
      {celebrityFilter !== "All" && (
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 pt-5">
          <div className="bg-amber-500/10 border border-amber-500/20 text-amber-200 px-5 py-4 rounded-2xl backdrop-blur-sm">
            <div className="flex items-start gap-3">
              <div className="w-8 h-8 rounded-lg bg-amber-500/20 flex items-center justify-center flex-shrink-0 mt-0.5">
                <WarningIcon />
              </div>
              <div>
                <CelebrityDisclaimer className="text-amber-200/90 [&_a]:text-amber-300 [&_a]:hover:text-amber-100" />
                <p className="text-sm mt-1.5 text-amber-200/70">
                  Results limited to {">"}99% confidence matches from AWS Rekognition.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* File Grid */}
      <main className="flex-1 max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 w-full">
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-4">
          {filteredFiles.map((file) => (
            <FileCard 
              key={file.key} 
              file={file} 
              onClick={() => setOpenFile(file.key)} 
              onMouseEnter={() => prefetchPdf(file.key)}
            />
          ))}
        </div>

        {/* Empty state */}
        {filteredFiles.length === 0 && (
          <div className="flex flex-col items-center justify-center py-20 text-center">
            <div className="w-16 h-16 rounded-2xl bg-secondary flex items-center justify-center mb-4">
              <EmptyIcon />
            </div>
            <h3 className="text-lg font-semibold text-foreground mb-1">No files found</h3>
            <p className="text-muted-foreground text-sm">Try adjusting your filters to find what you&apos;re looking for.</p>
          </div>
        )}
      </main>
      </div>

      {/* File Modal */}
      {selectedFile && (
        <FileModal
          file={selectedFile}
          onClose={handleClose}
          onPrev={handlePrev}
          onNext={handleNext}
          hasPrev={hasPrev}
          hasNext={hasNext}
          queryString={queryString}
          nextFiles={selectedFileIndex !== null ? filteredFiles.slice(selectedFileIndex + 1, selectedFileIndex + 6) : []}
          isBookmarked={isBookmarked(selectedFile.key)}
          onBookmarkToggle={() => {
            if (isBookmarked(selectedFile.key)) {
              removeBookmark(selectedFile.key);
            } else {
              addBookmark(selectedFile.key, getFileId(selectedFile.key));
            }
          }}
        />
      )}

      {/* Footer with Credits */}
      <footer className="border-t border-border bg-card/50 backdrop-blur-sm mt-auto">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-8">
          <div className="grid grid-cols-1 md:grid-cols-3 gap-8">
            <div>
              <h3 className="font-semibold text-foreground mb-3">About</h3>
              <p className="text-sm text-muted-foreground">
                Epstein Files Browser - A public archive viewer for released documents with AI-powered celebrity detection.
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-3">Contact</h3>
              <p className="text-sm text-muted-foreground">
                <a href="https://t.me/csintwarrior" target="_blank" rel="noopener noreferrer" className="text-primary hover:underline">
                  @csintwarrior on Telegram
                </a>
              </p>
            </div>
            <div>
              <h3 className="font-semibold text-foreground mb-3">Technology</h3>
              <p className="text-sm text-muted-foreground">
                Built with Next.js, React, and Cloudflare Workers. Uses AWS Rekognition for face detection.
              </p>
            </div>
          </div>
          <div className="border-t border-border mt-8 pt-8">
            <p className="text-xs text-muted-foreground text-center">
              This is an independent project for public record archival and research purposes.
            </p>
          </div>
        </div>
      </footer>
    </div>
  );
}
