using Microsoft.AspNetCore.Http.Features;
using Microsoft.Net.Http.Headers;

namespace Playground;

/// <summary>Turns away clients that will not accept JSON, or that send anything else.</summary>
static class Negotiation
{
    private const string Json = "application/json";

    public static Task RequireJson(HttpContext context, RequestDelegate next)
    {
        var headers = context.Request.Headers;
        if (!string.IsNullOrWhiteSpace(headers.Accept)
            && !context.Request.GetTypedHeaders().Accept.Any(type => type.MatchesMediaType(Json)))
        {
            return Envelope.Error(StatusCodes.Status406NotAcceptable, "This API only responds with application/json.")
                .ExecuteAsync(context);
        }

        var hasBody = context.Features.Get<IHttpRequestBodyDetectionFeature>()?.CanHaveBody ?? false;
        if (hasBody && !(MediaTypeHeaderValue.TryParse(headers.ContentType.ToString(), out var sent)
            && sent.MediaType.Equals(Json, StringComparison.OrdinalIgnoreCase)))
        {
            return Envelope.Error(StatusCodes.Status415UnsupportedMediaType, "Request bodies must be application/json.")
                .ExecuteAsync(context);
        }

        // Routing ignores a slash at the end, but no page's address has one.
        var path = context.Request.Path.Value;
        if (path is { Length: > 1 } && path.EndsWith('/'))
        {
            return Envelope.Error(StatusCodes.Status404NotFound, "The page could not be found.").ExecuteAsync(context);
        }

        return next(context);
    }

    /// <summary>MapGet, but answering HEAD as well.</summary>
    public static RouteHandlerBuilder MapRead(this IEndpointRouteBuilder routes, string pattern, Delegate handler) =>
        routes.MapMethods(pattern, [HttpMethods.Get, HttpMethods.Head], handler);
}
