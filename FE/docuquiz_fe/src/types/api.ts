export type UserRole = "User" | "Admin";
export type UserStatus = "Active" | "Locked" | "Deleted";
export type DeckSourceType = "Manual" | "DocWithKey" | "RawDoc" | "Images";
export type PaymentOrderStatus = "Pending" | "Paid" | "Expired";
export type DeckReportReason =
  | "Spam"
  | "InappropriateContent"
  | "CopyrightViolation"
  | "IncorrectAnswers"
  | "Other";
export type DeckReportStatus = "Pending" | "Dismissed" | "Resolved";
export type ModerationAction = "Dismiss" | "Unpublish" | "UnpublishAndLockOwner";
export type NotificationType =
  | "DeckRated"
  | "DeckUnpublished"
  | "ReportSubmitted"
  | "ReportDismissed"
  | "ReportResolved"
  | "PaymentSucceeded"
  | "QuotaDeducted"
  | "DailyQuotaReset";
export type AiDifficulty = "Easy" | "Medium" | "Hard";
export type AiLanguage = string;
export type DocumentContentKind = "TextBased" | "ScannedPdf" | "ImageOnlyDocx";
export type ExploreSortBy = "newest" | "oldest" | "mostQuestions" | "topRated";

// Auth & Profile
export interface UserQuotaResponse {
  dailyFreeLimit: number;
  dailyFreeUsed: number;
  dailyFreeRemaining: number;
  paidCredits: number;
  totalAvailable: number;
  nextFreeResetUtc: string;
}

export interface UserProfileResponse {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  hasPassword: boolean;
  isGoogleLinked: boolean;
  quota: UserQuotaResponse;
  createdAt: string;
}

export interface SendOtpRequest {
  email: string;
}

export interface VerifyOtpRequest {
  email: string;
  otpCode: string;
}

export interface RegisterRequest {
  email: string;
  password: string;
  displayName: string;
  otpCode: string;
}

export interface LoginRequest {
  email: string;
  password: string;
}

export interface GoogleLoginRequest {
  idToken: string;
}

export interface ResetPasswordRequest {
  email: string;
  otpCode: string;
  newPassword: string;
  confirmNewPassword: string;
}

export interface UpdateProfileRequest {
  displayName: string;
}

export interface ChangePasswordRequest {
  currentPassword: string;
  newPassword: string;
  confirmNewPassword: string;
}

// Questions
export interface QuestionUpsertRequest {
  content: string;
  options: string[];
  correctOptionIndex?: number | null;
  correctOptionIndices?: number[] | null;
  explanation?: string | null;
  sourceReference?: string | null;
  orderIndex?: number | null;
}

export interface QuestionResponse {
  id: string;
  deckId: string;
  content: string;
  options: string[];
  correctOptionIndex: number;
  correctOptionIndices: number[];
  isMultipleChoice: boolean;
  explanation?: string | null;
  sourceReference?: string | null;
  fullSourceCitation?: string | null;
  orderIndex: number;
}

// Decks
export interface DeckSummaryResponse {
  id: string;
  ownerId: string;
  ownerDisplayName: string;
  title: string;
  description?: string | null;
  sourceDocumentName?: string | null;
  sourceType: DeckSourceType;
  isPublic: boolean;
  shareSlug: string;
  questionCount: number;
  averageRating: number;
  ratingCount: number;
  createdAt: string;
  isBookmarked?: boolean;
}

export interface DeckDetailResponse extends DeckSummaryResponse {
  questions: QuestionResponse[];
}

export interface BookmarkedDeckResponse extends DeckSummaryResponse {
  bookmarkedAt: string;
  isBookmarked: boolean;
}

export interface BookmarkQueryParams {
  search?: string;
  sourceType?: DeckSourceType;
  page?: number;
  pageSize?: number;
}

export interface CreateDeckRequest {
  title: string;
  description?: string | null;
  sourceDocumentName?: string | null;
  isPublic: boolean;
  questions?: QuestionUpsertRequest[];
}

export interface UpdateDeckRequest {
  title: string;
  description?: string | null;
  sourceDocumentName?: string | null;
  isPublic: boolean;
}

export interface DeckQueryParams {
  search?: string;
  sourceType?: DeckSourceType;
  isPublic?: boolean;
  page?: number;
  pageSize?: number;
}

export interface ExploreQueryParams {
  search?: string;
  sourceType?: DeckSourceType;
  sortBy?: ExploreSortBy;
  page?: number;
  pageSize?: number;
}

// AI Quiz
export interface TocSectionItem {
  title: string;
  startPage: number;
  endPage: number;
}

export interface TocChapterItem {
  index: number;
  title: string;
  startPage: number;
  endPage: number;
  sections?: TocSectionItem[] | null;
}

