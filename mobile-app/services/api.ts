import { Platform } from 'react-native';
import Constants from 'expo-constants';
import { storage } from './storage';

// Smart API Base URL resolver:
// 1. Explicit EXPO_PUBLIC_API_URL (if provided)
// 2. Metro host LAN IP when running via Expo Go on physical devices over Wi-Fi
// 3. Android Emulator fallback (10.0.2.2 maps to host machine localhost:8000)
// 4. Web & iOS Simulator: localhost:8000
const getBaseUrl = (): string => {
  if (process.env.EXPO_PUBLIC_API_URL) {
    if (__DEV__) console.log('[API] Using EXPO_PUBLIC_API_URL:', process.env.EXPO_PUBLIC_API_URL);
    return process.env.EXPO_PUBLIC_API_URL;
  }

  // If running via Expo Go on a physical device over LAN, resolve host machine IP
  const hostUri = Constants.expoConfig?.hostUri || (Constants as any).manifest2?.extra?.expoClient?.hostUri;
  if (hostUri) {
    const hostIp = hostUri.split(':')[0];
    if (hostIp && hostIp !== 'localhost' && hostIp !== '127.0.0.1') {
      if (__DEV__) console.log(`[API] Metro host IP detected -> using http://${hostIp}:8000`);
      return `http://${hostIp}:8000`;
    }
  }

  // Android emulator loopback alias to host machine
  if (Platform.OS === 'android') {
    if (__DEV__) console.log('[API] Android detected -> using http://10.0.2.2:8000');
    return 'http://10.0.2.2:8000';
  }

  if (__DEV__) console.log('[API] Web/iOS detected -> using http://localhost:8000');
  return 'http://localhost:8000';
};

export const API_BASE_URL = getBaseUrl();

export interface ApiUser {
  id: string;
  name: string;
  email: string;
  registration_number?: string;
  mobile_number?: string;
  is_active?: boolean;
  is_verified?: boolean;
}

export interface AuthResponse {
  access_token: string;
  refresh_token: string;
  token_type: string;
  expires_in: number;
  user: ApiUser;
}

export interface AuthStatusResponse {
  authenticated: boolean;
  user: ApiUser | null;
}

export interface StudentProfile {
  id: string;
  user_id: string;
  college: string;
  branch: string;
  roll_number: string;
  has_college_id: boolean;
  created_at: string;
  updated_at: string;
}

export interface RegisterPayload {
  name: string;
  email: string;
  registration_number: string;
  mobile_number: string;
  password: string;
}

export interface LoginPayload {
  email: string;
  password: string;
}

export interface ProfilePayload {
  college: string;
  branch: string;
  roll_number: string;
}

export interface College {
  id: string;
  name: string;
  city: string;
  state: string;
  country: string;
  code?: string;
  is_active: boolean;
}

export interface Department {
  id: string;
  name: string;
  code: string;
}

export interface VerificationStatus {
  is_verified: boolean;
  current_step: 'college_selection' | 'department_selection' | 'college_id' | 'face' | 'completed';
  college_id: string | null;
  college_name: string | null;
  college_verified: boolean;
  department_id?: string | null;
  department_name?: string | null;
  department_verified?: boolean;
  college_id_verified: boolean;
  college_id_status: 'not_started' | 'pending' | 'verified' | 'rejected' | 'manual_review';
  face_verified: boolean;
  face_status: 'not_started' | 'pending' | 'verified' | 'rejected';
  overall_status: 'not_started' | 'pending' | 'verified' | 'rejected' | 'manual_review';
  rejection_reason: string | null;
}

export interface VerificationStepResult {
  success: boolean;
  message: string;
  step: string;
  step_status: string;
  overall_status: string;
  extracted_metadata?: Record<string, any>;
}

export interface FaceValidationResult {
  detected: boolean;
  aligned: boolean;
  clear: boolean;
  quality_score: number;
  message: string;
}

