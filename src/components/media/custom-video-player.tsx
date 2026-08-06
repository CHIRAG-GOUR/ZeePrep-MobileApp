"use client";

import { useState, useRef, useEffect, useCallback } from "react";
import { motion, AnimatePresence } from "framer-motion";
import {
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Maximize,
  Minimize,
  PictureInPicture2,
  Tv,
  Subtitles,
  Settings,
  Bookmark,
  Plus,
  FileText,
  Search,
  ChevronRight,
  ChevronLeft,
  FastForward,
  Info,
  ExternalLink,
  Video,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { saveMediaProgress, getMediaProgress } from "@/services/media-progress.service";
import { useAuthStore } from "@/stores/auth-store";
import { getMediaFileUrl } from "@/lib/video-storage";

export function parseVideoSource(url: string) {
  if (!url) return { isYouTube: false, isEmbed: false, embedUrl: "", originalUrl: "" };

  const ytRegex = /^.*(youtu.be\/|v\/|u\/\w\/|embed\/|watch\?v=|&v=)([^#&?]*).*/;
  const match = url.match(ytRegex);

  if (match && match[2].length === 11) {
    const videoId = match[2];
    return {
      isYouTube: true,
      isEmbed: true,
      embedUrl: `https://www.youtube.com/embed/${videoId}?autoplay=1&rel=0`,
      originalUrl: url,
      videoId,
    };
  }

  if (url.includes("youtube.com/embed/") || url.includes("vimeo.com/video/")) {
    return { isYouTube: url.includes("youtube"), isEmbed: true, embedUrl: url, originalUrl: url };
  }

  return { isYouTube: false, isEmbed: false, embedUrl: url, originalUrl: url };
}

interface TranscriptLine {
  startTimeSecs: number;
  endTimeSecs: number;
  text: string;
}

interface VideoBookmark {
  id: string;
  timeSecs: number;
  noteText: string;
}

interface CustomVideoPlayerProps {
  src: string;
  title: string;
  resourceId: string;
  grade?: string;
  subtitlesUrl?: string;
  transcripts?: TranscriptLine[];
  onFinishLesson?: () => void;
}

export function CustomVideoPlayer({
  src,
  title,
  resourceId,
  grade,
  subtitlesUrl,
  transcripts = [],
  onFinishLesson,
}: CustomVideoPlayerProps) {
  const { user } = useAuthStore();
  const studentUid = user?.uid || "";

  const containerRef = useRef<HTMLDivElement>(null);
  const videoRef = useRef<HTMLVideoElement>(null);

  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [bufferedPct, setBufferedPct] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);
  const [quality, setQuality] = useState("1080p");

  // Playback Error State
  const [hasPlaybackError, setHasPlaybackError] = useState(false);

  // Mode States
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [isTheatreMode, setIsTheatreMode] = useState(false);
  const [isPiPActive, setIsPiPActive] = useState(false);

  // Subtitles & Transcripts
  const [subtitlesEnabled, setSubtitlesEnabled] = useState(true);
  const [activeTab, setActiveTab] = useState<"player" | "transcript" | "bookmarks">("player");
  const [transcriptSearch, setTranscriptSearch] = useState("");

  // Controls overlay auto-hide
  const [showControls, setShowControls] = useState(true);
  const controlsTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Hover preview position
  const [hoverTime, setHoverTime] = useState<number | null>(null);
  const [hoverPosPct, setHoverPosPct] = useState(0);

  // Bookmarks State
  const [bookmarks, setBookmarks] = useState<VideoBookmark[]>([]);
  const [newNoteInput, setNewNoteInput] = useState("");
  const [showAddBookmarkModal, setShowAddBookmarkModal] = useState(false);

  // Restored Timestamp Notice
  const [restoredTimestamp, setRestoredTimestamp] = useState<number | null>(null);

  // Resolved Source (IndexedDB / Blob / HTTPS)
  const [resolvedSrc, setResolvedSrc] = useState<string>(src);

  useEffect(() => {
    async function resolveSource() {
      setHasPlaybackError(false);
      if (src && src.startsWith("idb://")) {
        const mediaId = src.replace("idb://", "");
        const objectUrl = await getMediaFileUrl(mediaId);
        if (objectUrl) {
          setResolvedSrc(objectUrl);
          return;
        }
      }
      setResolvedSrc(src);
    }
    resolveSource();
  }, [src]);

  // ─── 1. Initial Load & Progress Restoration ──────────────────────────
  useEffect(() => {
    async function loadSavedProgress() {
      if (studentUid && resourceId) {
        const saved = await getMediaProgress(studentUid, resourceId);
        if (saved && saved.lastWatchedSecs > 5 && videoRef.current) {
          videoRef.current.currentTime = saved.lastWatchedSecs;
          setCurrentTime(saved.lastWatchedSecs);
          setRestoredTimestamp(saved.lastWatchedSecs);
          setTimeout(() => setRestoredTimestamp(null), 4000);
        }
      }
    }
    loadSavedProgress();
  }, [studentUid, resourceId]);

  // ─── 2. Progress Saver Interval (Every 5s) ───────────────────────────
  useEffect(() => {
    if (!isPlaying || !studentUid || !resourceId || !duration) return;

    const interval = setInterval(() => {
      saveMediaProgress({
        studentId: studentUid,
        resourceId,
        lastWatchedSecs: currentTime,
        totalDurationSecs: duration,
        speedUsed: playbackSpeed,
      });
    }, 5000);

    return () => clearInterval(interval);
  }, [isPlaying, studentUid, resourceId, currentTime, duration, playbackSpeed]);

  // ─── 3. Video Controls Logic ─────────────────────────────────────────
  const togglePlay = useCallback(() => {
    if (!videoRef.current) return;
    if (isPlaying) {
      videoRef.current.pause();
    } else {
      videoRef.current.play();
    }
    setIsPlaying(!isPlaying);
  }, [isPlaying]);

  const handleTimeUpdate = () => {
    if (!videoRef.current) return;
    setCurrentTime(videoRef.current.currentTime);

    // Update buffered %
    if (videoRef.current.buffered.length > 0 && videoRef.current.duration > 0) {
      const bufEnd = videoRef.current.buffered.end(videoRef.current.buffered.length - 1);
      setBufferedPct((bufEnd / videoRef.current.duration) * 100);
    }
  };

  const handleLoadedMetadata = () => {
    if (!videoRef.current) return;
    setDuration(videoRef.current.duration);
  };

  const seek = (seconds: number) => {
    if (!videoRef.current) return;
    const nextTime = Math.max(0, Math.min(duration, seconds));
    videoRef.current.currentTime = nextTime;
    setCurrentTime(nextTime);
  };

  const skipSeconds = (delta: number) => {
    seek(currentTime + delta);
  };

  const handleVolumeChange = (newVal: number[]) => {
    const val = newVal[0];
    setVolume(val);
    if (videoRef.current) {
      videoRef.current.volume = val;
      videoRef.current.muted = val === 0;
    }
    setIsMuted(val === 0);
  };

  const toggleMute = () => {
    if (!videoRef.current) return;
    if (isMuted) {
      videoRef.current.muted = false;
      setIsMuted(false);
    } else {
      videoRef.current.muted = true;
      setIsMuted(true);
    }
  };

  const changeSpeed = (speed: number) => {
    setPlaybackSpeed(speed);
    if (videoRef.current) {
      videoRef.current.playbackRate = speed;
    }
  };

  const toggleFullscreen = () => {
    if (!containerRef.current) return;
    if (!document.fullscreenElement) {
      containerRef.current.requestFullscreen();
      setIsFullscreen(true);
    } else {
      document.exitFullscreen();
      setIsFullscreen(false);
    }
  };

  const togglePiP = async () => {
    if (!videoRef.current) return;
    try {
      if (document.pictureInPictureElement) {
        await document.exitPictureInPicture();
        setIsPiPActive(false);
      } else {
        await videoRef.current.requestPictureInPicture();
        setIsPiPActive(true);
      }
    } catch (err) {
      console.warn("PiP error:", err);
    }
  };

  // Frame stepping when paused
  const stepFrame = (deltaFrames: number) => {
    if (!videoRef.current || isPlaying) return;
    const frameTime = 1 / 30; // 30 fps
    seek(videoRef.current.currentTime + deltaFrames * frameTime);
  };

  // ─── 4. Keyboard Shortcuts ───────────────────────────────────────────
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      // Ignore if user is typing in input
      if (["INPUT", "TEXTAREA"].includes((e.target as HTMLElement)?.tagName)) return;

      switch (e.code) {
        case "Space":
        case "KeyK":
          e.preventDefault();
          togglePlay();
          break;
        case "ArrowLeft":
        case "KeyJ":
          e.preventDefault();
          skipSeconds(-5);
          break;
        case "ArrowRight":
        case "KeyL":
          e.preventDefault();
          skipSeconds(5);
          break;
        case "ArrowUp":
          e.preventDefault();
          handleVolumeChange([Math.min(1, volume + 0.1)]);
          break;
        case "ArrowDown":
          e.preventDefault();
          handleVolumeChange([Math.max(0, volume - 0.1)]);
          break;
        case "KeyF":
          e.preventDefault();
          toggleFullscreen();
          break;
        case "KeyM":
          e.preventDefault();
          toggleMute();
          break;
        case "KeyC":
          e.preventDefault();
          setSubtitlesEnabled((prev) => !prev);
          break;
        case "KeyP":
          e.preventDefault();
          togglePiP();
          break;
        case "Comma":
          e.preventDefault();
          stepFrame(-1);
          break;
        case "Period":
          e.preventDefault();
          stepFrame(1);
          break;
      }
    };

    window.addEventListener("keydown", handleKeyDown);
    return () => window.removeEventListener("keydown", handleKeyDown);
  }, [togglePlay, volume]);

  // ─── 5. Auto-Hide Controls ───────────────────────────────────────────
  const handleMouseMove = () => {
    setShowControls(true);
    if (controlsTimeoutRef.current) clearTimeout(controlsTimeoutRef.current);
    if (isPlaying) {
      controlsTimeoutRef.current = setTimeout(() => setShowControls(false), 3000);
    }
  };

  // Format Helper
  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  // Active Subtitle Line
  const currentSubtitle = transcripts.find(
    (t) => currentTime >= t.startTimeSecs && currentTime <= t.endTimeSecs
  )?.text;

  // Add Bookmark
  const addBookmark = () => {
    if (!newNoteInput.trim()) return;
    const bm: VideoBookmark = {
      id: `bm_${Date.now()}`,
      timeSecs: Math.round(currentTime),
      noteText: newNoteInput.trim(),
    };
    setBookmarks((prev) => [...prev, bm]);
    setNewNoteInput("");
    setShowAddBookmarkModal(false);
  };

  const parsedSource = parseVideoSource(resolvedSrc);

  return (
    <div className={`flex flex-col lg:flex-row gap-6 w-full ${isTheatreMode ? "max-w-none" : "max-w-6xl mx-auto"}`}>
      {/* Main Video Container */}
      <div className="flex-1 flex flex-col space-y-4">
        <div
          ref={containerRef}
          onMouseMove={handleMouseMove}
          onMouseLeave={() => isPlaying && setShowControls(false)}
          className={`relative bg-black rounded-3xl overflow-hidden shadow-2xl group border border-slate-800 ${
            isTheatreMode ? "h-[600px]" : "aspect-video"
          }`}
        >
          {/* If YouTube or Embed Link, render high-performance iframe */}
          {parsedSource.isEmbed ? (
            <div className="w-full h-full relative bg-slate-950 flex flex-col items-center justify-center">
              <iframe
                src={parsedSource.embedUrl}
                title={title}
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                allowFullScreen
                className="w-full h-full border-none"
              />
              <div className="absolute top-3 right-3 z-30 flex items-center gap-2">
                <a
                  href={parsedSource.originalUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="bg-red-600/90 hover:bg-red-600 text-white font-bold text-xs px-3 py-1.5 rounded-xl backdrop-blur-md border border-white/20 flex items-center gap-1.5 shadow-lg transition-transform hover:scale-105"
                >
                  <Video className="h-4 w-4" />
                  <span>Open on YouTube</span>
                  <ExternalLink className="h-3.5 w-3.5" />
                </a>
              </div>
            </div>
          ) : hasPlaybackError ? (
            <div className="w-full h-full bg-slate-950 flex flex-col items-center justify-center p-6 text-center space-y-3">
              <Info className="h-10 w-10 text-indigo-400 mx-auto" />
              <p className="font-bold text-white text-sm">Media Stream Notice</p>
              <p className="text-xs text-slate-400 max-w-sm">
                This media file reference was updated. Click below to stream video or paste a direct YouTube / MP4 URL.
              </p>
              <a
                href={resolvedSrc}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-indigo-600 hover:bg-indigo-500 text-white text-xs font-bold shadow-md transition-transform hover:scale-105"
              >
                <span>Open Video Stream</span>
                <ExternalLink className="h-3.5 w-3.5" />
              </a>
            </div>
          ) : (
            /* HTML5 Native Video Element */
            <video
              ref={videoRef}
              src={resolvedSrc}
              onTimeUpdate={handleTimeUpdate}
              onLoadedMetadata={handleLoadedMetadata}
              onError={() => setHasPlaybackError(true)}
              onEnded={() => {
                setIsPlaying(false);
                if (onFinishLesson) onFinishLesson();
              }}
              onClick={togglePlay}
              onDoubleClick={toggleFullscreen}
              onContextMenu={(e) => e.preventDefault()}
              className="w-full h-full object-contain cursor-pointer"
            />
          )}

          {/* Restored Timestamp Alert */}
          <AnimatePresence>
            {restoredTimestamp !== null && (
              <motion.div
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                exit={{ opacity: 0, y: -10 }}
                className="absolute top-4 left-4 z-30 bg-indigo-600/90 text-white text-xs font-bold px-3 py-1.5 rounded-xl backdrop-blur-md border border-indigo-400/40 flex items-center gap-2 shadow-lg"
              >
                <Info className="h-4 w-4" />
                <span>Resumed from {formatTime(restoredTimestamp)}</span>
              </motion.div>
            )}
          </AnimatePresence>

          {/* Subtitle / Caption Overlay */}
          {subtitlesEnabled && currentSubtitle && (
            <div className="absolute bottom-20 left-1/2 -translate-x-1/2 z-20 max-w-xl text-center px-4">
              <span className="bg-black/80 text-white text-sm font-semibold px-3 py-1.5 rounded-xl backdrop-blur-xs leading-relaxed border border-white/10 shadow-lg">
                {currentSubtitle}
              </span>
            </div>
          )}

          {/* Custom Player Overlay & Controls */}
          <AnimatePresence>
            {(showControls || !isPlaying) && (
              <motion.div
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                exit={{ opacity: 0 }}
                className="absolute inset-0 bg-gradient-to-t from-black/90 via-transparent to-black/40 flex flex-col justify-between p-4 z-20 pointer-events-auto"
              >
                {/* Top Title Bar */}
                <div className="flex items-center justify-between">
                  <h3 className="font-bold text-white text-sm truncate max-w-md drop-shadow-sm">{title}</h3>
                  <div className="flex items-center gap-2">
                    <Badge variant="outline" className="bg-white/10 border-white/20 text-white text-[10px] font-bold">
                      {quality}
                    </Badge>
                    {grade && (
                      <Badge variant="outline" className="bg-indigo-500/20 border-indigo-400/30 text-indigo-300 text-[10px] font-bold">
                        Class {grade}
                      </Badge>
                    )}
                  </div>
                </div>

                {/* Big Center Play/Pause Indicator */}
                <div className="self-center">
                  <button
                    onClick={togglePlay}
                    className="h-16 w-16 rounded-full bg-indigo-600/90 hover:bg-indigo-600 text-white flex items-center justify-center shadow-2xl backdrop-blur-xs transition-transform hover:scale-110"
                  >
                    {isPlaying ? <Pause className="h-8 w-8 fill-current" /> : <Play className="h-8 w-8 fill-current ml-1" />}
                  </button>
                </div>

                {/* Bottom Control Controls */}
                <div className="space-y-3">
                  {/* Timeline Bar */}
                  <div className="relative flex items-center group/timeline cursor-pointer">
                    {/* Hover Preview Tooltip */}
                    {hoverTime !== null && (
                      <div
                        style={{ left: `${hoverPosPct}%` }}
                        className="absolute -top-8 -translate-x-1/2 bg-slate-900 text-white text-[10px] font-mono px-2 py-1 rounded-lg border border-slate-700 pointer-events-none shadow-md"
                      >
                        {formatTime(hoverTime)}
                      </div>
                    )}

                    <div
                      className="w-full h-1.5 group-hover/timeline:h-2.5 bg-white/20 rounded-full overflow-hidden relative transition-all"
                      onMouseMove={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const posPct = ((e.clientX - rect.left) / rect.width) * 100;
                        setHoverPosPct(posPct);
                        setHoverTime((posPct / 100) * duration);
                      }}
                      onMouseLeave={() => setHoverTime(null)}
                      onClick={(e) => {
                        const rect = e.currentTarget.getBoundingClientRect();
                        const posPct = (e.clientX - rect.left) / rect.width;
                        seek(posPct * duration);
                      }}
                    >
                      {/* Buffered Bar */}
                      <div style={{ width: `${bufferedPct}%` }} className="absolute top-0 bottom-0 bg-white/40 transition-all" />
                      {/* Played Progress Bar */}
                      <div
                        style={{ width: `${duration ? (currentTime / duration) * 100 : 0}%` }}
                        className="absolute top-0 bottom-0 bg-indigo-500 rounded-full transition-all"
                      />
                    </div>
                  </div>

                  {/* Bottom Toolbar Buttons */}
                  <div className="flex items-center justify-between text-white text-xs">
                    <div className="flex items-center gap-3">
                      <button onClick={togglePlay} className="hover:text-indigo-400 transition-colors">
                        {isPlaying ? <Pause className="h-5 w-5" /> : <Play className="h-5 w-5" />}
                      </button>

                      <button onClick={() => skipSeconds(-10)} className="hover:text-indigo-400 transition-colors" title="-10 Seconds">
                        <RotateCcw className="h-4 w-4" />
                      </button>

                      <button onClick={() => skipSeconds(10)} className="hover:text-indigo-400 transition-colors" title="+10 Seconds">
                        <RotateCw className="h-4 w-4" />
                      </button>

                      {/* Volume Slider */}
                      <div className="flex items-center gap-2 group/vol">
                        <button onClick={toggleMute} className="hover:text-indigo-400 transition-colors">
                          {isMuted || volume === 0 ? <VolumeX className="h-5 w-5 text-rose-400" /> : <Volume2 className="h-5 w-5" />}
                        </button>
                        <div className="w-16 hidden sm:block">
                          <input
                            type="range"
                            min={0}
                            max={1}
                            step={0.05}
                            value={isMuted ? 0 : volume}
                            onChange={(e) => handleVolumeChange([parseFloat(e.target.value)])}
                            className="w-full h-1.5 accent-indigo-500 bg-white/20 rounded-lg cursor-pointer"
                          />
                        </div>
                      </div>

                      {/* Time Indicator */}
                      <span className="font-mono text-[11px] text-slate-300">
                        {formatTime(currentTime)} / {formatTime(duration)}
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      {/* Speed Selector */}
                      <select
                        value={playbackSpeed}
                        onChange={(e) => changeSpeed(parseFloat(e.target.value))}
                        className="bg-black/60 border border-white/20 text-white font-mono text-[11px] rounded-lg px-2 py-0.5 focus:outline-none cursor-pointer"
                      >
                        {[0.5, 0.75, 1, 1.25, 1.5, 2].map((spd) => (
                          <option key={spd} value={spd} className="bg-slate-900 text-white">
                            {spd}x
                          </option>
                        ))}
                      </select>

                      {/* Subtitle Toggle */}
                      <button
                        onClick={() => setSubtitlesEnabled(!subtitlesEnabled)}
                        className={`hover:text-indigo-400 transition-colors ${subtitlesEnabled ? "text-indigo-400" : "text-slate-400"}`}
                        title="Toggle Subtitles (C)"
                      >
                        <Subtitles className="h-5 w-5" />
                      </button>

                      {/* Add Bookmark */}
                      <button
                        onClick={() => setShowAddBookmarkModal(true)}
                        className="hover:text-indigo-400 transition-colors"
                        title="Add Bookmark Note"
                      >
                        <Bookmark className="h-5 w-5" />
                      </button>

                      {/* PiP */}
                      <button onClick={togglePiP} className="hover:text-indigo-400 transition-colors hidden sm:block" title="Picture in Picture (P)">
                        <PictureInPicture2 className="h-5 w-5" />
                      </button>

                      {/* Theatre Mode */}
                      <button onClick={() => setIsTheatreMode(!isTheatreMode)} className="hover:text-indigo-400 transition-colors hidden sm:block" title="Theatre Mode">
                        <Tv className="h-5 w-5" />
                      </button>

                      {/* Fullscreen */}
                      <button onClick={toggleFullscreen} className="hover:text-indigo-400 transition-colors" title="Fullscreen (F)">
                        {isFullscreen ? <Minimize className="h-5 w-5" /> : <Maximize className="h-5 w-5" />}
                      </button>
                    </div>
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </div>

        {/* Add Bookmark Modal */}
        {showAddBookmarkModal && (
          <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 flex items-center gap-3">
            <Bookmark className="h-5 w-5 text-indigo-600 shrink-0" />
            <span className="text-xs font-mono font-bold text-indigo-700 shrink-0">
              Bookmark at {formatTime(currentTime)}:
            </span>
            <input
              type="text"
              value={newNoteInput}
              onChange={(e) => setNewNoteInput(e.target.value)}
              placeholder="Add key note or concept reminder..."
              className="flex-1 bg-white border border-slate-200 text-xs rounded-xl px-3 py-2 text-slate-800"
            />
            <Button onClick={addBookmark} className="h-9 px-4 bg-indigo-600 hover:bg-indigo-700 text-white rounded-xl text-xs font-bold">
              Save Note
            </Button>
          </div>
        )}
      </div>

      {/* Side Panel: Synchronized Transcript & Bookmarks */}
      <div className="w-full lg:w-80 bg-white border border-slate-200 rounded-3xl p-5 shadow-md flex flex-col h-[520px]">
        {/* Tab Header */}
        <div className="flex border-b border-slate-100 pb-3 mb-3 gap-2">
          <button
            onClick={() => setActiveTab("transcript")}
            className={`flex-1 text-xs font-bold py-2 rounded-xl border transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === "transcript"
                ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <FileText className="h-3.5 w-3.5" />
            <span>Transcript</span>
          </button>
          <button
            onClick={() => setActiveTab("bookmarks")}
            className={`flex-1 text-xs font-bold py-2 rounded-xl border transition-colors flex items-center justify-center gap-1.5 ${
              activeTab === "bookmarks"
                ? "bg-indigo-600 text-white border-indigo-600 shadow-xs"
                : "bg-slate-50 text-slate-600 border-slate-200 hover:bg-slate-100"
            }`}
          >
            <Bookmark className="h-3.5 w-3.5" />
            <span>Notes ({bookmarks.length})</span>
          </button>
        </div>

        {/* Tab 1: Synchronized Transcript */}
        {activeTab === "transcript" && (
          <div className="flex-1 flex flex-col overflow-hidden space-y-3">
            <div className="relative">
              <Search className="absolute left-3 top-2.5 h-3.5 w-3.5 text-slate-400" />
              <input
                type="text"
                value={transcriptSearch}
                onChange={(e) => setTranscriptSearch(e.target.value)}
                placeholder="Search transcript text..."
                className="w-full bg-slate-50 border border-slate-200 rounded-xl pl-9 pr-3 py-1.5 text-xs text-slate-800 focus:outline-none"
              />
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {transcripts
                .filter((t) => !transcriptSearch || t.text.toLowerCase().includes(transcriptSearch.toLowerCase()))
                .map((line, idx) => {
                  const isActive = currentTime >= line.startTimeSecs && currentTime <= line.endTimeSecs;
                  return (
                    <button
                      key={idx}
                      onClick={() => seek(line.startTimeSecs)}
                      className={`w-full text-left p-3 rounded-2xl border transition-all ${
                        isActive
                          ? "bg-indigo-50 border-indigo-300 text-indigo-900 font-bold shadow-xs"
                          : "bg-slate-50 border-slate-100 text-slate-700 hover:bg-slate-100 font-medium"
                      }`}
                    >
                      <span className="text-[10px] font-mono text-indigo-600 block mb-1">
                        {formatTime(line.startTimeSecs)}
                      </span>
                      <p className="text-xs leading-relaxed">{line.text}</p>
                    </button>
                  );
                })}
            </div>
          </div>
        )}

        {/* Tab 2: Bookmarks */}
        {activeTab === "bookmarks" && (
          <div className="flex-1 overflow-y-auto space-y-2">
            {bookmarks.length === 0 ? (
              <div className="text-center py-12 text-slate-400 space-y-2">
                <Bookmark className="h-8 w-8 mx-auto opacity-30" />
                <p className="text-xs font-bold">No timestamp notes saved yet.</p>
                <p className="text-[11px]">Click the bookmark icon on the video toolbar to save key notes!</p>
              </div>
            ) : (
              bookmarks.map((bm) => (
                <button
                  key={bm.id}
                  onClick={() => seek(bm.timeSecs)}
                  className="w-full text-left p-3 bg-slate-50 hover:bg-indigo-50 border border-slate-200 rounded-2xl transition-colors"
                >
                  <span className="text-[10px] font-mono font-bold text-indigo-600 bg-indigo-100 px-2 py-0.5 rounded-md">
                    {formatTime(bm.timeSecs)}
                  </span>
                  <p className="text-xs font-bold text-slate-800 mt-1">{bm.noteText}</p>
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}
