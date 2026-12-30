import {
  api,
  type ApiDataResponse,
  type ApiResponse,
  type AuthTokenApiResponse,
  type PagedResult,
  type QueryParams,
} from "@/lib/api";
import type {
  AdminCreateUserRequest,
  AdminDashboardSummaryResponse,
  AdminPaymentOrderResponse,
  AdminRevenuePeriod,
  AdminRevenueReportResponse,
  AdminUpdateUserRequest,
  AdminUserSummaryResponse,
  AiGenerateResultResponse,
  BookmarkedDeckResponse,
  BookmarkQueryParams,
  ChangePasswordRequest,
  CreateDeckRequest,
  CreditPackageResponse,
  CreditPackageUpsertRequest,
  DeckDetailResponse,
  DeckQueryParams,
  DeckRatingSummaryResponse,
  DeckReportItemResponse,
  DeckReportStatus,
  DeckSummaryResponse,
  ExploreQueryParams,
  GoogleLoginRequest,
  LoginRequest,
  ModerationAction,
  NotificationListResponse,
  NotificationQueryParams,
  PaymentOrderResponse,
  PaymentOrderStatus,
  QuestionResponse,
  QuestionUpsertRequest,
  RegisterRequest,
  ReportDeckRequest,
  ReportedDeckSummaryResponse,
  ResetPasswordRequest,
  SendOtpRequest,
  TocScanResponse,
  UnreadNotificationCountResponse,
  UpdateDeckRequest,
  UpdateProfileRequest,
  UserProfileResponse,
  UserRole,
  UserStatus,
  VerifyOtpRequest,
  VnPayPaymentResultResponse,
} from "@/types/api";

export const authService = {
  sendRegisterOtp: (body: SendOtpRequest) =>
    api.post<ApiResponse>("/api/auth/register/send-otp", body, {
      skipAuth: true,
    }),

  register: (body: RegisterRequest) =>
    api.post<ApiResponse>("/api/auth/register", body, { skipAuth: true }),

  login: (body: LoginRequest) =>
    api.post<AuthTokenApiResponse>("/api/auth/login", body, { skipAuth: true }),

  googleLogin: (body: GoogleLoginRequest) =>
    api.post<AuthTokenApiResponse>("/api/auth/google", body, {
      skipAuth: true,
    }),

  sendForgotPasswordOtp: (body: SendOtpRequest) =>
    api.post<ApiResponse>("/api/auth/forgot-password", body, {
      skipAuth: true,
    }),

  verifyForgotPasswordOtp: (body: VerifyOtpRequest) =>
    api.post<ApiResponse>("/api/auth/forgot-password/verify-otp", body, {
      skipAuth: true,
    }),

  resetPassword: (body: ResetPasswordRequest) =>
    api.post<ApiResponse>("/api/auth/reset-password", body, { skipAuth: true }),

  logout: (refreshToken: string) =>
    api.post<ApiResponse>("/api/auth/logout", { refreshToken }),

  getMe: () => api.get<ApiDataResponse<UserProfileResponse>>("/api/auth/me"),

  updateProfile: (body: UpdateProfileRequest) =>
    api.put<ApiResponse>("/api/auth/profile", body),

  changePassword: (body: ChangePasswordRequest) =>
    api.put<ApiResponse>("/api/auth/change-password", body),
};

export const deckService = {
  getMyDecks: (params?: DeckQueryParams) =>
    api.get<ApiDataResponse<PagedResult<DeckSummaryResponse>>>(
      "/api/decks",
      params as QueryParams
    ),

  getById: (id: string) =>
    api.get<ApiDataResponse<DeckDetailResponse>>(`/api/decks/${id}`),

  getByShareSlug: (shareSlug: string) =>
    api.get<ApiDataResponse<DeckDetailResponse>>(
      `/api/decks/share/${encodeURIComponent(shareSlug)}`
    ),

  createManualDeck: (body: CreateDeckRequest) =>
    api.post<ApiResponse>("/api/decks", body),

  updateDeck: (id: string, body: UpdateDeckRequest) =>
    api.put<ApiResponse>(`/api/decks/${id}`, body),

  updateVisibility: (id: string, isPublic: boolean) =>
    api.patch<ApiResponse>(`/api/decks/${id}/visibility`, { isPublic }),

  deleteDeck: (id: string) => api.delete<ApiResponse>(`/api/decks/${id}`),
};

