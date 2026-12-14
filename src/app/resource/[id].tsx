import React, { useEffect, useState, useRef } from "react";
import {
  StyleSheet,
  View,
  Text,
  TouchableOpacity,
  ActivityIndicator,
  Image,
  Platform,
  ScrollView,
  Dimensions,
  Modal,
} from "react-native";
import { useLocalSearchParams, useRouter } from "expo-router";
import { useAuthStore } from "../../stores/auth-store";
import { ZEEPREP_THEME } from "../../constants/theme";
import {
  ArrowLeft,
  FileText,
  Video as VideoIcon,
  Music,
  Image as ImageIcon,
  Link as LinkIcon,
  AlertTriangle,
  Play,
  Pause,
  RotateCcw,
  RotateCw,
  Volume2,
  VolumeX,
  Headphones,
  FileCode,
  Maximize2,
  Minimize2,
  MoreVertical,
  Settings,
  Check,
  X,
} from "lucide-react-native";
import {
  resolveResourceUrl,
  getResourcesForUser,
  getOpenedResource,
  NormalizedResource,
  getOfflineIndex,
  canSaveOffline,
  saveForOffline,
  removeOffline,
  OfflineEntry,
  getResourceProgress,
  saveResourceProgress,
  logStudyTime,
} from "../../services/resource.service";
import * as IntentLauncher from "expo-intent-launcher";
import { showZeeAlert } from "../../stores/alert-store";
import { useVideoPlayer, VideoView } from "expo-video";
import { useAudioPlayer } from "expo-audio";
import { WebView } from "react-native-webview";
import { useEvent } from "expo";
import { C } from "../../constants/tokens";

const { width: SCREEN_WIDTH } = Dimensions.get("window");

export function validateResourceForPlayback(url?: string | null): { valid: boolean; reason?: string } {
  if (!url || typeof url !== "string" || url.trim().length === 0) {
    return { valid: false, reason: "Media URL is missing or empty." };
  }
  const cleanUrl = url.trim();
  if (
    !cleanUrl.startsWith("http://") &&
    !cleanUrl.startsWith("https://") &&
    !cleanUrl.startsWith("file://") &&
    !cleanUrl.startsWith("content://")
  ) {
    return { valid: false, reason: "Unsupported media URL format." };
  }
  return { valid: true };
}

function formatMediaTime(seconds: number): string {
  if (!seconds || isNaN(seconds) || seconds < 0) return "0:00";
  const mins = Math.floor(seconds / 60);
  const secs = Math.floor(seconds % 60);
  return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
}

/**
 * SAFE NATIVE VIDEO PLAYER INNER COMPONENT
 */
type VideoProps = {
  videoUrl: string;
  title: string;
  subject: string;
  /** Resume from this many seconds. */
  startAt?: number;
  /** Called about every 0.5 s while the video is loaded. */
  onTime?: (seconds: number, duration: number) => void;
};

