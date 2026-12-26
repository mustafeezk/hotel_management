export const API_BASE_URL = (process.env.EXPO_PUBLIC_API_BASE_URL || 'http://localhost:5000').replace(/\/+$/, '');

export interface ManagerProfile {
  manager_id: number;
  name: string;
  phone_number: string;
}

interface LoginResult {
  token: string;
  manager: ManagerProfile;
}

export class AuthApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'AuthApiError';
    this.status = status;
  }
}

const parseResult = async (response: Response) => {
  const result = await response.json().catch(() => ({}));
  if (!response.ok) {
    throw new AuthApiError(result.message || 'Unable to sign in. Please try again.', response.status);
  }
  return result;
};

export const loginManager = async (phoneNumber: string, password: string): Promise<LoginResult> => {
  const response = await fetch(`${API_BASE_URL}/api/auth/login`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ phone_number: phoneNumber, password }),
  });
  return parseResult(response) as Promise<LoginResult>;
};

export const verifyManagerSession = async (token: string): Promise<ManagerProfile> => {
  const response = await fetch(`${API_BASE_URL}/api/auth/me`, {
    headers: { Authorization: `Bearer ${token}` },
  });
  const result = await parseResult(response);
  return result.manager as ManagerProfile;
};