export interface Internship {
  id: string;
  user_id: string;
  company_name: string;
  role: string;
  department?: string | null;
  internship_type: 'on_site' | 'remote' | 'hybrid';
  location?: string | null;
  supervisor_name?: string | null;
  supervisor_email?: string | null;
  supervisor_phone?: string | null;
  start_date?: string | null;
  end_date?: string | null;
  stipend?: string | null;
  offer_letter_url?: string | null;
  shift_start_time?: string | null;
  shift_end_time?: string | null;
  actual_hours_per_day?: number | null;
  hybrid_schedule?: string | null;
  workplace_lat?: number | null;
  workplace_lng?: number | null;
  verification_stage: 'submitted' | 'tp_review' | 'mentor_review' | 'verified' | 'rejected';
  status: 'pending' | 'verified' | 'rejected';
  rejection_reason?: string | null;
  is_active: boolean;
  created_at: string;
  updated_at: string;
}

export interface InternshipCreatePayload {
  company_name: string;
  role: string;
  department?: string;
  internship_type?: 'on_site' | 'remote' | 'hybrid';
  location?: string;
  supervisor_name?: string;
  supervisor_email?: string;
  supervisor_phone?: string;
  start_date?: string;
  end_date?: string;
  stipend?: string;
  offer_letter_url?: string;
  shift_start_time?: string;
  shift_end_time?: string;
  actual_hours_per_day?: number;
  hybrid_schedule?: string;
  workplace_lat?: number | null;
  workplace_lng?: number | null;
}

export interface AttendanceCheckInPayload {
  work_mode?: 'offline' | 'online';
  latitude?: number;
  longitude?: number;
  face_image_base64?: string;
  digital_task_type?: 'sprint_goal' | 'github_commit' | 'ide_proof';
  digital_task_proof?: string;
}

export interface AttendanceCheckInResult {
  status: string;
  message: string;
  attendance_id: string;
  work_mode: 'offline' | 'online';
  check_in_time: string;
  location_verified: boolean;
  face_verified: boolean;
  tasks_scheduled: number;
}

export interface AttendanceFaceVerifyResult {
  verified: boolean;
  match_score: number;
  message: string;
  student_name: string;
  enrolled: boolean;
}

export interface AttendanceRecordItem {
  id: string;
  date: string;
  check_in: string;
  check_out?: string | null;
  status: 'present' | 'absent' | 'late';
  work_mode: 'offline' | 'online';
  location_verified: boolean;
  face_verified: boolean;
  tasks_assigned_count: number;
  tasks_completed_count: number;
  admin_requested_check: boolean;
}

export interface AttendanceHistoryResult {
  total_days: number;
  present_days: number;
  on_site_count: number;
  remote_count: number;
  attendance_rate: number;
  records: AttendanceRecordItem[];
}

export interface ShiftTask {
  id: string;
  task_number: number;
  task_type: string;
  prompt: string;
  scheduled_at: string;
  expires_at: string;
  remaining_seconds: number;
  status: 'active' | 'completed' | 'expired';
  trigger_source: 'automated_shift' | 'admin_request';
}

export interface ShiftTaskActiveResult {
  has_active_task: boolean;
  task: ShiftTask | null;
}

export interface ShiftTaskSubmitResult {
  status: string;
  message: string;
  task_id: string;
  task_status: string;
}

export interface InternshipReport {
  id: string;
  internship_id: string;
  student_id: string;
  student_name?: string;
  company_name?: string;
  role?: string;
  report_date: string;
  title: string;
  tasks_completed: string;
  learnings?: string | null;
  hours_worked: number;
  attachment_url?: string | null;
  status: 'pending' | 'approved' | 'rejected';
  rejection_reason?: string | null;
  mentor_feedback?: string | null;
  rating?: number | null;
  reviewed_by_name?: string | null;
  reviewed_at?: string | null;
  created_at: string;
  updated_at: string;
}

export interface ReportCreatePayload {
  report_date: string;
  title: string;
  tasks_completed: string;
  learnings?: string | null;
  hours_worked: number;
  attachment_url?: string | null;
}

