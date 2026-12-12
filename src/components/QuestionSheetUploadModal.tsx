import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  Modal,
  TouchableOpacity,
  TextInput,
  ScrollView,
  ActivityIndicator,
  Alert,
} from "react-native";
import { parseQuestionSheet, type SheetValidationResult, type ParsedQuestionRow } from "../utils/question-sheet-importer";
import { addQuestionToBank } from "../services/firestore";
import { useAuthStore } from "../stores/auth-store";
import { showZeeAlert } from "../stores/alert-store";
import { ZEEPREP_THEME } from "../constants/theme";
import {
  X,
  Upload,
  CheckCircle2,
  AlertTriangle,
  FileSpreadsheet,
  HelpCircle,
} from "lucide-react-native";
import { C as TK } from "../constants/tokens";

interface Props {
  visible: boolean;
  onClose: () => void;
  onSuccess: (importedCount: number, totalMarks: number) => void;
}

const SAMPLE_CSV_TEMPLATE = `Question,Option A,Option B,Option C,Option D,Correct Answer,Marks
What is 2+2?,3,4,5,6,B,1
Capital of France?,London,Paris,Rome,Berlin,B,2
Water chemical formula?,CO2,H2O,O2,NaCl,B,3
Photosynthesis produces which gas?,Carbon Dioxide,Oxygen,Nitrogen,Methane,B,4`;

