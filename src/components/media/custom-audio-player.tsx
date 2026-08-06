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
  Clock,
  ListMusic,
  FileText,
  Search,
  Moon,
  Sparkles,
  Headphones,
} from "lucide-react";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { saveMediaProgress, getMediaProgress } from "@/services/media-progress.service";
import { useAuthStore } from "@/stores/auth-store";

interface AudioChapter {
  title: string;
  startTimeSecs: number;
}

interface CustomAudioPlayerProps {
  src: string;
  title: string;
  resourceId: string;
  grade?: string;
  chapters?: AudioChapter[];
  onFinishLesson?: () => void;
}

export function CustomAudioPlayer({
  src,
  title,
  resourceId,
  grade,
  chapters = [
    { title: "Introduction & Key Concepts", startTimeSecs: 0 },
    { title: "Detailed Mathematical Walkthrough", startTimeSecs: 45 },
    { title: "Summary & Exam Tips", startTimeSecs: 120 },
  ],
  onFinishLesson,
}: CustomAudioPlayerProps) {
  const { user } = useAuthStore();
  const studentUid = user?.uid || "";

  const audioRef = useRef<HTMLAudioElement>(null);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(0);
  const [volume, setVolume] = useState(1);
  const [isMuted, setIsMuted] = useState(false);
  const [playbackSpeed, setPlaybackSpeed] = useState(1);

  // Sleep Timer (Minutes)
  const [sleepTimerMins, setSleepTimerMins] = useState<number | null>(null);
  const sleepTimerTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  // Restored Timestamp Alert
  const [restoredTimestamp, setRestoredTimestamp] = useState<number | null>(null);

  // Load Saved Listening Progress
  useEffect(() => {
    async function loadSavedProgress() {
      if (studentUid && resourceId) {
        const saved = await getMediaProgress(studentUid, resourceId);
        if (saved && saved.lastWatchedSecs > 5 && audioRef.current) {
          audioRef.current.currentTime = saved.lastWatchedSecs;
          setCurrentTime(saved.lastWatchedSecs);
          setRestoredTimestamp(saved.lastWatchedSecs);
          setTimeout(() => setRestoredTimestamp(null), 4000);
        }
      }
    }
    loadSavedProgress();
  }, [studentUid, resourceId]);

  // Save Progress Interval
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

  // Sleep Timer Handler
  useEffect(() => {
    if (sleepTimerMins !== null && isPlaying) {
      if (sleepTimerTimeoutRef.current) clearTimeout(sleepTimerTimeoutRef.current);
      sleepTimerTimeoutRef.current = setTimeout(() => {
        if (audioRef.current) audioRef.current.pause();
        setIsPlaying(false);
        setSleepTimerMins(null);
      }, sleepTimerMins * 60 * 1000);
    } else {
      if (sleepTimerTimeoutRef.current) clearTimeout(sleepTimerTimeoutRef.current);
    }
    return () => {
      if (sleepTimerTimeoutRef.current) clearTimeout(sleepTimerTimeoutRef.current);
    };
  }, [sleepTimerMins, isPlaying]);

  const togglePlay = () => {
    if (!audioRef.current) return;
    if (isPlaying) {
      audioRef.current.pause();
    } else {
      audioRef.current.play();
    }
    setIsPlaying(!isPlaying);
  };

  const seek = (seconds: number) => {
    if (!audioRef.current) return;
    const next = Math.max(0, Math.min(duration, seconds));
    audioRef.current.currentTime = next;
    setCurrentTime(next);
  };

  const handleVolumeChange = (newVal: number[]) => {
    const val = newVal[0];
    setVolume(val);
    if (audioRef.current) {
      audioRef.current.volume = val;
      audioRef.current.muted = val === 0;
    }
    setIsMuted(val === 0);
  };

  const toggleMute = () => {
    if (!audioRef.current) return;
    if (isMuted) {
      audioRef.current.muted = false;
      setIsMuted(false);
    } else {
      audioRef.current.muted = true;
      setIsMuted(true);
    }
  };

  const formatTime = (secs: number) => {
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? "0" : ""}${s}`;
  };

  // Waveform Bar Bars Data (32 bars)
  const waveformBars = Array.from({ length: 32 }, (_, i) => Math.sin(i * 0.4) * 40 + 50);

  return (
    <div className="bg-gradient-to-br from-slate-900 via-indigo-950 to-slate-900 text-white rounded-3xl p-6 shadow-2xl border border-slate-800 space-y-6 max-w-3xl mx-auto">
      <audio
        ref={audioRef}
        src={src}
        onTimeUpdate={() => audioRef.current && setCurrentTime(audioRef.current.currentTime)}
        onLoadedMetadata={() => audioRef.current && setDuration(audioRef.current.duration)}
        onEnded={() => {
          setIsPlaying(false);
          if (onFinishLesson) onFinishLesson();
        }}
      />

      {/* Header Info */}
      <div className="flex items-center justify-between border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <div className="h-12 w-12 rounded-2xl bg-indigo-600 flex items-center justify-center shadow-lg">
            <Headphones className="h-6 w-6 text-white" />
          </div>
          <div>
            <h3 className="font-bold text-base text-white">{title}</h3>
            <p className="text-xs text-slate-400">Interactive Audio Lesson & Podcast</p>
          </div>
        </div>

        {restoredTimestamp !== null && (
          <span className="text-[11px] font-bold text-indigo-400 bg-indigo-500/20 px-3 py-1 rounded-xl border border-indigo-400/30">
            Resumed from {formatTime(restoredTimestamp)}
          </span>
        )}
      </div>

      {/* Interactive Waveform Visualizer */}
      <div className="bg-slate-950/60 rounded-2xl p-4 border border-slate-800/80 space-y-2">
        <div
          className="flex items-center justify-between gap-1 h-16 cursor-pointer px-2"
          onClick={(e) => {
            const rect = e.currentTarget.getBoundingClientRect();
            const posPct = (e.clientX - rect.left) / rect.width;
            seek(posPct * duration);
          }}
        >
          {waveformBars.map((heightPct, idx) => {
            const barProgressPct = (idx / waveformBars.length) * 100;
            const currentProgressPct = duration ? (currentTime / duration) * 100 : 0;
            const isPlayed = barProgressPct <= currentProgressPct;

            return (
              <motion.div
                key={idx}
                animate={isPlaying ? { height: [`${heightPct * 0.5}%`, `${heightPct}%`, `${heightPct * 0.5}%`] } : { height: `${heightPct}%` }}
                transition={{ duration: 0.8, repeat: Infinity, repeatType: "reverse", delay: idx * 0.02 }}
                style={{ height: `${heightPct}%` }}
                className={`w-1.5 rounded-full transition-colors ${
                  isPlayed ? "bg-indigo-500 shadow-xs" : "bg-slate-800"
                }`}
              />
            );
          })}
        </div>

        {/* Time Progress */}
        <div className="flex items-center justify-between text-xs font-mono text-slate-400 px-1 pt-1">
          <span>{formatTime(currentTime)}</span>
          <span>{formatTime(duration)}</span>
        </div>
      </div>

      {/* Main Controls Toolbar */}
      <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
        <div className="flex items-center gap-3">
          <button
            onClick={() => seek(currentTime - 10)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            title="-10 Seconds"
          >
            <RotateCcw className="h-5 w-5" />
          </button>

          <button
            onClick={togglePlay}
            className="h-14 w-14 rounded-2xl bg-indigo-600 hover:bg-indigo-500 text-white flex items-center justify-center shadow-xl transition-transform hover:scale-105"
          >
            {isPlaying ? <Pause className="h-7 w-7 fill-current" /> : <Play className="h-7 w-7 fill-current ml-1" />}
          </button>

          <button
            onClick={() => seek(currentTime + 10)}
            className="p-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
            title="+10 Seconds"
          >
            <RotateCw className="h-5 w-5" />
          </button>
        </div>

        {/* Speed Selector */}
        <div className="flex items-center gap-3">
          <select
            value={playbackSpeed}
            onChange={(e) => {
              const spd = parseFloat(e.target.value);
              setPlaybackSpeed(spd);
              if (audioRef.current) audioRef.current.playbackRate = spd;
            }}
            className="bg-slate-800 border border-slate-700 text-white font-mono text-xs rounded-xl px-3 py-2 focus:outline-none cursor-pointer"
          >
            {[0.5, 0.75, 1, 1.25, 1.5, 2].map((spd) => (
              <option key={spd} value={spd}>
                {spd}x Speed
              </option>
            ))}
          </select>

          {/* Sleep Timer Options */}
          <select
            value={sleepTimerMins || ""}
            onChange={(e) => setSleepTimerMins(e.target.value ? Number(e.target.value) : null)}
            className="bg-slate-800 border border-slate-700 text-white font-mono text-xs rounded-xl px-3 py-2 focus:outline-none cursor-pointer"
          >
            <option value="">Off (Sleep Timer)</option>
            <option value="10">10 Minutes</option>
            <option value="20">20 Minutes</option>
            <option value="30">30 Minutes</option>
          </select>
        </div>

        {/* Volume Controls */}
        <div className="flex items-center gap-2">
          <button onClick={toggleMute} className="p-2 text-slate-400 hover:text-white">
            {isMuted || volume === 0 ? <VolumeX className="h-5 w-5 text-rose-400" /> : <Volume2 className="h-5 w-5" />}
          </button>
          <div className="w-20 hidden sm:block">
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
      </div>

      {/* Audio Chapters */}
      {chapters.length > 0 && (
        <div className="border-t border-slate-800 pt-4 space-y-2">
          <h4 className="text-xs font-bold text-slate-400 uppercase tracking-wider flex items-center gap-2">
            <ListMusic className="h-4 w-4 text-indigo-400" />
            <span>Audio Chapters</span>
          </h4>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            {chapters.map((ch, idx) => (
              <button
                key={idx}
                onClick={() => seek(ch.startTimeSecs)}
                className="text-left p-3 rounded-2xl bg-slate-800/60 hover:bg-indigo-900/40 border border-slate-800 hover:border-indigo-500/50 transition-colors"
              >
                <span className="text-[10px] font-mono text-indigo-400 block">{formatTime(ch.startTimeSecs)}</span>
                <span className="text-xs font-bold text-slate-200 block truncate">{ch.title}</span>
              </button>
            ))}
          </div>
        </div>
      )}
    </div>
  );
}
