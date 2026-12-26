import React, { useEffect, useState } from 'react';
import {
  KeyboardAvoidingView,
  Modal,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Picker } from '@react-native-picker/picker';
import type { NewBookingPayment, PaymentMethod } from '../types/room';
import { formatCurrency } from '../utils/floor';

interface Props {
  visible: boolean;
  remainingBalance: number;
  onClose: () => void;
  onSubmit: (payment: NewBookingPayment) => Promise<void>;
}

const AddPaymentModal = ({ visible, remainingBalance, onClose, onSubmit }: Props) => {
  const [amount, setAmount] = useState('');
  const [paymentMethod, setPaymentMethod] = useState<PaymentMethod>('cash');
  const [transactionReference, setTransactionReference] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (visible) {
      setAmount('');
      setPaymentMethod('cash');
      setTransactionReference('');
      setError('');
    }
  }, [visible]);

  if (!visible) return null;

  const handleSubmit = async () => {
    const amountNumber = Number(amount);
    if (!amount.trim() || !Number.isFinite(amountNumber) || amountNumber <= 0) {
      setError('Enter an amount greater than zero.');
      return;
    }
    if (amountNumber > remainingBalance) {
      setError(`Payment cannot exceed ${formatCurrency(remainingBalance)}.`);
      return;
    }
    if (transactionReference.trim().length > 100) {
      setError('Transaction reference must be 100 characters or fewer.');
      return;
    }

    setSubmitting(true);
    setError('');
    try {
      await onSubmit({ amount, paymentMethod, transactionReference });
      onClose();
    } catch (submitError) {
      setError(submitError instanceof Error ? submitError.message : 'Unable to record payment.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <KeyboardAvoidingView
        style={paymentStyles.backdrop}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView contentContainerStyle={paymentStyles.scrollContent} keyboardShouldPersistTaps="handled">
          <View style={paymentStyles.card}>
          <Text style={paymentStyles.title}>Add Payment</Text>
          <Text style={paymentStyles.balance}>Remaining: {formatCurrency(remainingBalance)}</Text>

          <Text style={paymentStyles.label}>Payment amount</Text>
          <TextInput
            style={paymentStyles.input}
            value={amount}
            onChangeText={setAmount}
            placeholder="Enter amount"
            keyboardType="decimal-pad"
            editable={!submitting}
          />

          <Text style={paymentStyles.label}>Payment method</Text>
          <View style={paymentStyles.picker}>
            <Picker
              selectedValue={paymentMethod}
              onValueChange={(value: PaymentMethod) => setPaymentMethod(value)}
              enabled={!submitting}
            >
              <Picker.Item label="Cash" value="cash" />
              <Picker.Item label="UPI" value="upi" />
              <Picker.Item label="Card" value="card" />
              <Picker.Item label="Bank Transfer" value="bank_transfer" />
            </Picker>
          </View>

          <Text style={paymentStyles.label}>Transaction reference (optional)</Text>
          <TextInput
            style={paymentStyles.input}
            value={transactionReference}
            onChangeText={setTransactionReference}
            placeholder="Enter transaction reference"
            maxLength={100}
            editable={!submitting}
          />

          {error ? <Text style={paymentStyles.error}>{error}</Text> : null}
          <Pressable
            style={[paymentStyles.submitButton, submitting && paymentStyles.disabledButton]}
            onPress={() => void handleSubmit()}
            disabled={submitting}
          >
            <Text style={paymentStyles.submitText}>{submitting ? 'Saving...' : 'Save Payment'}</Text>
          </Pressable>
          <Pressable style={paymentStyles.cancelButton} onPress={onClose} disabled={submitting}>
            <Text style={paymentStyles.cancelText}>Cancel</Text>
          </Pressable>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </Modal>
  );
};

const paymentStyles = StyleSheet.create({
  backdrop: { flex: 1, backgroundColor: 'rgba(15,23,42,0.56)', justifyContent: 'center' },
  scrollContent: { flexGrow: 1, justifyContent: 'center', padding: 18 },
  card: { backgroundColor: '#FFFFFF', borderRadius: 20, padding: 21, width: '100%', maxWidth: 480, alignSelf: 'center', shadowColor: '#0F172A', shadowOpacity: 0.18, shadowRadius: 24, elevation: 8 },
  title: { fontSize: 22, fontWeight: '800', color: '#172B4D', marginBottom: 8 },
  balance: { color: '#172B4D', backgroundColor: '#F1F5F9', padding: 11, borderRadius: 10, marginBottom: 12, fontWeight: '700', textAlign: 'center' },
  label: { color: '#475569', fontSize: 13, fontWeight: '700', marginTop: 12, marginBottom: 7 },
  input: { borderWidth: 1, borderColor: '#D8E0EA', backgroundColor: '#FBFCFE', borderRadius: 11, padding: 12, fontSize: 15, color: '#172B4D', minHeight: 48 },
  picker: { borderWidth: 1, borderColor: '#D8E0EA', borderRadius: 11, overflow: 'hidden', backgroundColor: '#FBFCFE' },
  error: { color: '#B91C1C', backgroundColor: '#FEF2F2', padding: 11, borderRadius: 10, marginTop: 10 },
  submitButton: { alignItems: 'center', backgroundColor: '#16A34A', paddingVertical: 14, borderRadius: 12, marginTop: 18 },
  disabledButton: { opacity: 0.6 },
  submitText: { color: '#FFFFFF', fontWeight: '700' },
  cancelButton: { alignItems: 'center', paddingVertical: 12 },
  cancelText: { color: '#64748B', fontWeight: '700' },
});

export default AddPaymentModal;
