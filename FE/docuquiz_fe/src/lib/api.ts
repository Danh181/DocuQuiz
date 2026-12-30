export interface ApiResponse {
  statusCode: number;
  message: string;
}

export interface ApiDataResponse<T> extends ApiResponse {
  data: T;
}

export interface AuthTokenApiResponse extends ApiResponse {
  accessToken: string;
  refreshToken: string;
}

export interface ApiErrorPayload {
  statusCode: number;
  message: string;
  errors?: Record<string, string[]>;
}

export interface PagedResult<T> {
  items: T[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
}

export type QueryParamValue = string | number | boolean | null | undefined;
export type QueryParams = Record<string, QueryParamValue>;

export interface ApiRequestOptions
  extends Omit<RequestInit, "body" | "method"> {
  method?: "GET" | "POST" | "PUT" | "PATCH" | "DELETE";
  body?: unknown;
  params?: QueryParams;
  skipAuth?: boolean;
  skipRefresh?: boolean;
  timeoutMs?: number;
}

export class ApiError extends Error {
  readonly statusCode: number;
  readonly errors?: Record<string, string[]>;
  readonly isNetworkError: boolean;

  constructor(
    statusCode: number,
    message: string,
    errors?: Record<string, string[]>,
    isNetworkError = false
  ) {
    super(message);
    this.name = "ApiError";
    this.statusCode = statusCode;
    this.errors = errors;
    this.isNetworkError = isNetworkError;
  }
}

const ACCESS_TOKEN_KEY = "docuquiz_access_token";
const REFRESH_TOKEN_KEY = "docuquiz_refresh_token";
const DEFAULT_TIMEOUT_MS = 30_000;
const DEFAULT_UPLOAD_TIMEOUT_MS = 300_000;

const authFailureListeners = new Set<() => void>();

function isBrowser(): boolean {
  return typeof window !== "undefined";
}

export const tokenStorage = {
  getAccessToken(): string | null {
    if (!isBrowser()) return null;
    return window.localStorage.getItem(ACCESS_TOKEN_KEY);
  },

  getRefreshToken(): string | null {
    if (!isBrowser()) return null;
    return window.localStorage.getItem(REFRESH_TOKEN_KEY);
  },

  setTokens(accessToken: string, refreshToken: string): void {
    if (!isBrowser()) return;
    window.localStorage.setItem(ACCESS_TOKEN_KEY, accessToken);
    window.localStorage.setItem(REFRESH_TOKEN_KEY, refreshToken);
  },

  clearTokens(): void {
    if (!isBrowser()) return;
    window.localStorage.removeItem(ACCESS_TOKEN_KEY);
    window.localStorage.removeItem(REFRESH_TOKEN_KEY);
  },

  onAuthFailure(listener: () => void): () => void {
    authFailureListeners.add(listener);
    return () => {
      authFailureListeners.delete(listener);
    };
  },
};

function notifyAuthFailure(): void {
  tokenStorage.clearTokens();
  authFailureListeners.forEach((listener) => listener());
}

export function getApiBaseUrl(): string {
  const raw = process.env.NEXT_PUBLIC_API_URL?.trim();
  if (!raw) {
    return "https://localhost:7167";
  }
  return raw.replace(/\/+$/, "");
}

function buildUrl(path: string, params?: QueryParams): string {
  const normalizedPath = path.startsWith("/") ? path : `/${path}`;
  const url = new URL(`${getApiBaseUrl()}${normalizedPath}`);

  if (params) {
    for (const [key, value] of Object.entries(params)) {
      if (value !== undefined && value !== null && value !== "") {
        url.searchParams.set(key, String(value));
      }
    }
  }

  return url.toString();
}

function isFormData(value: unknown): value is FormData {
  return typeof FormData !== "undefined" && value instanceof FormData;
}

async function parseJsonSafe<T>(response: Response): Promise<T | null> {
  if (response.status === 204) return null;
  const contentType = response.headers.get("content-type") ?? "";
  if (!contentType.includes("application/json")) return null;

  try {
    return (await response.json()) as T;
  } catch {
    return null;
  }
}

function createAbortSignal(
  timeoutMs: number,
  externalSignal?: AbortSignal | null
): { signal: AbortSignal; cleanup: () => void } {
  const controller = new AbortController();
  const timerId = setTimeout(() => {
    controller.abort(new DOMException("Request timeout", "TimeoutError"));
  }, timeoutMs);

  const onExternalAbort = () => {
    controller.abort(externalSignal?.reason);
  };

  if (externalSignal) {
    if (externalSignal.aborted) {
      controller.abort(externalSignal.reason);
    } else {
      externalSignal.addEventListener("abort", onExternalAbort, { once: true });
    }
  }

  return {
    signal: controller.signal,
    cleanup: () => {
      clearTimeout(timerId);
      externalSignal?.removeEventListener("abort", onExternalAbort);
    },
  };
}

let refreshInFlight: Promise<string | null> | null = null;

async function refreshAccessToken(): Promise<string | null> {
  if (refreshInFlight) {
    return refreshInFlight;
  }

  const refreshToken = tokenStorage.getRefreshToken();
  if (!refreshToken) {
    notifyAuthFailure();
    return null;
  }

  refreshInFlight = (async () => {
    try {
      const response = await fetch(buildUrl("/api/auth/refresh"), {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({ refreshToken }),
      });

      if (!response.ok) {
        notifyAuthFailure();
        return null;
      }

      const payload = await parseJsonSafe<AuthTokenApiResponse>(response);
      if (!payload?.accessToken || !payload?.refreshToken) {
        notifyAuthFailure();
        return null;
      }

      tokenStorage.setTokens(payload.accessToken, payload.refreshToken);
      return payload.accessToken;
    } catch {
      return null;
    } finally {
      refreshInFlight = null;
    }
  })();

  return refreshInFlight;
}

const AUTH_NO_REFRESH_PATHS = [
  "/api/auth/login",
  "/api/auth/register",
  "/api/auth/google",
  "/api/auth/forgot-password",
  "/api/auth/reset-password",
  "/api/auth/refresh",
];

function shouldAttemptRefresh(path: string, options: ApiRequestOptions): boolean {
  if (options.skipAuth || options.skipRefresh) return false;
  const lowerPath = path.toLowerCase();
  return !AUTH_NO_REFRESH_PATHS.some((p) => lowerPath.startsWith(p));
}

export async function apiRequest<T>(
  path: string,
  options: ApiRequestOptions = {}
): Promise<T> {
  const {
    method = "GET",
    body,
    params,
    skipAuth = false,
    skipRefresh = false,
    timeoutMs = isFormData(body) ? DEFAULT_UPLOAD_TIMEOUT_MS : DEFAULT_TIMEOUT_MS,
    headers: customHeaders,
    signal: externalSignal,
    ...restInit
  } = options;

  const headers = new Headers(customHeaders);
  if (!headers.has("Accept")) {
    headers.set("Accept", "application/json");
  }

  if (!skipAuth) {
    const token = tokenStorage.getAccessToken();
    if (token && !headers.has("Authorization")) {
      headers.set("Authorization", `Bearer ${token}`);
    }
  }

  let preparedBody: BodyInit | undefined;
  if (body !== undefined && body !== null) {
    if (isFormData(body)) {
      headers.delete("Content-Type");
      preparedBody = body;
    } else if (typeof body === "string") {
      if (!headers.has("Content-Type")) {
        headers.set("Content-Type", "application/json");
      }
      preparedBody = body;
    } else {
      headers.set("Content-Type", "application/json");
      preparedBody = JSON.stringify(body);
    }
  }

  const url = buildUrl(path, params);
  const { signal, cleanup } = createAbortSignal(timeoutMs, externalSignal);

  let response: Response;
  try {
    response = await fetch(url, {
      ...restInit,
      method,
      headers,
      body: preparedBody,
      signal,
    });
  } catch (error) {
    cleanup();
    if (error instanceof DOMException && error.name === "AbortError") {
      throw new ApiError(0, "Yêu cầu đã bị hủy.", undefined, true);
    }
    if (error instanceof DOMException && error.name === "TimeoutError") {
      throw new ApiError(
        408,
        "Yêu cầu quá thời gian phản hồi. Vui lòng thử lại.",
        undefined,
        true
      );
    }
    throw new ApiError(
      0,
      "Không thể kết nối tới máy chủ. Vui lòng kiểm tra kết nối hoặc trạng thái Backend.",
      undefined,
      true
    );
  } finally {
    cleanup();
  }

  if (
    response.status === 401 &&
    shouldAttemptRefresh(path, { ...options, skipAuth, skipRefresh })
  ) {
    const newAccessToken = await refreshAccessToken();
    if (newAccessToken) {
      const retryHeaders = new Headers(customHeaders);
      retryHeaders.set("Authorization", `Bearer ${newAccessToken}`);
      return apiRequest<T>(path, {
        ...options,
        headers: retryHeaders,
        skipRefresh: true,
      });
    }
  }

  if (!response.ok) {
    const errorPayload = await parseJsonSafe<ApiErrorPayload>(response);
    let message =
      errorPayload?.message ?? `Yêu cầu thất bại (HTTP ${response.status}).`;

    if (response.status === 429) {
      const retryAfterHeader = response.headers.get("Retry-After");
      const retrySeconds = retryAfterHeader
        ? Number.parseInt(retryAfterHeader, 10)
        : Number.NaN;
      if (Number.isFinite(retrySeconds) && retrySeconds > 0) {
        message = `Bạn thao tác quá nhanh. Vui lòng thử lại sau ${retrySeconds} giây.`;
      }
    }

    throw new ApiError(
      errorPayload?.statusCode ?? response.status,
      message,
      errorPayload?.errors
    );
  }

  const data = await parseJsonSafe<T>(response);
  return data as T;
}

export const api = {
  get<T>(
    path: string,
    params?: QueryParams,
    options?: Omit<ApiRequestOptions, "method" | "body" | "params">
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "GET", params });
  },

  post<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "POST", body });
  },

  put<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "PUT", body });
  },

  patch<T>(
    path: string,
    body?: unknown,
    options?: Omit<ApiRequestOptions, "method" | "body">
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "PATCH", body });
  },

  delete<T>(
    path: string,
    options?: Omit<ApiRequestOptions, "method">
  ): Promise<T> {
    return apiRequest<T>(path, { ...options, method: "DELETE" });
  },

  upload<T>(
    path: string,
    formData: FormData,
    options?: Omit<ApiRequestOptions, "method" | "body">
  ): Promise<T> {
    return apiRequest<T>(path, {
      timeoutMs: DEFAULT_UPLOAD_TIMEOUT_MS,
      ...options,
      method: "POST",
      body: formData,
    });
  },
};
