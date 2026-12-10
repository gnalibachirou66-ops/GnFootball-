import React, { useCallback, useEffect, useRef, useState } from 'react';
import Hls from 'hls.js';
import {
  Maximize2,
  Minimize2,
  Pause,
  Play,
  PictureInPicture2,
  RefreshCw,
  RotateCcw,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
  ArrowLeft,
  Radio,
  Globe,
  Star,
  Scan,
} from 'lucide-react';
import type { LiveChannel, VideoHighlight } from '../types/football';

interface LiveStreamPlayerProps {
  channel: LiveChannel | null;
  activeHighlight: VideoHighlight | null;
  onExitHighlight: () => void;
  onPrevChannel: () => void;
  onNextChannel: () => void;
  onPrevHighlight: () => void;
  onNextHighlight: () => void;
  channelIndexLabel?: string;
  theaterMode: boolean;
  onToggleTheater: () => void;
  isFavorite: boolean;
  onToggleFavorite: () => void;
}

export const LiveStreamPlayer: React.FC<LiveStreamPlayerProps> = ({
  channel,
  activeHighlight,
  onExitHighlight,
  onPrevChannel,
  onNextChannel,
  onPrevHighlight,
  onNextHighlight,
  channelIndexLabel,
  theaterMode,
  onToggleTheater,
  isFavorite,
  onToggleFavorite,
}) => {
  const videoRef = useRef<HTMLVideoElement | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);
  const hlsRef = useRef<Hls | null>(null);
  const hideTimerRef = useRef<number | null>(null);
  const clickTimerRef = useRef<number | null>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(true);
  const [volume, setVolume] = useState(0.8);
  const [isBuffering, setIsBuffering] = useState(true);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [levels, setLevels] = useState<{ index: number; height: number }[]>([]);
  const [currentLevel, setCurrentLevel] = useState<number>(-1);
  const [activeHeight, setActiveHeight] = useState<number | null>(null);
  const [audioTracks, setAudioTracks] = useState<{ id: number; name: string }[]>([]);
  const [currentAudioTrack, setCurrentAudioTrack] = useState<number>(0);
  const [useProxyFallback, setUseProxyFallback] = useState(false);
  const [forceRelay, setForceRelay] = useState(false);
  const [reloadNonce, setReloadNonce] = useState(0);
  const [highlightReplayNonce, setHighlightReplayNonce] = useState(0);
  const [behindLiveSeconds, setBehindLiveSeconds] = useState(0);
  const [isPipActive, setIsPipActive] = useState(false);
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [screenFit, setScreenFit] = useState<'contain' | 'cover'>('contain');
  const [controlsVisible, setControlsVisible] = useState(true);
  const [osdVisible, setOsdVisible] = useState(false);

  const canPip =
    typeof document !== 'undefined' &&
    'pictureInPictureEnabled' in document &&
    Boolean(document.pictureInPictureEnabled);

  const bumpControlsVisibility = useCallback(() => {
    setControlsVisible(true);
    if (hideTimerRef.current !== null) {
      window.clearTimeout(hideTimerRef.current);
      hideTimerRef.current = null;
    }
    hideTimerRef.current = window.setTimeout(() => {
      setControlsVisible(false);
    }, 2600);
  }, []);

  useEffect(() => {
    return () => {
      if (hideTimerRef.current !== null) window.clearTimeout(hideTimerRef.current);
      if (clickTimerRef.current !== null) window.clearTimeout(clickTimerRef.current);
    };
  }, []);

  // Track browser fullscreen state
  useEffect(() => {
    const onFsChange = () => {
      setIsFullscreen(Boolean(document.fullscreenElement));
      bumpControlsVisibility();
    };
    document.addEventListener('fullscreenchange', onFsChange);
    return () => document.removeEventListener('fullscreenchange', onFsChange);
  }, [bumpControlsVisibility]);

  // Brief Channel OSD banner whenever switching live TV channels
  useEffect(() => {
    if (!channel || activeHighlight) {
      setOsdVisible(false);
      return;
    }
    setOsdVisible(true);
    bumpControlsVisibility();
    const timer = window.setTimeout(() => setOsdVisible(false), 3000);
    return () => window.clearTimeout(timer);
  }, [channel?.id, activeHighlight, bumpControlsVisibility]);

  // Reset per-channel state
  useEffect(() => {
    setUseProxyFallback(false);
    setForceRelay(false);
    setErrorMsg(null);
    setIsBuffering(true);
    setLevels([]);
    setCurrentLevel(-1);
    setActiveHeight(null);
    setAudioTracks([]);
    setCurrentAudioTrack(0);
    setBehindLiveSeconds(0);
  }, [channel?.id, channel?.streamUrl]);

  useEffect(() => {
    setHighlightReplayNonce(0);
  }, [activeHighlight?.id]);

  // HLS engine setup
  useEffect(() => {
    if (activeHighlight || !channel) {
      if (hlsRef.current) {
        hlsRef.current.destroy();
        hlsRef.current = null;
      }
      return;
    }

    const video = videoRef.current;
    if (!video) return;

    const shouldProxy = channel.proxyRequired || useProxyFallback || forceRelay;
    const sourceUrl = shouldProxy
      ? `/api/hls-proxy?url=${encodeURIComponent(channel.streamUrl)}`
      : channel.streamUrl;

    setIsBuffering(true);
    setErrorMsg(null);

    if (hlsRef.current) {
      hlsRef.current.destroy();
      hlsRef.current = null;
    }

    if (Hls.isSupported()) {
      const hls = new Hls({
        enableWorker: true,
        lowLatencyMode: true,
        backBufferLength: 60,
        maxBufferLength: 30,
      });
      hlsRef.current = hls;

      hls.loadSource(sourceUrl);
      hls.attachMedia(video);

      hls.on(Hls.Events.MANIFEST_PARSED, (_event, data) => {
        const parsedLevels = (data.levels || [])
          .map((lvl, idx) => ({ index: idx, height: lvl.height || 0 }))
          .filter((l) => l.height > 0)
          .sort((a, b) => b.height - a.height);
        setLevels(parsedLevels);
        if (parsedLevels.length > 0 && hls.currentLevel >= 0) {
          setActiveHeight(data.levels[hls.currentLevel]?.height || null);
        }
        setIsBuffering(false);
        video.muted = isMuted;
        video.volume = volume;
        video
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => {
            setIsPlaying(false);
          });
      });

      hls.on(Hls.Events.LEVEL_SWITCHED, (_event, data) => {
        const lvl = hls.levels?.[data.level];
        if (lvl?.height) {
          setActiveHeight(lvl.height);
        }
      });

      hls.on(Hls.Events.AUDIO_TRACKS_UPDATED, (_event, data) => {
        const tracks = (data.audioTracks || []).map((t, idx) => ({
          id: idx,
          name: t.name || t.lang || `Audio ${idx + 1}`,
        }));
        setAudioTracks(tracks);
        setCurrentAudioTrack(hls.audioTrack >= 0 ? hls.audioTrack : 0);
      });

      hls.on(Hls.Events.ERROR, (_event, data) => {
        if (data.fatal) {
          if (data.type === Hls.ErrorTypes.NETWORK_ERROR && !shouldProxy) {
            setUseProxyFallback(true);
            return;
          }
          if (data.type === Hls.ErrorTypes.MEDIA_ERROR) {
            hls.recoverMediaError();
            return;
          }
          setIsBuffering(false);
          setErrorMsg('Stream temporarily unavailable. Try switching channels, enabling Region Relay, or reloading.');
        }
      });

      return () => {
        hls.destroy();
        hlsRef.current = null;
      };
    } else if (video.canPlayType('application/vnd.apple.mpegurl')) {
      video.src = sourceUrl;
      const onLoaded = () => {
        setIsBuffering(false);
        video.muted = isMuted;
        video
          .play()
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      };
      const onErr = () => {
        if (!shouldProxy) {
          setUseProxyFallback(true);
        } else {
          setIsBuffering(false);
          setErrorMsg('Stream temporarily unavailable.');
        }
      };
      video.addEventListener('loadedmetadata', onLoaded);
      video.addEventListener('error', onErr);
      return () => {
        video.removeEventListener('loadedmetadata', onLoaded);
        video.removeEventListener('error', onErr);
      };
    } else {
      setIsBuffering(false);
      setErrorMsg('HLS video playback is not supported in this browser.');
    }
  }, [channel, activeHighlight, useProxyFallback, forceRelay, reloadNonce]);

  // Track behind-live buffer & PiP state
  useEffect(() => {
    const video = videoRef.current;
    if (!video || activeHighlight) return;
    const onTimeUpdate = () => {
      if (video.seekable.length > 0) {
        const liveEdge = video.seekable.end(video.seekable.length - 1);
        const diff = Math.max(0, Math.round(liveEdge - video.currentTime));
        setBehindLiveSeconds(diff);
      }
    };
    const onEnterPip = () => setIsPipActive(true);
    const onLeavePip = () => setIsPipActive(false);

    video.addEventListener('timeupdate', onTimeUpdate);
    video.addEventListener('enterpictureinpicture', onEnterPip);
    video.addEventListener('leavepictureinpicture', onLeavePip);
    return () => {
      video.removeEventListener('timeupdate', onTimeUpdate);
      video.removeEventListener('enterpictureinpicture', onEnterPip);
      video.removeEventListener('leavepictureinpicture', onLeavePip);
    };
  }, [activeHighlight]);

  const togglePlay = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    bumpControlsVisibility();
    if (video.paused) {
      video
        .play()
        .then(() => setIsPlaying(true))
        .catch(() => {});
    } else {
      video.pause();
      setIsPlaying(false);
    }
  }, [bumpControlsVisibility]);

  const toggleMute = useCallback(() => {
    const video = videoRef.current;
    if (!video) return;
    bumpControlsVisibility();
    const nextMuted = !isMuted;
    video.muted = nextMuted;
    setIsMuted(nextMuted);
    if (!nextMuted && video.volume === 0) {
      video.volume = 0.8;
      setVolume(0.8);
    }
  }, [isMuted, bumpControlsVisibility]);

  const handleVolumeChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = parseFloat(e.target.value);
    setVolume(val);
    bumpControlsVisibility();
    const video = videoRef.current;
    if (video) {
      video.volume = val;
      const muted = val === 0;
      video.muted = muted;
      setIsMuted(muted);
    }
  };

  const handleQualityChange = (levelIdx: number) => {
    setCurrentLevel(levelIdx);
    bumpControlsVisibility();
    if (hlsRef.current) {
      hlsRef.current.currentLevel = levelIdx;
    }
  };

  const handleAudioTrackChange = (trackIdx: number) => {
    setCurrentAudioTrack(trackIdx);
    bumpControlsVisibility();
    if (hlsRef.current) {
      hlsRef.current.audioTrack = trackIdx;
    }
  };

  const handleRewind15 = useCallback(() => {
    const video = videoRef.current;
    if (!video || video.seekable.length === 0) return;
    bumpControlsVisibility();
    const start = video.seekable.start(0);
    video.currentTime = Math.max(start, video.currentTime - 15);
  }, [bumpControlsVisibility]);

  const handleJumpLiveOrReplay = useCallback(() => {
    const video = videoRef.current;
    bumpControlsVisibility();
    if (video && behindLiveSeconds > 6 && video.seekable.length > 0) {
      const liveEdge = video.seekable.end(video.seekable.length - 1);
      video.currentTime = Math.max(0, liveEdge - 2);
      video.play().catch(() => {});
      return;
    }
    setReloadNonce((n) => n + 1);
  }, [behindLiveSeconds, bumpControlsVisibility]);

  const handleFullscreen = useCallback(() => {
    const el = containerRef.current;
    const video = videoRef.current as (HTMLVideoElement & {
      webkitEnterFullscreen?: () => void;
    }) | null;
    if (!el) return;
    bumpControlsVisibility();
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void>;
    };
    if (doc.fullscreenElement || doc.webkitFullscreenElement) {
      if (doc.exitFullscreen) {
        doc.exitFullscreen().catch(() => {});
      } else if (doc.webkitExitFullscreen) {
        doc.webkitExitFullscreen().catch(() => {});
      }
      return;
    }

    if (el.requestFullscreen) {
      el.requestFullscreen().catch(() => {
        video?.webkitEnterFullscreen?.();
      });
    } else if ((el as HTMLDivElement & { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen) {
      (el as HTMLDivElement & { webkitRequestFullscreen?: () => void }).webkitRequestFullscreen?.();
    } else {
      video?.webkitEnterFullscreen?.();
    }
  }, [bumpControlsVisibility]);

  const handleTogglePip = useCallback(async () => {
    const video = videoRef.current;
    if (!video || !canPip) return;
    bumpControlsVisibility();
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
      } else {
        await video.requestPictureInPicture();
      }
    } catch {}
  }, [canPip, bumpControlsVisibility]);

  const handleVideoClick = () => {
    if (!controlsVisible && isPlaying && !isBuffering && !errorMsg) {
      bumpControlsVisibility();
      return;
    }
    bumpControlsVisibility();
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    clickTimerRef.current = window.setTimeout(() => {
      clickTimerRef.current = null;
      togglePlay();
    }, 200);
  };

  const handleVideoDoubleClick = () => {
    if (clickTimerRef.current !== null) {
      window.clearTimeout(clickTimerRef.current);
      clickTimerRef.current = null;
    }
    handleFullscreen();
  };

  // Keyboard shortcuts for broadcast control
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target &&
        (target.tagName === 'INPUT' ||
          target.tagName === 'TEXTAREA' ||
          target.tagName === 'SELECT' ||
          target.isContentEditable)
      ) {
        return;
      }
      if (activeHighlight) {
        if (e.key === '[') onPrevHighlight();
        if (e.key === ']') onNextHighlight();
        return;
      }

      if (e.key === ' ' || e.key.toLowerCase() === 'k') {
        e.preventDefault();
        togglePlay();
      } else if (e.key.toLowerCase() === 'm') {
        toggleMute();
      } else if (e.key.toLowerCase() === 'f') {
        handleFullscreen();
      } else if (e.key.toLowerCase() === 't') {
        onToggleTheater();
      } else if (e.key.toLowerCase() === 'z') {
        setScreenFit((prev) => (prev === 'contain' ? 'cover' : 'contain'));
        bumpControlsVisibility();
      } else if (e.key === 'ArrowLeft') {
        handleRewind15();
      } else if (e.key === 'ArrowRight') {
        handleJumpLiveOrReplay();
      } else if (e.key === '[') {
        onPrevChannel();
      } else if (e.key === ']') {
        onNextChannel();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [
    activeHighlight,
    togglePlay,
    toggleMute,
    handleFullscreen,
    onToggleTheater,
    handleRewind15,
    handleJumpLiveOrReplay,
    onPrevChannel,
    onNextChannel,
    onPrevHighlight,
    onNextHighlight,
    bumpControlsVisibility,
  ]);

  if (activeHighlight) {
    return (
      <div className="flex flex-col">
        <div className="mb-3 flex flex-wrap items-center justify-between gap-4">
          <div className="min-w-0">
            <h1 className="font-display text-xl sm:text-2xl font-bold tracking-tight text-white truncate">
              {activeHighlight.title}
            </h1>
            <div className="mt-1 flex items-center gap-2 text-xs text-slate-400">
              <span>{activeHighlight.competition}</span>
              <span aria-hidden="true">·</span>
              <span>{activeHighlight.videoTitle}</span>
              <span aria-hidden="true">·</span>
              <span className="tabular-nums">
                {new Date(activeHighlight.date).toLocaleDateString(undefined, {
                  month: 'short',
                  day: 'numeric',
                })}
              </span>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onPrevHighlight}
              title="Previous highlight ([)"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <SkipBack className="h-3.5 w-3.5" />
              <span>Prev</span>
            </button>

            <button
              type="button"
              onClick={() => setHighlightReplayNonce((n) => n + 1)}
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Watch Again</span>
            </button>

            <button
              type="button"
              onClick={onNextHighlight}
              title="Next highlight (])"
              className="inline-flex min-h-[38px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-1.5 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span>Next</span>
              <SkipForward className="h-3.5 w-3.5" />
            </button>

            <button
              type="button"
              onClick={onExitHighlight}
              className="inline-flex min-h-[38px] items-center gap-2 rounded-lg bg-emerald-600 px-3.5 py-1.5 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Live TV</span>
            </button>
          </div>
        </div>

        <div className="relative aspect-video max-h-[78vh] w-full overflow-hidden rounded-xl border border-white/10 bg-black">
          <iframe
            key={`${activeHighlight.id}-${highlightReplayNonce}`}
            src={activeHighlight.embedUrl}
            title={activeHighlight.title}
            className="h-full w-full border-0"
            allow="autoplay; fullscreen; encrypted-media"
            allowFullScreen
          />
        </div>
      </div>
    );
  }

  const isRelayed = Boolean(channel?.proxyRequired || useProxyFallback || forceRelay);
  const showBar = controlsVisible || !isPlaying || isBuffering || Boolean(errorMsg);

  return (
    <div className="flex flex-col">
      {/* Broadcast Header Metadata & Channel Zap Controls */}
      <div className="mb-3 flex flex-wrap items-end justify-between gap-4">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2 text-xs font-medium text-slate-400">
            <span className="inline-flex items-center gap-1.5 font-mono text-emerald-400">
              <Radio className="h-3.5 w-3.5" />
              {behindLiveSeconds > 6 ? `REVIEW (-${behindLiveSeconds}s)` : 'LIVE BROADCAST'}
            </span>
            <span aria-hidden="true">·</span>
            <span>{channel?.category || 'Football TV'}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">
              {activeHeight ? `${activeHeight}p HLS` : channel?.quality || 'HD'}
            </span>
            {channelIndexLabel && (
              <>
                <span aria-hidden="true">·</span>
                <span className="font-mono tabular-nums">{channelIndexLabel}</span>
              </>
            )}
          </div>
          <h1 className="mt-1 font-display text-2xl sm:text-3xl font-bold tracking-tight text-white text-balance">
            {channel?.name || 'Select a Live Football Channel'}
          </h1>
        </div>

        <div className="flex flex-wrap items-center gap-2 shrink-0">
          {channel && (
            <button
              type="button"
              onClick={onToggleFavorite}
              title={isFavorite ? 'Remove from Favorites' : 'Add to Favorites'}
              aria-label={isFavorite ? 'Remove channel from Favorites' : 'Add channel to Favorites'}
              className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border px-3 py-2 text-xs font-medium transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                isFavorite
                  ? 'border-amber-500/40 bg-amber-500/10 text-amber-300 hover:bg-amber-500/15'
                  : 'border-white/10 bg-[#121824] text-slate-200 hover:bg-[#1B2436]'
              }`}
            >
              <Star className={`h-3.5 w-3.5 ${isFavorite ? 'fill-current' : ''}`} />
              <span>{isFavorite ? 'Favorited' : 'Favorite'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={onPrevChannel}
            title="Previous channel ([)"
            aria-label="Previous channel"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <SkipBack className="h-3.5 w-3.5" />
            <span>Prev</span>
          </button>

          <button
            type="button"
            onClick={handleRewind15}
            title="Rewind 15s (Left Arrow)"
            aria-label="Rewind 15 seconds"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            <span>Review -15s</span>
          </button>

          <button
            type="button"
            onClick={handleJumpLiveOrReplay}
            title="Jump to Live / Reload (Right Arrow)"
            aria-label="Watch again or jump to live"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <RefreshCw className="h-3.5 w-3.5" />
            <span>{behindLiveSeconds > 6 ? 'Back to Live' : 'Watch Again'}</span>
          </button>

          <button
            type="button"
            onClick={onNextChannel}
            title="Next channel (])"
            aria-label="Next channel"
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-lg border border-white/10 bg-[#121824] px-3 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] whitespace-nowrap shrink-0 cursor-pointer"
          >
            <span>Next</span>
            <SkipForward className="h-3.5 w-3.5" />
          </button>

          <button
            type="button"
            onClick={onToggleTheater}
            title="Toggle Theater Mode (T)"
            className="hidden lg:inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/10 bg-[#121824] px-3.5 py-2 text-xs font-medium text-slate-200 transition-colors hover:bg-[#1B2436] whitespace-nowrap shrink-0 cursor-pointer"
          >
            {theaterMode ? <Minimize2 className="h-3.5 w-3.5" /> : <Maximize2 className="h-3.5 w-3.5" />}
            <span>{theaterMode ? 'Standard' : 'Theater'}</span>
          </button>
        </div>
      </div>

      {/* Video Player Viewport */}
      <div
        ref={containerRef}
        onMouseMove={bumpControlsVisibility}
        onMouseLeave={() => {
          if (isPlaying && !isBuffering && !errorMsg) {
            setControlsVisible(false);
          }
        }}
        onTouchStart={bumpControlsVisibility}
        className={`relative aspect-video w-full overflow-hidden rounded-xl border border-white/10 bg-black ${
          theaterMode && !isFullscreen ? 'max-h-[78vh]' : ''
        }`}
      >
        <video
          ref={videoRef}
          poster="/src/assets/images/stadium_broadcast_night_1796856216840.jpg"
          playsInline
          onClick={handleVideoClick}
          onDoubleClick={handleVideoDoubleClick}
          onWaiting={() => setIsBuffering(true)}
          onPlaying={() => {
            setIsBuffering(false);
            setIsPlaying(true);
            setErrorMsg(null);
            bumpControlsVisibility();
          }}
          onPause={() => {
            setIsPlaying(false);
            setControlsVisible(true);
          }}
          className={`h-full w-full bg-black transition-all ${
            screenFit === 'cover' ? 'object-cover' : 'object-contain'
          } ${showBar ? 'cursor-pointer' : 'cursor-none'}`}
        />

        {/* On-Screen Channel Switch Banner (OSD) */}
        {channel && !errorMsg && (
          <div
            className={`pointer-events-none absolute top-4 left-4 max-w-[80%] rounded-lg border border-white/15 bg-black/75 px-3.5 py-2 backdrop-blur-md transition-opacity duration-300 ${
              osdVisible || showBar ? 'opacity-100' : 'opacity-0'
            }`}
          >
            <div className="flex items-center gap-2 text-xs text-slate-300">
              {channelIndexLabel && (
                <span className="font-mono text-emerald-400 tabular-nums">{channelIndexLabel}</span>
              )}
              <span className="font-semibold text-white truncate">{channel.name}</span>
              <span aria-hidden="true">·</span>
              <span className="font-mono text-slate-400 tabular-nums shrink-0">
                {activeHeight ? `${activeHeight}p` : channel.quality}
              </span>
            </div>
          </div>
        )}

        {/* Buffering State */}
        {isBuffering && !errorMsg && (
          <div className="pointer-events-none absolute inset-0 flex flex-col items-center justify-center bg-black/55 backdrop-blur-[2px]">
            <div className="h-9 w-9 animate-spin rounded-full border-2 border-white/20 border-t-emerald-500" />
            <p className="mt-3 text-xs font-medium text-slate-200">
              Connecting to {channel?.name}...
            </p>
          </div>
        )}

        {/* Error / Retry Overlay */}
        {errorMsg && (
          <div className="absolute inset-0 flex flex-col items-center justify-center bg-black/85 px-6 text-center">
            <p className="max-w-md text-sm font-medium text-slate-200">{errorMsg}</p>
            <div className="mt-4 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => setReloadNonce((n) => n + 1)}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-sm font-semibold text-white hover:bg-emerald-500 cursor-pointer"
              >
                <RefreshCw className="h-4 w-4" />
                <span>Watch Again</span>
              </button>
              {!isRelayed && (
                <button
                  type="button"
                  onClick={() => setForceRelay(true)}
                  className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-[#121824] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1B2436] cursor-pointer"
                >
                  <Globe className="h-4 w-4" />
                  <span>Try Region Relay</span>
                </button>
              )}
              <button
                type="button"
                onClick={onNextChannel}
                className="inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-[#121824] px-4 py-2 text-sm font-semibold text-white hover:bg-[#1B2436] cursor-pointer"
              >
                <span>Next Channel</span>
                <SkipForward className="h-4 w-4" />
              </button>
            </div>
          </div>
        )}

        {/* Click to Unmute Prompt when playing muted */}
        {isPlaying && isMuted && !errorMsg && (
          <button
            type="button"
            onClick={toggleMute}
            className="absolute top-4 right-4 inline-flex min-h-[40px] items-center gap-2 rounded-lg border border-white/15 bg-black/75 px-3.5 py-2 text-xs font-semibold text-white backdrop-blur-sm transition-colors hover:bg-emerald-600 cursor-pointer"
          >
            <VolumeX className="h-4 w-4 text-emerald-400" />
            <span>Unmute Audio</span>
          </button>
        )}

        {/* Auto-Hiding Broadcast Control Bar */}
        <div
          className={`absolute inset-x-0 bottom-0 flex items-center justify-between gap-3 bg-gradient-to-t from-black/95 via-black/65 to-transparent px-4 pt-12 pb-3.5 transition-opacity duration-300 ${
            showBar ? 'opacity-100' : 'opacity-0 pointer-events-none'
          }`}
        >
          <div className="flex items-center gap-1.5 sm:gap-2">
            <button
              type="button"
              onClick={onPrevChannel}
              aria-label="Previous channel"
              title="Previous channel ([)"
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
            >
              <SkipBack className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={togglePlay}
              aria-label={isPlaying ? 'Pause stream' : 'Play stream'}
              title="Play / Pause (Space)"
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/15 text-white transition-colors hover:bg-white/25 cursor-pointer"
            >
              {isPlaying ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </button>

            <button
              type="button"
              onClick={onNextChannel}
              aria-label="Next channel"
              title="Next channel (])"
              className="flex h-10 w-10 items-center justify-center rounded-lg bg-white/10 text-white transition-colors hover:bg-white/20 cursor-pointer"
            >
              <SkipForward className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleRewind15}
              aria-label="Rewind 15 seconds"
              title="Review -15s"
              className="hidden sm:flex h-10 items-center gap-1 rounded-lg px-2.5 font-mono text-xs font-medium text-slate-200 transition-colors hover:bg-white/10 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>15s</span>
            </button>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                onClick={toggleMute}
                aria-label={isMuted ? 'Unmute' : 'Mute'}
                title="Mute / Unmute (M)"
                className="flex h-10 w-10 items-center justify-center rounded-lg text-white transition-colors hover:bg-white/10 cursor-pointer"
              >
                {isMuted ? <VolumeX className="h-4 w-4" /> : <Volume2 className="h-4 w-4" />}
              </button>
              <input
                type="range"
                min="0"
                max="1"
                step="0.05"
                value={isMuted ? 0 : volume}
                onChange={handleVolumeChange}
                aria-label="Volume"
                className="hidden md:block w-20 accent-emerald-500 cursor-pointer"
              />
            </div>
          </div>

          <div className="flex items-center gap-1.5 sm:gap-2">
            {audioTracks.length > 1 && (
              <select
                value={currentAudioTrack}
                onChange={(e) => handleAudioTrackChange(Number(e.target.value))}
                aria-label="Audio track"
                className="min-h-[36px] max-w-[100px] rounded-md border border-white/15 bg-black/70 px-2 py-1 text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                {audioTracks.map((t) => (
                  <option key={t.id} value={t.id}>
                    {t.name}
                  </option>
                ))}
              </select>
            )}

            {levels.length > 0 && (
              <select
                value={currentLevel}
                onChange={(e) => handleQualityChange(Number(e.target.value))}
                aria-label="Stream quality"
                className="min-h-[36px] rounded-md border border-white/15 bg-black/70 px-2.5 py-1 font-mono text-xs text-slate-200 focus:outline-none focus:ring-2 focus:ring-emerald-500 cursor-pointer"
              >
                <option value={-1}>Auto</option>
                {levels.map((lvl) => (
                  <option key={lvl.index} value={lvl.index}>
                    {lvl.height}p
                  </option>
                ))}
              </select>
            )}

            <button
              type="button"
              onClick={() => {
                setScreenFit((prev) => (prev === 'contain' ? 'cover' : 'contain'));
                bumpControlsVisibility();
              }}
              aria-label="Toggle screen fit or fill"
              title="Toggle Screen Fit / Fill (Z)"
              className={`flex h-10 items-center gap-1.5 rounded-lg px-2 sm:px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                screenFit === 'cover' ? 'text-emerald-400 hover:bg-white/10' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Scan className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">{screenFit === 'cover' ? 'Fill' : 'Fit'}</span>
            </button>

            <button
              type="button"
              onClick={() => setForceRelay((r) => !r)}
              aria-label="Toggle region relay"
              title={isRelayed ? 'Region Relay active' : 'Switch to Region Relay'}
              className={`flex h-10 items-center gap-1.5 rounded-lg px-2 sm:px-2.5 text-xs font-medium transition-colors cursor-pointer ${
                isRelayed ? 'text-emerald-400 hover:bg-white/10' : 'text-slate-300 hover:bg-white/10'
              }`}
            >
              <Globe className="h-4 w-4 sm:h-3.5 sm:w-3.5" />
              <span className="hidden sm:inline">{isRelayed ? 'Relay' : 'Direct'}</span>
            </button>

            {canPip && (
              <button
                type="button"
                onClick={handleTogglePip}
                aria-label="Toggle Picture in Picture"
                title="Picture in Picture"
                className={`hidden sm:flex h-10 w-10 items-center justify-center rounded-lg transition-colors hover:bg-white/10 cursor-pointer ${
                  isPipActive ? 'text-emerald-400' : 'text-slate-200'
                }`}
              >
                <PictureInPicture2 className="h-4 w-4" />
              </button>
            )}

            <button
              type="button"
              onClick={handleJumpLiveOrReplay}
              aria-label="Reload or jump to live"
              title="Watch Again / Jump to Live"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 transition-colors hover:bg-white/10 cursor-pointer"
            >
              <RefreshCw className="h-4 w-4" />
            </button>

            <button
              type="button"
              onClick={handleFullscreen}
              aria-label={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}
              title="Fullscreen (F or Double-Click)"
              className="flex h-10 w-10 items-center justify-center rounded-lg text-slate-200 transition-colors hover:bg-white/10 cursor-pointer"
            >
              {isFullscreen ? <Minimize2 className="h-4 w-4" /> : <Maximize2 className="h-4 w-4" />}
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