export const questionService = {
  getByDeckId: (deckId: string) =>
    api.get<ApiDataResponse<QuestionResponse[]>>(
      `/api/decks/${deckId}/questions`
    ),

  addQuestion: (deckId: string, body: QuestionUpsertRequest) =>
    api.post<ApiResponse>(`/api/decks/${deckId}/questions`, body),

  addBulkQuestions: (deckId: string, questions: QuestionUpsertRequest[]) =>
    api.post<ApiResponse>(`/api/decks/${deckId}/questions/bulk`, { questions }),

  updateQuestion: (
    deckId: string,
    questionId: string,
    body: QuestionUpsertRequest
  ) =>
    api.put<ApiResponse>(`/api/decks/${deckId}/questions/${questionId}`, body),

  reorderQuestions: (deckId: string, questionIds: string[]) =>
    api.put<ApiResponse>(`/api/decks/${deckId}/questions/reorder`, {
      questionIds,
    }),

  deleteQuestion: (deckId: string, questionId: string) =>
    api.delete<ApiResponse>(`/api/decks/${deckId}/questions/${questionId}`),
};

export const aiQuizService = {
  scanToc: (file: File, signal?: AbortSignal) => {
    const fd = new FormData();
    fd.append("File", file);
    return api.upload<ApiDataResponse<TocScanResponse>>(
      "/api/ai-quiz/scan-toc",
      fd,
      { signal }
    );
  },

  parseDocWithKey: (formData: FormData, signal?: AbortSignal) =>
    api.upload<ApiDataResponse<AiGenerateResultResponse>>(
      "/api/ai-quiz/parse-doc-with-key",
      formData,
      { signal }
    ),

  generateFromRawDoc: (formData: FormData, signal?: AbortSignal) =>
    api.upload<ApiDataResponse<AiGenerateResultResponse>>(
      "/api/ai-quiz/generate-from-raw-doc",
      formData,
      { signal }
    ),

  generateFromImages: (formData: FormData, signal?: AbortSignal) =>
    api.upload<ApiDataResponse<AiGenerateResultResponse>>(
      "/api/ai-quiz/generate-from-images",
      formData,
      { signal }
    ),
};

export const exploreService = {
  getPublicDecks: (params?: ExploreQueryParams) =>
    api.get<ApiDataResponse<PagedResult<DeckSummaryResponse>>>(
      "/api/explore",
      params as QueryParams
    ),

  getPublicDeckBySlug: (shareSlug: string) =>
    api.get<ApiDataResponse<DeckDetailResponse>>(
      `/api/explore/${encodeURIComponent(shareSlug)}`
    ),

  getDeckRating: (deckId: string) =>
    api.get<ApiDataResponse<DeckRatingSummaryResponse>>(
      `/api/explore/${deckId}/rating`
    ),

  rateDeck: (deckId: string, stars: number) =>
    api.post<ApiResponse>(`/api/explore/${deckId}/rate`, { stars }),

  reportDeck: (deckId: string, body: ReportDeckRequest) =>
    api.post<ApiResponse>(`/api/explore/${deckId}/report`, body),
};

export const paymentService = {
  getPackages: () =>
    api.get<ApiDataResponse<CreditPackageResponse[]>>("/api/payments/packages", undefined, {
      skipAuth: true,
    }),

  createOrder: (packageCode: string) =>
    api.post<ApiDataResponse<PaymentOrderResponse>>("/api/payments/orders", {
      packageCode,
    }),

  getMyOrders: (page = 1, pageSize = 10) =>
    api.get<ApiDataResponse<PagedResult<PaymentOrderResponse>>>(
      "/api/payments/orders",
      { page, pageSize }
    ),

  getOrderByCode: (orderCode: string) =>
    api.get<ApiDataResponse<PaymentOrderResponse>>(
      `/api/payments/orders/${encodeURIComponent(orderCode)}`
    ),

  verifyVnPayReturn: (queryParams: Record<string, string>) =>
    api.get<ApiDataResponse<VnPayPaymentResultResponse>>(
      "/api/payments/vnpay-return",
      queryParams,
      { skipAuth: true }
    ),
};

