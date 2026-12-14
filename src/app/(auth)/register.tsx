import React, { useState, useEffect } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  ScrollView,
  Keyboard,
} from "react-native";
import { useRouter } from "expo-router";
import { createUserWithEmailAndPassword } from "firebase/auth";
import { doc, setDoc } from "firebase/firestore";
import { auth, db } from "../../lib/firebase";
import { useAuthStore } from "../../stores/auth-store";
import { ZEEPREP_THEME } from "../../constants/theme";
import {
  BookOpen,
  UserCheck,
  GraduationCap,
  ArrowRight,
  ArrowLeft,
  Mail,
  Lock,
  User,
  Phone,
  School,
  CheckCircle2,
} from "lucide-react-native";
import { getSubjectsForGrade, ALL_GRADES } from "../../constants/academic-subjects";
import { getSchools } from "../../services/firestore";
import { C } from "../../constants/tokens";

export default function RegisterScreen() {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);

  const [role, setRole] = useState<"student" | "teacher">("student");

  // Common Fields
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [phone, setPhone] = useState("");

  // Academic Fields
  const [board, setBoard] = useState("CBSE");
  const [grade, setGrade] = useState("Grade 10");
  const [section, setSection] = useState("A");
  const [subject, setSubject] = useState("Physics");

  const [schools, setSchools] = useState<{ id: string; name: string }[]>([]);
  const [schoolId, setSchoolId] = useState("");
  const [loading, setLoading] = useState(false);

  useEffect(() => {
    getSchools().then(setSchools).catch(() => setSchools([]));
  }, []);
  const [errorMessage, setErrorMessage] = useState("");
  const [successMessage, setSuccessMessage] = useState("");
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  useEffect(() => {
    const showSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillShow" : "keyboardDidShow",
      () => setIsKeyboardVisible(true)
    );
    const hideSub = Keyboard.addListener(
      Platform.OS === "ios" ? "keyboardWillHide" : "keyboardDidHide",
      () => setIsKeyboardVisible(false)
    );
    return () => {
      showSub.remove();
      hideSub.remove();
    };
  }, []);

  const handleRegister = async () => {
    if (!name.trim() || !email.trim() || !password.trim()) {
      setErrorMessage("Please complete all required fields.");
      return;
    }
    if (schools.length > 0 && !schoolId) {
      setErrorMessage("Please choose your school.");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    setSuccessMessage("");

    try {
      // 1. Create Firebase Auth user
      const userCredential = await createUserWithEmailAndPassword(auth, email.trim(), password);
      const uid = userCredential.user.uid;

      // 2. Claim a unique Login ID (ZP-STU-XXXXXX / ZP-TCH-XXXXXX, same format as the website).
      // Firestore rules only allow creating a loginIds document that does not exist yet, so a
      // collision fails instead of overwriting another user's mapping; we then retry.
      const prefix = role === "teacher" ? "ZP-TCH" : "ZP-STU";
      const alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
      let loginId = "";
      for (let attempt = 0; attempt < 6 && !loginId; attempt++) {
        let code = "";
        for (let i = 0; i < 6; i++) code += alphabet.charAt(Math.floor(Math.random() * alphabet.length));
        const candidate = `${prefix}-${code}`;
        try {
          await setDoc(doc(db, "loginIds", candidate), {
            email: email.trim().toLowerCase(),
            uid,
            role,
            createdAt: new Date().toISOString(),
          });
          loginId = candidate;
        } catch (claimErr: any) {
          if (!String(claimErr?.code || "").includes("permission-denied")) throw claimErr;
        }
      }
      if (!loginId) throw new Error("Could not allocate a Login ID. Please try again.");

      // 3. Create Firestore User Profile Document
      const newUserProfile = {
        uid,
        name: name.trim(),
        email: email.trim().toLowerCase(),
        loginId,
        role,
        phone: phone.trim() || null,
        board,
        grade,
        section,
        schoolId,
        schoolName: schools.find((sc) => sc.id === schoolId)?.name || "",
        subject: role === "teacher" ? subject : null,
        status: role === "teacher" ? ("pending" as const) : ("active" as const),
        approvalStatus: role === "teacher" ? ("pending" as const) : ("approved" as const),
        createdAt: new Date().toISOString(),
      };

      await setDoc(doc(db, "users", uid), newUserProfile);

      if (role === "teacher") {
        setSuccessMessage(`Account created! Your Faculty Login ID is: ${loginId}. Approval pending.`);
      } else {
        setUser(newUserProfile as any);
        router.replace("/(tabs)" as any);
      }
    } catch (error: any) {
      console.error("Register Error:", error);
      let msg = "Failed to create account. Please try again.";
      if (error.code === "auth/email-already-in-use") {
        msg = "An account with this email address already exists.";
      } else if (error.code === "auth/weak-password") {
        msg = "Password should be at least 6 characters.";
      }
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  return (
    <KeyboardAvoidingView
      style={styles.container}
      behavior={Platform.OS === "ios" ? "padding" : "height"}
      keyboardVerticalOffset={Platform.OS === "ios" ? 0 : 20}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          { paddingBottom: isKeyboardVisible ? 200 : 32 },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        {/* Back to Login */}
        <TouchableOpacity
          onPress={() => router.back()}
          style={styles.backBtn}
          activeOpacity={0.7}
        >
          <ArrowLeft size={20} color={ZEEPREP_THEME.colors.primary} />
          <Text style={styles.backBtnText}>Back to Sign In</Text>
        </TouchableOpacity>

        {/* Branding Header */}
        <View style={styles.header}>
          <Text style={styles.brandTitle}>Create ZeePrep Account</Text>
          <Text style={styles.brandSubtitle}>
            Join ZeePrep Diagnostic & Exam Platform
          </Text>
        </View>

        {/* Form Card */}
        <View style={styles.card}>
          {/* Role Tabs */}
          <View style={styles.roleTabGrid}>
            <TouchableOpacity
              style={[styles.roleTab, role === "student" && styles.roleTabActive]}
              onPress={() => {
                setRole("student");
                setErrorMessage("");
              }}
            >
              <GraduationCap
                size={18}
                color={role === "student" ? ZEEPREP_THEME.colors.primary : C.slate500}
              />
              <Text
                style={[
                  styles.roleTabText,
                  role === "student" && styles.roleTabTextActive,
                ]}
              >
                Student Registration
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.roleTab, role === "teacher" && styles.roleTabActive]}
              onPress={() => {
                setRole("teacher");
                setErrorMessage("");
              }}
            >
              <UserCheck
                size={18}
                color={role === "teacher" ? ZEEPREP_THEME.colors.primary : C.slate500}
              />
              <Text
                style={[
                  styles.roleTabText,
                  role === "teacher" && styles.roleTabTextActive,
                ]}
              >
                Teacher Registration
              </Text>
            </TouchableOpacity>
          </View>

          {/* Success Banner */}
          {successMessage ? (
            <View style={styles.successBox}>
              <CheckCircle2 size={24} color={ZEEPREP_THEME.colors.success} />
              <Text style={styles.successText}>{successMessage}</Text>
              <TouchableOpacity
                style={styles.returnLoginBtn}
                onPress={() => router.replace("/(auth)/login" as any)}
              >
                <Text style={styles.returnLoginBtnText}>Return to Sign In</Text>
              </TouchableOpacity>
            </View>
          ) : (
            <View>
              {errorMessage ? (
                <View style={styles.errorBox}>
                  <Text style={styles.errorText}>{errorMessage}</Text>
                </View>
              ) : null}

              {/* Full Name */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Full Name *</Text>
                <View style={styles.inputWrapper}>
                  <User size={20} color={C.slate500} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    accessibilityLabel="Enter your full name" placeholder="Enter your full name"
                    placeholderTextColor={C.inkMuted}
                    value={name}
                    onChangeText={setName}
                  />
                </View>
              </View>

              {/* Email Address */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Email Address *</Text>
                <View style={styles.inputWrapper}>
                  <Mail size={20} color={C.slate500} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    accessibilityLabel="user@school.com" placeholder="user@school.com"
                    placeholderTextColor={C.inkMuted}
                    value={email}
                    onChangeText={setEmail}
                    keyboardType="email-address"
                    autoCapitalize="none"
                  />
                </View>
              </View>

              {/* Password */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Password *</Text>
                <View style={styles.inputWrapper}>
                  <Lock size={20} color={C.slate500} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    accessibilityLabel="Minimum 6 characters" placeholder="Minimum 6 characters"
                    placeholderTextColor={C.inkMuted}
                    secureTextEntry
                    value={password}
                    onChangeText={setPassword}
                  />
                </View>
              </View>

              {/* Phone Number */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Phone Number</Text>
                <View style={styles.inputWrapper}>
                  <Phone size={20} color={C.slate500} style={styles.inputIcon} />
                  <TextInput
                    style={styles.input}
                    accessibilityLabel="+91 9876543210" placeholder="+91 9876543210"
                    placeholderTextColor={C.inkMuted}
                    keyboardType="phone-pad"
                    value={phone}
                    onChangeText={setPhone}
                  />
                </View>
              </View>

              {/* Academic Grid */}
              <Text style={styles.sectionHeader}>Academic Scoping</Text>

              <View style={styles.academicRow}>
                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>Board</Text>
                  <View style={styles.inputWrapper}>
                    <School size={18} color={C.slate500} style={styles.inputIcon} />
                    <TextInput
                      style={styles.input}
                      value={board}
                      onChangeText={setBoard}
                    />
                  </View>
                </View>

                <View style={[styles.inputGroup, { flex: 1 }]}>
                  <Text style={styles.inputLabel}>Section</Text>
                  <View style={styles.inputWrapper}>
                    <TextInput
                      style={styles.input}
                      value={section}
                      onChangeText={setSection}
                      accessibilityLabel="e.g. A" placeholder="e.g. A"
                      placeholderTextColor={C.inkMuted}
                    />
                  </View>
                </View>
              </View>

              {schools.length > 0 && (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>School</Text>
                  <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 6, marginTop: 4 }}>
                    {schools.map((sc) => {
                      const isSel = schoolId === sc.id;
                      return (
                        <TouchableOpacity
                          key={sc.id}
                          accessibilityRole="radio"
                          accessibilityState={{ selected: isSel }}
                          style={[styles.roleTab, isSel && styles.roleTabActive, { flex: 0, paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 }]}
                          onPress={() => setSchoolId(sc.id)}
                        >
                          <Text style={[styles.roleTabText, isSel && styles.roleTabTextActive, { fontSize: 12 }]}>{sc.name}</Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </View>
              )}

              {/* Class / Grade Selector Pills */}
              <View style={styles.inputGroup}>
                <Text style={styles.inputLabel}>Grade / Class</Text>
                <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginTop: 4 }}>
                  <View style={{ flexDirection: "row", gap: 6 }}>
                    {ALL_GRADES.map((g) => {
                      const isSel = grade === `Grade ${g}` || grade === g;
                      return (
                        <TouchableOpacity
                          key={g}
                          style={[
                            styles.roleTab,
                            isSel && styles.roleTabActive,
                            { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8, minWidth: 68 },
                          ]}
                          onPress={() => {
                            setGrade(g);
                            const subs = getSubjectsForGrade(g);
                            if (subs.length > 0 && !subs.includes(subject)) {
                              setSubject(subs[0]);
                            }
                          }}
                        >
                          <Text style={[styles.roleTabText, isSel && styles.roleTabTextActive, { fontSize: 12 }]}>
                            Class {g}
                          </Text>
                        </TouchableOpacity>
                      );
                    })}
                  </View>
                </ScrollView>
              </View>

              {role === "teacher" ? (
                <View style={styles.inputGroup}>
                  <Text style={styles.inputLabel}>Assigned Teaching Subject (Class {grade})</Text>
                  <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ marginVertical: 6 }}>
                    <View style={{ flexDirection: "row", gap: 6 }}>
                      {getSubjectsForGrade(grade).map((sub) => {
                        const isSel = subject.trim().toLowerCase() === sub.trim().toLowerCase();
                        return (
                          <TouchableOpacity
                            key={sub}
                            style={[
                              styles.roleTab,
                              isSel && styles.roleTabActive,
                              { paddingVertical: 8, paddingHorizontal: 12, borderRadius: 8 },
                            ]}
                            onPress={() => setSubject(sub)}
                          >
                            <Text style={[styles.roleTabText, isSel && styles.roleTabTextActive, { fontSize: 12 }]}>
                              {sub}
                            </Text>
                          </TouchableOpacity>
                        );
                      })}
                    </View>
                  </ScrollView>
                  <View style={styles.inputWrapper}>
                    <TextInput
                      style={styles.input}
                      value={subject}
                      onChangeText={setSubject}
                      accessibilityLabel="e.g. Mathematics" placeholder="e.g. Mathematics"
                      placeholderTextColor={C.inkMuted}
                    />
                  </View>
                </View>
              ) : null}

              {/* Submit Registration */}
              <TouchableOpacity
                style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
                onPress={handleRegister}
                disabled={loading}
                activeOpacity={0.85}
              >
                {loading ? (
                  <ActivityIndicator color={C.white} />
                ) : (
                  <View style={styles.btnContent}>
                    <Text style={styles.submitBtnText}>
                      {role === "teacher" ? "Submit Teacher Application" : "Complete Registration"}
                    </Text>
                    <ArrowRight size={20} color={C.white} />
                  </View>
                )}
              </TouchableOpacity>

              {/* Legal Footer Links */}
              <View style={{ flexDirection: "row", alignItems: "center", justifyContent: "center", marginTop: 18, gap: 8, flexWrap: "wrap" }}>
                <TouchableOpacity onPress={() => router.push("/privacy-policy" as any)} activeOpacity={0.7}>
                  <Text style={{ fontSize: 12, fontWeight: "600", color: C.slate500, textDecorationLine: "underline" }}>Privacy Policy</Text>
                </TouchableOpacity>
                <Text style={{ fontSize: 12, color: C.inkMuted }}>•</Text>
                <TouchableOpacity onPress={() => router.push("/terms" as any)} activeOpacity={0.7}>
                  <Text style={{ fontSize: 12, fontWeight: "600", color: C.slate500, textDecorationLine: "underline" }}>Terms & Conditions</Text>
                </TouchableOpacity>
                <Text style={{ fontSize: 12, color: C.inkMuted }}>•</Text>
                <TouchableOpacity onPress={() => router.push("/delete-account" as any)} activeOpacity={0.7}>
                  <Text style={{ fontSize: 12, fontWeight: "600", color: C.slate500, textDecorationLine: "underline" }}>Data Safety</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: ZEEPREP_THEME.colors.background,
  },
  scrollContent: {
    paddingHorizontal: 20,
    paddingVertical: 32,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    marginBottom: 20,
  },
  backBtnText: {
    fontSize: 14,
    fontWeight: "600",
    color: ZEEPREP_THEME.colors.primary,
  },
  header: {
    marginBottom: 20,
  },
  brandTitle: {
    fontSize: 22,
    fontWeight: "800",
    color: ZEEPREP_THEME.colors.textPrimary,
  },
  brandSubtitle: {
    fontSize: 13,
    color: ZEEPREP_THEME.colors.textSecondary,
    marginTop: 4,
  },
  card: {
    backgroundColor: ZEEPREP_THEME.colors.surface,
    borderRadius: 24,
    padding: 24,
    borderWidth: 1,
    borderColor: ZEEPREP_THEME.colors.border,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.04,
    shadowRadius: 12,
    elevation: 2,
  },
  roleTabGrid: {
    flexDirection: "row",
    backgroundColor: C.slate100,
    borderRadius: 14,
    padding: 4,
    marginBottom: 20,
  },
  roleTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 10,
    borderRadius: 10,
    gap: 6,
  },
  roleTabActive: {
    backgroundColor: C.white,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.05,
    shadowRadius: 4,
    elevation: 1,
  },
  roleTabText: {
    fontSize: 12,
    fontWeight: "600",
    color: C.slate500,
  },
  roleTabTextActive: {
    color: ZEEPREP_THEME.colors.primary,
    fontWeight: "700",
  },
  errorBox: {
    backgroundColor: ZEEPREP_THEME.colors.errorLight,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.2)",
    borderRadius: 12,
    padding: 12,
    marginBottom: 16,
  },
  errorText: {
    color: ZEEPREP_THEME.colors.error,
    fontSize: 13,
    textAlign: "center",
  },
  inputGroup: {
    marginBottom: 14,
  },
  inputLabel: {
    fontSize: 13,
    fontWeight: "600",
    color: ZEEPREP_THEME.colors.textPrimary,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.canvas,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: ZEEPREP_THEME.colors.border,
    paddingHorizontal: 14,
  },
  inputIcon: {
    marginRight: 8,
  },
  input: {
    flex: 1,
    height: 46,
    color: ZEEPREP_THEME.colors.textPrimary,
    fontSize: 14,
  },
  sectionHeader: {
    fontSize: 14,
    fontWeight: "700",
    color: ZEEPREP_THEME.colors.textPrimary,
    marginTop: 8,
    marginBottom: 12,
  },
  academicRow: {
    flexDirection: "row",
    gap: 12,
  },
  submitBtn: {
    backgroundColor: ZEEPREP_THEME.colors.primary,
    borderRadius: 14,
    height: 50,
    alignItems: "center",
    justifyContent: "center",
    marginTop: 16,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  btnContent: {
    flexDirection: "row",
    alignItems: "center",
    gap: 8,
  },
  submitBtnText: {
    color: C.white,
    fontSize: 15,
    fontWeight: "700",
  },
  successBox: {
    alignItems: "center",
    paddingVertical: 20,
    gap: 12,
  },
  successText: {
    fontSize: 14,
    color: ZEEPREP_THEME.colors.textPrimary,
    textAlign: "center",
    lineHeight: 20,
  },
  returnLoginBtn: {
    backgroundColor: ZEEPREP_THEME.colors.primary,
    paddingHorizontal: 20,
    paddingVertical: 12,
    borderRadius: 12,
    marginTop: 12,
  },
  returnLoginBtnText: {
    color: C.white,
    fontWeight: "700",
    fontSize: 14,
  },
});
