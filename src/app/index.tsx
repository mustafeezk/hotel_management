
import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  Button,
  StyleSheet,
} from 'react-native';

import * as LocalAuthentication from 'expo-local-authentication';

export default function HomeScreen() {

  const [status, setStatus] = useState('Checking authentication...');

  const verifyBiometric = async () => {
    try {
      // 1. Check biometric hardware
      const hasHardware =
        await LocalAuthentication.hasHardwareAsync();

      if (!hasHardware) {
        setStatus('Biometric hardware not available');
        return;
      }

      // 2. Check whether biometrics are enrolled
      const isEnrolled =
        await LocalAuthentication.isEnrolledAsync();

      if (!isEnrolled) {
        setStatus('Please register biometrics in phone settings');
        return;
      }

      // 3. Authenticate the user
      const result =
        await LocalAuthentication.authenticateAsync({
          promptMessage: 'Verify your identity',
          disableDeviceFallback: true,
          biometricsSecurityLevel: 'strong',
        });

      // 4. Check the result
      if (result.success) {
        setStatus('Authentication successful!');
      } else {
        setStatus(`Authentication failed: ${result.error}`);
      }

    } catch (error) {
      setStatus('Something went wrong');
      console.log(error);
    }
  };

  // Run when the screen opens
  useEffect(() => {
    verifyBiometric();
  }, []);

  return (
    <View style={styles.container}>
      <Text style={styles.title}>
        Biometric Authentication
      </Text>
      <Text style={styles.title}>{status}</Text>

      
      <Button
        title="Try Again"
        onPress={verifyBiometric}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    padding: 20,
  },
  title: {
    fontSize: 22,
    marginBottom: 20,
    color: 'white',
  },
});
