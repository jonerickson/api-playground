using System.Globalization;
using System.Threading.RateLimiting;
using Microsoft.AspNetCore.RateLimiting;
using Microsoft.Extensions.Options;

namespace Playground;

/// <summary>Allows each client a number of requests a minute, counted in this process.</summary>
static class RequestLimit
{
    public static void AddRequestLimit(this IServiceCollection services, int limit) => services.AddRateLimiter(options =>
    {
        options.GlobalLimiter = PartitionedRateLimiter.Create<HttpContext, string>(context =>
            RateLimitPartition.GetFixedWindowLimiter(
                context.Connection.RemoteIpAddress?.ToString() ?? "",
                _ => new FixedWindowRateLimiterOptions { PermitLimit = limit, Window = TimeSpan.FromMinutes(1) }));

        options.OnRejected = async (rejected, _) =>
        {
            var wait = rejected.Lease.TryGetMetadata(MetadataName.RetryAfter, out var left) ? left : TimeSpan.FromMinutes(1);
            rejected.HttpContext.Response.Headers.RetryAfter =
                Math.Max(1, Math.Ceiling(wait.TotalSeconds)).ToString(CultureInfo.InvariantCulture);
            await Envelope.Error(StatusCodes.Status429TooManyRequests, "Too many requests.").ExecuteAsync(rejected.HttpContext);
        };
    });

    public static void UseRequestLimit(this WebApplication app, int limit)
    {
        var allowed = limit.ToString(CultureInfo.InvariantCulture);
        app.Use((context, next) =>
        {
            context.Response.Headers["X-RateLimit-Limit"] = allowed;
            context.Response.Headers["X-RateLimit-Remaining"] = "0";
            return next(context);
        });
        app.UseRateLimiter();

        var limiter = app.Services.GetRequiredService<IOptions<RateLimiterOptions>>().Value.GlobalLimiter!;
        app.Use((context, next) =>
        {
            var left = limiter.GetStatistics(context)?.CurrentAvailablePermits ?? 0;
            context.Response.Headers["X-RateLimit-Remaining"] = left.ToString(CultureInfo.InvariantCulture);
            return next(context);
        });
    }
}
