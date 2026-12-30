using DocuQuiz_BE.BLL.Common;
using DocuQuiz_BE.BLL.DTOs.Moderation;
using DocuQuiz_BE.BLL.Exceptions;
using DocuQuiz_BE.BLL.Options;
using DocuQuiz_BE.BLL.Services.Helpers;
using DocuQuiz_BE.BLL.Services.Interfaces;
using DocuQuiz_BE.DAL.Entities;
using DocuQuiz_BE.DAL.Repositories.Interfaces;
using Microsoft.Extensions.Options;

namespace DocuQuiz_BE.BLL.Services.Implementations;

public class ModerationService : IModerationService
{
    public const int DefaultAutoHideReportThreshold = 5;

    private readonly IDeckRepository _deckRepository;
    private readonly IDeckReportRepository _deckReportRepository;
    private readonly IUserRepository _userRepository;
    private readonly IRefreshTokenRepository _refreshTokenRepository;
    private readonly INotificationRepository _notificationRepository;
    private readonly IUnitOfWork _unitOfWork;
    private readonly int _autoHideReportThreshold;

    public ModerationService(
        IDeckRepository deckRepository,
        IDeckReportRepository deckReportRepository,
        IUserRepository userRepository,
        IRefreshTokenRepository refreshTokenRepository,
        INotificationRepository notificationRepository,
        IUnitOfWork unitOfWork,
        IOptions<ModerationOptions> moderationOptions)
    {
        _deckRepository = deckRepository;
        _deckReportRepository = deckReportRepository;
        _userRepository = userRepository;
        _refreshTokenRepository = refreshTokenRepository;
        _notificationRepository = notificationRepository;
        _unitOfWork = unitOfWork;
        var configured = moderationOptions.Value.AutoHideReportThreshold;
        _autoHideReportThreshold = configured > 0 ? configured : DefaultAutoHideReportThreshold;
    }

    public async Task<bool> ReportDeckAsync(
        Guid reporterId,
        Guid deckId,
        ReportDeckRequest request,
        CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken);
        if (deck is null || !deck.IsPublic)
        {
            throw new NotFoundException("Không tìm thấy bộ đề công khai.");
        }

        if (deck.OwnerId == reporterId)
        {
            throw new BadRequestException("Bạn không thể tự báo cáo bộ đề của chính mình.");
        }

        if (await _deckReportRepository.HasUserReportedDeckAsync(deckId, reporterId, cancellationToken))
        {
            throw new ConflictException("Bạn đã báo cáo bộ đề này trước đó.");
        }

        var report = new DeckReport
        {
            Id = Guid.NewGuid(),
            DeckId = deckId,
            ReporterId = reporterId,
            Reason = request.Reason,
            Details = string.IsNullOrWhiteSpace(request.Details) ? null : request.Details.Trim(),
            Status = DeckReportStatus.Pending,
            CreatedAt = DateTime.UtcNow
        };

        return await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            await _deckReportRepository.AddAsync(report, ct);
            await _notificationRepository.AddAsync(
                NotificationFactory.ReportSubmitted(reporterId, deck.Title, deck.ShareSlug),
                ct);
            await _unitOfWork.SaveChangesAsync(ct);

            var pendingCount = await _deckReportRepository.CountPendingByDeckIdAsync(deckId, ct);
            var autoHidden = false;

            if (pendingCount >= _autoHideReportThreshold && deck.IsPublic)
            {
                deck.IsPublic = false;
                _deckRepository.Update(deck);
                await _unitOfWork.SaveChangesAsync(ct);
                autoHidden = true;
            }

