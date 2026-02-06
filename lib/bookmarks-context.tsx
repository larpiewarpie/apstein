"use client";

import { createContext, useContext, ReactNode, useState, useEffect } from "react";

interface Bookmark {
  filePath: string;
  fileName: string;
  addedAt: number;
}

interface BookmarksContextValue {
  bookmarks: Bookmark[];
  addBookmark: (filePath: string, fileName: string) => void;
  removeBookmark: (filePath: string) => void;
  isBookmarked: (filePath: string) => boolean;
}

const BookmarksContext = createContext<BookmarksContextValue | null>(null);

export function BookmarksProvider({ children }: { children: ReactNode }) {
  const [bookmarks, setBookmarks] = useState<Bookmark[]>([]);
  const [isLoaded, setIsLoaded] = useState(false);

  // Load bookmarks from localStorage on mount
  useEffect(() => {
    try {
      const stored = localStorage.getItem("epstein-bookmarks");
      if (stored) {
        setBookmarks(JSON.parse(stored));
      }
    } catch (err) {
      console.error("Failed to load bookmarks:", err);
    }
    setIsLoaded(true);
  }, []);

  // Save bookmarks to localStorage whenever they change
  useEffect(() => {
    if (isLoaded) {
      try {
        localStorage.setItem("epstein-bookmarks", JSON.stringify(bookmarks));
      } catch (err) {
        console.error("Failed to save bookmarks:", err);
      }
    }
  }, [bookmarks, isLoaded]);

  const addBookmark = (filePath: string, fileName: string) => {
    setBookmarks((prev) => {
      // Avoid duplicates
      if (prev.some((b) => b.filePath === filePath)) {
        return prev;
      }
      return [
        ...prev,
        {
          filePath,
          fileName,
          addedAt: Date.now(),
        },
      ];
    });
  };

  const removeBookmark = (filePath: string) => {
    setBookmarks((prev) => prev.filter((b) => b.filePath !== filePath));
  };

  const isBookmarked = (filePath: string): boolean => {
    return bookmarks.some((b) => b.filePath === filePath);
  };

  return (
    <BookmarksContext.Provider
      value={{
        bookmarks,
        addBookmark,
        removeBookmark,
        isBookmarked,
      }}
    >
      {children}
    </BookmarksContext.Provider>
  );
}

export function useBookmarks() {
  const context = useContext(BookmarksContext);
  if (!context) {
    throw new Error("useBookmarks must be used within a BookmarksProvider");
  }
  return context;
}
