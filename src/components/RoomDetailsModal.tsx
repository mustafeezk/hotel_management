import React, { useEffect, useState } from 'react';
import { Image, Modal, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import AddPaymentModal from './AddPaymentModal';
import type { BookingPaymentSummary, NewBookingPayment, Room, RoomBooking } from '../types/room';
import { formatCurrency, formatDate, formatTime } from '../utils/floor';
import { fetchCustomerDocuments, getCustomerDocumentImageSource } from '../services/roomApi';

interface Props {
  roomInfo: { room: Room; booking?: RoomBooking } | null;
  paymentSummary: BookingPaymentSummary | null;
  paymentHistoryLoading: boolean;
  paymentHistoryError: string;
  onClose: () => void;
  onCancelBooking: (bookingId: number) => Promise<void>;
  onDeleteBooking: (bookingId: number) => Promise<void>;
  onBookFutureDates: (roomNumber: number) => void;
  onAddPayment: (payment: NewBookingPayment) => Promise<void>;
}

const RoomDetailsModal = ({
  roomInfo,
  paymentSummary,
  paymentHistoryLoading,
  paymentHistoryError,
  onClose,
  onCancelBooking,
  onDeleteBooking,
  onBookFutureDates,
  onAddPayment,
}: Props) => {
  const [addPaymentVisible, setAddPaymentVisible] = useState(false);
  const [cancelConfirmationVisible, setCancelConfirmationVisible] = useState(false);
  const [cancelSuccessVisible, setCancelSuccessVisible] = useState(false);
  const [cancelSubmitting, setCancelSubmitting] = useState(false);
  const [cancelError, setCancelError] = useState('');
  const [deleteConfirmationVisible, setDeleteConfirmationVisible] = useState(false);
  const [deleteSubmitting, setDeleteSubmitting] = useState(false);
  const [deleteError, setDeleteError] = useState('');
  const [documents, setDocuments] = useState<{ documentId: number; source?: { uri: string; headers?: { Authorization: string } }; error?: boolean }[]>([]);
  const [documentBookingId, setDocumentBookingId] = useState<number | null>(null);
  const [selectedDocumentIndex, setSelectedDocumentIndex] = useState<number | null>(null);
  const [documentError, setDocumentError] = useState('');
  const [documentLoading, setDocumentLoading] = useState(false);
  const booking = roomInfo?.booking;
  const totalAmount = Number(paymentSummary?.totalAmount ?? booking?.total_amount ?? 0);
  const amountPaid = Number(paymentSummary?.amountPaid ?? booking?.amount_paid ?? 0);
  const remainingBalance = Math.max(0, totalAmount - amountPaid);

  useEffect(() => {
    const uris = documents.map((document) => document.source?.uri).filter((uri): uri is string => Boolean(uri));
    return () => {
      for (const uri of uris) if (uri.startsWith('blob:')) URL.revokeObjectURL(uri);
    };
  }, [documents]);

  const openDocuments = async () => {
    if (!booking) return;
    setDocuments([]);
    setDocumentBookingId(booking.booking_id);
    setSelectedDocumentIndex(null);
    setDocumentError('');
    setDocumentLoading(true);
    try {
      const records = await fetchCustomerDocuments(booking.booking_id);
      setSelectedDocumentIndex(records.length ? 0 : null);
      if (!records.length) setDocumentError('No customer documents are recorded for this booking.');
      else {
        const loadedDocuments = await Promise.all(records.map(async (record) => {
          try {
            const source = await getCustomerDocumentImageSource(booking.booking_id, record.documentId);
            return { ...record, source };
          } catch {
            return { ...record, error: true };
          }
        }));
        setDocuments(loadedDocuments);
      }
    } catch (error) {
      setDocumentError(error instanceof Error ? error.message : 'Unable to load customer documents');
    } finally {
      setDocumentLoading(false);
    }
  };
  const visibleDocuments = documentBookingId === booking?.booking_id ? documents : [];

  const selectDocument = async (index: number) => {
    const document = documents[index];
    setSelectedDocumentIndex(index);
    if (!document || document.source || document.error || !booking) return;
    try {
      const source = await getCustomerDocumentImageSource(booking.booking_id, document.documentId);
      setDocuments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, source } : item));
    } catch {
      setDocuments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, error: true } : item));
    }
  };

  const confirmCancelBooking = async () => {
    if (!booking) return;

    setCancelSubmitting(true);
    setCancelError('');
    try {
      await onCancelBooking(booking.booking_id);
      setCancelConfirmationVisible(false);
      setCancelSuccessVisible(true);
    } catch (error) {
      setCancelError(error instanceof Error ? error.message : 'Unable to cancel this booking. Please try again.');
    } finally {
      setCancelSubmitting(false);
    }
  };

  const confirmDeleteBooking = async () => {
    if (!booking) return;
    setDeleteSubmitting(true);
    setDeleteError('');
    try {
      await onDeleteBooking(booking.booking_id);
      setDeleteConfirmationVisible(false);
    } catch (error) {
      setDeleteError(error instanceof Error ? error.message : 'Unable to delete this booking. Please try again.');
    } finally {
      setDeleteSubmitting(false);
    }
  };

  return (
    <>
      <Modal
        visible={roomInfo !== null}
        transparent
        animationType="fade"
        onRequestClose={onClose}
      >
        <View style={detailsStyles.backdrop}>
          <View style={detailsStyles.card}>
            <ScrollView>
              <Text style={detailsStyles.title}>Room {roomInfo?.room.room_number}</Text>
              {roomInfo?.room.maintenance_status === 'maintenance' ? (
                <Text style={detailsStyles.maintenance}>This room is under maintenance.</Text>
              ) : booking ? (
                <>
                  <DetailRow label="Guest" value={booking.guest_name || 'Not available'} />
                  <DetailRow label="Contact" value={booking.phone_number || 'Not available'} />
                  <DetailRow label="Check-in" value={`${formatDate(booking.check_in_date)} at ${formatTime(booking.check_in_time)}`} />
                  <DetailRow label="Check-out" value={`${formatDate(booking.check_out_date)} at ${formatTime(booking.check_out_time)}`} />
                  <DetailRow label="Guests" value={String(booking.number_of_guests)} />
                  <Pressable style={detailsStyles.documentButton} onPress={() => void openDocuments()} disabled={documentLoading}>
                    <Text style={detailsStyles.documentButtonText}>{documentLoading ? 'Loading documents…' : 'View customer documents'}</Text>
                  </Pressable>
                  {documentError ? <Text style={detailsStyles.error}>{documentError}</Text> : null}
                  {visibleDocuments.length ? (
                    <>
                      <ScrollView horizontal style={detailsStyles.documentGallery} contentContainerStyle={detailsStyles.documentGalleryContent}>
                        {visibleDocuments.map((document, index) => (
                          <Pressable key={document.documentId} onPress={() => void selectDocument(index)} style={detailsStyles.thumbnailWrap}>
                            {document.source ? <Image source={document.source} style={detailsStyles.thumbnail} resizeMode="cover" onError={() => setDocuments((current) => current.map((item, itemIndex) => itemIndex === index ? { ...item, source: undefined, error: true } : item))} /> : <View style={detailsStyles.missingThumbnail}><Text style={detailsStyles.missingThumbnailText}>{document.error ? 'Unavailable' : `Document ${index + 1}`}</Text></View>}
                          </Pressable>
                        ))}
                      </ScrollView>
                      {selectedDocumentIndex !== null && visibleDocuments[selectedDocumentIndex] ? (
                        <View>
                          {visibleDocuments[selectedDocumentIndex].source ? <Image source={visibleDocuments[selectedDocumentIndex].source} style={detailsStyles.documentImage} resizeMode="contain" onError={() => setDocuments((current) => current.map((item, itemIndex) => itemIndex === selectedDocumentIndex ? { ...item, source: undefined, error: true } : item))} /> : <Text style={detailsStyles.historyMessage}>{visibleDocuments[selectedDocumentIndex].error ? 'This document image is unavailable.' : 'Loading document…'}</Text>}
                          <View style={detailsStyles.documentNavigation}>
                            <Pressable disabled={selectedDocumentIndex === 0} onPress={() => void selectDocument(selectedDocumentIndex - 1)}><Text style={detailsStyles.documentButtonText}>Previous</Text></Pressable>
                            <Text style={detailsStyles.historyMessage}>{selectedDocumentIndex + 1} of {visibleDocuments.length}</Text>
                            <Pressable disabled={selectedDocumentIndex === visibleDocuments.length - 1} onPress={() => void selectDocument(selectedDocumentIndex + 1)}><Text style={detailsStyles.documentButtonText}>Next</Text></Pressable>
                          </View>
                        </View>
                      ) : null}
                    </>
                  ) : null}

                  <View style={detailsStyles.paymentSummary}>
                    <Text style={detailsStyles.sectionTitle}>Payment summary</Text>
                    <DetailRow label="Total booking amount" value={formatCurrency(totalAmount)} />
                    <DetailRow label="Total paid" value={formatCurrency(amountPaid)} />
                    <DetailRow label="Remaining balance" value={formatCurrency(remainingBalance)} emphasized />
                  </View>

                  <Text style={detailsStyles.sectionTitle}>Payment history</Text>
                  {paymentHistoryLoading ? (
                    <Text style={detailsStyles.historyMessage}>Loading payment history...</Text>
                  ) : paymentHistoryError ? (
                    <Text style={detailsStyles.error}>{paymentHistoryError}</Text>
                  ) : paymentSummary?.payments.length ? (
                    paymentSummary.payments.map((payment) => (
                      <View key={payment.payment_id} style={detailsStyles.paymentItem}>
                        <View style={detailsStyles.paymentItemHeader}>
                          <Text style={detailsStyles.paymentAmount}>{formatCurrency(payment.amount_paid)}</Text>
                          <Text style={detailsStyles.paymentMethod}>{formatPaymentMethod(payment.payment_method)}</Text>
                        </View>
                        <Text style={detailsStyles.paymentDate}>{formatPaymentDate(payment.payment_date)}</Text>
                        {payment.transaction_reference ? (
                          <Text style={detailsStyles.paymentReference}>Reference: {payment.transaction_reference}</Text>
                        ) : null}
                      </View>
                    ))
                  ) : (
                    <Text style={detailsStyles.historyMessage}>No payments have been recorded.</Text>
                  )}
                </>
              ) : (
                <Text style={detailsStyles.noBooking}>No booking is active at the selected date and time.</Text>
              )}
            </ScrollView>
            <Pressable style={detailsStyles.closeButton} onPress={onClose}>
              <Text style={detailsStyles.closeText}>Close</Text>
            </Pressable>
            {booking && roomInfo?.room.maintenance_status === 'active' && remainingBalance > 0 && (
              <Pressable
                style={detailsStyles.addPaymentButton}
                onPress={() => setAddPaymentVisible(true)}
              >
                <Text style={detailsStyles.futureBookingText}>Add Payment</Text>
              </Pressable>
            )}
            {booking && roomInfo?.room.maintenance_status === 'active' && (
              <Pressable
                style={detailsStyles.futureBookingButton}
                onPress={() => onBookFutureDates(roomInfo.room.room_number)}
              >
                <Text style={detailsStyles.futureBookingText}>Book future dates</Text>
              </Pressable>
            )}
            {booking && roomInfo?.room.maintenance_status === 'active' &&
              ['confirmed', 'checked_in'].includes(booking.booking_status) && (
              <Pressable
                style={detailsStyles.cancelBookingButton}
                onPress={() => {
                  setCancelError('');
                  setCancelConfirmationVisible(true);
                }}
              >
                <Text style={detailsStyles.futureBookingText}>Cancel Booking</Text>
              </Pressable>
            )}
            {booking && (
              <Pressable
                style={detailsStyles.deleteBookingButton}
                onPress={() => {
                  setDeleteError('');
                  setDeleteConfirmationVisible(true);
                }}
              >
                <Text style={detailsStyles.futureBookingText}>Delete Booking Permanently</Text>
              </Pressable>
            )}
          </View>
        </View>
      </Modal>
      <AddPaymentModal
        visible={addPaymentVisible}
        remainingBalance={remainingBalance}
        onClose={() => setAddPaymentVisible(false)}
        onSubmit={onAddPayment}
      />
      <Modal
        visible={cancelConfirmationVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!cancelSubmitting) setCancelConfirmationVisible(false);
        }}
      >
        <View style={detailsStyles.confirmationBackdrop}>
          <View style={detailsStyles.confirmationCard}>
            <Text style={detailsStyles.confirmationTitle}>Cancel Booking</Text>
            <Text style={detailsStyles.confirmationMessage}>
              Are you sure you want to cancel this booking?
            </Text>
            {cancelError ? <Text style={detailsStyles.error}>{cancelError}</Text> : null}
            <Pressable
              style={[detailsStyles.cancelBookingButton, cancelSubmitting && detailsStyles.disabledButton]}
              onPress={() => void confirmCancelBooking()}
              disabled={cancelSubmitting}
            >
              <Text style={detailsStyles.futureBookingText}>{cancelSubmitting ? 'Cancelling...' : 'Confirm'}</Text>
            </Pressable>
            <Pressable
              style={detailsStyles.goBackButton}
              onPress={() => setCancelConfirmationVisible(false)}
              disabled={cancelSubmitting}
            >
              <Text style={detailsStyles.goBackText}>Go Back</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal
        visible={cancelSuccessVisible}
        transparent
        animationType="fade"
        onRequestClose={() => setCancelSuccessVisible(false)}
      >
        <View style={detailsStyles.confirmationBackdrop}>
          <View style={detailsStyles.confirmationCard}>
            <Text style={detailsStyles.confirmationTitle}>Booking Cancelled</Text>
            <Text style={detailsStyles.confirmationMessage}>The booking has been cancelled successfully.</Text>
            <Pressable
              style={detailsStyles.addPaymentButton}
              onPress={() => setCancelSuccessVisible(false)}
            >
              <Text style={detailsStyles.futureBookingText}>Done</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <Modal
        visible={deleteConfirmationVisible}
        transparent
        animationType="fade"
        onRequestClose={() => {
          if (!deleteSubmitting) setDeleteConfirmationVisible(false);
        }}
      >
        <View style={detailsStyles.confirmationBackdrop}>
          <View style={detailsStyles.confirmationCard}>
            <Text style={detailsStyles.confirmationTitle}>Delete Booking Permanently</Text>
            <Text style={detailsStyles.confirmationMessage}>
              This permanently removes booking {booking?.booking_id} and its customer document records and files. This cannot be undone. Bookings with payment history must be cancelled instead.
            </Text>
            {deleteError ? <Text style={detailsStyles.error}>{deleteError}</Text> : null}
            <Pressable
              style={[detailsStyles.deleteBookingButton, deleteSubmitting && detailsStyles.disabledButton]}
              onPress={() => void confirmDeleteBooking()}
              disabled={deleteSubmitting}
            >
              <Text style={detailsStyles.futureBookingText}>{deleteSubmitting ? 'Deleting…' : 'Delete Permanently'}</Text>
            </Pressable>
            <Pressable
              style={detailsStyles.goBackButton}
              onPress={() => setDeleteConfirmationVisible(false)}
              disabled={deleteSubmitting}
            >
              <Text style={detailsStyles.goBackText}>Keep Booking</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
    </>
  );
};