            return autoHidden;
        }, cancellationToken);
    }

    public async Task<PagedResult<ReportedDeckSummaryResponse>> GetReportedDecksAsync(
        ModerationReportQueryRequest query,
        CancellationToken cancellationToken = default)
    {
        var (items, totalCount) = await _deckReportRepository.GetPagedReportedDecksAsync(
            query.Status,
            query.Page,
            query.PageSize,
            cancellationToken);

        var mapped = items.Select(x => new ReportedDeckSummaryResponse(
            x.DeckId,
            x.DeckTitle,
            x.ShareSlug,
            x.IsPublic,
            x.OwnerId,
            x.OwnerEmail,
            x.OwnerDisplayName,
            x.OwnerStatus,
            x.ReportCount,
            x.LatestReportedAt)).ToList();

        return PagedResult<ReportedDeckSummaryResponse>.Create(mapped, query.Page, query.PageSize, totalCount);
    }

    public async Task<IReadOnlyList<DeckReportItemResponse>> GetDeckReportsAsync(
        Guid deckId,
        CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        var reports = await _deckReportRepository.GetByDeckIdWithReporterAsync(deck.Id, cancellationToken);
        return reports.Select(r => new DeckReportItemResponse(
            r.Id,
            r.DeckId,
            r.ReporterId,
            r.Reporter.DisplayName,
            r.Reason,
            r.Details,
            r.Status,
            r.CreatedAt,
            r.ReviewedAt,
            r.ReviewedByAdmin?.DisplayName)).ToList();
    }

    public async Task ResolveDeckReportsAsync(
        Guid adminId,
        Guid deckId,
        ResolveDeckReportsRequest request,
        CancellationToken cancellationToken = default)
    {
        var deck = await _deckRepository.GetByIdAsync(deckId, cancellationToken)
            ?? throw new NotFoundException("Không tìm thấy bộ đề.");

        var pendingReports = await _deckReportRepository.GetPendingByDeckIdTrackedAsync(deckId, cancellationToken);
        if (pendingReports.Count == 0)
        {
            throw new BadRequestException("Bộ đề này hiện không có báo cáo nào đang chờ xử lý.");
        }

        User? ownerToLock = null;
        if (request.Action == ModerationAction.UnpublishAndLockOwner)
        {
            if (deck.OwnerId == adminId)
            {
                throw new BadRequestException("Không được tự khóa tài khoản Admin đang sử dụng.");
            }

            ownerToLock = await _userRepository.GetByIdAsync(deck.OwnerId, cancellationToken)
                ?? throw new NotFoundException("Không tìm thấy chủ sở hữu bộ đề.");

            if (ownerToLock.Role == UserRole.Admin)
            {
                throw new BadRequestException("Không thể khóa tài khoản có quyền Admin từ màn hình kiểm duyệt.");
            }
        }

        var now = DateTime.UtcNow;
        var targetStatus = request.Action == ModerationAction.Dismiss
            ? DeckReportStatus.Dismissed
            : DeckReportStatus.Resolved;

        await _unitOfWork.ExecuteInTransactionAsync(async ct =>
        {
            foreach (var report in pendingReports)
            {
                report.Status = targetStatus;
                report.ReviewedAt = now;
                report.ReviewedByAdminId = adminId;
                _deckReportRepository.Update(report);
            }

            if (request.Action is ModerationAction.Unpublish or ModerationAction.UnpublishAndLockOwner)
            {
                deck.IsPublic = false;
                _deckRepository.Update(deck);
            }

            var notifications = new List<Notification>();
            var distinctReporters = pendingReports.Select(r => r.ReporterId).Distinct();
            foreach (var reporterId in distinctReporters)
            {
                notifications.Add(request.Action == ModerationAction.Dismiss
                    ? NotificationFactory.ReportDismissed(reporterId, deck.Title, deck.ShareSlug)
                    : NotificationFactory.ReportResolved(reporterId, deck.Title));
            }

            if (request.Action is ModerationAction.Unpublish or ModerationAction.UnpublishAndLockOwner)
            {
                notifications.Add(NotificationFactory.DeckUnpublished(deck.OwnerId, deck.Id, deck.Title));
            }

            if (notifications.Count > 0)
            {
                await _notificationRepository.AddRangeAsync(notifications, ct);
            }

            if (ownerToLock is not null && ownerToLock.Status == UserStatus.Active)
            {
                ownerToLock.Status = UserStatus.Locked;
                _userRepository.Update(ownerToLock);

                var activeTokens = await _refreshTokenRepository.GetActiveTokensByUserIdAsync(ownerToLock.Id, ct);
                foreach (var token in activeTokens)
                {
                    token.RevokedAtUtc = now;
                    _refreshTokenRepository.Update(token);
                }
            }

            await _unitOfWork.SaveChangesAsync(ct);
        }, cancellationToken);
    }
}
