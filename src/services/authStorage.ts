import { Platform } from 'react-native';

const TOKEN_KEY = 'hotel-management-session';
let webSessionToken: string | null = null;

export const getStoredAuthToken = () =>
  Platform.OS === 'web'
    ? Promise.resolve(webSessionToken)
    : import('expo-secure-store').then((SecureStore) => SecureStore.getItemAsync(TOKEN_KEY));

export const storeAuthToken = async (token: string) => {
  if (Platform.OS === 'web') {
    webSessionToken = token;
    return;
  }
  const SecureStore = await import('expo-secure-store');
  await SecureStore.setItemAsync(TOKEN_KEY, token);
};

export const clearStoredAuthToken = async () => {
  if (Platform.OS === 'web') {
    webSessionToken = null;
    return;
  }
  const SecureStore = await import('expo-secure-store');
  await SecureStore.deleteItemAsync(TOKEN_KEY);
};