export function extractErrorMessage(errorData: any, fallback = 'Request failed'): string {
  if (!errorData) return fallback;
  if (typeof errorData === 'string') return errorData;
  if (typeof errorData.detail === 'string') return errorData.detail;
  if (typeof errorData.message === 'string') return errorData.message;
  if (typeof errorData.error === 'string') return errorData.error;
  if (Array.isArray(errorData.detail)) {
    return errorData.detail
      .map((d: any) => {
        if (typeof d === 'string') return d;
        const field = Array.isArray(d.loc) ? d.loc[d.loc.length - 1] : '';
        const rawMsg = d.msg || JSON.stringify(d);
        const cleanMsg = rawMsg.replace(/^Value error,\s*/i, '');
        return field && field !== 'body' ? `${field}: ${cleanMsg}` : cleanMsg;
      })
      .filter(Boolean)
      .join('\n');
  }
  if (typeof errorData.detail === 'object' && errorData.detail !== null) {
    return errorData.detail.message || errorData.detail.error || JSON.stringify(errorData.detail);
  }
  return fallback;
}

class ApiService {
  private baseUrl = API_BASE_URL;
  private readonly defaultTimeoutMs = 6000; // 6s timeout to prevent hanging

  private async getHeaders(includeAuth = true, isJson = true): Promise<Record<string, string>> {
    const headers: Record<string, string> = {};
    if (isJson) {
      headers['Content-Type'] = 'application/json';
    }
    if (includeAuth) {
      const token = await storage.getAccessToken();
      if (token) {
        headers['Authorization'] = `Bearer ${token}`;
      }
    }
    return headers;
  }

