import React, { useState, useEffect, useRef } from "react";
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
  Modal,
  useWindowDimensions,
  Keyboard,
  Pressable,
} from "react-native";
import { useRouter } from "expo-router";
import { signInWithEmailAndPassword, signOut } from "firebase/auth";
import { auth } from "../../lib/firebase";
import { getUserByLoginId, getUserProfile } from "../../services/firestore";
import { sendPasswordReset } from "../../services/auth";
import { useAuthStore } from "../../stores/auth-store";
import { ZEEPREP_THEME } from "../../constants/theme";
import {
  LogIn,
  Eye,
  EyeOff,
  UserCheck,
  GraduationCap,
  X,
  Mail,
  Check,
  Lock,
} from "lucide-react-native";
import Svg, {
  Defs,
  LinearGradient,
  Stop,
  Path,
  Rect,
  Circle,
  Polygon,
} from "react-native-svg";
import { AnimatedExamIllustration } from "../../components/AnimatedExamIllustration";
import { C } from "../../constants/tokens";

function ZeePrepLogoSvg({ size = 42 }: { size?: number }) {
  return (
    <View style={{ width: size, height: size }}>
      <Svg viewBox="0 0 512 512" style={{ width: "100%", height: "100%" }}>
        <Defs>
          <LinearGradient id="zpBg" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={C.primary} />
            <Stop offset="50%" stopColor={C.indigo700} />
            <Stop offset="100%" stopColor={C.indigo800} />
          </LinearGradient>
          <LinearGradient id="zpGold" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={C.amber400} />
            <Stop offset="50%" stopColor={C.amber500} />
          </LinearGradient>
          <LinearGradient id="zpSparkle" x1="0%" y1="0%" x2="100%" y2="100%">
            <Stop offset="0%" stopColor={C.white} />
            <Stop offset="100%" stopColor={C.indigo100} />
          </LinearGradient>
        </Defs>

        {/* Background Badge Shield */}
        <Rect x="32" y="32" width="448" height="448" rx="112" fill="url(#zpBg)" />
        <Rect
          x="40"
          y="40"
          width="432"
          height="432"
          rx="104"
          fill="none"
          stroke={C.indigo400}
          strokeWidth="10"
          strokeOpacity={0.4}
        />

        {/* Cap Roof */}
        <Polygon points="256,112 400,184 256,256 112,184" fill="url(#zpGold)" />

        {/* Cap Base */}
        <Path
          d="M168,218 L168,280 C168,320 206,344 256,344 C306,344 344,320 344,280 L344,218 L256,262 Z"
          fill={C.white}
          fillOpacity={0.95}
        />

        {/* Zee Z Stroke */}
        <Path
          d="M200,168 L312,168 L224,248 L312,248"
          fill="none"
          stroke={C.indigo950}
          strokeWidth="22"
          strokeLinecap="round"
          strokeLinejoin="round"
        />

        {/* Golden Academic Distinction Seal */}
        <Circle cx="392" cy="144" r="22" fill="url(#zpGold)" />
        <Circle cx="392" cy="144" r="16" fill="none" stroke={C.white} strokeWidth="2.5" strokeOpacity={0.8} />
        <Path d="M386 144 L390 148 L398 140" stroke={C.indigo950} strokeWidth="3" strokeLinecap="round" strokeLinejoin="round" />
      </Svg>
    </View>
  );
}