export function QuestionSheetUploadModal({ visible, onClose, onSuccess }: Props) {
  const user = useAuthStore((state) => state.user);

  const [sheetText, setSheetText] = useState(SAMPLE_CSV_TEMPLATE);
  const [step, setStep] = useState<"input" | "validation">("input");
  const [validationResult, setValidationResult] = useState<SheetValidationResult | null>(null);
  const [importing, setImporting] = useState(false);

  const handleValidateSheet = () => {
    if (!sheetText.trim()) {
      showZeeAlert("Empty Sheet", "Please paste or enter question sheet text before validating.", [{ text: "OK" }], "warning");
      return;
    }

    const result = parseQuestionSheet(sheetText);
    setValidationResult(result);
    setStep("validation");
  };

  const handleConfirmImport = async () => {
    if (!validationResult || validationResult.validCount === 0) {
      showZeeAlert("No Valid Questions", "There are no valid questions ready to be imported.", [{ text: "OK" }], "warning");
      return;
    }

    setImporting(true);
    let imported = 0;

    try {
      const validRows = validationResult.rows.filter((r) => r.isValid);

      for (const row of validRows) {
        const saved = await addQuestionToBank(
          {
            text: row.questionText,
            options: row.options,
            correctAnswer: row.correctAnswer,
            marks: row.marks || 1, // Explicit marks supplied by teacher
            level: row.level || "level1",
            subject: row.subject || user?.subject || "Science",
            chapter: row.chapter,
            topic: row.topic,
            isTeacherAuthority: true,
          },
          user
        );
        if (saved) imported++;
      }

      onSuccess(imported, validationResult.totalMarks);
      setStep("input");
      setValidationResult(null);
      onClose();
      showZeeAlert(
        "Import Successful",
        `Successfully imported ${imported} questions with Total Marks: ${validationResult.totalMarks}.`,
        [{ text: "OK" }],
        "success"
      );
    } catch (err) {
      console.error("Bulk question import error:", err);
      showZeeAlert("Import Failed", "An error occurred while publishing questions to Firestore.", [{ text: "OK" }], "error");
    } finally {
      setImporting(false);
    }
  };

  return (
    <Modal visible={visible} animationType="slide" transparent onRequestClose={onClose}>
      <View style={styles.overlay}>
        <View style={styles.content}>
          {/* Header */}
          <View style={styles.header}>
            <View style={{ flexDirection: "row", alignItems: "center", gap: 8 }}>
              <FileSpreadsheet color={TK.primary} size={22} />
              <Text style={styles.title}>
                {step === "input" ? "Import Question Sheet" : "Sheet Validation & Preview"}
              </Text>
            </View>
            <TouchableOpacity onPress={onClose} style={styles.closeBtn}>
              <X size={20} color={TK.slate500} />
            </TouchableOpacity>
          </View>

          {step === "input" ? (
            <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
              <Text style={styles.sectionSubtitle}>
                Paste your CSV / Excel text. Supported headers: <Text style={{ fontWeight: "800", color: TK.primary }}>Question, Option A, Option B, Option C, Option D, Correct Answer, Marks</Text>.
              </Text>

              <TextInput
                style={styles.sheetTextArea}
                multiline
                value={sheetText}
                onChangeText={setSheetText}
                accessibilityLabel="Paste CSV / Excel text here..." placeholder="Paste CSV / Excel text here..."
                placeholderTextColor={TK.inkMuted}
              />

              <TouchableOpacity
                style={styles.sampleTemplateBtn}
                onPress={() => setSheetText(SAMPLE_CSV_TEMPLATE)}
              >
                <FileSpreadsheet size={15} color={TK.amber600} />
                <Text style={styles.sampleTemplateText}>Load Sample CSV Template with Marks</Text>
              </TouchableOpacity>

              <TouchableOpacity style={styles.validateBtn} onPress={handleValidateSheet}>
                <Upload color={TK.white} size={18} />
                <Text style={styles.validateBtnText}>Validate Sheet & Preview Marks</Text>
              </TouchableOpacity>
            </ScrollView>
          ) : (
            <View style={{ flex: 1 }}>
              {/* Requirement 3: Import Validation Stats */}
              {validationResult ? (
                <View style={styles.statsCard}>
                  <View style={styles.statBox}>
                    <Text style={styles.statValSuccess}>{validationResult.validCount}</Text>
                    <Text style={styles.statLbl}>Valid Questions</Text>
                  </View>

                  <View style={styles.statBox}>
                    <Text style={validationResult.errorCount > 0 ? styles.statValError : styles.statValMuted}>
                      {validationResult.errorCount}
                    </Text>
                    <Text style={styles.statLbl}>Questions With Errors</Text>
                  </View>

                  <View style={styles.statBox}>
                    <Text style={styles.statValMarks}>{validationResult.totalMarks}</Text>
                    <Text style={styles.statLbl}>Total Marks</Text>
                  </View>
                </View>
              ) : null}

              {/* Requirement 4: Preview Question List */}
              <ScrollView style={{ flex: 1 }} contentContainerStyle={{ paddingBottom: 20 }}>
                {validationResult?.rows.map((row, idx) => (
                  <View
                    key={idx}
                    style={[
                      styles.previewCard,
                      row.isValid ? styles.cardValid : styles.cardError,
                    ]}
                  >
                    <View style={styles.previewHeader}>
                      <Text style={styles.previewNumber}>Question {row.rowNumber}</Text>
                      {row.isValid ? (
                        <View style={styles.marksChip}>
                          <Text style={styles.marksChipText}>+{row.marks} Marks</Text>
                        </View>
                      ) : (
                        <View style={styles.errorPill}>
                          <AlertTriangle size={12} color={TK.red500} />
                          <Text style={styles.errorPillText}>Invalid Row</Text>
                        </View>
                      )}
                    </View>

                    {row.isValid ? (
                      <>
                        <Text style={styles.previewQuestionText}>{row.questionText}</Text>
                        <Text style={styles.previewMetaText}>
                          Correct Answer: <Text style={{ fontWeight: "700", color: TK.emerald600 }}>{row.correctAnswer}</Text> • Marks: <Text style={{ fontWeight: "800", color: TK.primary }}>{row.marks}</Text>
                        </Text>
                      </>
                    ) : (
                      <Text style={styles.errorReasonText}>{row.errorReason}</Text>
                    )}
                  </View>
                ))}
              </ScrollView>

              {/* Bottom Actions */}
              <View style={styles.bottomActionsRow}>
                <TouchableOpacity
                  style={styles.backBtn}
                  onPress={() => setStep("input")}
                  disabled={importing}
                >
                  <Text style={styles.backBtnText}>Edit Sheet</Text>
                </TouchableOpacity>

                <TouchableOpacity
                  style={[
                    styles.publishBtn,
                    (importing || !validationResult || validationResult.validCount === 0) && { opacity: 0.5 },
                  ]}
                  onPress={handleConfirmImport}
                  disabled={importing || !validationResult || validationResult.validCount === 0}
                >
                  {importing ? (
                    <ActivityIndicator color={TK.white} />
                  ) : (
                    <>
                      <CheckCircle2 color={TK.white} size={16} />
                      <Text style={styles.publishBtnText}>
                        Publish {validationResult?.validCount || 0} Questions ({validationResult?.totalMarks || 0} Marks)
                      </Text>
                    </>
                  )}
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  overlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.6)",
    justifyContent: "center",
    padding: 16,
  },
  content: {
    height: "85%",
    backgroundColor: TK.white,
    borderRadius: 24,
    padding: 20,
  },
  header: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 14,
    paddingBottom: 12,
    borderBottomWidth: 1,
    borderBottomColor: TK.slate100,
  },
  title: {
    fontSize: 17,
    fontWeight: "800",
    color: TK.slate900,
  },
  closeBtn: {
    padding: 6,
    borderRadius: 8,
    backgroundColor: TK.slate100,
  },
  sectionSubtitle: {
    fontSize: 12,
    color: TK.slate500,
    marginBottom: 12,
    lineHeight: 18,
  },
  sheetTextArea: {
    backgroundColor: TK.canvas,
    borderRadius: 14,
    borderWidth: 1,
    borderColor: TK.slate200,
    padding: 14,
    height: 240,
    fontSize: 12,
    color: TK.slate900,
    fontFamily: "monospace",
    textAlignVertical: "top",
  },
  sampleTemplateBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    backgroundColor: TK.amber50,
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderRadius: 10,
    borderWidth: 1,
    borderColor: TK.amber200,
    marginVertical: 12,
  },
  sampleTemplateText: {
    fontSize: 12,
    fontWeight: "700",
    color: TK.amber600,
  },
  validateBtn: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8,
    backgroundColor: TK.primary,
    height: 48,
    borderRadius: 14,
    marginTop: 6,
  },
  validateBtnText: {
    color: TK.white,
    fontSize: 14,
    fontWeight: "700",
  },
  statsCard: {
    flexDirection: "row",
    backgroundColor: TK.canvas,
    borderRadius: 16,
    padding: 14,
    justifyContent: "space-around",
    borderWidth: 1,
    borderColor: TK.slate200,
    marginBottom: 14,
  },
  statBox: {
    alignItems: "center",
  },
  statValSuccess: {
    fontSize: 20,
    fontWeight: "800",
    color: TK.emerald600,
  },
  statValError: {
    fontSize: 20,
    fontWeight: "800",
    color: TK.red500,
  },
  statValMuted: {
    fontSize: 20,
    fontWeight: "800",
    color: TK.slate500,
  },
  statValMarks: {
    fontSize: 20,
    fontWeight: "800",
    color: TK.primary,
  },
  statLbl: {
    fontSize: 10,
    fontWeight: "700",
    color: TK.slate500,
    marginTop: 2,
  },
  previewCard: {
    backgroundColor: TK.white,
    borderRadius: 14,
    padding: 12,
    marginBottom: 10,
    borderWidth: 1,
    borderColor: TK.slate200,
  },
  cardValid: {
    borderColor: "rgba(16, 185, 129, 0.3)",
    backgroundColor: TK.green50,
  },
  cardError: {
    borderColor: "rgba(239, 68, 68, 0.3)",
    backgroundColor: TK.red50,
  },
  previewHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 6,
  },
  previewNumber: {
    fontSize: 13,
    fontWeight: "800",
    color: TK.slate900,
  },
  marksChip: {
    backgroundColor: TK.emerald50,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  marksChipText: {
    fontSize: 11,
    fontWeight: "800",
    color: TK.emerald600,
  },
  errorPill: {
    flexDirection: "row",
    alignItems: "center",
    gap: 4,
    backgroundColor: TK.red50,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: 6,
  },
  errorPillText: {
    fontSize: 11,
    fontWeight: "800",
    color: TK.red500,
  },
  previewQuestionText: {
    fontSize: 13,
    fontWeight: "600",
    color: TK.slate800,
    marginBottom: 4,
  },
  previewMetaText: {
    fontSize: 11,
    color: TK.slate500,
  },
  errorReasonText: {
    fontSize: 12,
    fontWeight: "600",
    color: TK.red600,
    lineHeight: 16,
  },
  bottomActionsRow: {
    flexDirection: "row",
    gap: 10,
    paddingTop: 12,
    borderTopWidth: 1,
    borderTopColor: TK.slate100,
  },
  backBtn: {
    paddingHorizontal: 16,
    height: 46,
    borderRadius: 12,
    backgroundColor: TK.slate100,
    alignItems: "center",
    justifyContent: "center",
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: TK.slate600,
  },
  publishBtn: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 6,
    height: 46,
    borderRadius: 12,
    backgroundColor: TK.primary,
  },
  publishBtnText: {
    fontSize: 14,
    fontWeight: "700",
    color: TK.white,
  },
});
