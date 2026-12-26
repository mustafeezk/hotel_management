import { StyleSheet } from 'react-native';

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#F8FAFC' },
  contentContainer: { padding: 22, paddingTop: 30, paddingBottom: 36, flexGrow: 1 },
  headingRow: { flexDirection: 'row', alignItems: 'flex-start', justifyContent: 'space-between', gap: 12 },
  headingCopy: { flex: 1 },
  logoutButton: { paddingVertical: 9, paddingHorizontal: 12, borderRadius: 10, borderWidth: 1, borderColor: '#D8E0EA', backgroundColor: '#FFFFFF' },
  logoutText: { color: '#475569', fontSize: 12, fontWeight: '700' },
  heading: { fontSize: 28, fontWeight: '800', color: '#172B4D', letterSpacing: -0.6 },
  subtitle: { fontSize: 15, color: '#64748B', marginTop: 6, marginBottom: 26 },
  card: {
    backgroundColor: '#FFFFFF', padding: 20, borderRadius: 18, marginBottom: 16,
    borderWidth: 1, borderColor: '#E8EDF4', shadowColor: '#172B4D', shadowOpacity: 0.06,
    shadowRadius: 14, shadowOffset: { width: 0, height: 5 }, elevation: 3,
  },
  cardHeader: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  cardTitle: { fontSize: 14, color: '#64748B', fontWeight: '600' },
  iconBadge: { width: 42, height: 42, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  iconText: { fontSize: 19, fontWeight: '700' },
  cardValue: { fontSize: 34, fontWeight: '800', color: '#172B4D', marginTop: 14 },
  metricLabel: { fontSize: 13, color: '#64748B', marginTop: 18, fontWeight: '600' },
  amountValue: { fontSize: 24, fontWeight: '800', color: '#172B4D', marginTop: 5 },
  loadingContainer: { flexDirection: 'row', alignItems: 'center', marginBottom: 18, padding: 14 },
  loadingText: { marginLeft: 10, color: '#64748B', fontSize: 14 },
  errorText: { color: '#B91C1C', fontSize: 14, marginBottom: 14, backgroundColor: '#FEF2F2', padding: 14, borderRadius: 12 },
  retryButton: { alignSelf: 'flex-start', backgroundColor: '#172B4D', borderRadius: 12, paddingVertical: 12, paddingHorizontal: 18 },
  retryButtonText: { color: '#FFFFFF', fontWeight: '700' },
});

export default styles;
