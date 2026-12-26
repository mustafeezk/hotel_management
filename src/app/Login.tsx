import React, { useState } from 'react';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  Text,
  TextInput,
  View,
} from 'react-native';
import { router } from 'expo-router';
import { SafeAreaView } from 'react-native-safe-area-context';

import styles from '../CSS/LoginStyles';
import { useAuth } from '../context/AuthContext';
import { AuthApiError } from '../services/authApi';

const Login = () => {
  const { isReady, signIn } = useAuth();
  const [phoneNumber, setPhoneNumber] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const handleLogin = async () => {
    setError('');
    if (!/^\d{10,15}$/.test(phoneNumber)) {
      setError('Enter a valid mobile number using 10 to 15 digits.');
      return;
    }
    if (!password) {
      setError('Enter your password to continue.');
      return;
    }

    setSubmitting(true);
    try {
      await signIn(phoneNumber, password);
      router.replace('/DashBoard');
    } catch (loginError) {
      setError(loginError instanceof AuthApiError
        ? loginError.message
        : 'Unable to connect securely. Check your connection and try again.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <SafeAreaView style={styles.safeArea}>
      <KeyboardAvoidingView
        style={styles.keyboardView}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <ScrollView
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
        >
          <View style={styles.card}>
            <View style={styles.brandMark}><Text style={styles.brandMarkText}>HM</Text></View>
            <Text style={styles.brandName}>HOTEL MANAGEMENT</Text>
            <Text style={styles.title}>Management Login</Text>
            <Text style={styles.subtitle}>Sign in to manage your hotel.</Text>

            {!isReady ? (
              <View style={styles.loading}>
                <ActivityIndicator color="#2563EB" />
                <Text style={styles.loadingText}>Checking your session...</Text>
              </View>
            ) : (
              <>
                <Text style={styles.label}>Mobile number</Text>
                <TextInput
                  style={styles.input}
                  placeholder="Enter your mobile number"
                  placeholderTextColor="#94A3B8"
                  value={phoneNumber}
                  onChangeText={(value) => setPhoneNumber(value.replace(/\D/g, '').slice(0, 15))}
                  keyboardType="phone-pad"
                  textContentType="telephoneNumber"
                  autoComplete="tel"
                  maxLength={15}
                  editable={!submitting}
                  returnKeyType="next"
                />

                <Text style={styles.label}>Password</Text>
                <View style={styles.passwordField}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Enter your password"
                    placeholderTextColor="#94A3B8"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    textContentType="password"
                    autoComplete="current-password"
                    editable={!submitting}
                    returnKeyType="done"
                    onSubmitEditing={() => void handleLogin()}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
                    onPress={() => setShowPassword((visible) => !visible)}
                    hitSlop={10}
                    style={styles.visibilityButton}
                  >
                    <Text style={styles.visibilityText}>{showPassword ? 'Hide' : 'Show'}</Text>
                  </Pressable>
                </View>

                {error ? <Text accessibilityRole="alert" style={styles.error}>{error}</Text> : null}

                <Pressable
                  accessibilityRole="button"
                  onPress={() => void handleLogin()}
                  disabled={submitting}
                  style={({ pressed }) => [styles.loginButton, pressed && !submitting && styles.loginButtonPressed, submitting && styles.loginButtonDisabled]}
                >
                  {submitting ? <ActivityIndicator color="#FFFFFF" /> : <Text style={styles.loginButtonText}>Sign in</Text>}
                </Pressable>
              </>
            )}
          </View>
          <Text style={styles.footer}>Authorized management access</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
};

export default Login;
