
import React, { useState } from 'react';
import DatePickerField from './DatePickerField';
import TimePickerField from './TimePickerField';
import { Picker } from '@react-native-picker/picker';
import {
  Modal,
  View,
  Text,
  TextInput,
  TouchableOpacity,
  KeyboardAvoidingView,
  ScrollView,
  Platform,
  Image,
  ActivityIndicator,
} from 'react-native';
import * as ImagePicker from 'expo-image-picker';
import * as ImageManipulator from 'expo-image-manipulator';

import styles from '../CSS/roomBookingForm';

interface Props {
  visible: boolean;
  roomId: number | null;
  bookings: {
    check_in_date: string;
    check_in_time: string;
    check_out_date: string;
    check_out_time: string;
  }[];
  onClose: () => void;
  onSubmit: (details: {
    guestName: string;
    phoneNumber: string;
    checkIn: string;
    checkInTime: string;
    checkOut: string;
    checkOutTime: string;
    numberOfGuests: string;
    amountToPay: string;
    initialAmountPaid: string;
    initialPaymentMethod: 'cash' | 'upi' | 'card' | 'bank_transfer' | 'other';
    purpose: string;
    customerDocuments: { uri: string; name: string; size: number; type: 'image/jpeg' }[];
  }) => Promise<void>;
}