function ZeePrepVideoPlayerInner({ videoUrl, title, subject, startAt = 0, onTime }: VideoProps) {
  const [speed, setSpeed] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [showMenu, setShowMenu] = useState<boolean>(false);
  const [currentTime, setCurrentTime] = useState<number>(0);
  const [duration, setDuration] = useState<number>(0);
  const [selectedQuality, setSelectedQuality] = useState<string>("Auto");
  const [isFullScreen, setIsFullScreen] = useState<boolean>(false);

  const player = useVideoPlayer(videoUrl, (p) => {
    try {
      if (p) {
        p.loop = false;
        p.play();
      }
    } catch (e) {
      console.warn("Video player init notice:", e);
    }
  });

  // Reactive native play/pause state from expo-video
  const { isPlaying } = useEvent(player, "playingChange", { isPlaying: Boolean(player?.playing) });

  const resumed = useRef(false);
  const onTimeRef = useRef(onTime);
  onTimeRef.current = onTime;

  // Update current time and duration; resume once the length is known.
  useEffect(() => {
    const interval = setInterval(() => {
      if (player) {
        try {
          const dur = player.duration || 0;
          if (!resumed.current && dur > 0) {
            resumed.current = true;
            if (startAt > 5 && startAt < dur - 5) player.currentTime = startAt;
          }
          setCurrentTime(player.currentTime || 0);
          setDuration(dur);
          if (dur > 0) onTimeRef.current?.(player.currentTime || 0, dur);
        } catch (e) {
          // Ignored
        }
      }
    }, 500);
    return () => clearInterval(interval);
  }, [player, startAt]);

  const togglePlay = () => {
    try {
      if (player?.playing) {
        player.pause();
      } else {
        player?.play();
      }
    } catch (e) {
      console.warn("Toggle play notice:", e);
    }
  };

  const seekRelative = (seconds: number) => {
    try {
      const dur = player?.duration || duration || 0;
      const cur = player?.currentTime || currentTime || 0;
      const nextTime = Math.max(0, Math.min(dur, cur + seconds));
      if (player) player.currentTime = nextTime;
      setCurrentTime(nextTime);
    } catch (e) {
      console.warn("Seek notice:", e);
    }
  };

  const handleSeekTouch = (evt: any) => {
    try {
      const touchX = evt.nativeEvent.locationX;
      const barWidth = SCREEN_WIDTH - 32;
      const totalDur = duration || player?.duration || 0;
      if (barWidth > 0 && totalDur > 0) {
        const targetTime = Math.max(0, Math.min(1, touchX / barWidth)) * totalDur;
        if (player) player.currentTime = targetTime;
        setCurrentTime(targetTime);
      }
    } catch (e) {
      console.warn("Touch seek notice:", e);
    }
  };

  const changeSpeed = (newSpeed: number) => {
    try {
      setSpeed(newSpeed);
      if (player) player.playbackRate = newSpeed;
      setShowMenu(false);
    } catch (e) {
      console.warn("Speed change notice:", e);
    }
  };

  const toggleMute = () => {
    try {
      const nextMute = !isMuted;
      setIsMuted(nextMute);
      if (player) player.muted = nextMute;
    } catch (e) {
      console.warn("Mute toggle notice:", e);
    }
  };

  const toggleFullscreen = () => {
    setIsFullScreen(!isFullScreen);
  };

  const progressPct = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const isHlsStream = videoUrl.includes(".m3u8") || videoUrl.includes("manifest");
  const qualityOptions = isHlsStream
    ? ["Auto (Adaptive)", "1080p HD", "720p HD", "480p", "360p", "240p", "144p"]
    : ["Auto (Optimal Quality)", "Original Source (1080p HD)"];

  const renderPlayerContent = (inModal = false) => (
    <View style={inModal ? styles.fullScreenModalWrapper : styles.mobileVideoWrapper}>
      {/* Top Media Info Header */}
      {!inModal && (
        <View style={styles.webMediaHeader}>
          <View style={styles.webMediaBadgeBox}>
            <VideoIcon size={16} color={C.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.webMediaTitle} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.webMediaSub}>{subject} • Interactive Video Lesson</Text>
          </View>

          {/* 3-Dot Mobile Menu Button */}
          <TouchableOpacity
            style={styles.circleIconBtn}
            onPress={() => setShowMenu(true)}
            accessibilityLabel="Video Options"
          >
            <MoreVertical size={20} color={C.slate200} />
          </TouchableOpacity>
        </View>
      )}

      {/* Video Surface - Native Controls STRICTLY Disabled (nativeControls={false}) */}
      <View style={inModal ? styles.fullScreenVideoContainer : styles.videoPlayerContainer}>
        <VideoView
          style={styles.nativeVideoViewFull}
          player={player}
          contentFit="contain"
          nativeControls={false}
          showsTimecodes={false}
        />
      </View>

      {/* Interactive Mobile Touch Seek Bar */}
      <View style={styles.seekBarContainer}>
        <TouchableOpacity
          activeOpacity={1}
          onPress={handleSeekTouch}
          style={styles.seekBarTrack}
        >
          <View style={[styles.seekBarFill, { width: `${progressPct}%` }]} />
          <View style={[styles.seekBarThumb, { left: `${progressPct}%` }]} />
        </TouchableOpacity>

        <View style={styles.timecodeRow}>
          <Text style={styles.timecodeText}>{formatMediaTime(currentTime)}</Text>
          <Text style={styles.timecodeText}>{formatMediaTime(duration)}</Text>
        </View>
      </View>

      {/* YouTube-Style ZeePrep Controls Bar */}
      <View style={styles.mobileControlsBar}>
        <View style={styles.transportRow}>
          {/* -10s Rewind */}
          <TouchableOpacity style={styles.circleIconBtn} onPress={() => seekRelative(-10)}>
            <RotateCcw size={18} color={C.slate300} />
          </TouchableOpacity>

          {/* Main Reactive Play/Pause Button */}
          <TouchableOpacity style={styles.mainPlayBtn} onPress={togglePlay}>
            {isPlaying ? (
              <Pause size={24} color={C.white} />
            ) : (
              <Play size={24} color={C.white} style={{ marginLeft: 3 }} />
            )}
          </TouchableOpacity>

          {/* +10s Forward */}
          <TouchableOpacity style={styles.circleIconBtn} onPress={() => seekRelative(10)}>
            <RotateCw size={18} color={C.slate300} />
          </TouchableOpacity>
        </View>

        {/* Mute, Settings & Fullscreen Buttons */}
        <View style={{ flexDirection: "row", alignItems: "center", gap: 10 }}>
          <TouchableOpacity style={styles.circleIconBtn} onPress={toggleMute}>
            {isMuted ? <VolumeX size={18} color={C.red500} /> : <Volume2 size={18} color={C.slate300} />}
          </TouchableOpacity>

          <TouchableOpacity style={styles.circleIconBtn} onPress={() => setShowMenu(true)}>
            <Settings size={18} color={C.slate300} />
          </TouchableOpacity>

          <TouchableOpacity style={styles.circleIconBtn} onPress={toggleFullscreen}>
            {isFullScreen ? (
              <Minimize2 size={18} color={C.slate300} />
            ) : (
              <Maximize2 size={18} color={C.slate300} />
            )}
          </TouchableOpacity>
        </View>
      </View>

      {/* Playback Settings Modal */}
      <Modal
        visible={showMenu}
        transparent
        animationType="slide"
        onRequestClose={() => setShowMenu(false)}
      >
        <TouchableOpacity
          style={styles.sheetOverlay}
          activeOpacity={1}
          onPress={() => setShowMenu(false)}
        >
          <View style={styles.sheetContent}>
            <Text style={styles.sheetTitle}>Playback Settings</Text>

            {/* Speed Options */}
            <Text style={styles.speedLabel}>Playback Speed</Text>
            <View style={styles.speedRow}>
              {[0.5, 0.75, 1, 1.25, 1.5, 2].map((s) => (
                <TouchableOpacity
                  key={`speed-${s}`}
                  style={[styles.speedChip, speed === s && styles.speedChipActive]}
                  onPress={() => changeSpeed(s)}
                >
                  <Text style={[styles.speedChipText, speed === s && styles.speedChipTextActive]}>
                    {s}x
                  </Text>
                </TouchableOpacity>
              ))}
            </View>

            {/* Quality Options */}
            <Text style={[styles.speedLabel, { marginTop: 16 }]}>Resolution / Quality</Text>
            <View style={{ gap: 4 }}>
              {qualityOptions.map((q) => (
                <TouchableOpacity
                  key={`qual-${q}`}
                  style={styles.speedOptionRow}
                  onPress={() => { setSelectedQuality(q); setShowMenu(false); }}
                >
                  <Text style={[styles.speedOptionText, selectedQuality === q && styles.speedOptionTextActive]}>
                    {q}
                  </Text>
                  {selectedQuality === q && <Check size={16} color="#3B82F6" />}
                </TouchableOpacity>
              ))}
            </View>
          </View>
        </TouchableOpacity>
      </Modal>
    </View>
  );

  if (isFullScreen) {
    return (
      <Modal visible={true} transparent={false} animationType="fade" onRequestClose={toggleFullscreen}>
        {renderPlayerContent(true)}
      </Modal>
    );
  }

  return renderPlayerContent(false);
}

function ZeePrepCustomVideoPlayer(props: VideoProps) {
  const { videoUrl } = props;
  const check = validateResourceForPlayback(videoUrl);
  if (!check.valid) {
    return (
      <View style={styles.errorCard}>
        <AlertTriangle size={36} color={C.red500} />
        <Text style={styles.errorTitle}>Unable to Play Video</Text>
        <Text style={styles.errorSub}>{check.reason || "Invalid video URL format."}</Text>
      </View>
    );
  }
  return <ZeePrepVideoPlayerInner {...props} />;
}

/**
 * SAFE NATIVE AUDIO PLAYER INNER COMPONENT
 */
