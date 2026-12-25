namespace Playground;

/// <summary>The shape of every response.</summary>
static class Envelope
{
    public static IResult Okay(object data, int code = StatusCodes.Status200OK) =>
        Results.Json(new { status = "okay", data }, statusCode: code);

    public static IResult Error(int code, string message) =>
        Results.Json(new { status = "error", message }, statusCode: code);

    public static IResult Invalid(Dictionary<string, string[]> details) => Results.Json(
        new { status = "error", message = "The request validation failed.", details },
        statusCode: StatusCodes.Status422UnprocessableEntity);
}
