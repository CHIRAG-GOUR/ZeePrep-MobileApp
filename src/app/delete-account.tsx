import React, { useState } from "react";
import {
  StyleSheet,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  ScrollView,
  ActivityIndicator,
  Platform,
  Linking,
} from "react-native";
import { useRouter } from "expo-router";
import { Trash2, CheckCircle2, ArrowLeft, ShieldAlert, Mail } from "lucide-react-native";
import { C } from "../constants/tokens";

export default function DeleteAccountScreen() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [reason, setReason] = useState("");
  const [submitted, setSubmitted] = useState(false);
  const [loading, setLoading] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const handleSubmitRequest = () => {
    if (!email.trim() || !email.includes("@")) {
      setErrorMessage("Please enter a valid registered email address.");
      return;
    }

    setLoading(true);
    setErrorMessage("");
    // The request reaches support as an email the user sends, so nothing is dropped silently.
    const body = `Please delete my ZeePrep account and all its data.\n\nRegistered email / Login ID: ${email.trim()}${reason.trim() ? `\nReason: ${reason.trim()}` : ""}`;
    Linking.openURL(`mailto:support@skillizee.io?subject=${encodeURIComponent("ZeePrep account deletion request")}&body=${encodeURIComponent(body)}`)
      .then(() => setSubmitted(true))
      .catch(() => setErrorMessage("No email app found. Please email support@skillizee.io from your registered address to delete your account."))
      .finally(() => setLoading(false));
  };

  return (
    <ScrollView style={styles.container} contentContainerStyle={styles.contentContainer}>
      <View style={styles.headerBar}>
        <TouchableOpacity
          style={styles.backBtn}
          onPress={() => (router.canGoBack() ? router.back() : router.replace("/(auth)/login" as any))}
        >
          <ArrowLeft size={18} color={C.slate900} />
          <Text style={styles.backBtnText}>Back</Text>
        </TouchableOpacity>
        <Text style={styles.brandTitle}>ZeePrep Privacy Center</Text>
      </View>

      <View style={styles.card}>
        <View style={styles.iconCircle}>
          <Trash2 size={28} color={C.red500} />
        </View>

        <Text style={styles.cardTitle}>Account & Data Deletion Request</Text>
        <Text style={styles.cardSub}>
          In accordance with Google Play Data Safety policies, you have the right to request permanent deletion of your ZeePrep account and associated academic data.
        </Text>

        {submitted ? (
          <View style={styles.successBox}>
            <CheckCircle2 size={36} color={C.emerald500} style={{ marginBottom: 10 }} />
            <Text style={styles.successTitle}>Deletion Request Received</Text>
            <Text style={styles.successText}>
              Your email app has opened with the deletion request for <Text style={{ fontWeight: "700" }}>{email}</Text>. Please press Send. Once we receive it, your account, profile information, exam attempt history, and diagnostic reports will be permanently purged within 30 days.
            </Text>
            <Text style={styles.successSub}>
              If your email app did not open, email support@skillizee.io from your registered address.
            </Text>
          </View>
        ) : (
          <View style={styles.formArea}>
            <View style={styles.policyNotice}>
              <ShieldAlert size={20} color={C.amber600} style={{ marginTop: 2 }} />
              <View style={{ flex: 1 }}>
                <Text style={styles.policyNoticeTitle}>What will be deleted:</Text>
                <Text style={styles.policyNoticeText}>
                  • User authentication profile and contact information{"\n"}
                  • All recorded exam attempts, answers, and time logs{"\n"}
                  • Personalized weak-topic diagnostics and score predictions
                </Text>
              </View>
            </View>

            {errorMessage ? (
              <View style={styles.errorBox}>
                <Text style={styles.errorText}>{errorMessage}</Text>
              </View>
            ) : null}

            <Text style={styles.inputLabel}>Registered Email Address *</Text>
            <View style={styles.inputWrapper}>
              <Mail size={18} color={C.slate500} style={{ marginRight: 10 }} />
              <TextInput
                style={styles.input}
                accessibilityLabel="student@school.com or teacher@school.com" placeholder="student@school.com or teacher@school.com"
                placeholderTextColor={C.inkMuted}
                value={email}
                onChangeText={setEmail}
                autoCapitalize="none"
                keyboardType="email-address"
              />
            </View>

            <Text style={styles.inputLabel}>Reason for deletion (Optional)</Text>
            <TextInput
              style={[styles.input, styles.textArea]}
              accessibilityLabel="e.g. Graduated, switching institution, or no longer using the app" placeholder="e.g. Graduated, switching institution, or no longer using the app"
              placeholderTextColor={C.inkMuted}
              value={reason}
              onChangeText={setReason}
              multiline
              numberOfLines={3}
            />

            <TouchableOpacity
              style={[styles.submitBtn, loading && styles.submitBtnDisabled]}
              onPress={handleSubmitRequest}
              disabled={loading}
              activeOpacity={0.85}
            >
              {loading ? (
                <ActivityIndicator color={C.white} />
              ) : (
                <Text style={styles.submitBtnText}>Submit Account Deletion Request</Text>
              )}
            </TouchableOpacity>

            <Text style={styles.supportContactText}>
              Alternatively, you can contact our Data Protection Officer directly at{" "}
              <Text style={{ fontWeight: "700", color: C.primary }}>pa1@skillizee.io</Text>.
            </Text>
          </View>
        )}
      </View>
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: C.canvas,
  },
  contentContainer: {
    padding: 20,
    alignItems: "center",
    justifyContent: "center",
    minHeight: "100%",
  },
  headerBar: {
    width: "100%",
    maxWidth: 540,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    marginBottom: 20,
  },
  backBtn: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingVertical: 8,
    paddingHorizontal: 12,
    backgroundColor: C.white,
    borderRadius: 8,
    borderWidth: 1,
    borderColor: C.slate200,
  },
  backBtnText: {
    fontSize: 13,
    fontWeight: "700",
    color: C.slate900,
  },
  brandTitle: {
    fontSize: 14,
    fontWeight: "800",
    color: C.primary,
    letterSpacing: -0.2,
  },
  card: {
    width: "100%",
    maxWidth: 540,
    backgroundColor: C.white,
    borderRadius: 16,
    padding: 24,
    borderWidth: 1,
    borderColor: C.slate200,
    shadowColor: C.black,
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.05,
    shadowRadius: 12,
    elevation: 3,
  },
  iconCircle: {
    width: 52,
    height: 52,
    borderRadius: 26,
    backgroundColor: C.red50,
    alignItems: "center",
    justifyContent: "center",
    marginBottom: 14,
    alignSelf: "center",
  },
  cardTitle: {
    fontSize: 18,
    fontWeight: "800",
    color: C.slate900,
    textAlign: "center",
    marginBottom: 8,
    letterSpacing: -0.3,
  },
  cardSub: {
    fontSize: 13,
    color: C.slate500,
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 20,
  },
  formArea: {
    width: "100%",
  },
  policyNotice: {
    flexDirection: "row",
    gap: 12,
    backgroundColor: C.amber50,
    borderWidth: 1,
    borderColor: C.amber200,
    borderRadius: 10,
    padding: 14,
    marginBottom: 18,
  },
  policyNoticeTitle: {
    fontSize: 12.5,
    fontWeight: "800",
    color: "#92400E",
    marginBottom: 4,
  },
  policyNoticeText: {
    fontSize: 12,
    color: C.amber700,
    lineHeight: 17,
  },
  errorBox: {
    backgroundColor: C.red50,
    borderWidth: 1,
    borderColor: C.red200,
    borderRadius: 8,
    padding: 10,
    marginBottom: 14,
  },
  errorText: {
    fontSize: 12.5,
    color: C.red600,
    fontWeight: "600",
  },
  inputLabel: {
    fontSize: 12.5,
    fontWeight: "700",
    color: C.slate700,
    marginBottom: 6,
  },
  inputWrapper: {
    flexDirection: "row",
    alignItems: "center",
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate300,
    borderRadius: 8,
    paddingHorizontal: 12,
    marginBottom: 14,
    height: 44,
  },
  input: {
    flex: 1,
    fontSize: 13.5,
    color: C.slate900,
  },
  textArea: {
    backgroundColor: C.canvas,
    borderWidth: 1,
    borderColor: C.slate300,
    borderRadius: 8,
    padding: 12,
    marginBottom: 20,
    height: 72,
    textAlignVertical: "top",
  },
  submitBtn: {
    backgroundColor: C.red600,
    paddingVertical: 13,
    borderRadius: 8,
    alignItems: "center",
    justifyContent: "center",
    shadowColor: C.red600,
    shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.2,
    shadowRadius: 4,
    elevation: 2,
    marginBottom: 16,
  },
  submitBtnDisabled: {
    opacity: 0.6,
  },
  submitBtnText: {
    fontSize: 14,
    fontWeight: "800",
    color: C.white,
  },
  supportContactText: {
    fontSize: 11.5,
    color: C.slate500,
    textAlign: "center",
    lineHeight: 16,
  },
  successBox: {
    alignItems: "center",
    paddingVertical: 16,
    paddingHorizontal: 8,
  },
  successTitle: {
    fontSize: 16.5,
    fontWeight: "800",
    color: C.slate900,
    marginBottom: 8,
  },
  successText: {
    fontSize: 13,
    color: C.slate700,
    textAlign: "center",
    lineHeight: 19,
    marginBottom: 10,
  },
  successSub: {
    fontSize: 11.5,
    color: C.slate500,
    textAlign: "center",
  },
});
