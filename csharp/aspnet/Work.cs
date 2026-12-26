using System.Net;
using System.Text;
using System.Text.Json;

namespace Playground;

/// <summary>Work other than reading and writing books: waiting, calculating and streaming.</summary>
static class Work
{
    private const int Below = 100_000;
    private const int Streamed = 1_000;

    public static void AddWork(this IServiceCollection services, string upstream) =>
        services.AddHttpClient(nameof(Wait), client =>
        {
            client.BaseAddress = new Uri(upstream);
            client.Timeout = TimeSpan.FromSeconds(5);
        });

    public static void MapWork(this WebApplication app)
    {
        app.MapRead("/wait", Wait).RequireAuthorization();
        app.MapRead("/primes", Primes).RequireAuthorization();
        app.MapRead("/stream", Stream).RequireAuthorization();
    }

    private static async Task<IResult> Wait(IHttpClientFactory clients, CancellationToken aborted)
    {
        try
        {
            using var answer = await clients.CreateClient(nameof(Wait)).GetAsync("", aborted);
            if (answer.StatusCode == HttpStatusCode.OK)
            {
                var body = await answer.Content.ReadFromJsonAsync<JsonElement>(aborted);
                if (body.ValueKind == JsonValueKind.Object
                    && body.TryGetProperty("message", out var message)
                    && message.ValueKind == JsonValueKind.String)
                {
                    return Envelope.Okay(new { message = message.GetString() });
                }
            }
        }
        // Taking too long cancels the request.
        catch (Exception exception) when (exception is HttpRequestException or OperationCanceledException or JsonException)
        {
        }

        return Envelope.Error(StatusCodes.Status502BadGateway, "The slow service did not answer.");
    }

    private static IResult Primes()
    {
        var marked = new bool[Below];
        for (var i = 2; i * i < Below; i++)
        {
            if (!marked[i])
            {
                for (var j = i * i; j < Below; j += i) marked[j] = true;
            }
        }

        var count = 0;
        for (var i = 2; i < Below; i++)
        {
            if (!marked[i]) count++;
        }

        return Envelope.Okay(new { below = Below, count });
    }

    private static IResult Stream(CancellationToken aborted) => Results.Stream(async output =>
    {
        // Writing to a client that has left does not fail, so this checks.
        for (var n = 1; n <= Streamed && !aborted.IsCancellationRequested; n++)
        {
            var book = new Book { Id = n, Title = $"Book {n}", Author = $"Author {n}" };
            await output.WriteAsync(Encoding.UTF8.GetBytes(JsonSerializer.Serialize(book, JsonSerializerOptions.Web) + "\n"));
            await output.FlushAsync();
            // The server sends in the background, so this lets it send each book before the next is written.
            await Task.Yield();
        }
    }, "application/x-ndjson");
}
