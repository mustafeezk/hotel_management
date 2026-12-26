import React from 'react';
import { Stack } from 'expo-router';

import { AuthProvider, useAuth } from '../context/AuthContext';

const AppNavigator = () => {
  const { manager } = useAuth();

  return (
    <Stack screenOptions={{ headerShown: false }}>
      <Stack.Protected guard={!manager} redirectTo="/DashBoard">
        <Stack.Screen name="Login" />
      </Stack.Protected>
      <Stack.Protected guard={Boolean(manager)} redirectTo="/Login">
        <Stack.Screen name="(tabs)" />
        <Stack.Screen name="index" />
        <Stack.Screen name="explore" />
      </Stack.Protected>
    </Stack>
  );
};

export default function RootLayout() {
  return (
    <AuthProvider>
      <AppNavigator />
    </AuthProvider>
  );
}