const RoomBookingForm = ({
  visible,
  roomId,
  bookings,
  onClose,
  onSubmit,
}: Props) => {

  const [guestName, setGuestName] = useState('');
  const [phoneNumber, setPhoneNumber] = useState('');
  const [checkIn, setCheckIn] = useState('');
  const [checkInTime, setCheckInTime] = useState('');
  const [checkOut, setCheckOut] = useState('');
  const [checkOutTime, setCheckOutTime] = useState('');
  const [numberOfGuests, setNumberOfGuests] = useState('');
  const [amountToPay, setAmountToPay] = useState('');
  const [initialAmountPaid, setInitialAmountPaid] = useState('0');
  const [initialPaymentMethod, setInitialPaymentMethod] = useState<'cash' | 'upi' | 'card' | 'bank_transfer' | 'other'>('cash');
  const [purpose, setPurpose] = useState('');
  const [validationError, setValidationError] = useState('');
  const [customerDocuments, setCustomerDocuments] = useState<{ uri: string; name: string; size: number; type: 'image/jpeg' }[]>([]);
  const [compressing, setCompressing] = useState(false);
  const [submitting, setSubmitting] = useState(false);

  const chooseDocument = async (camera: boolean) => {
    try {
      if (camera) {
        const permission = await ImagePicker.requestCameraPermissionsAsync();
        if (!permission.granted) {
          setValidationError('Camera permission is required to capture a document.');
          return;
        }
      } else {
        const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
        if (!permission.granted) {
          setValidationError('Photo library permission is required to select a document.');
          return;
        }
      }
      const result = camera
        ? await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 1 })
        : await ImagePicker.launchImageLibraryAsync({ mediaTypes: ['images'], allowsMultipleSelection: true, selectionLimit: 10 - customerDocuments.length, quality: 1 });
      if (result.canceled) return;
      if (customerDocuments.length + result.assets.length > 10) {
        setValidationError('A booking can have up to 10 documents.');
        return;
      }
      const accepted = ['image/jpeg', 'image/jpg', 'image/png'];
      setCompressing(true);
      setValidationError('');
      const newlyCompressed = [] as { uri: string; name: string; size: number; type: 'image/jpeg' }[];
      for (const asset of result.assets) {
        const extension = asset.fileName?.split('.').pop()?.toLowerCase();
        const mime = asset.mimeType?.toLowerCase();
        if ((mime && !accepted.includes(mime)) || (extension && !['jpg', 'jpeg', 'png'].includes(extension))) {
          setValidationError('Choose JPG, JPEG, or PNG images only.');
          return;
        }
        if (asset.fileSize && asset.fileSize > 15 * 1024 * 1024) {
          setValidationError('Each selected image must be smaller than 15 MB.');
          return;
        }
        const rendered = await ImageManipulator.ImageManipulator.manipulate(asset.uri, { maxWidth: 2400, maxHeight: 2400 }).renderAsync();
        let compressed = await rendered.saveAsync({ compress: 0.84, format: ImageManipulator.SaveFormat.JPEG });
        let size = (await fetch(compressed.uri).then((response) => response.blob())).size;
        if (size > 500 * 1024) {
          const smaller = await rendered.saveAsync({ compress: 0.76, format: ImageManipulator.SaveFormat.JPEG });
          const smallerSize = (await fetch(smaller.uri).then((response) => response.blob())).size;
          if (smallerSize > 0 && smallerSize < size) {
            compressed = smaller;
            size = smallerSize;
          }
        }
        if (!size || size > 8 * 1024 * 1024) {
          setValidationError('A compressed image is too large. Please choose a smaller image.');
          return;
        }
        newlyCompressed.push({ uri: compressed.uri, name: `customer-document-${Date.now()}-${newlyCompressed.length}.jpg`, size, type: 'image/jpeg' });
      }
      setCustomerDocuments((existing) => [...existing, ...newlyCompressed]);
    } catch {
      setValidationError('The image could not be processed. Please select another image.');
    } finally {
      setCompressing(false);
    }
  };

  const handleClose = () => {
    setValidationError('');
    onClose();
  };

  const handleSubmit = async () => {
    setValidationError('');
    const selectedDocuments = customerDocuments;
    if (!selectedDocuments.length) {
      setValidationError('Upload a customer document image before confirming the booking.');
      return;
    }
    if (
      !guestName.trim() ||
      !phoneNumber.trim() ||
      !checkIn.trim() ||
      !checkInTime.trim() ||
      !checkOut.trim() ||
      !checkOutTime.trim() ||
      !numberOfGuests.trim() ||
      !amountToPay.trim() ||
      !purpose.trim()
    ) {
      setValidationError('Please complete all required fields before confirming.');
      return;
    }

    const requestedStart = `${checkIn} ${checkInTime}`;
    const requestedEnd = `${checkOut} ${checkOutTime}`;
    if (requestedEnd <= requestedStart) {
      setValidationError('Check-out must be after check-in.');
      return;
    }
    const totalAmount = Number(amountToPay);
    const paidAmount = Number(initialAmountPaid || 0);
    if (!Number.isFinite(paidAmount) || paidAmount < 0 || paidAmount > totalAmount) {
      setValidationError('Initial amount paid must be between 0 and the total amount.');
      return;
    }
    const hasOverlap = bookings.some((booking) =>
      `${booking.check_in_date} ${booking.check_in_time}` < requestedEnd &&
      `${booking.check_out_date} ${booking.check_out_time}` > requestedStart
    );
    if (hasOverlap) {
      setValidationError('This room is not available for the selected time range. Choose another date or time.');
      return;
    }

    setSubmitting(true);
    try {
    await onSubmit({
      guestName,
      phoneNumber,
      checkIn,
      checkInTime,
      checkOut,
      checkOutTime,
      numberOfGuests,
      amountToPay,
      initialAmountPaid: String(paidAmount),
      initialPaymentMethod,
      purpose,
      customerDocuments: selectedDocuments,
    });

    setGuestName('');
    setPhoneNumber('');
    setCheckIn('');
    setCheckInTime('');
    setCheckOut('');
    setCheckOutTime('');
    setNumberOfGuests('');
    setAmountToPay('');
    setInitialAmountPaid('0');
    setInitialPaymentMethod('cash');
    setPurpose('');
    setCustomerDocuments([]);
    } catch (error) {
      setValidationError(error instanceof Error ? error.message : 'Booking failed. Please try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      visible={visible}
      transparent
      animationType="slide"
      onRequestClose={handleClose}
    >
      <KeyboardAvoidingView
        style={styles.modalBackground}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.formContainer}>
          <ScrollView showsVerticalScrollIndicator={false}>

            <Text style={styles.title}>New booking</Text>
            <Text style={styles.roomText}>Room {roomId}</Text>

            <Text style={styles.sectionTitle}>Guest information</Text>

            <Text style={styles.label}>Guest Name</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter guest name"
              value={guestName}
              onChangeText={setGuestName}
            />

            <Text style={styles.label}>Phone Number</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter phone number"
              keyboardType="phone-pad"
              maxLength={10}
              value={phoneNumber}
              onChangeText={setPhoneNumber}
            />

            <DatePickerField
              label="Check-in Date"
              value={checkIn}
              bookings={bookings}
              onChange={(date) => {
                setCheckIn(date);

                if (checkOut && checkOut < date) {
                  setCheckOut('');
                }
              }}
            />

            <Text style={styles.sectionTitle}>Stay details</Text>

            <TimePickerField
              label="Check-in Time"
              date={checkIn}
              value={checkInTime}
              bookings={bookings}
              onChange={setCheckInTime}
            />

            <DatePickerField
              label="Check-out Date"
              value={checkOut}
              minDate={checkIn || undefined}
              bookings={bookings}
              onChange={setCheckOut}
            />

            <TimePickerField
              label="Check-out Time"
              date={checkOut}
              value={checkOutTime}
              bookings={bookings}
              onChange={setCheckOutTime}
            />

            <Text style={styles.label}>Number of Guests</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter number of guests"
              keyboardType="number-pad"
              value={numberOfGuests}
              onChangeText={setNumberOfGuests}
            />

            <Text style={styles.label}>Amount to Pay</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter amount"
              keyboardType="numeric"
              value={amountToPay}
              onChangeText={setAmountToPay}
            />

            <Text style={styles.label}>Initial Amount Paid</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter amount received (default 0)"
              keyboardType="decimal-pad"
              value={initialAmountPaid}
              onChangeText={setInitialAmountPaid}
            />

            {Number(initialAmountPaid) > 0 && (
              <>
                <Text style={styles.label}>Payment Method</Text>
                <View style={styles.paymentMethodPicker}>
                  <Picker
                    selectedValue={initialPaymentMethod}
                    onValueChange={(value) => setInitialPaymentMethod(value)}
                  >
                    <Picker.Item label="Cash" value="cash" />
                    <Picker.Item label="UPI" value="upi" />
                    <Picker.Item label="Card" value="card" />
                    <Picker.Item label="Bank transfer" value="bank_transfer" />
                    <Picker.Item label="Other" value="other" />
                  </Picker>
                </View>
              </>
            )}

            <Text style={styles.label}>Purpose</Text>
            <TextInput
              style={styles.input}
              placeholder="Enter purpose of stay"
              value={purpose}
              onChangeText={setPurpose}
              multiline
            />

            <Text style={styles.label}>Upload Customer Document</Text>
            <Text style={styles.uploadHint}>JPG, JPEG, or PNG · max 15 MB before compression</Text>
            {customerDocuments.map((document, index) => (
              <View key={document.uri} style={styles.documentPreview}>
                <Image source={{ uri: document.uri }} style={styles.documentImage} resizeMode="contain" />
                <Text style={styles.fileSizeText}>Document {index + 1} · {(document.size / 1024).toFixed(0)} KB</Text>
                <TouchableOpacity style={styles.documentAction} onPress={() => setCustomerDocuments((items) => items.filter((_, itemIndex) => itemIndex !== index))}><Text style={styles.removeActionText}>Remove</Text></TouchableOpacity>
              </View>
            ))}
            <View style={styles.uploadActions}>
              <TouchableOpacity style={styles.uploadButton} onPress={() => void chooseDocument(true)} disabled={compressing || customerDocuments.length >= 10}><Text style={styles.uploadButtonText}>Take photo</Text></TouchableOpacity>
              <TouchableOpacity style={styles.uploadButton} onPress={() => void chooseDocument(false)} disabled={compressing || customerDocuments.length >= 10}><Text style={styles.uploadButtonText}>{customerDocuments.length ? 'Add Another Document' : 'Choose image'}</Text></TouchableOpacity>
            </View>
            {compressing ? <View style={styles.processing}><ActivityIndicator /><Text style={styles.uploadHint}>Preparing readable image…</Text></View> : null}

            {validationError ? <Text accessibilityRole="alert" style={styles.errorText}>{validationError}</Text> : null}

            <TouchableOpacity
              style={styles.submitButton}
              onPress={() => void handleSubmit()}
              disabled={submitting || compressing}
            >
              <Text style={styles.buttonText}>{submitting ? 'Creating booking…' : 'Confirm Booking'}</Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={styles.cancelButton}
              onPress={handleClose}
            >
              <Text style={styles.cancelText}>Cancel</Text>
            </TouchableOpacity>

          </ScrollView>
        </View>
      </KeyboardAvoidingView>
    </Modal>
  );
};

export default RoomBookingForm;
