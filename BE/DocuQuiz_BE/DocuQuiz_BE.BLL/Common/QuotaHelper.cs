using DocuQuiz_BE.DAL.Entities;

namespace DocuQuiz_BE.BLL.Common;

public static class QuotaHelper
{
    public const int DailyFreeLimit = 5;
    private static readonly TimeSpan VietnamOffset = TimeSpan.FromHours(7);

    public static DateOnly GetTodayVietnamDate()
        => DateOnly.FromDateTime(DateTime.UtcNow.Add(VietnamOffset));

    public static DateTime GetStartOfTodayVietnamUtc()
    {
        var todayVn = GetTodayVietnamDate().ToDateTime(TimeOnly.MinValue);
        return DateTime.SpecifyKind(todayVn.Subtract(VietnamOffset), DateTimeKind.Utc);
    }

    public static DateTime GetNextResetUtc()
    {
        var tomorrowVn = GetTodayVietnamDate().AddDays(1).ToDateTime(TimeOnly.MinValue);
        return DateTime.SpecifyKind(tomorrowVn.Subtract(VietnamOffset), DateTimeKind.Utc);
    }

    public static int GetEffectiveDailyFreeUsed(User user)
    {
        var today = GetTodayVietnamDate();
        return user.LastFreeResetDate < today ? 0 : user.DailyFreeUsed;
    }

    public static int GetDailyFreeRemaining(User user)
        => Math.Max(0, DailyFreeLimit - GetEffectiveDailyFreeUsed(user));

    public static bool HasAvailableQuota(User user)
        => GetDailyFreeRemaining(user) > 0 || user.PaidCredits > 0;

    public static bool RefreshIfNeeded(User user)
    {
        var today = GetTodayVietnamDate();
        if (user.LastFreeResetDate < today)
        {
            user.DailyFreeUsed = 0;
            user.LastFreeResetDate = today;
            return true;
        }

        return false;
    }

    public static bool TryConsumeOneTurn(User user, out string consumedSource)
    {
        RefreshIfNeeded(user);

        if (user.DailyFreeUsed < DailyFreeLimit)
        {
            user.DailyFreeUsed += 1;
            consumedSource = "FreeDaily";
            return true;
        }

        if (user.PaidCredits > 0)
        {
            user.PaidCredits -= 1;
            consumedSource = "PaidCredits";
            return true;
        }

        consumedSource = string.Empty;
        return false;
    }
}
