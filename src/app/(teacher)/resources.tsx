import React, { useEffect, useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  TextInput,
  ActivityIndicator,
  RefreshControl,
  Modal,
  Image,
  Platform,
  Dimensions,
} from "react-native";
import { useRouter } from "expo-router";
import * as DocumentPicker from "expo-document-picker";
import { useAuthStore } from "../../stores/auth-store";
import { showZeeAlert } from "../../stores/alert-store";
import { addStudyResource } from "../../services/firestore";
import { ZEEPREP_THEME } from "../../constants/theme";
import {
  FolderKanban,
  Plus,
  FileText,
  Video,
  Music,
  Image as ImageIcon,
  Link as LinkIcon,
  X,
  Eye,
  FolderUp,
  FilePlus,
  FileSpreadsheet,
  FileCode,
  Trash2,
  Play,
  Layers,
  GraduationCap,
  BookOpen,
  Check,
} from "lucide-react-native";
import { AppHeader } from "../../components/AppHeader";
import {
  getResourcesForUser,
  normalizeResource,
  autoDetectFileFormat,
  uploadResourceFile,
  updateStudyResource,
  deleteStudyResource,
  setOpenedResource,
  MAX_UPLOAD_BYTES,
  NormalizedResource,
  ResourceTypeFormat,
} from "../../services/resource.service";
import { C } from "../../constants/tokens";

interface BatchFileItem {
  id: string;
  /** Title students will see; starts as the file name without its extension. */
  title: string;
  name: string;
  size: number;
  uri: string;
  mimeType: string;
  format: ResourceTypeFormat;
  displayType: string;
}

const AVAILABLE_CLASSES = ["8", "9", "10", "11", "12"];
const SECTIONS = ["All", "A", "B", "C", "D", "E"];
/** Section value is "All" or a list like "A, C" (students of any listed section see it). */
const sectionList = (v: string) => (v === "All" ? [] : v.split(",").map((s) => s.trim()).filter(Boolean));
const toggleSection = (cur: string, sec: string) => {
  if (sec === "All") return "All";
  const list = sectionList(cur);
  const next = list.includes(sec) ? list.filter((s) => s !== sec) : [...list, sec];
  return next.length ? SECTIONS.filter((s) => next.includes(s)).join(", ") : "All";
};
const sectionOn = (cur: string, sec: string) => (sec === "All" ? sectionList(cur).length === 0 : sectionList(cur).includes(sec));
const { width: screenWidth } = Dimensions.get("window");

