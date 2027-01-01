import { useCallback, useEffect, useState } from 'react';

export function useFullscreen() {
  const [isFullscreen, setIsFullscreen] = useState(false);

  const isSupported =
    typeof document !== 'undefined' &&
    Boolean(document.documentElement?.requestFullscreen || document.fullscreenEnabled);

  useEffect(() => {
    const syncState = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
    };
    syncState();
    document.addEventListener('fullscreenchange', syncState);
    return () => {
      document.removeEventListener('fullscreenchange', syncState);
    };
  }, []);

  const toggleFullscreen = useCallback(async () => {
    try {
      if (document.fullscreenElement) {
        await document.exitFullscreen();
      } else if (document.documentElement.requestFullscreen) {
        await document.documentElement.requestFullscreen();
      }
    } catch {
      // Ignore if blocked by embedded iframe permissions policy
    }
  }, []);

  return { isFullscreen, isSupported, toggleFullscreen };
}