function ZeePrepAudioPlayerInner({
  audioUrl,
  title,
  subject,
}: {
  audioUrl: string;
  title: string;
  subject: string;
}) {
  const player = useAudioPlayer(audioUrl);
  const [speed, setSpeed] = useState<number>(1);
  const [isMuted, setIsMuted] = useState<boolean>(false);
  const [animTick, setAnimTick] = useState<number>(0);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);

  useEffect(() => {
    const timer = setInterval(() => {
      if (player) {
        try {
          setIsPlaying(Boolean(player.playing));
        } catch (e) {
          // Ignored
        }
      }
    }, 300);
    return () => clearInterval(timer);
  }, [player]);

  // 32-Bar Waveform Visualizer (Animates ONLY when playing)
  const waveformHeights = Array.from({ length: 32 }, (_, i) => {
    const base = Math.sin(i * 0.45) * 40 + 50;
    if (isPlaying) {
      const pulse = Math.sin((i + animTick) * 0.6) * 20;
      return Math.max(15, Math.min(95, base + pulse));
    }
    return base;
  });

  useEffect(() => {
    let timer: any = null;
    if (isPlaying) {
      timer = setInterval(() => {
        setAnimTick((prev) => (prev + 1) % 100);
      }, 120);
    }
    return () => {
      if (timer) clearInterval(timer);
    };
  }, [isPlaying]);

  const togglePlay = () => {
    try {
      if (player?.playing) {
        player.pause();
        setIsPlaying(false);
      } else {
        player?.play();
        setIsPlaying(true);
      }
    } catch (e) {
      console.warn("Audio toggle play notice:", e);
    }
  };

  const seekRelative = (seconds: number) => {
    try {
      const dur = player?.duration || 0;
      const cur = player?.currentTime || 0;
      const nextTime = Math.max(0, Math.min(dur, cur + seconds));
      player?.seekTo(nextTime);
    } catch (e) {
      console.warn("Audio seek notice:", e);
    }
  };

  const changeSpeed = (newSpeed: number) => {
    try {
      setSpeed(newSpeed);
      player?.setPlaybackRate(newSpeed);
    } catch (e) {
      console.warn("Audio speed notice:", e);
    }
  };

  const toggleMute = () => {
    try {
      const nextMute = !isMuted;
      setIsMuted(nextMute);
      if (player) player.muted = nextMute;
    } catch (e) {
      console.warn("Audio mute notice:", e);
    }
  };

  const currentTime = player?.currentTime || 0;
  const duration = player?.duration || 0;
  const currentProgressPct = duration > 0 ? (currentTime / duration) * 100 : 0;

  const handleWaveformPress = (barIndex: number) => {
    try {
      if (!duration) return;
      const seekPct = barIndex / 32;
      player?.seekTo(seekPct * duration);
    } catch (e) {
      console.warn("Audio waveform press notice:", e);
    }
  };

  return (
    <View style={styles.webAudioContainer}>
      <View style={styles.webAudioCard}>
        {/* Header Info Bar */}
        <View style={styles.webAudioHeader}>
          <View style={styles.audioIconBadge}>
            <Headphones size={22} color={C.white} />
          </View>
          <View style={{ flex: 1 }}>
            <Text style={styles.audioTitleText} numberOfLines={1}>
              {title}
            </Text>
            <Text style={styles.audioSubText}>{subject} • Interactive Audio Lesson & Podcast</Text>
          </View>
        </View>

        {/* 32-Bar Interactive Waveform Visualizer */}
        <View style={styles.waveformContainer}>
          <View style={styles.waveformBarsRow}>
            {waveformHeights.map((heightPct, idx) => {
              const barProgressPct = (idx / 32) * 100;
              const isPlayed = barProgressPct <= currentProgressPct;

              return (
                <TouchableOpacity
                  key={`wave-${idx}`}
                  style={[
                    styles.waveformBar,
                    { height: `${heightPct}%` },
                    isPlayed ? styles.waveformBarActive : styles.waveformBarInactive,
                  ]}
                  onPress={() => handleWaveformPress(idx)}
                  activeOpacity={0.8}
                />
              );
            })}
          </View>

          {/* Time Progress Display */}
          <View style={styles.timeDisplayRow}>
            <Text style={styles.monoTimeText}>{formatMediaTime(currentTime)}</Text>
            <Text style={styles.monoTimeText}>{formatMediaTime(duration)}</Text>
          </View>
        </View>

        {/* Main Playback Controls Toolbar */}
        <View style={styles.audioControlsRow}>
          {/* Transport Buttons */}
          <View style={styles.transportRow}>
            <TouchableOpacity style={styles.circleIconBtn} onPress={() => seekRelative(-10)}>
              <RotateCcw size={18} color={C.slate300} />
            </TouchableOpacity>

            <TouchableOpacity style={styles.mainPlayBtn} onPress={togglePlay}>
              {isPlaying ? (
                <Pause size={24} color={C.white} />
              ) : (
                <Play size={24} color={C.white} style={{ marginLeft: 3 }} />
              )}
            </TouchableOpacity>

            <TouchableOpacity style={styles.circleIconBtn} onPress={() => seekRelative(10)}>
              <RotateCw size={18} color={C.slate300} />
            </TouchableOpacity>
          </View>

          {/* Speed Selector Chips */}
          <View style={styles.speedChipGroup}>
            {[0.75, 1, 1.25, 1.5, 2].map((spd) => (
              <TouchableOpacity
                key={`aud-speed-${spd}`}
                style={[styles.speedChip, speed === spd && styles.speedChipActive]}
                onPress={() => changeSpeed(spd)}
              >
                <Text style={[styles.speedChipText, speed === spd && styles.speedChipTextActive]}>
                  {spd}x
                </Text>
              </TouchableOpacity>
            ))}
          </View>

          {/* Mute Toggle */}
          <TouchableOpacity style={styles.circleIconBtn} onPress={toggleMute}>
            {isMuted ? <VolumeX size={18} color={C.red500} /> : <Volume2 size={18} color={C.slate300} />}
          </TouchableOpacity>
        </View>
      </View>
    </View>
  );
}

function ZeePrepCustomAudioPlayer({
  audioUrl,
  title,
  subject,
}: {
  audioUrl: string;
  title: string;
  subject: string;
}) {
  const check = validateResourceForPlayback(audioUrl);
  if (!check.valid) {
    return (
      <View style={styles.errorCard}>
        <AlertTriangle size={36} color={C.red500} />
        <Text style={styles.errorTitle}>Unable to Play Audio</Text>
        <Text style={styles.errorSub}>{check.reason || "Invalid audio URL format."}</Text>
      </View>
    );
  }
  return <ZeePrepAudioPlayerInner audioUrl={audioUrl} title={title} subject={subject} />;
}