export interface TocScanResponse {
  fileHashSha256: string;
  fromCache: boolean;
  pageCount: number;
  documentKind: DocumentContentKind | string;
  chapters: TocChapterItem[];
}

export interface AiGenerateResultResponse {
  deck: DeckDetailResponse;
  generatedQuestionCount: number;
  quotaConsumedFrom: string;
  quota: UserQuotaResponse;
}

// Ratings & Reports
export interface DeckRatingSummaryResponse {
  deckId: string;
  averageRating: number;
  ratingCount: number;
  myRating?: number | null;
}

export interface ReportDeckRequest {
  reason: DeckReportReason;
  details?: string | null;
}

// Payments & Credit Packages
export interface CreditPackageResponse {
  id: string;
  code: string;
  name: string;
  credits: number;
  amountVnd: number;
  description?: string | null;
  isActive: boolean;
  displayOrder: number;
  createdAt: string;
}

export interface CreditPackageUpsertRequest {
  code: string;
  name: string;
  credits: number;
  amountVnd: number;
  description?: string | null;
  isActive: boolean;
  displayOrder: number;
}

export interface PaymentOrderResponse {
  id: string;
  orderCode: string;
  amountVnd: number;
  creditsAdded: number;
  status: PaymentOrderStatus;
  paymentUrl?: string | null;
  createdAt: string;
  expiresAtUtc: string;
  paidAt?: string | null;
}

export interface VnPayPaymentResultResponse {
  success: boolean;
  orderCode: string;
  amountVnd: number;
  creditsAdded: number;
  status: PaymentOrderStatus;
  responseCode: string;
  transactionNo?: string | null;
  bankCode?: string | null;
  paidAt?: string | null;
  message: string;
}

// Admin
export interface AdminDashboardSummaryResponse {
  totalUsers: number;
  activeUsers: number;
  newUsersToday: number;
  totalDecks: number;
  publicDecks: number;
  pendingReports: number;
  totalPaidOrders: number;
  totalRevenueVnd: number;
  revenueTodayVnd: number;
  revenueThisWeekVnd: number;
  revenueThisMonthVnd: number;
  totalCreditsSold: number;
}

export type AdminRevenuePeriod = "day" | "week" | "month";

export interface RevenuePointResponse {
  label: string;
  periodStartDate: string;
  periodEndDate: string;
  revenueVnd: number;
  paidOrderCount: number;
  creditsSold: number;
}

export interface AdminRevenueReportResponse {
  period: AdminRevenuePeriod | string;
  fromDate: string;
  toDate: string;
  totalRevenueVnd: number;
  totalPaidOrders: number;
  totalCreditsSold: number;
  points: RevenuePointResponse[];
}

export interface AdminUserSummaryResponse {
  id: string;
  email: string;
  displayName: string;
  role: UserRole;
  status: UserStatus;
  paidCredits: number;
  deckCount: number;
  paidOrderCount: number;
  createdAt: string;
}

export interface AdminCreateUserRequest {
  email: string;
  password: string;
  displayName: string;
  role: UserRole;
}

export interface AdminUpdateUserRequest {
  displayName: string;
  role: UserRole;
}

export interface AdminPaymentOrderResponse {
  id: string;
  userId: string;
  userEmail: string;
  userDisplayName: string;
  orderCode: string;
  amountVnd: number;
  creditsAdded: number;
  status: PaymentOrderStatus;
  createdAt: string;
  expiresAtUtc: string;
  paidAt?: string | null;
}

export interface ReportedDeckSummaryResponse {
  deckId: string;
  deckTitle: string;
  shareSlug: string;
  isPublic: boolean;
  ownerId: string;
  ownerEmail: string;
  ownerDisplayName: string;
  ownerStatus: UserStatus;
  reportCount: number;
  latestReportedAt: string;
}

export interface DeckReportItemResponse {
  id: string;
  deckId: string;
  reporterId: string;
  reporterDisplayName: string;
  reason: DeckReportReason;
  details?: string | null;
  status: DeckReportStatus;
  createdAt: string;
  reviewedAt?: string | null;
  reviewedByAdminDisplayName?: string | null;
}

// Notifications
export interface NotificationResponse {
  id: string;
  type: NotificationType;
  title: string;
  message: string;
  linkUrl?: string | null;
  isRead: boolean;
  createdAt: string;
}

export interface NotificationListResponse {
  items: NotificationResponse[];
  page: number;
  pageSize: number;
  totalCount: number;
  totalPages: number;
  unreadCount: number;
}

export interface UnreadNotificationCountResponse {
  unreadCount: number;
}

export interface NotificationQueryParams {
  unreadOnly?: boolean;
  page?: number;
  pageSize?: number;
}
