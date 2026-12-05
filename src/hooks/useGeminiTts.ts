import { useCallback, useEffect, useRef, useState } from "react";

interface TtsState {
  isLoading: boolean;
  isPlaying: boolean;
  activeTrackId: string | null;
  currentTime: number;
  duration: number;
  error: string | null;
}

export function useGeminiTts(onTrackEnded?: (trackId: string) => void) {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const urlCacheRef = useRef<Map<string, string>>(new Map());
  const inflightCacheRef = useRef<Map<string, Promise<string>>>(new Map());
  const activeRequestIdRef = useRef<number>(0);
  const onTrackEndedRef = useRef(onTrackEnded);

  useEffect(() => {
    onTrackEndedRef.current = onTrackEnded;
  }, [onTrackEnded]);

  const [state, setState] = useState<TtsState>({
    isLoading: false,
    isPlaying: false,
    activeTrackId: null,
    currentTime: 0,
    duration: 0,
    error: null,
  });

  const cleanupAudioElement = useCallback(() => {
    const audio = audioRef.current;
    if (audio) {
      audio.pause();
      audio.onloadedmetadata = null;
      audio.ontimeupdate = null;
      audio.onended = null;
      audio.onerror = null;
      audioRef.current = null;
    }
  }, []);

  useEffect(() => {
    const cache = urlCacheRef.current;
    return () => {
      cleanupAudioElement();
      for (const url of cache.values()) {
        URL.revokeObjectURL(url);
      }
      cache.clear();
    };
  }, [cleanupAudioElement]);

  const fetchOrGetAudioUrl = useCallback(
    async (options: {
      text: string;
      voiceName: string;
      style: string;
      forceRefresh?: boolean;
    }): Promise<string> => {
      const { text, voiceName, style, forceRefresh = false } = options;
      const cacheKey = `${voiceName}|${style}|${text}`;

      if (!forceRefresh) {
        const cached = urlCacheRef.current.get(cacheKey);
        if (cached) return cached;

        const existingPromise = inflightCacheRef.current.get(cacheKey);
        if (existingPromise) return existingPromise;
      }

      const promise = (async () => {
        const response = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            voiceName,
            style,
            model: "gemini-3.8-flash-lite-tts",
          }),
        });

        const payload = await response.json();
        if (!response.ok) {
          throw new Error(payload?.error || `HTTP ${response.status}`);
        }

        const base64Audio: string | undefined = payload?.audioBase64;
        if (!base64Audio) {
          throw new Error("Respons audio kosong dari server.");
        }

        // Unary Gemini TTS returns a complete WAV file (RIFF header included); play directly
        const binaryString = atob(base64Audio);
        const bytes = new Uint8Array(binaryString.length);
        for (let i = 0; i < binaryString.length; i += 1) {
          bytes[i] = binaryString.charCodeAt(i);
        }
        const wavBlob = new Blob([bytes], { type: "audio/wav" });
        const objectUrl = URL.createObjectURL(wavBlob);
        urlCacheRef.current.set(cacheKey, objectUrl);
        return objectUrl;
      })();

      inflightCacheRef.current.set(cacheKey, promise);
      try {
        return await promise;
      } finally {
        inflightCacheRef.current.delete(cacheKey);
      }
    },
    []
  );

  const prefetchTrack = useCallback(
    (options: { text: string; voiceName: string; style: string }) => {
      fetchOrGetAudioUrl(options).catch(() => {
        // Silent background prefetch
      });
    },
    [fetchOrGetAudioUrl]
  );

  const stop = useCallback(() => {
    activeRequestIdRef.current += 1;
    cleanupAudioElement();
    setState((prev) => ({
      ...prev,
      isLoading: false,
      isPlaying: false,
      currentTime: 0,
    }));
  }, [cleanupAudioElement]);

  const togglePlayPause = useCallback(() => {
    const audio = audioRef.current;
    if (!audio) return;
    if (audio.paused) {
      audio.play().catch((err) => {
        setState((prev) => ({
          ...prev,
          error: `Gagal memutar audio: ${err instanceof Error ? err.message : "Playback blocked"}`,
        }));
      });
      setState((prev) => ({ ...prev, isPlaying: true }));
    } else {
      audio.pause();
      setState((prev) => ({ ...prev, isPlaying: false }));
    }
  }, []);

  const playTrack = useCallback(
    async (options: {
      trackId: string;
      text: string;
      voiceName: string;
      style: string;
      forceRefresh?: boolean;
    }) => {
      const { trackId, text, voiceName, style, forceRefresh = false } = options;

      if (!forceRefresh && state.activeTrackId === trackId && audioRef.current) {
        togglePlayPause();
        return;
      }

      const requestId = ++activeRequestIdRef.current;
      cleanupAudioElement();

      setState({
        isLoading: true,
        isPlaying: false,
        activeTrackId: trackId,
        currentTime: 0,
        duration: 0,
        error: null,
      });

      try {
        const objectUrl = await fetchOrGetAudioUrl({
          text,
          voiceName,
          style,
          forceRefresh,
        });

        if (requestId !== activeRequestIdRef.current) {
          return;
        }

        const audio = new Audio(objectUrl);
        audioRef.current = audio;

        audio.onloadedmetadata = () => {
          setState((prev) => ({
            ...prev,
            duration: Number.isFinite(audio.duration) ? audio.duration : 0,
          }));
        };

        audio.ontimeupdate = () => {
          setState((prev) => ({
            ...prev,
            currentTime: audio.currentTime,
            duration: Number.isFinite(audio.duration) ? audio.duration : prev.duration,
          }));
        };

        audio.onended = () => {
          setState((prev) => ({
            ...prev,
            isPlaying: false,
            currentTime: prev.duration,
          }));
          onTrackEndedRef.current?.(trackId);
        };

        audio.onerror = () => {
          setState((prev) => ({
            ...prev,
            isLoading: false,
            isPlaying: false,
            error: "Gagal mendekode aliran audio WAV di browser.",
          }));
        };

        await audio.play();
        if (requestId === activeRequestIdRef.current) {
          setState((prev) => ({
            ...prev,
            isLoading: false,
            isPlaying: true,
            error: null,
          }));
        }
      } catch (err: unknown) {
        if (requestId !== activeRequestIdRef.current) {
          return;
        }
        setState({
          isLoading: false,
          isPlaying: false,
          activeTrackId: trackId,
          currentTime: 0,
          duration: 0,
          error: err instanceof Error ? err.message : "Gagal memanggil layanan audio Gemini.",
        });
      }
    },
    [cleanupAudioElement, fetchOrGetAudioUrl, state.activeTrackId, togglePlayPause]
  );

  return {
    ...state,
    playTrack,
    prefetchTrack,
    togglePlayPause,
    stop,
  };
}
