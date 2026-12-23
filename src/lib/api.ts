const API_BASE = (import.meta.env.VITE_API_URL || '/api').replace(/\/$/, '');

export class ApiError extends Error {
  status: number;

  constructor(message: string, status: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

export async function apiFetch<T>(
  path: string,
  options: RequestInit = {},
  token?: string | null
): Promise<T> {
  const headers = new Headers(options.headers);
  if (options.body && !headers.has('Content-Type')) headers.set('Content-Type', 'application/json');
  if (token) headers.set('Authorization', `Bearer ${token}`);

  let response: Response;
  try {
    response = await fetch(`${API_BASE}${path}`, { ...options, headers });
  } catch {
    throw new ApiError('Cannot reach the FarmConnect backend. Start the API server and try again.', 0);
  }

  const payload = await response.json().catch(() => ({}));
  if (!response.ok) {
    const detail = typeof payload.detail === 'string' ? payload.detail : 'The request could not be completed.';
    throw new ApiError(detail, response.status);
  }
  return payload as T;
}

export interface AuthResponse {
  accessToken: string;
  tokenType: 'bearer';
  user: { id: string; phone: string; role: 'farmer' | 'buyer' | 'admin'; fullName: string };
}

export interface OtpResponse {
  message: string;
  devOtp?: string;
}
