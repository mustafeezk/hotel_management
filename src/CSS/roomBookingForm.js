import { StyleSheet } from 'react-native';

const styles = StyleSheet.create({
  modalBackground: { flex: 1, backgroundColor: 'rgba(15,23,42,0.55)', justifyContent: 'center', padding: 16 },
  formContainer: { backgroundColor: '#FFFFFF', borderRadius: 22, padding: 20, maxHeight: '92%', width: '100%', maxWidth: 540, alignSelf: 'center', shadowColor: '#0F172A', shadowOpacity: 0.18, shadowRadius: 24, elevation: 8 },
  title: { fontSize: 23, fontWeight: '800', color: '#172B4D', marginBottom: 5 },
  roomText: { color: '#2563EB', fontWeight: '700', marginBottom: 18, fontSize: 14 },
  sectionTitle: { fontSize: 13, color: '#172B4D', fontWeight: '800', marginTop: 15, marginBottom: 1, letterSpacing: 0.3 },
  label: { fontSize: 13, fontWeight: '700', color: '#475569', marginBottom: 7, marginTop: 13 },
  input: { borderWidth: 1, borderColor: '#D8E0EA', backgroundColor: '#FBFCFE', borderRadius: 11, paddingHorizontal: 13, paddingVertical: 12, fontSize: 15, color: '#172B4D', minHeight: 48 },
  uploadHint: { color: '#64748B', fontSize: 12, marginBottom: 8 },
  uploadActions: { flexDirection: 'row', gap: 10 },
  uploadButton: { flex: 1, borderWidth: 1, borderColor: '#C7D2E0', backgroundColor: '#F8FAFC', borderRadius: 11, padding: 13, alignItems: 'center' },
  uploadButtonText: { color: '#172B4D', fontWeight: '700', fontSize: 13 },
  documentPreview: { borderWidth: 1, borderColor: '#D8E0EA', backgroundColor: '#FBFCFE', borderRadius: 12, padding: 10 },
  documentImage: { width: '100%', height: 170, backgroundColor: '#F1F5F9', borderRadius: 8 },
  fileSizeText: { color: '#475569', fontSize: 12, marginTop: 8 },
  documentActions: { flexDirection: 'row', justifyContent: 'flex-end', gap: 18, marginTop: 8 },
  documentAction: { paddingVertical: 5, paddingHorizontal: 4 },
  documentActionText: { color: '#2563EB', fontWeight: '700', fontSize: 13 },
  removeActionText: { color: '#B91C1C', fontWeight: '700', fontSize: 13 },
  processing: { flexDirection: 'row', alignItems: 'center', gap: 9, marginTop: 8 },
  paymentMethodPicker: { borderWidth: 1, borderColor: '#D8E0EA', borderRadius: 11, overflow: 'hidden', backgroundColor: '#FBFCFE' },
  errorText: { color: '#B91C1C', backgroundColor: '#FEF2F2', padding: 12, borderRadius: 10, marginTop: 16, fontSize: 13, lineHeight: 19 },
  submitButton: { backgroundColor: '#172B4D', padding: 15, borderRadius: 12, marginTop: 22, shadowColor: '#172B4D', shadowOpacity: 0.18, shadowRadius: 8, elevation: 3 },
  buttonText: { color: '#FFFFFF', textAlign: 'center', fontWeight: '700', fontSize: 16 },
  cancelButton: { padding: 13, marginTop: 5 },
  cancelText: { textAlign: 'center', color: '#64748B', fontWeight: '700' },
});

export default styles;