const DetailRow = ({ label, value, emphasized = false }: { label: string; value: string; emphasized?: boolean }) => (
  <View style={detailsStyles.row}>
    <Text style={[detailsStyles.label, emphasized && detailsStyles.emphasized]}>{label}</Text>
    <Text style={[detailsStyles.value, emphasized && detailsStyles.emphasized]}>{value}</Text>
  </View>
);

const formatPaymentMethod = (method: string) =>
  method === 'upi' ? 'UPI' : method === 'bank_transfer' ? 'Bank Transfer' : method[0].toUpperCase() + method.slice(1);

const formatPaymentDate = (value: string) => {
  const [date, time] = value.split(' ');
  return `${formatDate(date)} at ${formatTime(time)}`;
};

const detailsStyles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.56)', justifyContent: 'center', padding: 16 },
  card: { maxHeight: '90%', backgroundColor: '#FFFFFF', borderRadius: 22, padding: 20, width: '100%', maxWidth: 540, alignSelf: 'center', shadowColor: '#0F172A', shadowOpacity: 0.18, shadowRadius: 24, elevation: 8 },
  title: { fontSize: 23, fontWeight: '800', color: '#172B4D', marginBottom: 16 },
  sectionTitle: { fontSize: 15, fontWeight: '800', color: '#172B4D', marginTop: 16, marginBottom: 5 },
  row: { flexDirection: 'row', justifyContent: 'space-between', gap: 12, paddingVertical: 11, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: '#E8EDF4' },
  label: { color: '#64748B', fontSize: 13, flex: 1 },
  value: { color: '#172B4D', fontSize: 13, flex: 1, textAlign: 'right', fontWeight: '700' },
  paymentSummary: { marginTop: 12, paddingHorizontal: 13, paddingBottom: 3, borderRadius: 14, backgroundColor: '#F1F5F9' },
  documentButton: { alignSelf: 'flex-start', paddingVertical: 12 },
  documentButtonText: { color: '#2563EB', fontWeight: '700', fontSize: 14 },
  documentGallery: { maxHeight: 86, marginBottom: 10 },
  documentGalleryContent: { gap: 8 },
  thumbnailWrap: { width: 76, height: 76, borderRadius: 8, overflow: 'hidden', borderWidth: 1, borderColor: '#D8E0EA' },
  thumbnail: { width: '100%', height: '100%' },
  missingThumbnail: { flex: 1, backgroundColor: '#F1F5F9', justifyContent: 'center', alignItems: 'center', padding: 4 },
  missingThumbnailText: { fontSize: 10, color: '#64748B', textAlign: 'center' },
  documentNavigation: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center' },
  documentImage: { width: '100%', height: 280, backgroundColor: '#F1F5F9', borderRadius: 10, marginBottom: 12 },
  emphasized: { color: '#172B4D', fontWeight: '800' },
  paymentItem: { padding: 12, marginTop: 8, borderWidth: 1, borderColor: '#E8EDF4', borderRadius: 12, backgroundColor: '#FBFCFE' },
  paymentItemHeader: { flexDirection: 'row', justifyContent: 'space-between' },
  paymentAmount: { color: '#172B4D', fontSize: 14, fontWeight: '800' },
  paymentMethod: { color: '#475569', fontSize: 13, fontWeight: '600' },
  paymentDate: { color: '#64748B', fontSize: 12, marginTop: 5 },
  paymentReference: { color: '#666', fontSize: 12, marginTop: 3 },
  historyMessage: { color: '#666', fontSize: 13, paddingVertical: 10 },
  error: { color: '#B91C1C', fontSize: 13, paddingVertical: 10 },
  maintenance: { textAlign: 'center', color: '#4B5563', fontSize: 16, paddingVertical: 24 },
  noBooking: { textAlign: 'center', color: '#666', paddingVertical: 24 },
  closeButton: { alignItems: 'center', paddingVertical: 10, marginTop: 4 },
  closeText: { color: '#64748B', fontWeight: '700', fontSize: 14 },
  addPaymentButton: { alignItems: 'center', backgroundColor: '#16A34A', paddingVertical: 14, borderRadius: 12, marginBottom: 8 },
  futureBookingButton: { alignItems: 'center', backgroundColor: '#172B4D', paddingVertical: 14, borderRadius: 12 },
  cancelBookingButton: { alignItems: 'center', backgroundColor: '#DC2626', paddingVertical: 13, borderRadius: 12, marginTop: 8 },
  deleteBookingButton: { alignItems: 'center', backgroundColor: '#991B1B', paddingVertical: 13, borderRadius: 12, marginTop: 8 },
  confirmationBackdrop: { flex: 1, justifyContent: 'center', padding: 20, backgroundColor: 'rgba(15,23,42,0.56)' },
  confirmationCard: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 22, width: '100%', maxWidth: 420, alignSelf: 'center' },
  confirmationTitle: { color: '#172B4D', fontSize: 20, fontWeight: '800', textAlign: 'center' },
  confirmationMessage: { color: '#475569', fontSize: 15, lineHeight: 23, textAlign: 'center', marginVertical: 18 },
  disabledButton: { opacity: 0.6 },
  goBackButton: { alignItems: 'center', paddingVertical: 12, marginTop: 4 },
  goBackText: { color: '#172B4D', fontWeight: '700', fontSize: 15 },
  futureBookingText: { color: '#FFFFFF', fontWeight: '700', fontSize: 15 },
});

export default RoomDetailsModal;
