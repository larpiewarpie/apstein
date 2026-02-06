"use client";

import { useState, useRef, useEffect } from "react";

interface TextToSpeechProps {
  pageText: string;
  isOpen: boolean;
}

export function TextToSpeech({ pageText, isOpen }: TextToSpeechProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isPaused, setIsPaused] = useState(false);
  const utteranceRef = useRef<SpeechSynthesisUtterance | null>(null);

  useEffect(() => {
    return () => {
      if (utteranceRef.current && window.speechSynthesis.speaking) {
        window.speechSynthesis.cancel();
      }
    };
  }, []);

  const handleSpeak = () => {
    if (!pageText) return;

    // Stop any existing speech
    window.speechSynthesis.cancel();

    const utterance = new SpeechSynthesisUtterance(pageText);
    utterance.rate = 1;
    utterance.pitch = 1;
    utterance.volume = 1;

    utterance.onstart = () => {
      setIsPlaying(true);
      setIsPaused(false);
    };

    utterance.onend = () => {
      setIsPlaying(false);
      setIsPaused(false);
    };

    utterance.onerror = () => {
      setIsPlaying(false);
    };

    utteranceRef.current = utterance;
    window.speechSynthesis.speak(utterance);
  };

  const handlePause = () => {
    if (window.speechSynthesis.paused) {
      window.speechSynthesis.resume();
      setIsPaused(false);
    } else {
      window.speechSynthesis.pause();
      setIsPaused(true);
    }
  };

  const handleStop = () => {
    window.speechSynthesis.cancel();
    setIsPlaying(false);
    setIsPaused(false);
  };

  if (!isOpen || !pageText) return null;

  return (
    <div className="flex items-center gap-2 p-3 bg-secondary/50 border border-border rounded-lg">
      <button
        onClick={handleSpeak}
        disabled={isPlaying && !isPaused}
        className="px-3 py-1.5 bg-primary hover:bg-primary/90 disabled:bg-primary/50 text-primary-foreground rounded-lg text-sm font-medium transition-colors"
      >
        SPEAK
      </button>

      {isPlaying && (
        <>
          <button
            onClick={handlePause}
            className="px-3 py-1.5 bg-secondary hover:bg-accent text-foreground rounded-lg text-sm font-medium transition-colors"
          >
            {isPaused ? "RESUME" : "PAUSE"}
          </button>
          <button
            onClick={handleStop}
            className="px-3 py-1.5 bg-destructive/20 hover:bg-destructive/30 text-destructive rounded-lg text-sm font-medium transition-colors"
          >
            STOP
          </button>
          <span className="text-xs text-muted-foreground ml-2">
            {isPaused ? "(Paused)" : "(Speaking...)"}
          </span>
        </>
      )}
    </div>
  );
}