export const adminService = {
  getDashboard: () =>
    api.get<ApiDataResponse<AdminDashboardSummaryResponse>>(
      "/api/admin/dashboard"
    ),

  getRevenueReport: (params?: { period?: AdminRevenuePeriod; count?: number }) =>
    api.get<ApiDataResponse<AdminRevenueReportResponse>>(
      "/api/admin/dashboard/revenue",
      params as QueryParams
    ),

  getUsers: (params?: {
    search?: string;
    role?: UserRole;
    status?: UserStatus;
    page?: number;
    pageSize?: number;
  }) =>
    api.get<ApiDataResponse<PagedResult<AdminUserSummaryResponse>>>(
      "/api/users",
      params as QueryParams
    ),

  createUser: (body: AdminCreateUserRequest) =>
    api.post<ApiResponse>("/api/users", body),

  updateUser: (id: string, body: AdminUpdateUserRequest) =>
    api.put<ApiResponse>(`/api/users/${id}`, body),

  updateUserStatus: (id: string, status: UserStatus) =>
    api.patch<ApiResponse>(`/api/users/${id}/status`, { status }),

  softDeleteUser: (id: string) => api.delete<ApiResponse>(`/api/users/${id}`),

  getAllPackages: (isActive?: boolean) =>
    api.get<ApiDataResponse<CreditPackageResponse[]>>(
      "/api/credit-packages/admin",
      isActive !== undefined ? { isActive } : undefined
    ),

  createPackage: (body: CreditPackageUpsertRequest) =>
    api.post<ApiResponse>("/api/credit-packages", body),

  updatePackage: (id: string, body: CreditPackageUpsertRequest) =>
    api.put<ApiResponse>(`/api/credit-packages/${id}`, body),

  updatePackageStatus: (id: string, isActive: boolean) =>
    api.patch<ApiResponse>(`/api/credit-packages/${id}/status`, { isActive }),

  softDeletePackage: (id: string) =>
    api.delete<ApiResponse>(`/api/credit-packages/${id}`),

  getAllOrders: (params?: {
    search?: string;
    status?: PaymentOrderStatus;
    page?: number;
    pageSize?: number;
  }) =>
    api.get<ApiDataResponse<PagedResult<AdminPaymentOrderResponse>>>(
      "/api/payments/admin/orders",
      params as QueryParams
    ),

  confirmOrderManually: (orderCode: string) =>
    api.post<ApiResponse>(
      `/api/payments/admin/orders/${encodeURIComponent(orderCode)}/confirm`
    ),

  getReportedDecks: (params?: {
    status?: DeckReportStatus;
    page?: number;
    pageSize?: number;
  }) =>
    api.get<ApiDataResponse<PagedResult<ReportedDeckSummaryResponse>>>(
      "/api/moderation/reports",
      params as QueryParams
    ),

  getDeckReports: (deckId: string) =>
    api.get<ApiDataResponse<DeckReportItemResponse[]>>(
      `/api/moderation/decks/${deckId}/reports`
    ),

  resolveDeckReports: (deckId: string, action: ModerationAction) =>
    api.post<ApiResponse>(`/api/moderation/decks/${deckId}/resolve`, {
      action,
    }),
};

export const notificationService = {
  getMyNotifications: (params?: NotificationQueryParams) =>
    api.get<ApiDataResponse<NotificationListResponse>>(
      "/api/notifications",
      params as QueryParams
    ),

  getUnreadCount: () =>
    api.get<ApiDataResponse<UnreadNotificationCountResponse>>(
      "/api/notifications/unread-count"
    ),

  markAsRead: (id: string) =>
    api.patch<ApiResponse>(`/api/notifications/${id}/read`),

  markAllAsRead: () =>
    api.patch<ApiResponse>("/api/notifications/read-all"),

  deleteNotification: (id: string) =>
    api.delete<ApiResponse>(`/api/notifications/${id}`),
};

export const bookmarkService = {
  getMyBookmarks: (params?: BookmarkQueryParams) =>
    api.get<ApiDataResponse<PagedResult<BookmarkedDeckResponse>>>(
      "/api/bookmarks",
      params as QueryParams
    ),

  addBookmark: (deckId: string) =>
    api.post<ApiResponse>(`/api/bookmarks/${deckId}`),

  removeBookmark: (deckId: string) =>
    api.delete<ApiResponse>(`/api/bookmarks/${deckId}`),
};