  private async fetchWithTimeout(url: string, options: RequestInit = {}, timeoutMs = this.defaultTimeoutMs): Promise<Response> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), timeoutMs);

    try {
      const response = await fetch(url, {
        ...options,
        signal: controller.signal,
      });
      return response;
    } catch (err: any) {
      if (err.name === 'AbortError') {
        throw new Error('Network request timed out. Please check your backend connection.');
      }
      throw err;
    } finally {
      clearTimeout(timer);
    }
  }

  private async uriToUint8Array(uri: string): Promise<Uint8Array> {
    // 1. Try expo-file-system if available on native device
    try {
      const FileSystem = require('expo-file-system');
      if (FileSystem?.readAsStringAsync) {
        const b64 = await FileSystem.readAsStringAsync(uri, {
          encoding: FileSystem.EncodingType?.Base64 || 'base64',
        });
        if (b64 && b64.length > 0) {
          return this.base64ToUint8Array(b64);
        }
      }
    } catch {
      // Continue to next approach
    }

    // 2. Browser blob/data URIs or web fetch
    if (typeof window !== 'undefined' && (uri.startsWith('blob:') || uri.startsWith('data:'))) {
      const res = await fetch(uri);
      if (!res.ok) throw new Error(`Failed to read blob URI: ${res.statusText}`);
      const buf = await res.arrayBuffer();
      return new Uint8Array(buf);
    }

    return new Promise((resolve, reject) => {
      // 3. Try XMLHttpRequest with responseType = 'arraybuffer'
      const xhr = new XMLHttpRequest();
      xhr.onload = () => {
        if (xhr.status >= 200 && xhr.status < 300) {
          if (xhr.response instanceof ArrayBuffer) {
            resolve(new Uint8Array(xhr.response));
            return;
          } else if (xhr.response) {
            const resp = xhr.response as any;
            if (typeof resp.arrayBuffer === 'function') {
              resp.arrayBuffer().then((ab: ArrayBuffer) => resolve(new Uint8Array(ab))).catch(reject);
              return;
            } else {
              const reader = new FileReader();
              reader.onload = () => resolve(new Uint8Array(reader.result as ArrayBuffer));
              reader.onerror = reject;
              reader.readAsArrayBuffer(resp);
              return;
            }
          }
        }
        reject(new Error(`Failed to read file from URI: HTTP ${xhr.status}`));
      };
      xhr.onerror = () => {
        // Fallback: fetch with strict validation
        fetch(uri)
          .then(async (r) => {
            if (!r.ok) {
              throw new Error(`Failed to fetch file: HTTP ${r.status}`);
            }
            const ab = await r.arrayBuffer();
            if (ab.byteLength < 32) {
              const text = new TextDecoder().decode(ab);
              if (text.includes('File not found') || text.includes('404')) {
                throw new Error('File not found on device filesystem');
              }
            }
            return new Uint8Array(ab);
          })
          .then(resolve)
          .catch((err) => reject(new Error(`Failed to read file: ${err?.message || err}`)));
      };
      xhr.responseType = 'arraybuffer';
      xhr.open('GET', uri, true);
      xhr.send(null);
    });
  }

  private base64ToUint8Array(base64: string): Uint8Array {
    const cleanBase64 = base64.includes(',') ? base64.split(',')[1] : base64;
    const chars = 'ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/';
    const lookup = new Uint8Array(256);
    for (let i = 0; i < chars.length; i++) {
      lookup[chars.charCodeAt(i)] = i;
    }
    let len = cleanBase64.length;
    let bufferLength = Math.floor(len * 0.75);
    if (cleanBase64.endsWith('==')) bufferLength -= 2;
    else if (cleanBase64.endsWith('=')) bufferLength -= 1;
    const bytes = new Uint8Array(bufferLength);
    let p = 0;
    for (let i = 0; i < len; i += 4) {
      const enc1 = lookup[cleanBase64.charCodeAt(i)];
      const enc2 = lookup[cleanBase64.charCodeAt(i + 1)];
      const enc3 = lookup[cleanBase64.charCodeAt(i + 2)];
      const enc4 = lookup[cleanBase64.charCodeAt(i + 3)];
      bytes[p++] = (enc1 << 2) | (enc2 >> 4);
      if (p < bufferLength) bytes[p++] = ((enc2 & 15) << 4) | (enc3 >> 2);
      if (p < bufferLength) bytes[p++] = ((enc3 & 3) << 6) | enc4;
    }
    return bytes;
  }

  private async createFormDataWithFile(
    fileUri: string,
    mimeType: string,
    filename: string,
    fieldName = 'file',
    base64Data?: string | null
  ): Promise<FormData> {
    const formData = new FormData();
    try {
      let bytes: Uint8Array;
      if (base64Data) {
        bytes = this.base64ToUint8Array(base64Data);
      } else {
        bytes = await this.uriToUint8Array(fileUri);
      }

      // Expo's WinterCG convertFormDataAsync natively checks:
      // else if (typeof entry === 'object' && 'bytes' in entry) results.push(await entry.bytes());
      // Providing .bytes() avoids the "Unsupported FormDataPart implementation" exception.
      const part = {
        name: filename,
        type: mimeType || 'image/jpeg',
        size: bytes.byteLength,
        bytes: async () => bytes,
        arrayBuffer: async () => bytes.buffer,
      };

      formData.append(fieldName, part as any);
      return formData;
    } catch (e) {
      if (__DEV__) console.warn('createFormDataWithFile fallback error:', e);
      try {
        const response = await fetch(fileUri);
        const blob = await response.blob();
        formData.append(fieldName, blob, filename);
        return formData;
      } catch {
        formData.append(fieldName, {
          uri: fileUri,
          type: mimeType || 'image/jpeg',
          name: filename,
        } as any);
        return formData;
      }
    }
  }

  private async request<T>(
    endpoint: string,
    options: RequestInit = {},
    requiresAuth = true,
    timeoutMs = this.defaultTimeoutMs
  ): Promise<T> {
    const url = `${this.baseUrl}${endpoint}`;
    const headers = await this.getHeaders(requiresAuth, !(options.body instanceof FormData));

    const config: RequestInit = {
      ...options,
      headers: {
        ...headers,
        ...options.headers,
      },
    };

    let response: Response;
    try {
      if (__DEV__) console.log(`[API REQUEST] ${options.method || 'GET'} ${url}`);
      response = await this.fetchWithTimeout(url, config, timeoutMs);
      if (__DEV__) console.log(`[API RESPONSE] ${response.status} ${url}`);
    } catch (e: any) {
      if (__DEV__) console.error(`[API NETWORK ERROR] ${url}:`, e?.message || e);
      throw new Error(e.message || 'Cannot reach server');
    }

    // If 401 Unauthorized and request required auth, attempt token refresh
    if (response.status === 401 && requiresAuth) {
      const refreshed = await this.tryRefreshToken();
      if (refreshed) {
        const retryHeaders = await this.getHeaders(true, !(options.body instanceof FormData));
        response = await this.fetchWithTimeout(url, {
          ...options,
          headers: {
            ...retryHeaders,
            ...options.headers,
          },
        }, timeoutMs);
      }
    }

    if (!response.ok) {
      let errorDetail = `HTTP ${response.status}: ${response.statusText}`;
      let errorCode: string | undefined = undefined;
      try {
        const errorData = await response.json();
        errorDetail = extractErrorMessage(errorData, errorDetail);
        if (errorData.code) {
          errorCode = errorData.code;
        }
      } catch {
        // Fallback to HTTP status
      }
      const error: any = new Error(errorDetail);
      error.code = errorCode;
      error.status = response.status;
      throw error;
    }

    try {
      return (await response.json()) as T;
    } catch {
      return {} as T;
    }
  }

  private async tryRefreshToken(): Promise<boolean> {
    try {
      const refreshToken = await storage.getRefreshToken();
      if (!refreshToken) return false;

      const response = await this.fetchWithTimeout(`${this.baseUrl}/api/v1/auth/refresh`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ refresh_token: refreshToken }),
      }, 4000);

      if (response.ok) {
        const data: AuthResponse = await response.json();
        await storage.saveAuthData(data.access_token, data.refresh_token, data.user);
        return true;
      } else {
        await storage.clearAuthData();
        return false;
      }
    } catch {
      return false;
    }
  }

  // -------------------------------------------------------------------------
  // Auth API Endpoints
  // -------------------------------------------------------------------------

  async getAuthStatus(): Promise<AuthStatusResponse> {
    return this.request<AuthStatusResponse>('/api/v1/auth/status', { method: 'GET' }, true);
  }

  async register(data: RegisterPayload): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>(
      '/api/v1/auth/register',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      false
    );
    await storage.saveAuthData(res.access_token, res.refresh_token, res.user);
    return res;
  }

  async login(data: LoginPayload): Promise<AuthResponse> {
    const res = await this.request<AuthResponse>(
      '/api/v1/auth/login',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      false
    );
    await storage.saveAuthData(res.access_token, res.refresh_token, res.user);
    return res;
  }

  async logout(): Promise<void> {
    const refreshToken = await storage.getRefreshToken();
    if (refreshToken) {
      try {
        await this.fetchWithTimeout(`${this.baseUrl}/api/v1/auth/logout`, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ refresh_token: refreshToken }),
        }, 3000);
      } catch (e) {
        console.warn('Logout request failed:', e);
      }
    }
    await storage.clearAuthData();
  }

  async logoutAll(): Promise<void> {
    try {
      await this.request<{ message: string }>('/api/v1/auth/logout-all', { method: 'POST' }, true);
    } catch (e) {
      console.warn('Logout all request failed:', e);
    }
    await storage.clearAuthData();
  }

  async forgotPassword(email: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(
      '/api/v1/auth/forgot-password',
      {
        method: 'POST',
        body: JSON.stringify({ email }),
      },
      false
    );
  }

  async resetPassword(token: string, newPassword: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(
      '/api/v1/auth/reset-password',
      {
        method: 'POST',
        body: JSON.stringify({ token, new_password: newPassword }),
      },
      false
    );
  }

  async verifyEmail(token: string): Promise<{ message: string }> {
    return this.request<{ message: string }>(
      '/api/v1/auth/verify-email',
      {
        method: 'POST',
        body: JSON.stringify({ token }),
      },
      false
    );
  }

  // -------------------------------------------------------------------------
  // Users & Profiles Endpoints
  // -------------------------------------------------------------------------

  async getMe(): Promise<ApiUser> {
    return this.request<ApiUser>('/api/v1/users/me', { method: 'GET' }, true);
  }

  async getProfile(): Promise<StudentProfile> {
    return this.request<StudentProfile>('/api/v1/users/me/profile', { method: 'GET' }, true);
  }

  async createProfile(data: ProfilePayload): Promise<StudentProfile> {
    return this.request<StudentProfile>(
      '/api/v1/users/me/profile',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      true
    );
  }

  async updateProfile(data: Partial<ProfilePayload>): Promise<StudentProfile> {
    return this.request<StudentProfile>(
      '/api/v1/users/me/profile',
      {
        method: 'PATCH',
        body: JSON.stringify(data),
      },
      true
    );
  }

  async uploadCollegeId(
    fileUri: string,
    mimeType: string,
    filename: string,
    base64Data?: string | null
  ): Promise<StudentProfile> {
    const formData = await this.createFormDataWithFile(fileUri, mimeType, filename, 'file', base64Data);

    return this.request<StudentProfile>(
      '/api/v1/users/me/profile/college-id',
      {
        method: 'POST',
        body: formData,
      },
      true,
      60000
    );
  }

  // -------------------------------------------------------------------------
  // Identity Verification Endpoints
  // -------------------------------------------------------------------------

  async getVerificationStatus(): Promise<VerificationStatus> {
    return this.request<VerificationStatus>('/api/v1/verification/status', { method: 'GET' }, true);
  }

  async getColleges(search?: string): Promise<College[]> {
    const query = search ? `?search=${encodeURIComponent(search)}` : '';
    return this.request<College[]>(`/api/v1/colleges${query}`, { method: 'GET' }, false);
  }

  async getDepartments(collegeId: string): Promise<Department[]> {
    return this.request<Department[]>(
      `/api/v1/colleges/${collegeId}/departments`,
      { method: 'GET' },
      false
    );
  }

  async selectCollege(collegeId: string): Promise<VerificationStepResult> {
    return this.request<VerificationStepResult>(
      '/api/v1/verification/college',
      {
        method: 'POST',
        body: JSON.stringify({ college_id: collegeId }),
      },
      true
    );
  }

  async selectDepartment(departmentId: string): Promise<VerificationStepResult> {
    return this.request<VerificationStepResult>(
      '/api/v1/verification/department',
      {
        method: 'POST',
        body: JSON.stringify({ department_id: departmentId }),
      },
      true
    );
  }

  async uploadVerificationCollegeId(
    fileUri: string,
    mimeType: string,
    filename: string,
    base64Data?: string | null
  ): Promise<VerificationStepResult> {
    const formData = await this.createFormDataWithFile(fileUri, mimeType, filename, 'file', base64Data);

    return this.request<VerificationStepResult>(
      '/api/v1/verification/college-id',
      {
        method: 'POST',
        body: formData,
      },
      true,
      60000
    );
  }

  async validateFace(
    fileUri: string,
    mimeType = 'image/jpeg',
    filename = 'face_probe.jpg',
    base64Data?: string | null
  ): Promise<FaceValidationResult> {
    const formData = await this.createFormDataWithFile(fileUri, mimeType, filename, 'file', base64Data);
    return this.request<FaceValidationResult>(
      '/api/v1/verification/face/validate',
      {
        method: 'POST',
        body: formData,
      },
      true,
      15000
    );
  }

  async enrollFace(
    fileUri: string,
    mimeType: string,
    filename: string,
    base64Data?: string | null
  ): Promise<VerificationStepResult> {
    const formData = await this.createFormDataWithFile(fileUri, mimeType, filename, 'file', base64Data);

    return this.request<VerificationStepResult>(
      '/api/v1/verification/face',
      {
        method: 'POST',
        body: formData,
      },
      true,
      60000
    );
  }

  // -------------------------------------------------------------------------
  // Internship Endpoints
  // -------------------------------------------------------------------------

  async getInternships(): Promise<Internship[]> {
    return this.request<Internship[]>('/api/v1/internships', { method: 'GET' }, true);
  }

  async getActiveInternship(): Promise<Internship | null> {
    try {
      return await this.request<Internship | null>('/api/v1/internships/active', { method: 'GET' }, true);
    } catch {
      return null;
    }
  }

  async createInternship(data: InternshipCreatePayload): Promise<Internship> {
    return this.request<Internship>(
      '/api/v1/internships',
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      true
    );
  }

  async updateInternship(id: string, data: Partial<InternshipCreatePayload & { is_active?: boolean }>): Promise<Internship> {
    return this.request<Internship>(
      `/api/v1/internships/${id}`,
      {
        method: 'PUT',
        body: JSON.stringify(data),
      },
      true
    );
  }

  async deleteInternship(id: string): Promise<{ success: boolean; message: string }> {
    return this.request<{ success: boolean; message: string }>(
      `/api/v1/internships/${id}`,
      {
        method: 'DELETE',
      },
      true
    );
  }

  async setActiveInternship(id: string): Promise<Internship> {
    return this.request<Internship>(
      `/api/v1/internships/${id}/set-active`,
      {
        method: 'POST',
      },
      true
    );
  }

  async updateInternshipStatus(
    id: string,
    verification_stage: string,
    status?: string,
    rejection_reason?: string
  ): Promise<Internship> {
    return this.request<Internship>(
      `/api/v1/internships/${id}/status`,
      {
        method: 'PATCH',
        body: JSON.stringify({ verification_stage, status, rejection_reason }),
      },
      true
    );
  }

  async submitDailyReport(internshipId: string, data: ReportCreatePayload): Promise<InternshipReport> {
    return this.request<InternshipReport>(
      `/api/v1/internships/${internshipId}/reports`,
      {
        method: 'POST',
        body: JSON.stringify(data),
      },
      true
    );
  }

  async getMyReports(internshipId?: string): Promise<InternshipReport[]> {
    const endpoint = internshipId
      ? `/api/v1/internships/${internshipId}/reports`
      : '/api/v1/internships/reports/my-reports';
    return this.request<InternshipReport[]>(endpoint, { method: 'GET' }, true);
  }

  async uploadInternshipProof(
    fileUri: string,
    mimeType: string,
    filename: string,
    base64Data?: string | null
  ): Promise<{ storage_ref: string; filename: string; content_type: string; url: string }> {
    const formData = await this.createFormDataWithFile(fileUri, mimeType, filename, 'file', base64Data);

    return this.request<{ storage_ref: string; filename: string; content_type: string; url: string }>(
      '/api/v1/internships/upload-proof',
      {
        method: 'POST',
        body: formData,
      },
      true,
      60000
    );
  }

  // -------------------------------------------------------------------------
  // Attendance & Shift Task Endpoints
  // -------------------------------------------------------------------------

  async verifyAttendanceFace(face_image_base64: string): Promise<AttendanceFaceVerifyResult> {
    return this.request<AttendanceFaceVerifyResult>(
      '/api/v1/attendance/verify-face',
      {
        method: 'POST',
        body: JSON.stringify({ face_image_base64 }),
      },
      true,
      25000
    );
  }

  async checkIn(payload: AttendanceCheckInPayload): Promise<AttendanceCheckInResult> {
    return this.request<AttendanceCheckInResult>(
      '/api/v1/attendance/check-in',
      {
        method: 'POST',
        body: JSON.stringify(payload),
      },
      true,
      30000
    );
  }

  async getAttendanceHistory(): Promise<AttendanceHistoryResult> {
    return this.request<AttendanceHistoryResult>(
      '/api/v1/attendance/history',
      { method: 'GET' },
      true
    );
  }

  async getActiveShiftTask(): Promise<ShiftTaskActiveResult> {
    return this.request<ShiftTaskActiveResult>(
      '/api/v1/attendance/shift-tasks/active',
      { method: 'GET' },
      true
    );
  }

  async submitShiftTask(taskId: string, submission: string): Promise<ShiftTaskSubmitResult> {
    return this.request<ShiftTaskSubmitResult>(
      `/api/v1/attendance/shift-tasks/${taskId}/submit`,
      {
        method: 'POST',
        body: JSON.stringify({ submission }),
      },
      true,
      15000
    );
  }
}

export const api = new ApiService();
