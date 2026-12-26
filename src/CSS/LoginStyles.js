import { StyleSheet } from 'react-native';

const styles = StyleSheet.create({
  safeArea: { flex: 1, backgroundColor: '#F4F7FB' },
  keyboardView: { flex: 1 },
  scrollContent: { flexGrow: 1, justifyContent: 'center', alignItems: 'center', paddingHorizontal: 20, paddingVertical: 28 },
  card: { width: '100%', maxWidth: 440, backgroundColor: '#FFFFFF', borderRadius: 24, paddingHorizontal: 24, paddingTop: 30, paddingBottom: 26, borderWidth: 1, borderColor: '#E8EDF4', shadowColor: '#172B4D', shadowOpacity: 0.08, shadowRadius: 22, shadowOffset: { width: 0, height: 10 }, elevation: 4 },
  brandMark: { width: 54, height: 54, borderRadius: 17, backgroundColor: '#172B4D', alignItems: 'center', justifyContent: 'center', marginBottom: 14 },
  brandMarkText: { color: '#FFFFFF', fontWeight: '800', fontSize: 18, letterSpacing: 0.6 },
  brandName: { color: '#2563EB', fontSize: 11, fontWeight: '800', letterSpacing: 1.3, marginBottom: 18 },
  title: { fontSize: 27, lineHeight: 34, fontWeight: '800', color: '#172B4D', letterSpacing: -0.4 },
  subtitle: { fontSize: 15, lineHeight: 22, color: '#64748B', marginTop: 5, marginBottom: 25 },
  label: { color: '#334155', fontSize: 13, fontWeight: '700', marginBottom: 8, marginTop: 14 },
  input: { height: 52, borderWidth: 1, borderColor: '#D8E0EA', borderRadius: 13, paddingHorizontal: 14, fontSize: 15, color: '#172B4D', backgroundColor: '#FBFCFE' },
  passwordField: { minHeight: 52, borderWidth: 1, borderColor: '#D8E0EA', borderRadius: 13, paddingLeft: 14, paddingRight: 13, flexDirection: 'row', alignItems: 'center', backgroundColor: '#FBFCFE' },
  passwordInput: { flex: 1, minHeight: 50, fontSize: 15, color: '#172B4D', paddingVertical: 10 },
  visibilityButton: { paddingLeft: 10, paddingVertical: 8 },
  visibilityText: { color: '#2563EB', fontSize: 13, fontWeight: '700' },
  error: { color: '#B91C1C', backgroundColor: '#FEF2F2', borderRadius: 11, paddingHorizontal: 12, paddingVertical: 11, fontSize: 13, lineHeight: 19, marginTop: 16 },
  loginButton: { minHeight: 52, backgroundColor: '#2563EB', justifyContent: 'center', alignItems: 'center', borderRadius: 13, marginTop: 23, shadowColor: '#2563EB', shadowOpacity: 0.2, shadowRadius: 10, shadowOffset: { width: 0, height: 5 }, elevation: 3 },
  loginButtonPressed: { opacity: 0.88, transform: [{ scale: 0.99 }] },
  loginButtonDisabled: { opacity: 0.72 },
  loginButtonText: { color: '#FFFFFF', fontSize: 16, fontWeight: '800' },
  loading: { minHeight: 150, alignItems: 'center', justifyContent: 'center', gap: 12 },
  loadingText: { color: '#64748B', fontSize: 14 },
  footer: { color: '#94A3B8', fontSize: 12, marginTop: 20, textAlign: 'center' },
});

export default styles;