export default function ResourceViewerScreen() {
  const router = useRouter();
  const { id } = useLocalSearchParams<{ id: string }>();

  const user = useAuthStore((state) => state.user);

  const [loading, setLoading] = useState(true);
  const [resource, setResource] = useState<NormalizedResource | null>(null);
  const [resolvedUrl, setResolvedUrl] = useState<string>("");
  const [permissionDenied, setPermissionDenied] = useState<string | null>(null);
  const [offline, setOffline] = useState<OfflineEntry | null>(null);
  const [saving, setSaving] = useState<number | null>(null); // download progress 0..1
  const [done, setDone] = useState(false);
  const isStudent = user?.role === "student";
  const lastSavedPos = useRef(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [modalFullScreen, setModalFullScreen] = useState(false);

  // Text file state
  const [textContent, setTextContent] = useState<string | null>(null);
  const [textLoading, setTextLoading] = useState(false);
  const [imageError, setImageError] = useState(false);

  const loadResource = async () => {
    setLoading(true);
    setPermissionDenied(null);
    setErrorMsg(null);
    setTextContent(null);
    setImageError(false);

    try {
      const uid = user?.uid || "";
      const saved = uid ? getOfflineIndex(uid)[id] || null : null;
      setOffline(saved);
      // Lists hand over the item they opened; otherwise ask the server (it checks visibility).
      let normalized: NormalizedResource | null = getOpenedResource(id) || null;
      if (!normalized) normalized = (await getResourcesForUser(user)).find((r) => r.id === id) || null;
      if (!normalized && saved) normalized = saved.resource;

      if (!normalized) {
        setPermissionDenied("This material is not available to you, or it has been removed.");
        return;
      }

      if (!normalized.isValidUrl && !saved) {
        setErrorMsg(normalized.errorMessage || "Invalid resource URL format.");
        return;
      }

      // A saved copy plays without internet (video, audio, image, text).
      const finalUrl = saved && ["video", "audio", "image", "text"].includes(normalized.format)
        ? saved.fileUri
        : resolveResourceUrl(normalized);
      if (!finalUrl) {
        setErrorMsg("This material has no file or link.");
        return;
      }

      setResource(normalized);
      setResolvedUrl(finalUrl);
      if (uid) {
        saveResourceProgress(uid, id, { viewedAt: new Date().toISOString() });
        setDone(!!getResourceProgress(uid)[id]?.done);
      }

      if (normalized.format === "text") {
        fetchTextFile(finalUrl);
      }
    } catch (err) {
      console.error("Error loading resource viewer:", err);
      setErrorMsg("Unable to load this resource due to a network or permission issue.");
    } finally {
      setLoading(false);
    }
  };

  const fetchTextFile = async (url: string) => {
    setTextLoading(true);
    try {
      const response = await fetch(url);
      if (response.ok) {
        const txt = await response.text();
        setTextContent(txt);
      } else {
        setTextContent(`[Unable to display text file content. HTTP Status: ${response.status}]`);
      }
    } catch (err) {
      console.error("Error fetching text file content:", err);
      setTextContent("[Error reading text content from Firebase Storage.]");
    } finally {
      setTextLoading(false);
    }
  };

  useEffect(() => {
    loadResource();
  }, [id, user?.uid]);

  // Study time, same record as the website (study_time_logs). Capped at 2 h per visit.
  useEffect(() => {
    if (!resource || !isStudent) return;
    const started = Date.now();
    return () => {
      logStudyTime(user, resource, Math.min((Date.now() - started) / 1000, 2 * 60 * 60));
    };
  }, [resource?.id]);

  const toggleDone = () => {
    if (!user) return;
    saveResourceProgress(user.uid, id, { done: !done });
    setDone(!done);
  };

  const onVideoTime = (t: number, dur: number) => {
    if (!user) return;
    if (Math.abs(t - lastSavedPos.current) >= 5) {
      lastSavedPos.current = t;
      saveResourceProgress(user.uid, id, { position: t });
    }
    if (!done && t / dur >= 0.9) {
      saveResourceProgress(user.uid, id, { done: true });
      setDone(true);
    }
  };

  const handleSaveOffline = async () => {
    if (!user || !resource) return;
    if (offline) {
      removeOffline(user.uid, resource.id);
      setOffline(null);
      return;
    }
    setSaving(0);
    try {
      setOffline(await saveForOffline(user.uid, resource, setSaving));
    } catch (e: any) {
      showZeeAlert("Couldn't save", e?.message || "Check your internet connection and try again.", [{ text: "OK" }], "error");
    } finally {
      setSaving(null);
    }
  };

  // PDFs and Office files saved on the phone open in the phone's own viewer app.
  const openSavedFile = async () => {
    if (!offline || !resource) return;
    try {
      await IntentLauncher.startActivityAsync("android.intent.action.VIEW", {
        data: offline.contentUri,
        flags: 1, // FLAG_GRANT_READ_URI_PERMISSION
        type: resource.mimeType || (resource.format === "pdf" ? "application/pdf" : undefined),
      });
    } catch {
      showZeeAlert("No app to open this file", "Install a PDF or document viewer, then try again.", [{ text: "OK" }], "warning");
    }
  };

  const renderContent = () => {
    if (!resource || !resolvedUrl) return null;

    // 1. TEXT FILES (.txt, .log, .md) — In-app view only
    if (resource.format === "text") {
      return (
        <View style={styles.textContainer}>
          <View style={styles.textHeaderBar}>
            <FileCode size={16} color={ZEEPREP_THEME.colors.primary} />
            <Text style={styles.textHeaderTitle}>Text Document Viewer</Text>
          </View>
          {textLoading ? (
            <View style={styles.centerLoader}>
              <ActivityIndicator size="large" color={ZEEPREP_THEME.colors.primary} />
              <Text style={styles.loaderText}>Fetching text document content...</Text>
            </View>
          ) : (
            <ScrollView style={styles.textScrollView} contentContainerStyle={{ padding: 16 }}>
              <Text style={styles.textContent}>{textContent || "Empty text file."}</Text>
            </ScrollView>
          )}
        </View>
      );
    }

    // Saved documents: open in the phone's viewer (works without internet).
    if (offline && Platform.OS === "android" && ["pdf", "word", "excel"].includes(resource.format)) {
      return (
        <View style={styles.errorCard}>
          <FileText size={44} color={ZEEPREP_THEME.colors.primary} />
          <Text style={styles.errorTitle}>Saved on this phone</Text>
          <Text style={styles.errorSub}>Opens in your phone's document viewer, no internet needed.</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={openSavedFile} accessibilityRole="button">
            <Text style={styles.retryBtnText}>Open file</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // 2. PDF DOCUMENTS — Rendered INSIDE App via Google Docs Engine (ZERO downloads)
    if (resource.format === "pdf" || resolvedUrl.toLowerCase().endsWith(".pdf")) {
      const pdfEmbedUrl = `https://docs.google.com/gview?embedded=true&url=${encodeURIComponent(resolvedUrl)}`;

      // JS to hide Google Docs toolbar (open-in-new-window / download buttons)
      const hideToolbarJS = `
        (function() {
          var style = document.createElement('style');
          style.textContent = '#toolbar, .ndfHFb-c4YZDc-Wrber, .ndfHFb-c4YZDc-to915-LgbsSe, [role="toolbar"], .goog-toolbar, .goog-toolbar-horizontal, div[style*="z-index: 2"] > div:first-child { display: none !important; visibility: hidden !important; height: 0 !important; overflow: hidden !important; } .ndfHFb-c4YZDc-cYAaBd-V1ur5d { top: 0 !important; }';
          document.head.appendChild(style);
          var observer = new MutationObserver(function() {
            var els = document.querySelectorAll('#toolbar, .ndfHFb-c4YZDc-Wrber, [role="toolbar"], .goog-toolbar');
            els.forEach(function(el) { el.style.display = 'none'; el.style.visibility = 'hidden'; });
          });
          observer.observe(document.body, { childList: true, subtree: true });
        })();
        true;
      `;

      if (Platform.OS === "web") {
        return (
          <iframe
            src={pdfEmbedUrl}
            style={{ width: "100%", height: "100%", border: "none", backgroundColor: C.canvas }}
            allowFullScreen={false}
          />
        );
      }
      return (
        <WebView
          source={{ uri: pdfEmbedUrl }}
          style={styles.webView}
          startInLoadingState
          originWhitelist={["*"]}
          javaScriptEnabled
          domStorageEnabled
          injectedJavaScript={hideToolbarJS}
          onNavigationStateChange={(navState) => {
            // Block any navigation away from the viewer (prevents opening in browser)
            if (navState.url && !navState.url.includes('docs.google.com') && !navState.url.includes('drive.google.com') && !navState.url.startsWith('about:')) {
              return false;
            }
          }}
          setSupportMultipleWindows={false}
          renderLoading={() => (
            <View style={styles.centerLoader}>
              <ActivityIndicator size="large" color={ZEEPREP_THEME.colors.primary} />
              <Text style={styles.loaderText}>Loading PDF Document In-App...</Text>
            </View>
          )}
        />
      );
    }

    // 3. IMAGES — In-app view only
    if (resource.format === "image") {
      if (imageError) {
        return (
          <View style={styles.errorCard}>
            <ImageIcon size={48} color={C.inkMuted} />
            <Text style={styles.errorTitle}>Image Load Error</Text>
            <Text style={styles.errorSub}>The image could not be rendered from Firebase Storage.</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => setImageError(false)}>
              <Text style={styles.retryBtnText}>Retry Loading</Text>
            </TouchableOpacity>
          </View>
        );
      }

      return (
        <View style={styles.imageContainer}>
          <Image
            source={{ uri: resolvedUrl }}
            style={styles.imageViewer}
            resizeMode="contain"
            onError={() => setImageError(true)}
          />
        </View>
      );
    }

    // 4. VIDEO & YOUTUBE — Mobile Redesign with Error 153 Fix
    if (resource.format === "video") {
      const isYouTube = resolvedUrl.includes("youtube.com") || resolvedUrl.includes("youtu.be");

      if (isYouTube) {
        let videoId = "";
        if (resolvedUrl.includes("youtu.be/")) {
          videoId = resolvedUrl.split("youtu.be/")[1]?.split("?")[0] || "";
        } else if (resolvedUrl.includes("v=")) {
          videoId = resolvedUrl.split("v=")[1]?.split("&")[0] || "";
        } else if (resolvedUrl.includes("embed/")) {
          videoId = resolvedUrl.split("embed/")[1]?.split("?")[0] || "";
        }

        // HTML5 YouTube IFrame wrapper — uses youtube-nocookie.com to avoid Error 152/153
        const youtubeHtml = `
          <!DOCTYPE html>
          <html>
            <head>
              <meta name="viewport" content="width=device-width, initial-scale=1.0, maximum-scale=1.0, user-scalable=no">
              <style>
                * { margin: 0; padding: 0; box-sizing: border-box; }
                body, html { width: 100%; height: 100%; background: #000; overflow: hidden; }
                iframe { position: absolute; top: 0; left: 0; width: 100%; height: 100%; border: none; }
              </style>
            </head>
            <body>
              <iframe
                id="yt-player"
                src="https://www.youtube-nocookie.com/embed/${videoId}?playsinline=1&autoplay=0&rel=0&modestbranding=1&fs=1&controls=1&enablejsapi=1"
                allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen"
                allowfullscreen
              ></iframe>
              <script>
                function notifyFullscreenChange() {
                  var isFS = !!(document.fullscreenElement || document.webkitFullscreenElement || document.mozFullScreenElement || document.msFullscreenElement);
                  if (window.ReactNativeWebView) {
                    window.ReactNativeWebView.postMessage(JSON.stringify({ type: 'fullscreen', isFullscreen: isFS }));
                  }
                }
                document.addEventListener('fullscreenchange', notifyFullscreenChange);
                document.addEventListener('webkitfullscreenchange', notifyFullscreenChange);
                document.addEventListener('mozfullscreenchange', notifyFullscreenChange);
                document.addEventListener('MSFullscreenChange', notifyFullscreenChange);
              </script>
            </body>
          </html>
        `;

        if (Platform.OS === "web") {
          return (
            <iframe
              src={`https://www.youtube-nocookie.com/embed/${videoId}?rel=0&modestbranding=1&controls=1&playsinline=1`}
              style={{ width: "100%", height: "100%", border: "none", backgroundColor: C.black }}
              allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture"
              allowFullScreen
            />
          );
        }

        const renderYtContent = (inModal = false) => (
          <View style={{ flex: 1, backgroundColor: C.black }}>
            <View style={styles.youtubeTopBar}>
              <Text style={styles.youtubeTitleText} numberOfLines={1}>{resource.title}</Text>
              <TouchableOpacity style={styles.ytFullscreenBtn} onPress={() => setModalFullScreen(!modalFullScreen)}>
                <Maximize2 size={16} color={C.white} />
                <Text style={styles.ytFullscreenText}>{inModal || modalFullScreen ? "Exit Landscape" : "Fullscreen"}</Text>
              </TouchableOpacity>
            </View>
            <WebView
              source={{ html: youtubeHtml, baseUrl: "https://www.youtube-nocookie.com" }}
              style={{ flex: 1, backgroundColor: C.black }}
              originWhitelist={["*"]}
              javaScriptEnabled
              domStorageEnabled
              allowsInlineMediaPlayback
              allowsFullscreenVideo={true}
              mediaPlaybackRequiresUserAction={false}
              setSupportMultipleWindows={false}
              onMessage={(event) => {
                try {
                  const data = JSON.parse(event.nativeEvent.data);
                  if (data && data.type === "fullscreen") {
                    setModalFullScreen(data.isFullscreen);
                  }
                } catch (e) {}
              }}
              startInLoadingState
              renderLoading={() => (
                <View style={styles.centerLoader}>
                  <ActivityIndicator size="large" color={ZEEPREP_THEME.colors.primary} />
                  <Text style={styles.loaderText}>Loading YouTube Video...</Text>
                </View>
              )}
            />
          </View>
        );

        if (modalFullScreen) {
          return (
            <Modal visible={true} transparent={false} animationType="fade" onRequestClose={() => setModalFullScreen(false)}>
              {renderYtContent(true)}
            </Modal>
          );
        }

        return renderYtContent(false);
      }

      return (
        <ZeePrepCustomVideoPlayer
          videoUrl={resolvedUrl}
          title={resource.title}
          subject={resource.subject}
          startAt={user ? getResourceProgress(user.uid)[resource.id]?.position || 0 : 0}
          onTime={onVideoTime}
        />
      );
    }

    // 5. AUDIO — ZeePrep Web App Custom Audio Player
    if (resource.format === "audio") {
      return (
        <ZeePrepCustomAudioPlayer
          audioUrl={resolvedUrl}
          title={resource.title}
          subject={resource.subject}
        />
      );
    }

    // 6. WORD & EXCEL DOCUMENTS (DOC, DOCX, XLS, XLSX, PPT, PPTX) — In-app Google Engine Viewer
    if (
      resource.format === "word" ||
      resource.format === "excel" ||
      resolvedUrl.match(/\.(doc|docx|ppt|pptx|xls|xlsx|csv)($|\?)/i)
    ) {
      const googleViewerUrl = `https://docs.google.com/viewer?url=${encodeURIComponent(resolvedUrl)}&embedded=true`;

      // JS to hide Google Docs toolbar (open-in-new-window / download buttons)
      const hideDocToolbarJS = `
        (function() {
          var style = document.createElement('style');
          style.textContent = '#toolbar, .ndfHFb-c4YZDc-Wrber, .ndfHFb-c4YZDc-to915-LgbsSe, [role="toolbar"], .goog-toolbar, .goog-toolbar-horizontal, div[style*="z-index: 2"] > div:first-child { display: none !important; visibility: hidden !important; height: 0 !important; overflow: hidden !important; } .ndfHFb-c4YZDc-cYAaBd-V1ur5d { top: 0 !important; }';
          document.head.appendChild(style);
          var observer = new MutationObserver(function() {
            var els = document.querySelectorAll('#toolbar, .ndfHFb-c4YZDc-Wrber, [role="toolbar"], .goog-toolbar');
            els.forEach(function(el) { el.style.display = 'none'; el.style.visibility = 'hidden'; });
          });
          observer.observe(document.body, { childList: true, subtree: true });
        })();
        true;
      `;

      if (Platform.OS === "web") {
        return (
          <iframe
            src={googleViewerUrl}
            style={{ width: "100%", height: "100%", border: "none", backgroundColor: C.canvas }}
            allowFullScreen={false}
          />
        );
      }
      return (
        <WebView
          source={{ uri: googleViewerUrl }}
          style={styles.webView}
          startInLoadingState
          originWhitelist={["*"]}
          javaScriptEnabled
          domStorageEnabled
          injectedJavaScript={hideDocToolbarJS}
          setSupportMultipleWindows={false}
          renderLoading={() => (
            <View style={styles.centerLoader}>
              <ActivityIndicator size="large" color={ZEEPREP_THEME.colors.primary} />
              <Text style={styles.loaderText}>Loading Document Viewer In-App...</Text>
            </View>
          )}
        />
      );
    }

    // 7. WEB LINK — In-app view only
    if (Platform.OS === "web") {
      return (
        <iframe src={resolvedUrl} style={{ width: "100%", height: "100%", border: "none" }} />
      );
    }
    return (
      <WebView
        source={{ uri: resolvedUrl }}
        style={styles.webView}
        startInLoadingState
        originWhitelist={["*"]}
        javaScriptEnabled
        domStorageEnabled
        renderLoading={() => (
          <View style={styles.centerLoader}>
            <ActivityIndicator size="large" color={ZEEPREP_THEME.colors.primary} />
            <Text style={styles.loaderText}>Loading Web Resource...</Text>
          </View>
        )}
      />
    );
  };

  return (
    <View style={styles.container}>
      {/* Top Header Bar */}
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => router.back()}
          accessibilityLabel="Back to Resources"
        >
          <ArrowLeft size={20} color={ZEEPREP_THEME.colors.textPrimary} />
          <Text style={styles.backBtnText}>Back to Resources</Text>
        </TouchableOpacity>

        {resource ? (
          <View style={styles.headerInfo}>
            <Text style={styles.headerTitle} numberOfLines={1}>
              {resource.title}
            </Text>
            <View style={styles.badgeRow}>
              <View style={styles.typeTag}>
                <Text style={styles.typeTagText}>{resource.displayType}</Text>
              </View>
              <Text style={styles.headerSub}>{resource.subject}</Text>
            </View>
            {isStudent || canSaveOffline(resource) ? (
              <View style={styles.actionRow}>
                {isStudent ? (
                  <TouchableOpacity
                    style={[styles.actionBtn, done && styles.actionBtnOn]}
                    onPress={toggleDone}
                    accessibilityRole="checkbox"
                    accessibilityState={{ checked: done }}
                  >
                    <Check size={14} color={done ? C.white : ZEEPREP_THEME.colors.textPrimary} />
                    <Text style={[styles.actionBtnText, done && styles.actionBtnTextOn]}>{done ? "Done" : "Mark as done"}</Text>
                  </TouchableOpacity>
                ) : null}
                {canSaveOffline(resource) ? (
                  <TouchableOpacity
                    style={[styles.actionBtn, !!offline && styles.actionBtnOn]}
                    onPress={handleSaveOffline}
                    disabled={saving !== null}
                    accessibilityRole="button"
                    accessibilityLabel={offline ? "Remove saved copy" : "Save for offline use"}
                  >
                    <Text style={[styles.actionBtnText, !!offline && styles.actionBtnTextOn]}>
                      {saving !== null ? `Saving ${Math.round(saving * 100)}%` : offline ? "Saved offline ✓" : "Save offline"}
                    </Text>
                  </TouchableOpacity>
                ) : null}
              </View>
            ) : null}
          </View>
        ) : null}
      </View>

      {/* Main Content Body */}
      <View style={styles.body}>
        {loading ? (
          <View style={styles.centerLoader}>
            <ActivityIndicator size="large" color={ZEEPREP_THEME.colors.primary} />
            <Text style={styles.loaderText}>Verifying Access & Resolving Resource...</Text>
          </View>
        ) : permissionDenied ? (
          <View style={styles.errorCard}>
            <AlertTriangle size={48} color={C.red600} />
            <Text style={styles.errorTitle}>Access Restricted</Text>
            <Text style={styles.errorSub}>{permissionDenied}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={() => router.back()}>
              <Text style={styles.retryBtnText}>Back to Resources</Text>
            </TouchableOpacity>
          </View>
        ) : errorMsg ? (
          <View style={styles.errorCard}>
            <AlertTriangle size={48} color={C.amber600} />
            <Text style={styles.errorTitle}>Unable to Load Resource</Text>
            <Text style={styles.errorSub}>{errorMsg}</Text>
            <TouchableOpacity style={styles.retryBtn} onPress={loadResource}>
              <Text style={styles.retryBtnText}>Retry</Text>
            </TouchableOpacity>
          </View>
        ) : (
          renderContent()
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ZEEPREP_THEME.colors.background,
  },
  headerBar: {
    paddingTop: Platform.OS === "ios" ? 54 : 44,
    paddingHorizontal: 16,
    paddingBottom: 12,
    backgroundColor: ZEEPREP_THEME.colors.surface,
    borderBottomWidth: 1,
    borderBottomColor: ZEEPREP_THEME.colors.border,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 8,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: ZEEPREP_THEME.colors.textPrimary,
  },
  headerInfo: {
    marginTop: 2,
  },
  actionRow: {
    flexDirection: "row",
    gap: 8,
    marginTop: 10,
  },
  actionBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minHeight: 36,
    paddingHorizontal: 12,
    borderRadius: 18,
    borderWidth: 1,
    borderColor: ZEEPREP_THEME.colors.border,
    backgroundColor: ZEEPREP_THEME.colors.surface,
  },
  actionBtnOn: {
    backgroundColor: C.emerald600,
    borderColor: C.emerald600,
  },
  actionBtnText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: ZEEPREP_THEME.colors.textPrimary,
  },
  actionBtnTextOn: {
    color: C.white,
  },
  headerTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: ZEEPREP_THEME.colors.textPrimary,
  },
  badgeRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    marginTop: 4,
  },
  typeTag: {
    backgroundColor: C.indigo50,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  typeTagText: {
    fontSize: 10,
    fontWeight: "800",
    color: ZEEPREP_THEME.colors.primary,
    letterSpacing: 0.5,
  },
  headerSub: {
    fontSize: 12,
    fontWeight: "600",
    color: ZEEPREP_THEME.colors.textSecondary,
  },
  body: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  webView: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  imageContainer: {
    flex: 1,
    backgroundColor: C.slate900,
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  centerLoader: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 20,
  },
  loaderText: {
    fontSize: 14,
    fontWeight: "600",
    color: ZEEPREP_THEME.colors.textSecondary,
    marginTop: 12,
  },
  errorCard: {
    flex: 1,
    alignItems: "center",
    justifyContent: "center",
    padding: 32,
    backgroundColor: ZEEPREP_THEME.colors.surface,
  },
  errorTitle: {
    fontSize: 20,
    fontWeight: "800",
    color: ZEEPREP_THEME.colors.textPrimary,
    marginTop: 16,
    marginBottom: 8,
    textAlign: "center",
  },
  errorSub: {
    fontSize: 13,
    color: ZEEPREP_THEME.colors.textSecondary,
    textAlign: "center",
    lineHeight: 20,
    marginBottom: 24,
  },
  retryBtn: {
    backgroundColor: ZEEPREP_THEME.colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
  },
  retryBtnText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "700",
  },
  youtubeTopBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    backgroundColor: C.slate900,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderBottomWidth: 1,
    borderBottomColor: C.slate800,
  },
  sheetOverlay: {
    flex: 1,
    backgroundColor: "rgba(0,0,0,0.6)",
    justifyContent: "flex-end",
  },
  sheetContent: {
    backgroundColor: C.slate900,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: C.slate800,
  },
  sheetTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: C.white,
    marginBottom: 16,
  },
  speedLabel: {
    fontSize: 12,
    fontWeight: "700",
    color: C.inkMuted,
    letterSpacing: 0.8,
    textTransform: "uppercase",
    marginBottom: 10,
  },
  speedRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  speedOptionRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 12,
    borderRadius: 8,
  },
  youtubeTitleText: {
    color: C.canvas,
    fontSize: 12,
    fontWeight: "600",
    flex: 1,
    marginRight: 8,
  },
  ytFullscreenBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: C.blue600,
    paddingHorizontal: 10,
    paddingVertical: 5,
    borderRadius: 8,
  },
  ytFullscreenText: {
    color: C.white,
    fontSize: 11,
    fontWeight: "700",
  },
  fullscreenContainer: {
    flex: 1,
    backgroundColor: C.black,
    justifyContent: "center",
    alignItems: "center",
  },
  fullScreenModalWrapper: {
    flex: 1,
    backgroundColor: C.black,
    justifyContent: "space-between",
  },
  fullScreenVideoContainer: {
    flex: 1,
    width: "100%",
    backgroundColor: C.black,
    justifyContent: "center",
    alignItems: "center",
    position: "relative",
  },
  exitFullScreenFloatingBtn: {
    position: "absolute",
    top: 40,
    right: 20,
    zIndex: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  exitFullScreenText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "700",
  },
  closeFullscreenBtn: {
    position: "absolute",
    top: 40,
    right: 20,
    zIndex: 999,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: "rgba(15, 23, 42, 0.85)",
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: 20,
    borderWidth: 1,
    borderColor: "rgba(255, 255, 255, 0.2)",
  },
  closeFullscreenText: {
    color: C.white,
    fontSize: 12,
    fontWeight: "700",
  },
  landscapeVideoWrapper: {
    width: "100%",
    height: "100%",
  },
  imageViewer: {
    width: "100%",
    height: "100%",
  },

  // ---------------- MOBILE VIDEO PLAYER STYLES (YOUTUBE REDESIGN) ----------------
  mobileVideoWrapper: {
    flex: 1,
    backgroundColor: "#090D16",
    justifyContent: "space-between",
  },
  videoPlayerContainer: {
    width: "100%",
    flex: 1,
    minHeight: 240,
    backgroundColor: C.black,
    justifyContent: "center",
    alignItems: "center",
  },
  nativeVideoViewFull: {
    width: "100%",
    height: "100%",
  },
  webMediaHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.slate900,
    borderBottomWidth: 1,
    borderBottomColor: C.slate800,
  },
  webMediaBadgeBox: {
    width: 36,
    height: 36,
    borderRadius: 10,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  webMediaTitle: {
    fontSize: 15,
    fontWeight: "800",
    color: C.white,
  },
  webMediaSub: {
    fontSize: 11,
    fontWeight: "600",
    color: C.inkMuted,
    marginTop: 2,
  },
  seekBarContainer: {
    paddingHorizontal: 16,
    paddingVertical: 8,
    backgroundColor: C.slate900,
  },
  seekBarTrack: {
    height: 12,
    width: "100%",
    backgroundColor: C.slate800,
    borderRadius: 6,
    justifyContent: "center",
    position: "relative",
  },
  seekBarFill: {
    height: 4,
    backgroundColor: C.indigo500,
    borderRadius: 2,
  },
  seekBarThumb: {
    width: 14,
    height: 14,
    borderRadius: 7,
    backgroundColor: C.indigo500,
    position: "absolute",
    top: -1,
    marginLeft: -7,
  },
  timecodeRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    marginTop: 6,
  },
  timecodeText: {
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    fontSize: 11,
    fontWeight: "700",
    color: C.inkMuted,
  },
  mobileControlsBar: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: C.slate900,
    borderTopWidth: 1,
    borderTopColor: C.slate800,
  },
  transportRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  circleIconBtn: {
    width: 38,
    height: 38,
    borderRadius: 12,
    backgroundColor: C.slate800,
    alignItems: "center",
    justifyContent: "center",
  },
  mainPlayBtn: {
    width: 48,
    height: 48,
    borderRadius: 16,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
    elevation: 3,
  },
  modalBackdrop: {
    flex: 1,
    backgroundColor: "rgba(0, 0, 0, 0.6)",
    justifyContent: "flex-end",
  },
  bottomSheetContainer: {
    backgroundColor: C.slate900,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: C.slate800,
  },
  bottomSheetHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 16,
  },
  bottomSheetTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: C.white,
  },
  sectionLabel: {
    fontSize: 11,
    fontWeight: "800",
    color: C.slate500,
    letterSpacing: 1,
    marginBottom: 10,
  },
  speedGrid: {
    gap: 8,
  },
  speedOptionBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    paddingVertical: 10,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: C.slate800,
  },
  speedOptionBtnActive: {
    backgroundColor: C.primary,
  },
  speedOptionText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.slate300,
  },
  speedOptionTextActive: {
    color: C.white,
  },
  qualityBox: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingVertical: 12,
    paddingHorizontal: 14,
    borderRadius: 12,
    backgroundColor: C.slate800,
  },
  qualityText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.white,
  },

  // ---------------- CUSTOM AUDIO PLAYER STYLES ----------------
  webAudioContainer: {
    flex: 1,
    backgroundColor: "#090D16",
    alignItems: "center",
    justifyContent: "center",
    padding: 16,
  },
  webAudioCard: {
    width: "100%",
    maxWidth: 420,
    backgroundColor: C.slate900,
    borderRadius: 24,
    padding: 20,
    borderWidth: 1,
    borderColor: C.slate800,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.3,
    shadowRadius: 16,
    elevation: 6,
  },
  webAudioHeader: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingBottom: 16,
    borderBottomWidth: 1,
    borderBottomColor: C.slate800,
    marginBottom: 16,
  },
  audioIconBadge: {
    width: 44,
    height: 44,
    borderRadius: 14,
    backgroundColor: C.primary,
    alignItems: "center",
    justifyContent: "center",
  },
  audioTitleText: {
    fontSize: 16,
    fontWeight: "800",
    color: C.white,
  },
  audioSubText: {
    fontSize: 11,
    fontWeight: "600",
    color: C.inkMuted,
    marginTop: 2,
  },
  waveformContainer: {
    backgroundColor: "#020617",
    borderRadius: 16,
    padding: 14,
    borderWidth: 1,
    borderColor: C.slate800,
    marginBottom: 20,
  },
  waveformBarsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    height: 64,
    paddingHorizontal: 4,
  },
  waveformBar: {
    width: 4,
    borderRadius: 2,
  },
  waveformBarActive: {
    backgroundColor: C.indigo500,
  },
  waveformBarInactive: {
    backgroundColor: C.slate800,
  },
  timeDisplayRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginTop: 8,
  },
  monoTimeText: {
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    fontSize: 11,
    fontWeight: "700",
    color: C.inkMuted,
  },
  audioControlsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 8,
  },
  speedChipGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: C.slate800,
    padding: 4,
    borderRadius: 12,
  },
  speedChip: {
    paddingHorizontal: 8,
    paddingVertical: 4,
    borderRadius: 8,
  },
  speedChipActive: {
    backgroundColor: C.primary,
  },
  speedChipText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.inkMuted,
  },
  speedChipTextActive: {
    color: C.white,
  },

  // Text File Styles
  textContainer: {
    flex: 1,
    backgroundColor: C.slate900,
  },
  textHeaderBar: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
    paddingHorizontal: 16,
    paddingVertical: 10,
    backgroundColor: C.slate800,
    borderBottomWidth: 1,
    borderBottomColor: C.slate700,
  },
  textHeaderTitle: {
    fontSize: 12,
    fontWeight: "700",
    color: C.inkMuted,
    letterSpacing: 0.5,
  },
  textScrollView: {
    flex: 1,
  },
  textContent: {
    fontFamily: Platform.OS === "ios" ? "Courier" : "monospace",
    fontSize: 13,
    color: C.slate200,
    lineHeight: 20,
  },
});