export default function LoginScreen() {
  const router = useRouter();
  const setUser = useAuthStore((state) => state.setUser);
  const { width } = useWindowDimensions();

  const isSmallScreen = width < 360;
  const isDesktopWeb = Platform.OS === "web" && width >= 860;

  const [activeTab, setActiveTab] = useState<"teacher" | "student">("teacher");
  const [identifier, setIdentifier] = useState("");
  const [password, setPassword] = useState("");
  const [rememberMe, setRememberMe] = useState(true);
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [isFormActive, setIsFormActive] = useState(false);
  const [isKeyboardVisible, setIsKeyboardVisible] = useState(false);

  // Focus States for instant highlight
  const [isIdentifierFocused, setIsIdentifierFocused] = useState(false);
  const [isPasswordFocused, setIsPasswordFocused] = useState(false);

  const identifierInputRef = useRef<TextInput>(null);
  const passwordInputRef = useRef<TextInput>(null);

  // Forgot Password Modal
  const [showForgotModal, setShowForgotModal] = useState(false);
  const [forgotEmail, setForgotEmail] = useState("");
  const [forgotSuccess, setForgotSuccess] = useState(false);
  const [forgotSending, setForgotSending] = useState(false);
  const [forgotError, setForgotError] = useState("");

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

  const handleLogin = async () => {
    if (!identifier.trim() || !password.trim()) {
      setErrorMessage("Please enter both your ID/Email and password.");
      return;
    }

    setLoading(true);
    setErrorMessage("");

    try {
      let emailToAuth = identifier.trim();

      // If user provided a Login ID instead of email, resolve it
      if (!identifier.includes("@")) {
        const profile = await getUserByLoginId(identifier.trim());
        if (!profile || !profile.email) {
          setErrorMessage(
            `No account found with Login ID "${identifier}". Please verify or use your email.`
          );
          setLoading(false);
          return;
        }
        emailToAuth = profile.email;
      }

      // Authenticate with Firebase
      const cred = await signInWithEmailAndPassword(auth, emailToAuth, password);

      if (cred.user) {
        const userProf = await getUserProfile(cred.user.uid);
        if (!userProf) {
          await signOut(auth).catch(() => {});
          setErrorMessage("No ZeePrep profile exists for this account. Please contact your school administrator.");
          setLoading(false);
          return;
        }
        if (userProf.status && userProf.status !== "active") {
          await signOut(auth).catch(() => {});
          setErrorMessage(
            userProf.status === "pending"
              ? "Your account is awaiting administrator approval."
              : "Your account is disabled. Please contact your school administrator."
          );
          setLoading(false);
          return;
        }
        setUser(userProf);
        if (userProf.role === "superadmin" || userProf.role === "admin") {
          router.replace("/(superadmin)" as any);
        } else if (userProf.role === "teacher") {
          router.replace("/(teacher)" as any);
        } else {
          router.replace("/(tabs)" as any);
        }
      }
    } catch (error: any) {
      console.error("Login Error:", error);
      let msg = "Failed to sign in. Please verify your credentials.";
      if (error.code === "auth/invalid-credential" || error.code === "auth/wrong-password") {
        msg = "Invalid password or ID. Please check your credentials.";
      } else if (error.code === "auth/user-not-found") {
        msg = "No account registered with this email or ID.";
      } else if (error.code === "auth/too-many-requests") {
        msg = "Too many failed attempts. Please try again shortly.";
      }
      setErrorMessage(msg);
    } finally {
      setLoading(false);
    }
  };

  const renderFormCard = () => (
    <View style={[styles.card, width < 600 && { padding: 18 }, isSmallScreen && { padding: 14, borderRadius: 16 }]}>
      {/* 1. Role Selection Tabs (Pill Grid) */}
      <View style={styles.roleTabGrid}>
        <TouchableOpacity
          style={[
            styles.roleTab,
            activeTab === "teacher" && styles.roleTabActiveTeacher,
          ]}
          onPress={() => {
            setActiveTab("teacher");
            setErrorMessage("");
          }}
          activeOpacity={0.85}
        >
          <UserCheck
            size={18}
            color={activeTab === "teacher" ? C.primary : C.slate500}
          />
          <Text
            style={[
              styles.roleTabText,
              activeTab === "teacher" && styles.roleTabTextActiveTeacher,
            ]}
          >
            Teacher Login
          </Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.roleTab,
            activeTab === "student" && styles.roleTabActiveStudent,
          ]}
          onPress={() => {
            setActiveTab("student");
            setErrorMessage("");
          }}
          activeOpacity={0.85}
        >
          <GraduationCap
            size={18}
            color={activeTab === "student" ? C.violet600 : C.slate500}
          />
          <Text
            style={[
              styles.roleTabText,
              activeTab === "student" && styles.roleTabTextActiveStudent,
            ]}
          >
            Student Login
          </Text>
        </TouchableOpacity>
      </View>

      {/* 2. Portal Title & Instruction Subtitle */}
      <View style={styles.cardHeaderArea}>
        <Text style={styles.cardTitle}>
          {activeTab === "teacher" ? "Teacher Portal Login" : "Student Portal Login"}
        </Text>
        <Text style={styles.cardSub}>
          {activeTab === "teacher"
            ? "Sign in with your email or Login ID (e.g. ZP-TCH-7K4M92)"
            : "Sign in with your email or Login ID (e.g. ZP-STU-1101)"}
        </Text>
      </View>

      {/* Error Message Banner */}
      {errorMessage ? (
        <View style={styles.errorBox}>
          <Text style={styles.errorText}>{errorMessage}</Text>
        </View>
      ) : null}

      {/* 3. Input: LOGIN ID OR EMAIL */}
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>LOGIN ID OR EMAIL</Text>
        <Pressable
          style={[
            styles.inputWrapper,
            isIdentifierFocused && styles.inputWrapperFocused,
          ]}
          onPress={() => identifierInputRef.current?.focus()}
        >
          <Mail size={18} color={isIdentifierFocused ? C.primary : C.slate400} style={{ marginRight: 12 }} />
          <TextInput
            ref={identifierInputRef}
            style={[
              styles.input,
              Platform.OS === "web" && ({ outlineStyle: "none", cursor: "text" } as any),
            ]}
            accessibilityLabel={
              activeTab === "teacher"
                ? "teacher@school.com or Login ID"
                : "student@school.com or Login ID"
            } placeholder={
              activeTab === "teacher"
                ? "teacher@school.com or Login ID"
                : "student@school.com or Login ID"
            }
            placeholderTextColor={C.inkMuted}
            value={identifier}
            onChangeText={setIdentifier}
            onFocus={() => {
              setIsIdentifierFocused(true);
              setIsFormActive(true);
            }}
            onBlur={() => setIsIdentifierFocused(false)}
            autoCapitalize="none"
            keyboardType="email-address"
            autoCorrect={false}
          />
        </Pressable>
      </View>

      {/* 4. Input: PASSWORD */}
      <View style={styles.inputGroup}>
        <Text style={styles.inputLabel}>PASSWORD</Text>
        <Pressable
          style={[
            styles.inputWrapper,
            isPasswordFocused && styles.inputWrapperFocused,
          ]}
          onPress={() => passwordInputRef.current?.focus()}
        >
          <Lock size={18} color={isPasswordFocused ? C.primary : C.slate400} style={{ marginRight: 12 }} />
          <TextInput
            ref={passwordInputRef}
            style={[
              styles.input,
              Platform.OS === "web" && ({ outlineStyle: "none", cursor: "text" } as any),
            ]}
            accessibilityLabel="Enter your password" placeholder="Enter your password"
            placeholderTextColor={C.inkMuted}
            secureTextEntry={!showPassword}
            value={password}
            onChangeText={setPassword}
            onFocus={() => {
              setIsPasswordFocused(true);
              setIsFormActive(true);
            }}
            onBlur={() => setIsPasswordFocused(false)}
            autoCapitalize="none"
            autoCorrect={false}
            onSubmitEditing={handleLogin}
          />
          <TouchableOpacity
            onPress={() => setShowPassword(!showPassword)}
            style={styles.eyeBtn}
            activeOpacity={0.7}
          >
            {showPassword ? (
              <EyeOff size={19} color={C.inkMuted} />
            ) : (
              <Eye size={19} color={C.inkMuted} />
            )}
          </TouchableOpacity>
        </Pressable>
      </View>

      {/* 5. Remember Me Checkbox & Forgot Password Link */}
      <View style={styles.optionsRow}>
        <TouchableOpacity
          style={styles.rememberMeGroup}
          onPress={() => setRememberMe(!rememberMe)}
          activeOpacity={0.8}
        >
          <View style={[styles.customCheckbox, rememberMe && styles.customCheckboxChecked]}>
            {rememberMe && <Check size={13} color={C.white} strokeWidth={3} />}
          </View>
          <Text style={styles.rememberMeText}>Remember me for 30 days</Text>
        </TouchableOpacity>

        <TouchableOpacity
          onPress={() => {
            setForgotEmail(identifier.includes("@") ? identifier : "");
            setShowForgotModal(true);
            setForgotSuccess(false);
          }}
          activeOpacity={0.7}
        >
          <Text style={styles.forgotLink}>Forgot Password?</Text>
        </TouchableOpacity>
      </View>

      {/* 6. Primary Action Button */}
      <TouchableOpacity
        style={[
          styles.submitButton,
          activeTab === "teacher" ? styles.submitBtnTeacher : styles.submitBtnStudent,
          loading && styles.submitButtonDisabled,
        ]}
        onPress={handleLogin}
        disabled={loading}
        activeOpacity={0.85}
      >
        {loading ? (
          <ActivityIndicator color={C.white} />
        ) : (
          <Text style={styles.submitButtonText}>
            Log In as {activeTab === "teacher" ? "Teacher" : "Student"}
          </Text>
        )}
      </TouchableOpacity>

      {/* 7. Bottom Registration Banner & Outlined Button */}
      <View style={styles.registerContainer}>
        <Text style={styles.registerPrompt}>
          {activeTab === "teacher" ? "New teacher? Create your account" : "New student? Create your account"}
        </Text>
        <TouchableOpacity
          style={styles.registerOutlineBtn}
          onPress={() => router.push("/(auth)/register" as any)}
          activeOpacity={0.75}
        >
          <Text style={styles.registerOutlineBtnText}>
            Register as {activeTab === "teacher" ? "Teacher" : "Student"}
          </Text>
        </TouchableOpacity>
      </View>

      {/* 8. Legal Footer (Privacy Policy, Terms, Data Safety) */}
      <View style={styles.legalLinksRow}>
        <TouchableOpacity
          onPress={() => router.push("/privacy-policy" as any)}
          activeOpacity={0.7}
        >
          <Text style={styles.legalLinkText}>Privacy Policy</Text>
        </TouchableOpacity>
        <Text style={styles.legalDotText}>•</Text>
        <TouchableOpacity
          onPress={() => router.push("/terms" as any)}
          activeOpacity={0.7}
        >
          <Text style={styles.legalLinkText}>Terms & Conditions</Text>
        </TouchableOpacity>
        <Text style={styles.legalDotText}>•</Text>
        <TouchableOpacity
          onPress={() => router.push("/delete-account" as any)}
          activeOpacity={0.7}
        >
          <Text style={styles.legalLinkText}>Data Safety</Text>
        </TouchableOpacity>
      </View>
    </View>
  );

  // ==========================================
  // DESKTOP WEBSITE 50/50 SPLIT LAYOUT
  // ==========================================
  if (isDesktopWeb) {
    return (
      <View style={styles.desktopLayoutRoot}>
        {/* Left Side: Clean Gray Background with Animated Exam Illustration */}
        <View style={styles.desktopLeftCol}>
          <View style={styles.illustrationWrapper}>
            <AnimatedExamIllustration isFormActive={isFormActive} />
          </View>
        </View>

        {/* Right Side: Centered Login Card with Top ZeePrep Branding */}
        <ScrollView
          style={styles.desktopRightCol}
          contentContainerStyle={styles.desktopRightColContent}
          keyboardShouldPersistTaps="handled"
        >
            <View
              style={{ width: "100%", maxWidth: 580, display: "flex", flexDirection: "column" } as any}
              {...(Platform.OS === "web" ? {
                onMouseEnter: () => setIsFormActive(true),
                onMouseLeave: () => setIsFormActive(false),
              } : {})}
            >
            {/* Top Brand Logo Header */}
            <View style={styles.desktopBrandHeader}>
              <View style={styles.brandTitleRow}>
                <ZeePrepLogoSvg size={64} />
                <View style={styles.brandTextGroup}>
                  <View style={styles.brandNameRow}>
                    <Text style={styles.brandZee}>Zee</Text>
                    <Text style={styles.brandPrep}>Prep</Text>
                  </View>
                  <Text style={styles.brandTagline}>SMART LMS PLATFORM</Text>
                </View>
              </View>
              <Text style={styles.brandPortalSub}>
                Intelligent Productivity & Diagnostic Portal
              </Text>
            </View>

            {/* Login Card Component */}
            {renderFormCard()}
          </View>
        </ScrollView>

        {/* Forgot Password Modal */}
        <Modal visible={showForgotModal} transparent animationType="fade">
          <View style={styles.modalOverlay}>
            <View style={styles.modalContent}>
              <View style={styles.modalHeader}>
                <Text style={styles.modalTitle}>Reset Password</Text>
                <TouchableOpacity onPress={() => setShowForgotModal(false)}>
                  <X size={22} color={C.slate500} />
                </TouchableOpacity>
              </View>

              {forgotSuccess ? (
                <View style={styles.forgotSuccessBox}>
                  <Text style={styles.forgotSuccessText}>
                    Password reset link sent! Check your email inbox.
                  </Text>
                  <TouchableOpacity
                    style={styles.closeForgotBtn}
                    onPress={() => {
                      setShowForgotModal(false);
                      setForgotSuccess(false);
                    }}
                  >
                    <Text style={styles.closeForgotBtnText}>Done</Text>
                  </TouchableOpacity>
                </View>
              ) : (
                <View>
                  <Text style={styles.modalSub}>
                    Enter your registered email address below to receive password reset instructions.
                  </Text>
                  <View style={styles.inputWrapper}>
                    <Mail size={18} color={C.slate500} style={{ marginRight: 10 }} />
                    <TextInput
                      style={styles.input}
                      accessibilityLabel="teacher@school.com" placeholder="teacher@school.com"
                      placeholderTextColor={C.inkMuted}
                      value={forgotEmail}
                      onChangeText={setForgotEmail}
                      autoCapitalize="none"
                      keyboardType="email-address"
                    />
                  </View>
                  <TouchableOpacity
                    style={styles.sendResetBtn}
                    onPress={() => setForgotSuccess(true)}
                  >
                    <Text style={styles.sendResetBtnText}>Send Reset Link</Text>
                  </TouchableOpacity>
                </View>
              )}
            </View>
          </View>
        </Modal>
      </View>
    );
  }

  // ==========================================
  // MOBILE / NATIVE SINGLE-COLUMN LAYOUT (FOR APK)
  // ==========================================
  return (
    <KeyboardAvoidingView
      style={styles.container}
      // Android already resizes the window for the keyboard (adjustResize); resizing here too
      // made the two fight and the screen flicker when a field got focus.
      behavior={Platform.OS === "ios" ? "padding" : undefined}
    >
      <ScrollView
        contentContainerStyle={[
          styles.scrollContent,
          {
            paddingHorizontal: isSmallScreen ? 10 : 16,
            paddingVertical: 16,
            paddingBottom: isKeyboardVisible ? (Platform.OS === "android" ? 24 : 120) : 16,
            alignItems: "center",
          },
        ]}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={{ width: "100%", maxWidth: 440 }}>
          {/* Top Brand Logo Header */}
          <View style={[styles.header, { marginBottom: isKeyboardVisible ? 12 : 8 }]}>
            <View style={styles.brandTitleRow}>
              <ZeePrepLogoSvg size={38} />
              <View style={styles.brandTextGroup}>
                <View style={styles.brandNameRow}>
                  <Text style={styles.brandZee}>Zee</Text>
                  <Text style={styles.brandPrep}>Prep</Text>
                </View>
                <Text style={styles.brandTagline}>SMART LMS PLATFORM</Text>
              </View>
            </View>
            <Text style={styles.brandPortalSub}>
              Intelligent Productivity & Diagnostic Portal
            </Text>

            {/* Stays visible (compact) while typing so the character's reaction can be seen. */}
            <View style={{ width: "100%", alignItems: "center", justifyContent: "center", alignSelf: "center", marginVertical: 0 }}>
              <AnimatedExamIllustration isFormActive={isFormActive} compact={isKeyboardVisible} />
            </View>
          </View>

          {/* Form Card */}
          {renderFormCard()}
        </View>

        {/* Footer */}
        <View style={styles.footer}>
          <Text style={styles.footerText}>
            © {new Date().getFullYear()} ZeePrep. All rights reserved.
          </Text>
        </View>
      </ScrollView>

      {/* Forgot Password Modal */}
      <Modal visible={showForgotModal} transparent animationType="fade">
        <View style={styles.modalOverlay}>
          <View style={styles.modalContent}>
            <View style={styles.modalHeader}>
              <Text style={styles.modalTitle}>Reset Password</Text>
              <TouchableOpacity onPress={() => setShowForgotModal(false)}>
                <X size={24} color={C.slate500} />
              </TouchableOpacity>
            </View>

            {forgotSuccess ? (
              <View style={styles.forgotSuccessBox}>
                <Text style={styles.forgotSuccessText}>
                  Password reset link sent! Check your inbox.
                </Text>
                <TouchableOpacity
                  style={styles.closeForgotBtn}
                  onPress={() => {
                    setShowForgotModal(false);
                    setForgotSuccess(false);
                  }}
                >
                  <Text style={styles.closeForgotBtnText}>Done</Text>
                </TouchableOpacity>
              </View>
            ) : (
              <View>
                <Text style={styles.modalSub}>
                  Enter your registered email address below to receive password reset instructions.
                </Text>
                <View style={styles.inputWrapper}>
                  <Mail size={20} color={C.slate500} style={{ marginRight: 10 }} />
                  <TextInput
                    style={styles.input}
                    accessibilityLabel="teacher@school.com" placeholder="teacher@school.com"
                    placeholderTextColor={C.inkMuted}
                    value={forgotEmail}
                    onChangeText={setForgotEmail}
                    autoCapitalize="none"
                    keyboardType="email-address"
                  />
                </View>
                {forgotError ? <Text style={{ color: C.red600, fontSize: 13, marginTop: 8 }}>{forgotError}</Text> : null}
                <TouchableOpacity
                  style={styles.sendResetBtn}
                  disabled={forgotSending}
                  onPress={async () => {
                    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(forgotEmail.trim())) {
                      setForgotError("Enter the email address you registered with.");
                      return;
                    }
                    setForgotSending(true);
                    setForgotError("");
                    const res = await sendPasswordReset(forgotEmail);
                    setForgotSending(false);
                    if (res.success) setForgotSuccess(true);
                    else setForgotError(res.message || "Could not send the reset email. Try again.");
                  }}
                >
                  <Text style={styles.sendResetBtnText}>{forgotSending ? "Sending…" : "Send Reset Link"}</Text>
                </TouchableOpacity>
              </View>
            )}
          </View>
        </View>
      </Modal>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  // Mobile / Native Root
  container: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  scrollContent: {
    flexGrow: 1,
    justifyContent: "center",
  },
  header: {
    alignItems: "center",
    marginBottom: 16,
  },

  // 50/50 Desktop Layout
  desktopLayoutRoot: {
    flex: 1,
    flexDirection: "row",
    minHeight: "100vh" as any,
    backgroundColor: C.white,
  },
  desktopLeftCol: {
    flex: 1.15,
    backgroundColor: C.canvas,
    borderRightWidth: 1,
    borderRightColor: C.slate200,
    alignItems: "center",
    justifyContent: "center",
    padding: 24,
  },
  illustrationWrapper: {
    width: "100%",
    maxWidth: 880,
    alignItems: "center",
    justifyContent: "center",
  },
  desktopRightCol: {
    flex: 1,
    backgroundColor: C.white,
  },
  desktopRightColContent: {
    flexGrow: 1,
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 40,
    paddingHorizontal: 32,
  },

  // Brand Logo Header Elements
  desktopBrandHeader: {
    alignItems: "center",
    marginBottom: 24,
  },
  brandTitleRow: {
    flexDirection: "row",
    alignItems: "center",
    gap: 14,
  },
  brandTextGroup: {
    justifyContent: "center",
  },
  brandNameRow: {
    flexDirection: "row",
    alignItems: "center",
  },
  brandZee: {
    fontSize: 28,
    fontWeight: "900",
    color: C.primary,
    letterSpacing: -0.5,
  },
  brandPrep: {
    fontSize: 28,
    fontWeight: "900",
    color: C.slate900,
    letterSpacing: -0.5,
  },
  brandTagline: {
    fontSize: 11,
    fontWeight: "800",
    color: C.slate500,
    letterSpacing: 2,
    textTransform: "uppercase",
    marginTop: -2,
  },
  brandPortalSub: {
    fontSize: 13.5,
    fontWeight: "500",
    color: C.slate500,
    marginTop: 8,
    textAlign: "center",
  },

  // Card Container
  card: {
    backgroundColor: C.white,
    borderRadius: 28,
    paddingHorizontal: 38,
    paddingVertical: 38,
    borderWidth: 1,
    borderColor: C.slate200,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 8 },
    shadowOpacity: 0.08,
    shadowRadius: 24,
    elevation: 4,
  },

  // Role Tab Selector
  roleTabGrid: {
    flexDirection: "row",
    backgroundColor: C.slate100,
    borderRadius: 18,
    padding: 6,
    marginBottom: 24,
    gap: 6,
  },
  roleTab: {
    flex: 1,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    paddingVertical: 12,
    borderRadius: 14,
    gap: 10,
  },
  roleTabActiveTeacher: {
    backgroundColor: C.white,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  roleTabActiveStudent: {
    backgroundColor: C.white,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 1 },
    shadowOpacity: 0.08,
    shadowRadius: 3,
    elevation: 1,
  },
  roleTabText: {
    fontSize: 13.5,
    fontWeight: "700",
    color: C.slate500,
  },
  roleTabTextActiveTeacher: {
    color: C.primary,
    fontWeight: "800",
  },
  roleTabTextActiveStudent: {
    color: C.violet600,
    fontWeight: "800",
  },

  // Card Header Area
  cardHeaderArea: {
    alignItems: "center",
    marginBottom: 24,
  },
  cardTitle: {
    fontSize: 22,
    fontWeight: "900",
    color: C.slate900,
    letterSpacing: -0.5,
    textAlign: "center",
  },
  cardSub: {
    fontSize: 13,
    fontWeight: "500",
    color: C.slate500,
    textAlign: "center",
    marginTop: 6,
  },

  // Error Banner
  errorBox: {
    backgroundColor: C.red50,
    borderWidth: 1,
    borderColor: "rgba(239, 68, 68, 0.2)",
    borderRadius: 14,
    padding: 12,
    marginBottom: 18,
  },
  errorText: {
    color: C.red600,
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },

  // Inputs
  inputGroup: {
    marginBottom: 20,
  },
  inputLabel: {
    fontSize: 11.5,
    fontWeight: "800",
    color: C.slate600,
    letterSpacing: 0.6,
    marginBottom: 8,
    textTransform: "uppercase",
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.canvas,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: C.slate200,
    paddingHorizontal: 18,
    minHeight: 50,
    height: 50,
  },
  inputWrapperFocused: {
    borderColor: C.primary,
    backgroundColor: C.white,
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 0 },
    shadowOpacity: 0.15,
    shadowRadius: 6,
  },
  input: {
    flex: 1,
    fontSize: 15,
    color: C.slate900,
    fontWeight: "600",
    paddingVertical: 0,
    height: 46,
    textAlignVertical: "center",
    ...(Platform.OS === "android" ? { includeFontPadding: false } : {}),
  },
  eyeBtn: {
    padding: 10,
  },

  // Options Row: Checkbox & Forgot Password
  optionsRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 24,
    marginTop: 4,
  },
  rememberMeGroup: {
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
  },
  customCheckbox: {
    width: 22,
    height: 22,
    borderRadius: 6,
    borderWidth: 1.5,
    borderColor: C.slate300,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: C.white,
  },
  customCheckboxChecked: {
    backgroundColor: C.primary,
    borderColor: C.primary,
  },
  rememberMeText: {
    fontSize: 13,
    fontWeight: "600",
    color: C.slate600,
  },
  forgotLink: {
    fontSize: 13,
    fontWeight: "700",
    color: C.primary,
  },

  // Submit Buttons
  submitButton: {
    height: 50,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: C.primary,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.2,
    shadowRadius: 8,
    elevation: 3,
    marginBottom: 24,
  },
  submitBtnTeacher: {
    backgroundColor: C.primary,
  },
  submitBtnStudent: {
    backgroundColor: C.violet600,
  },
  submitButtonDisabled: {
    opacity: 0.6,
  },
  submitButtonText: {
    fontSize: 15,
    fontWeight: "900",
    color: C.white,
    letterSpacing: -0.2,
  },

  // Bottom Register
  registerContainer: {
    alignItems: "center",
    borderTopWidth: 1,
    borderTopColor: C.slate100,
    paddingTop: 22,
    gap: 12,
  },
  registerPrompt: {
    fontSize: 13,
    color: C.slate500,
    fontWeight: "600",
  },
  registerOutlineBtn: {
    paddingVertical: 12,
    paddingHorizontal: 20,
    borderRadius: 16,
    borderWidth: 1.5,
    borderColor: C.slate200,
    backgroundColor: C.white,
    width: "100%",
    alignItems: "center",
  },
  registerOutlineBtnText: {
    fontSize: 13.5,
    fontWeight: "800",
    color: C.slate900,
  },

  // Mobile Footer
  footer: {
    marginTop: 8,
    alignItems: "center",
    gap: 4,
  },
  footerText: {
    fontSize: 11,
    color: C.inkMuted,
    fontWeight: "500",
  },
  footerSubtext: {
    fontSize: 10,
    color: C.slate300,
    fontWeight: "500",
  },

  // Modal
  modalOverlay: {
    flex: 1,
    backgroundColor: "rgba(15, 23, 42, 0.5)",
    justifyContent: "center",
    alignItems: "center",
    padding: 20,
  },
  modalContent: {
    backgroundColor: C.white,
    borderRadius: 20,
    padding: 24,
    width: "100%",
    maxWidth: 400,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 10 },
    shadowOpacity: 0.15,
    shadowRadius: 20,
  },
  modalHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 12,
  },
  modalTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: C.slate900,
  },
  modalSub: {
    fontSize: 13,
    color: C.slate500,
    marginBottom: 16,
    lineHeight: 18,
  },
  sendResetBtn: {
    backgroundColor: C.primary,
    borderRadius: 12,
    paddingVertical: 12,
    alignItems: "center",
    marginTop: 16,
  },
  sendResetBtnText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
  },
  forgotSuccessBox: {
    alignItems: "center",
    paddingVertical: 16,
    gap: 16,
  },
  forgotSuccessText: {
    fontSize: 14,
    color: C.emerald600,
    fontWeight: "700",
    textAlign: "center",
  },
  closeForgotBtn: {
    backgroundColor: C.emerald600,
    paddingHorizontal: 24,
    paddingVertical: 10,
    borderRadius: 10,
  },
  closeForgotBtnText: {
    color: C.white,
    fontSize: 13,
    fontWeight: "800",
  },

  // Legal Links Footer
  legalLinksRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    marginTop: 18,
    gap: 8,
    flexWrap: "wrap",
  },
  legalLinkText: {
    fontSize: 12,
    fontWeight: "600",
    color: C.slate500,
    textDecorationLine: "underline",
  },
  legalDotText: {
    fontSize: 12,
    color: C.inkMuted,
  },
});
