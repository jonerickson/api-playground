using System.Globalization;
using System.Text.Json;
using Microsoft.EntityFrameworkCore;

namespace Playground;

static class Books
{
    private static readonly IResult NotFound = Envelope.Error(StatusCodes.Status404NotFound, "The book could not be found.");

    public static void MapBooks(this WebApplication app)
    {
        var books = app.MapGroup("/books").RequireAuthorization();
        books.MapRead("", Index);
        books.MapPost("", Store);
        books.MapRead("{id}", Show);
        books.MapPut("{id}", Update);
        books.MapDelete("{id}", Destroy);
    }

    private static async Task<IResult> Index(Database db) =>
        Envelope.Okay(await db.Books.AsNoTracking().OrderBy(book => book.Id).ToListAsync());

    private static async Task<IResult> Show(string id, Database db) =>
        await Find(id, db) is { } book ? Envelope.Okay(book) : NotFound;

    private static async Task<IResult> Store(HttpRequest request, Database db)
    {
        var book = new Book();
        if (await Fill(book, request, required: true) is { } problem) return problem;

        db.Books.Add(book);
        await db.SaveChangesAsync();
        return Envelope.Okay(book, StatusCodes.Status201Created);
    }

    private static async Task<IResult> Update(string id, HttpRequest request, Database db)
    {
        if (await Find(id, db) is not { } book) return NotFound;
        if (await Fill(book, request, required: false) is { } problem) return problem;

        await db.SaveChangesAsync();
        return Envelope.Okay(book);
    }

    private static async Task<IResult> Destroy(string id, Database db)
    {
        if (await Find(id, db) is not { } book) return NotFound;

        db.Books.Remove(book);
        await db.SaveChangesAsync();
        return Results.NoContent();
    }

    private static async Task<Book?> Find(string id, Database db) =>
        long.TryParse(id, NumberStyles.AllowLeadingSign, CultureInfo.InvariantCulture, out var number)
            ? await db.Books.FindAsync(number)
            : null;

    /// <summary>
    /// Copies the request's fields onto the book, or returns what is wrong with them.
    /// Fields left out are only an error when all of them are required.
    /// </summary>
    private static async Task<IResult?> Fill(Book book, HttpRequest request, bool required)
    {
        var details = new Dictionary<string, string[]>();
        try
        {
            using var body = await JsonDocument.ParseAsync(request.Body);
            Read("title", text => book.Title = text);
            Read("author", text => book.Author = text);

            void Read(string name, Action<string> set)
            {
                var value = default(JsonElement);
                var present = body.RootElement.ValueKind == JsonValueKind.Object
                    && body.RootElement.TryGetProperty(name, out value);
                if (!present && !required) return;

                var text = value.ValueKind == JsonValueKind.String ? value.GetString()!.Trim() : "";
                if (text == "") details[name] = ["This field is required and must be text."];
                else if (text.EnumerateRunes().Count() > 255) details[name] = ["This field must be 255 characters or fewer."];
                else set(text);
            }
        }
        // GetString throws the second one for text that is not valid Unicode.
        catch (Exception exception) when (exception is JsonException or InvalidOperationException)
        {
            return Envelope.Error(StatusCodes.Status400BadRequest, "The request body is not valid JSON.");
        }

        return details.Count > 0 ? Envelope.Invalid(details) : null;
    }
}