export default function TeacherResourcesScreen() {
  const router = useRouter();
  const user = useAuthStore((state) => state.user);
  const isSuperAdmin = user?.role === "superadmin" || user?.role === "admin";

  const [resources, setResources] = useState<NormalizedResource[]>([]);
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [selectedFormat, setSelectedFormat] = useState<string>("all");
  const [selectedClassFilter, setSelectedClassFilter] = useState<string>("all");

  // Upload Modal State
  const [modalVisible, setModalVisible] = useState(false);
  const [uploadMode, setUploadMode] = useState<"single" | "batch">("single");

  // Single Upload Fields
  const [title, setTitle] = useState("");
  const [topic, setTopic] = useState("");
  const [subject, setSubject] = useState(user?.subject || "Mathematics");
  const [selectedGrades, setSelectedGrades] = useState<string[]>([user?.grade || "11"]);
  const [section, setSection] = useState("All");
  const [url, setUrl] = useState("");

  // Batch Upload Fields
  const [batchFiles, setBatchFiles] = useState<BatchFileItem[]>([]);
  const [uploading, setUploading] = useState(false);
  const [uploadStatus, setUploadStatus] = useState("");

  // Edit modal
  const [editing, setEditing] = useState<NormalizedResource | null>(null);
  const [editTitle, setEditTitle] = useState("");
  const [editTopic, setEditTopic] = useState("");
  const [editSection, setEditSection] = useState("All");
  const [savingEdit, setSavingEdit] = useState(false);

  const fetchResources = async () => {
    setLoading(true);
    try {
      const data = await getResourcesForUser(user);
      setResources(data);
    } catch (err) {
      console.error("Error loading teacher resources:", err);
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => {
    fetchResources();
  }, [user?.uid]);

  const onRefresh = () => {
    setRefreshing(true);
    fetchResources();
  };

  const toggleGradeSelection = (g: string) => {
    if (selectedGrades.includes(g)) {
      if (selectedGrades.length > 1) {
        setSelectedGrades(selectedGrades.filter((item) => item !== g));
      }
    } else {
      setSelectedGrades([...selectedGrades, g]);
    }
  };

  const handleResourcePress = (res: NormalizedResource) => {
    setOpenedResource(res);
    router.push({ pathname: "/resource/[id]", params: { id: res.id } } as any);
  };

  const openEdit = (res: NormalizedResource) => {
    setEditing(res);
    setEditTitle(res.title);
    setEditTopic(res.topic);
    setEditSection(res.section || "All");
  };

  const handleSaveEdit = async () => {
    if (!editing || !editTitle.trim()) return;
    setSavingEdit(true);
    try {
      const patch = { title: editTitle.trim(), topic: editTopic.trim(), section: editSection };
      await updateStudyResource(editing.id, patch);
      setResources((prev) => prev.map((r) => (r.id === editing.id ? { ...r, ...patch } : r)));
      setEditing(null);
    } catch (e: any) {
      showZeeAlert("Couldn't save", e?.message || "Please try again.", [{ text: "OK" }], "error");
    } finally {
      setSavingEdit(false);
    }
  };

  const toggleArchive = async (res: NormalizedResource) => {
    const status = res.status === "archived" ? "active" : "archived";
    try {
      await updateStudyResource(res.id, { status });
      setResources((prev) => prev.map((r) => (r.id === res.id ? { ...r, status } : r)));
      setEditing(null);
    } catch (e: any) {
      showZeeAlert("Couldn't update", e?.message || "Please try again.", [{ text: "OK" }], "error");
    }
  };

  const confirmDelete = (res: NormalizedResource) => {
    showZeeAlert(
      "Delete this material?",
      `"${res.title}" will be removed for all students. This can't be undone.`,
      [
        { text: "Cancel", style: "cancel" },
        {
          text: "Delete",
          style: "destructive",
          onPress: async () => {
            try {
              await deleteStudyResource(res.id);
              setResources((prev) => prev.filter((r) => r.id !== res.id));
              setEditing(null);
            } catch (e: any) {
              showZeeAlert("Couldn't delete", e?.message || "Please try again.", [{ text: "OK" }], "error");
            }
          },
        },
      ],
      "warning"
    );
  };

  // Pick Multiple Files
  const handlePickBatchFiles = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        multiple: true,
        copyToCacheDirectory: true,
      });

      if (!result.canceled && result.assets && result.assets.length > 0) {
        const tooBig = result.assets.filter((a) => (a.size || 0) > MAX_UPLOAD_BYTES).map((a) => a.name);
        if (tooBig.length > 0) {
          showZeeAlert("File too large", `These are over 500 MB and were skipped:\n${tooBig.join("\n")}`, [{ text: "OK" }], "warning");
        }
        const newItems: BatchFileItem[] = result.assets.filter((a) => (a.size || 0) <= MAX_UPLOAD_BYTES).map((asset, idx) => {
          const detected = autoDetectFileFormat(asset.name, asset.mimeType || "");
          return {
            id: `batch-${Date.now()}-${idx}`,
            title: asset.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ").trim() || asset.name,
            name: asset.name,
            size: asset.size || 0,
            uri: asset.uri,
            mimeType: asset.mimeType || "",
            format: detected.format,
            displayType: detected.displayType,
          };
        });

        setBatchFiles((prev) => [...prev, ...newItems]);
      }
    } catch (err) {
      console.error("Error picking batch files:", err);
      showZeeAlert("Upload Error", "Failed to select files.", [{ text: "OK" }], "error");
    }
  };

  const handleRemoveBatchItem = (id: string) => {
    setBatchFiles((prev) => prev.filter((item) => item.id !== id));
  };

  const resetForm = () => {
    setTitle("");
    setTopic("");
    setUrl("");
    setBatchFiles([]);
    setUploadStatus("");
  };

  const publishDoc = async (fields: Record<string, unknown>) => {
    const created: NormalizedResource[] = [];
    for (const gr of selectedGrades) {
      const newRes = await addStudyResource(
        { ...fields, topic: topic.trim(), subject: subject.trim(), grade: gr.trim(), section, uploadedBy: user?.uid || "" } as any,
        user
      );
      if (!newRes) throw new Error("Saving to the server failed. Check your connection and try again.");
      created.push(normalizeResource(newRes));
    }
    setResources((prev) => [...created, ...prev]);
    return created.length;
  };

  // Publish link or files to every selected class. A file that fails to upload is never published.
  const handleCreateResource = async () => {
    if (!user) return;
    if (selectedGrades.length === 0) {
      showZeeAlert("Class Required", "Please select at least one class.", [{ text: "OK" }], "warning");
      return;
    }

    if (uploadMode === "single") {
      const link = url.trim();
      if (!title.trim() || !/^https?:\/\//i.test(link)) {
        showZeeAlert("Required Fields", "Enter a title and a link starting with https://", [{ text: "OK" }], "warning");
        return;
      }
      setUploading(true);
      try {
        const type = autoDetectFileFormat(link).format;
        await publishDoc({ title: title.trim(), type, url: link, storagePath: "" });
        setModalVisible(false);
        resetForm();
        showZeeAlert("Published", `Shared with ${selectedGrades.map((g) => `Class ${g}`).join(", ")}.`, [{ text: "OK" }], "success");
      } catch (err: any) {
        showZeeAlert("Couldn't publish", err?.message || "Please try again.", [{ text: "OK" }], "error");
      } finally {
        setUploading(false);
      }
      return;
    }

    if (batchFiles.length === 0) {
      showZeeAlert("No Files Selected", "Please select one or more files to publish.", [{ text: "OK" }], "warning");
      return;
    }
    if (batchFiles.some((f) => !f.title.trim())) {
      showZeeAlert("Title Required", "Every file needs a title.", [{ text: "OK" }], "warning");
      return;
    }

    setUploading(true);
    const failed: BatchFileItem[] = [];
    const errors: string[] = [];
    let published = 0;
    for (const [i, item] of batchFiles.entries()) {
      const label = `File ${i + 1} of ${batchFiles.length}`;
      try {
        setUploadStatus(`${label}: uploading 0%`);
        const up = await uploadResourceFile(user.uid, item, (f) => setUploadStatus(`${label}: uploading ${Math.round(f * 100)}%`));
        setUploadStatus(`${label}: publishing`);
        published += await publishDoc({
          title: item.title.trim(),
          type: item.format,
          url: up.downloadUrl,
          storagePath: up.storagePath,
          fileName: item.name,
          fileSize: item.size,
          mimeType: item.mimeType,
        });
      } catch (err: any) {
        failed.push(item);
        errors.push(`${item.name}: ${err?.message || "upload failed"}`);
      }
    }
    setUploading(false);
    setUploadStatus("");
    setBatchFiles(failed); // keep only what failed, so "Publish" retries those

    if (failed.length === 0) {
      setModalVisible(false);
      resetForm();
      showZeeAlert("Published", `${published} item(s) shared with ${selectedGrades.map((g) => `Class ${g}`).join(", ")}.`, [{ text: "OK" }], "success");
    } else {
      showZeeAlert(
        "Some files didn't upload",
        `${failed.length} file(s) were not published. They are still in the list; tap Publish to retry.\n\n${errors.join("\n")}`,
        [{ text: "OK" }],
        "error"
      );
    }
  };

  // Filter and Group Class-wise -> Subject-wise -> Alphabetically
  const filteredList = resources.filter((res) => {
    const matchesFormat = selectedFormat === "all" || res.format === selectedFormat;
    const matchesClass = selectedClassFilter === "all" || String(res.grade) === selectedClassFilter;
    return matchesFormat && matchesClass;
  });

  // Group by Class
  const classGroups: { [grade: string]: { [subj: string]: NormalizedResource[] } } = {};
  filteredList.forEach((item) => {
    const g = item.grade ? `Class ${item.grade}` : "General / All Classes";
    const s = item.subject || "Mathematics";
    if (!classGroups[g]) classGroups[g] = {};
    if (!classGroups[g][s]) classGroups[g][s] = [];
    classGroups[g][s].push(item);
  });

  // Sort alphabetically by title
  Object.keys(classGroups).forEach((g) => {
    Object.keys(classGroups[g]).forEach((s) => {
      classGroups[g][s].sort((a, b) => a.title.localeCompare(b.title));
    });
  });

  const formatFileSize = (bytes: number) => {
    if (!bytes || bytes === 0) return "0 KB";
    const k = 1024;
    const sizes = ["Bytes", "KB", "MB", "GB"];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(1)) + " " + sizes[i];
  };

  return (
    <View style={styles.container}>
      <AppHeader
        title={isSuperAdmin ? "Global Resource Directory" : "Faculty Study Resources"}
        subtitle={
          isSuperAdmin
            ? "SuperAdmin View: All institutional materials across classes"
            : "Class-wise & Subject-wise organized material library"
        }
        fallbackRoute="/(teacher)"
        rightAction={
          <TouchableOpacity style={styles.addBtn} onPress={() => setModalVisible(true)}>
            <Plus color={C.white} size={16} />
            <Text style={styles.addBtnText}>Publish Material</Text>
          </TouchableOpacity>
        }
      />

      {/* Class Selector Bar */}
      <View style={styles.filterBar}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={{ paddingHorizontal: 16, gap: 8 }}>
          <TouchableOpacity
            style={[styles.classChip, selectedClassFilter === "all" && styles.classChipActive]}
            onPress={() => setSelectedClassFilter("all")}
          >
            <Text style={[styles.classChipText, selectedClassFilter === "all" && styles.classChipTextActive]}>
              All Classes ({resources.length})
            </Text>
          </TouchableOpacity>
          {AVAILABLE_CLASSES.map((c) => {
            const count = resources.filter((r) => String(r.grade) === c).length;
            return (
              <TouchableOpacity
                key={`cls-filt-${c}`}
                style={[styles.classChip, selectedClassFilter === c && styles.classChipActive]}
                onPress={() => setSelectedClassFilter(c)}
              >
                <Text style={[styles.classChipText, selectedClassFilter === c && styles.classChipTextActive]}>
                  Class {c} ({count})
                </Text>
              </TouchableOpacity>
            );
          })}
        </ScrollView>
      </View>

      <ScrollView
        contentContainerStyle={styles.scrollContent}
        showsVerticalScrollIndicator={false}
        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} tintColor={ZEEPREP_THEME.colors.primary} />}
      >
        {loading ? (
          <ActivityIndicator color={ZEEPREP_THEME.colors.primary} style={{ marginTop: 40 }} />
        ) : Object.keys(classGroups).length > 0 ? (
          Object.keys(classGroups).map((className) => (
            <View key={className} style={styles.classSection}>
              <View style={styles.classHeaderRow}>
                <GraduationCap size={20} color={C.primary} />
                <Text style={styles.classSectionTitle}>{className}</Text>
                <View style={styles.classCountBadge}>
                  <Text style={styles.classCountText}>
                    {Object.values(classGroups[className]).reduce((acc, curr) => acc + curr.length, 0)} Items
                  </Text>
                </View>
              </View>

              {Object.keys(classGroups[className]).map((subjectName) => (
                <View key={`${className}-${subjectName}`} style={styles.subjectSubSection}>
                  <View style={styles.subjectHeaderRow}>
                    <BookOpen size={16} color={C.emerald600} />
                    <Text style={styles.subjectSubTitle}>{subjectName.toUpperCase()}</Text>
                    <Text style={styles.subjectAlphaTag}>Alphabetical (A-Z)</Text>
                  </View>

                  <View style={styles.resourceGrid}>
                    {classGroups[className][subjectName].map((res) => {
                      const resFormat = (res.format || "").toString().toLowerCase();
                      const isVideo = resFormat === "video" || res.url.includes("youtube.com") || res.url.includes("youtu.be");
                      const thumbnail = res.thumbnailUrl;

                      return (
                        <TouchableOpacity
                          key={res.id}
                          style={styles.resourceCard}
                          onPress={() => handleResourcePress(res)}
                          activeOpacity={0.88}
                        >
                          {/* Thumbnail / Media Preview */}
                          <View style={styles.cardMediaBox}>
                            {thumbnail ? (
                              <Image source={{ uri: thumbnail }} style={styles.cardImagePreview} resizeMode="cover" />
                            ) : (
                              <View
                                style={[
                                  styles.cardPlaceholderPreview,
                                  { backgroundColor: isVideo ? C.indigo950 : resFormat === "pdf" ? "#881337" : "#064E3B" },
                                ]}
                              >
                                {isVideo ? (
                                  <Video size={28} color={C.indigo300} />
                                ) : resFormat === "pdf" ? (
                                  <FileText size={28} color="#FDA4AF" />
                                ) : (
                                  <FileSpreadsheet size={28} color="#6EE7B7" />
                                )}
                              </View>
                            )}

                            {isVideo && (
                              <View style={styles.playOverlayBadge}>
                                <Play size={14} color={C.white} fill={C.white} />
                              </View>
                            )}

                            <View style={styles.formatTagBadge}>
                              <Text style={styles.formatTagText}>
                                {isVideo ? "VIDEO" : resFormat.toUpperCase()}
                              </Text>
                            </View>
                          </View>

                          {/* Info Area */}
                          <View style={styles.cardInfoBox}>
                            <Text style={styles.resTopicText} numberOfLines={1}>
                              {res.topic || "Chapter Lecture"}
                            </Text>
                            <Text style={styles.resCardTitle} numberOfLines={2}>
                              {res.title}
                            </Text>

                            <View style={styles.cardFooter}>
                              <Text style={styles.resClassTag}>
                                Class {res.grade || "?"}
                                {res.section && res.section !== "All" ? ` · Sec ${res.section}` : ""}
                                {res.status === "archived" ? " · Hidden" : ""}
                              </Text>
                              <TouchableOpacity
                                style={styles.openPill}
                                onPress={() => openEdit(res)}
                                accessibilityRole="button"
                                accessibilityLabel={`Edit ${res.title}`}
                                hitSlop={8}
                              >
                                <Text style={styles.openPillText}>Edit</Text>
                              </TouchableOpacity>
                            </View>
                          </View>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              ))}
            </View>
          ))
        ) : (
          <View style={styles.emptyContainer}>
            <FolderKanban size={48} color={C.inkMuted} />
            <Text style={styles.emptyTitle}>No Resources Found</Text>
            <Text style={styles.emptySubtitle}>
              Tap "Publish Material" above to upload lecture videos, notes or worksheets for your classes.
            </Text>
          </View>
        )}
      </ScrollView>

      {/* Upload Modal */}
      <Modal visible={modalVisible} animationType="slide" transparent onRequestClose={() => setModalVisible(false)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View>
                <Text style={styles.modalTitle}>Publish Study Material</Text>
                <Text style={styles.modalSubtitle}>Distribute lecture videos, notes or sheets across classes</Text>
              </View>
              <TouchableOpacity onPress={() => setModalVisible(false)} style={styles.closeBtn}>
                <X color={C.slate500} size={20} />
              </TouchableOpacity>
            </View>

            <ScrollView contentContainerStyle={styles.modalFormContent} showsVerticalScrollIndicator={false}>
              {/* Multi-Class Selector */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>Target Classes (Multi-Select):</Text>
                <View style={styles.multiClassRow}>
                  {AVAILABLE_CLASSES.map((cls) => {
                    const isSelected = selectedGrades.includes(cls);
                    return (
                      <TouchableOpacity
                        key={`modal-cls-${cls}`}
                        style={[styles.multiClassChip, isSelected && styles.multiClassChipActive]}
                        onPress={() => toggleGradeSelection(cls)}
                        activeOpacity={0.8}
                      >
                        <View style={[styles.checkboxDot, isSelected && styles.checkboxDotActive]}>
                          {isSelected && <Check size={10} color={C.white} strokeWidth={3} />}
                        </View>
                        <Text style={[styles.multiClassChipText, isSelected && styles.multiClassChipTextActive]}>
                          Class {cls}
                        </Text>
                      </TouchableOpacity>
                    );
                  })}
                </View>
              </View>

              {/* Section */}
              <View style={styles.formGroup}>
                <Text style={styles.label}>Sections</Text>
                <View style={styles.multiClassRow}>
                  {SECTIONS.map((sec) => (
                    <TouchableOpacity
                      key={`sec-${sec}`}
                      style={[styles.multiClassChip, sectionOn(section, sec) && styles.multiClassChipActive]}
                      onPress={() => setSection((cur) => toggleSection(cur, sec))}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: sectionOn(section, sec) }}
                    >
                      <Text style={[styles.multiClassChipText, sectionOn(section, sec) && styles.multiClassChipTextActive]}>
                        {sec === "All" ? "All sections" : `Section ${sec}`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>

              {/* Subject & Topic */}
              <View style={styles.formRow}>
                <View style={[styles.formGroup, { flex: 1 }]}>
                  <Text style={styles.label}>Subject</Text>
                  <TextInput
                    style={styles.input}
                    value={subject}
                    onChangeText={setSubject}
                    accessibilityLabel="e.g. Mathematics" placeholder="e.g. Mathematics"
                    placeholderTextColor={C.inkMuted}
                  />
                </View>

                <View style={[styles.formGroup, { flex: 1.3 }]}>
                  <Text style={styles.label}>Topic / Chapter</Text>
                  <TextInput
                    style={styles.input}
                    value={topic}
                    onChangeText={setTopic}
                    accessibilityLabel="e.g. Complex Numbers" placeholder="e.g. Complex Numbers"
                    placeholderTextColor={C.inkMuted}
                  />
                </View>
              </View>

              {/* Mode Selection */}
              <View style={styles.modeToggleContainer}>
                <TouchableOpacity
                  style={[styles.modeToggleBtn, uploadMode === "single" && styles.modeToggleBtnActive]}
                  onPress={() => setUploadMode("single")}
                >
                  <Text style={[styles.modeToggleText, uploadMode === "single" && styles.modeToggleTextActive]}>
                    Web / YouTube link
                  </Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.modeToggleBtn, uploadMode === "batch" && styles.modeToggleBtnActive]}
                  onPress={() => setUploadMode("batch")}
                >
                  <Text style={[styles.modeToggleText, uploadMode === "batch" && styles.modeToggleTextActive]}>
                    Upload files
                  </Text>
                </TouchableOpacity>
              </View>

              {uploadMode === "single" ? (
                <>
                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Resource Title</Text>
                    <TextInput
                      style={styles.input}
                      value={title}
                      onChangeText={setTitle}
                      accessibilityLabel="e.g. Class 11 Trigonometric Formulas & Video Lecture" placeholder="e.g. Class 11 Trigonometric Formulas & Video Lecture"
                      placeholderTextColor={C.inkMuted}
                    />
                  </View>

                  <View style={styles.formGroup}>
                    <Text style={styles.label}>Link</Text>
                    <TextInput
                      style={styles.input}
                      value={url}
                      onChangeText={setUrl}
                      accessibilityLabel="https://youtube.com/watch?v=... or https://..." placeholder="https://youtube.com/watch?v=... or https://..."
                      placeholderTextColor={C.inkMuted}
                    />
                  </View>
                </>
              ) : (
                <View style={styles.batchSection}>
                  <TouchableOpacity style={styles.pickFilesBtn} onPress={handlePickBatchFiles} activeOpacity={0.8}>
                    <FolderUp size={24} color={C.primary} />
                    <Text style={styles.pickFilesText}>Select files</Text>
                    <Text style={styles.pickFilesSubText}>PDF, Word, Excel, video, audio or images · up to 500 MB each · pick several at once</Text>
                  </TouchableOpacity>

                  {batchFiles.length > 0 && (
                    <View style={styles.batchList}>
                      {batchFiles.map((file) => (
                        <View key={file.id} style={styles.batchItem}>
                          <FileText size={18} color={C.primary} />
                          <View style={{ flex: 1, marginHorizontal: 8 }}>
                            <TextInput
                              style={styles.batchTitleInput}
                              value={file.title}
                              onChangeText={(t) => setBatchFiles((prev) => prev.map((f) => (f.id === file.id ? { ...f, title: t } : f)))}
                              accessibilityLabel={`Title for ${file.name}`}
                              placeholder="Title students will see"
                              placeholderTextColor={C.inkMuted}
                              editable={!uploading}
                            />
                            <Text style={styles.batchItemSize} numberOfLines={1}>
                              {file.name} · {formatFileSize(file.size)}
                            </Text>
                          </View>
                          <TouchableOpacity
                            onPress={() => handleRemoveBatchItem(file.id)}
                            disabled={uploading}
                            accessibilityRole="button"
                            accessibilityLabel={`Remove ${file.name}`}
                            hitSlop={8}
                          >
                            <Trash2 size={16} color={C.red500} />
                          </TouchableOpacity>
                        </View>
                      ))}
                    </View>
                  )}
                </View>
              )}

              {uploadStatus ? (
                <Text style={styles.uploadStatusText} accessibilityLiveRegion="polite">{uploadStatus}</Text>
              ) : null}

              <TouchableOpacity
                style={[styles.publishSubmitBtn, uploading && { opacity: 0.6 }]}
                onPress={handleCreateResource}
                disabled={uploading}
              >
                {uploading ? (
                  <ActivityIndicator color={C.white} />
                ) : (
                  <Text style={styles.publishSubmitText}>
                    Publish to Selected Classes ({selectedGrades.map((g) => `Class ${g}`).join(", ")})
                  </Text>
                )}
              </TouchableOpacity>
            </ScrollView>
          </View>
        </View>
      </Modal>

      {/* Edit Modal */}
      <Modal visible={!!editing} animationType="slide" transparent onRequestClose={() => setEditing(null)}>
        <View style={styles.modalOverlay}>
          <View style={styles.modalContainer}>
            <View style={styles.modalHeader}>
              <View style={{ flex: 1 }}>
                <Text style={styles.modalTitle}>Edit material</Text>
                <Text style={styles.modalSubtitle} numberOfLines={1}>Class {editing?.grade} · {editing?.subject}</Text>
              </View>
              <TouchableOpacity onPress={() => setEditing(null)} style={styles.closeBtn} accessibilityLabel="Close">
                <X color={C.slate500} size={20} />
              </TouchableOpacity>
            </View>
            <ScrollView contentContainerStyle={styles.modalFormContent}>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Title</Text>
                <TextInput style={styles.input} value={editTitle} onChangeText={setEditTitle} accessibilityLabel="Title" />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Topic / Chapter</Text>
                <TextInput style={styles.input} value={editTopic} onChangeText={setEditTopic} accessibilityLabel="Topic or chapter" />
              </View>
              <View style={styles.formGroup}>
                <Text style={styles.label}>Sections</Text>
                <View style={styles.multiClassRow}>
                  {SECTIONS.map((sec) => (
                    <TouchableOpacity
                      key={`edit-sec-${sec}`}
                      style={[styles.multiClassChip, sectionOn(editSection, sec) && styles.multiClassChipActive]}
                      onPress={() => setEditSection((cur) => toggleSection(cur, sec))}
                      accessibilityRole="checkbox"
                      accessibilityState={{ checked: sectionOn(editSection, sec) }}
                    >
                      <Text style={[styles.multiClassChipText, sectionOn(editSection, sec) && styles.multiClassChipTextActive]}>
                        {sec === "All" ? "All sections" : `Section ${sec}`}
                      </Text>
                    </TouchableOpacity>
                  ))}
                </View>
              </View>
              <TouchableOpacity
                style={[styles.publishSubmitBtn, savingEdit && { opacity: 0.6 }]}
                onPress={handleSaveEdit}
                disabled={savingEdit}
              >
                {savingEdit ? <ActivityIndicator color={C.white} /> : <Text style={styles.publishSubmitText}>Save changes</Text>}
              </TouchableOpacity>
              <View style={styles.editActionsRow}>
                <TouchableOpacity style={styles.editSecondaryBtn} onPress={() => editing && toggleArchive(editing)}>
                  <Text style={styles.editSecondaryText}>{editing?.status === "archived" ? "Show to students" : "Hide from students"}</Text>
                </TouchableOpacity>
                <TouchableOpacity style={[styles.editSecondaryBtn, styles.editDeleteBtn]} onPress={() => editing && confirmDelete(editing)}>
                  <Trash2 size={14} color={C.red600} />
                  <Text style={[styles.editSecondaryText, { color: C.red600 }]}>Delete</Text>
                </TouchableOpacity>
              </View>
            </ScrollView>
          </View>
        </View>
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  batchTitleInput: {
    fontSize: 13.5,
    fontWeight: "700",
    color: C.ink,
    paddingVertical: 4,
    borderBottomWidth: 1,
    borderBottomColor: C.slate300,
  },
  uploadStatusText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.primary,
    textAlign: "center",
    marginBottom: 8,
  },
  editActionsRow: {
    flexDirection: "row",
    gap: 10,
    marginTop: 12,
  },
  editSecondaryBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    minHeight: 44,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: C.slate300,
  },
  editDeleteBtn: {
    borderColor: C.red500,
  },
  editSecondaryText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: C.slate600,
  },
  filterBar: {
    paddingVertical: 10,
    backgroundColor: C.white,
    borderBottomWidth: 1,
    borderBottomColor: C.slate200,
  },
  classChip: {
    paddingHorizontal: 14,
    paddingVertical: 7,
    borderRadius: 20,
    backgroundColor: C.slate100,
    borderWidth: 1,
    borderColor: C.slate300,
  },
  classChipActive: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  classChipText: {
    fontSize: 12.5,
    fontWeight: "700",
    color: C.slate600,
  },
  classChipTextActive: {
    color: C.white,
  },
  scrollContent: {
    padding: 16,
    paddingBottom: 40,
  },
  classSection: {
    marginBottom: 24,
  },
  classHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 8,
  },
  classSectionTitle: {
    fontSize: 17,
    fontWeight: "800",
    color: C.slate900,
  },
  classCountBadge: {
    backgroundColor: C.indigo50,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 12,
  },
  classCountText: {
    fontSize: 11,
    fontWeight: "700",
    color: C.primary,
  },
  subjectSubSection: {
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 14,
    marginBottom: 14,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  subjectHeaderRow: {
    flexDirection: "row",
    alignItems: "center",
    marginBottom: 12,
    gap: 6,
  },
  subjectSubTitle: {
    fontSize: 13.5,
    fontWeight: "800",
    color: C.emerald600,
    letterSpacing: 0.5,
  },
  subjectAlphaTag: {
    fontSize: 10.5,
    fontWeight: "600",
    color: C.inkMuted,
    marginLeft: "auto",
  },
  resourceGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 12,
  },
  resourceCard: {
    width: (screenWidth - 60) / 2 > 170 ? (screenWidth - 60) / 2 : 160,
    backgroundColor: C.canvas,
    borderRadius: 12,
    overflow: "hidden",
    borderWidth: 1,
    borderColor: C.slate200,
  },
  cardMediaBox: {
    width: "100%",
    height: 95,
    position: "relative",
    backgroundColor: C.slate900,
    justifyContent: "center",
    alignItems: "center",
  },
  cardImagePreview: {
    width: "100%",
    height: "100%",
  },
  cardPlaceholderPreview: {
    width: "100%",
    height: "100%",
    justifyContent: "center",
    alignItems: "center",
  },
  playOverlayBadge: {
    position: "absolute",
    width: 32,
    height: 32,
    borderRadius: 16,
    backgroundColor: "rgba(220, 38, 38, 0.9)",
    justifyContent: "center",
    alignItems: "center",
  },
  formatTagBadge: {
    position: "absolute",
    top: 6,
    left: 6,
    backgroundColor: "rgba(15, 23, 42, 0.8)",
    paddingHorizontal: 6,
    paddingVertical: 2,
    borderRadius: 4,
  },
  formatTagText: {
    fontSize: 9,
    fontWeight: "800",
    color: C.white,
  },
  cardInfoBox: {
    padding: 10,
  },
  resTopicText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: C.indigo500,
    textTransform: "uppercase",
    marginBottom: 3,
  },
  resCardTitle: {
    fontSize: 12.5,
    fontWeight: "700",
    color: C.slate800,
    lineHeight: 16,
    minHeight: 32,
    marginBottom: 8,
  },
  cardFooter: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  resClassTag: {
    fontSize: 10.5,
    fontWeight: "600",
    color: C.slate500,
  },
  openPill: {
    backgroundColor: C.primary,
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  openPillText: {
    fontSize: 10.5,
    fontWeight: "700",
    color: C.white,
  },
  addBtn: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.primary,
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    gap: 4,
  },
  addBtnText: {
    color: C.white,
    fontSize: 12.5,
    fontWeight: "700",
  },
  emptyContainer: {
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 60,
  },
  emptyTitle: {
    fontSize: 16,
    fontWeight: "800",
    color: C.slate700,
    marginTop: 12,
  },
  emptySubtitle: {
    fontSize: 12.5,
    color: C.slate500,
    textAlign: "center",
    paddingHorizontal: 30,
    marginTop: 6,
  },
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "flex-end",
  },
  modalContainer: {
    backgroundColor: C.white,
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    maxHeight: "90%",
    padding: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    marginBottom: 16,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: C.slate900,
  },
  modalSubtitle: {
    fontSize: 12,
    color: C.slate500,
    marginTop: 2,
  },
  closeBtn: {
    padding: 4,
  },
  modalFormContent: {
    paddingBottom: 20,
  },
  formGroup: {
    marginBottom: 14,
  },
  formRow: {
    flexDirection: "row",
    gap: 10,
  },
  label: {
    fontSize: 12,
    fontWeight: "700",
    color: C.slate700,
    marginBottom: 6,
  },
  multiClassRow: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 8,
  },
  multiClassChip: {
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    paddingVertical: 7,
    borderRadius: 8,
    backgroundColor: C.slate100,
    borderWidth: 1,
    borderColor: C.slate300,
    gap: 6,
  },
  multiClassChipActive: {
    backgroundColor: C.indigo50,
    borderColor: C.primary,
  },
  checkboxDot: {
    width: 14,
    height: 14,
    borderRadius: 3,
    borderWidth: 1.5,
    borderColor: C.inkMuted,
    justifyContent: "center",
    alignItems: "center",
  },
  checkboxDotActive: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  multiClassChipText: {
    fontSize: 12,
    fontWeight: "700",
    color: C.slate600,
  },
  multiClassChipTextActive: {
    color: C.primary,
  },
  input: {
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate200,
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 9,
    fontSize: 13,
    color: C.slate900,
  },
  modeToggleContainer: {
    flexDirection: "row",
    backgroundColor: C.slate100,
    borderRadius: 8,
    padding: 3,
    marginBottom: 14,
  },
  modeToggleBtn: {
    flex: 1,
    paddingVertical: 8,
    alignItems: "center",
    borderRadius: 6,
  },
  modeToggleBtnActive: {
    backgroundColor: C.white,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.1,
    shadowRadius: 2,
    elevation: 2,
  },
  modeToggleText: {
    fontSize: 11.5,
    fontWeight: "700",
    color: C.slate500,
  },
  modeToggleTextActive: {
    color: C.primary,
  },
  formatSelectRow: {
    flexDirection: "column",
    gap: 6,
  },
  formatOptionBtn: {
    paddingVertical: 8,
    paddingHorizontal: 12,
    borderRadius: 8,
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  formatOptionBtnActive: {
    backgroundColor: C.indigo50,
    borderColor: C.primary,
  },
  formatOptionText: {
    fontSize: 12,
    fontWeight: "600",
    color: C.slate600,
  },
  formatOptionTextActive: {
    color: C.primary,
    fontWeight: "700",
  },
  batchSection: {
    marginBottom: 14,
  },
  pickFilesBtn: {
    borderWidth: 2,
    borderStyle: "dashed",
    borderColor: C.indigo200,
    borderRadius: 12,
    padding: 20,
    alignItems: "center",
    backgroundColor: C.indigo50,
  },
  pickFilesText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: C.primary,
    marginTop: 6,
  },
  pickFilesSubText: {
    fontSize: 11,
    color: "#6B7280",
    marginTop: 2,
  },
  batchList: {
    marginTop: 10,
    gap: 6,
  },
  batchItem: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.canvas,
    padding: 10,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  batchItemName: {
    fontSize: 12,
    fontWeight: "700",
    color: C.slate800,
  },
  batchItemSize: {
    fontSize: 10,
    color: C.slate500,
  },
  publishSubmitBtn: {
    backgroundColor: C.primary,
    paddingVertical: 14,
    borderRadius: 10,
    alignItems: "center",
    marginTop: 10,
  },
  publishSubmitText: {
    color: C.white,
    fontSize: 14,
    fontWeight: "800",
  },
});
