import { apiClient, Page } from "@/lib/api-client";
import type { AuthResponse, KycStatus, UserPreferences, UserPublic } from "@/lib/auth-context";

export interface KycSubmitInput {
  legal_full_name: string;
  date_of_birth: string;
  nationality: string;
  country_of_residence: string;
  address_line: string;
  city: string;
  postal_code: string;
  id_type: "passport" | "national_id" | "drivers_license";
  id_number: string;
  id_front_data: string;
  id_back_data?: string | null;
  selfie_data: string;
  source_of_funds: string;
}

export interface KycSubmissionPublic {
  id: string;
  status: KycStatus;
  legal_full_name: string;
  date_of_birth: string;
  nationality: string;
  country_of_residence: string;
  address_line: string;
  city: string;
  postal_code: string;
  id_type: string;
  id_number: string;
  source_of_funds: string;
  submitted_at: string;
  reviewed_at: string | null;
  review_notes: string | null;
  rejection_reason: string | null;
}

export interface KycStatusResponse {
  kyc_status: KycStatus;
  kyc_verified_at: string | null;
  latest_submission: KycSubmissionPublic | null;
}

export interface RegisterInput {
  email: string;
  password: string;
  full_name?: string;
}

export interface LoginInput {
  email: string;
  password: string;
}

export interface MFASetupResponse {
  secret: string;
  otpauth_uri: string;
  issuer: string;
}

export interface RecoveryCodesResponse {
  recovery_codes: string[];
  message: string;
}

export interface SessionPublic {
  id: string;
  created_at: string;
  expires_at: string;
  user_agent: string | null;
  ip: string | null;
  current: boolean;
}

export interface ApiKeyPublic {
  id: string;
  name: string;
  prefix: string;
  scopes: string[];
  created_at: string;
  last_used_at: string | null;
  expires_at: string | null;
  revoked_at: string | null;
}

export interface ApiKeyCreated extends ApiKeyPublic {
  key: string;
}

export interface OAuthStartResponse {
  provider: string;
  authorization_url: string;
  state: string;
}

export interface AuditLogPublic {
  id: string;
  action: string;
  resource: string;
  outcome: string;
  ip: string | null;
  created_at: string;
}

export const authApi = {
  register: (payload: RegisterInput) =>
    apiClient.post<AuthResponse>("/auth/register", payload, { skipAuth: true }),
  verifyEmailOtp: (email: string, code: string) =>
    apiClient.post<UserPublic>("/auth/verify-email-otp", { email, code }, { skipAuth: true }),
  resendEmailOtp: (email: string) =>
    apiClient.post<{ message: string }>("/auth/resend-email-otp", { email }, { skipAuth: true }),
  login: (payload: LoginInput) =>
    apiClient.post<AuthResponse>("/auth/login", payload, { skipAuth: true }),
  mfaVerify: (mfa_token: string, code: string) =>
    apiClient.post<AuthResponse>("/auth/mfa/verify", { mfa_token, code }, { skipAuth: true }),
  oauthStart: (provider: "google" | "github") =>
    apiClient.get<OAuthStartResponse>(`/auth/oauth/${provider}/start`, { skipAuth: true }),
  forgotPassword: (email: string) =>
    apiClient.post<{ message: string }>("/auth/password/forgot", { email }, { skipAuth: true }),
  resetPassword: (token: string, new_password: string) =>
    apiClient.post<void>("/auth/password/reset", { token, new_password }, { skipAuth: true }),
  changePassword: (current_password: string | null, new_password: string) =>
    apiClient.put<void>("/auth/password", { current_password, new_password }),
  updateMe: (payload: { full_name?: string | null; preferences?: UserPreferences }) =>
    apiClient.patch<UserPublic>("/auth/me", payload),
  deleteAccount: () => apiClient.delete<void>("/auth/me"),
  setupMfa: () => apiClient.post<MFASetupResponse>("/auth/mfa/setup"),
  enableMfa: (code: string) => apiClient.post<RecoveryCodesResponse>("/auth/mfa/enable", { code }),
  disableMfa: (payload: { code?: string; password?: string }) =>
    apiClient.post<void>("/auth/mfa/disable", payload),
  regenerateRecoveryCodes: (code: string) =>
    apiClient.post<RecoveryCodesResponse>("/auth/mfa/recovery-codes", { code }),
  listSessions: () => apiClient.get<SessionPublic[]>("/auth/sessions"),
  revokeSession: (id: string) => apiClient.delete<void>(`/auth/sessions/${id}`),
  listApiKeys: () => apiClient.get<ApiKeyPublic[]>("/auth/api-keys"),
  createApiKey: (name: string, scopes = ["read"]) =>
    apiClient.post<ApiKeyCreated>("/auth/api-keys", { name, scopes }),
  revokeApiKey: (id: string) => apiClient.delete<void>(`/auth/api-keys/${id}`),
  myAudit: (limit = 20, offset = 0) =>
    apiClient.get<Page<AuditLogPublic>>(`/auth/audit?limit=${limit}&offset=${offset}`),
  kycStatus: () => apiClient.get<KycStatusResponse>("/auth/kyc/status"),
  submitKyc: (payload: KycSubmitInput) => apiClient.post<KycSubmissionPublic>("/auth/kyc/submit", payload),
};
