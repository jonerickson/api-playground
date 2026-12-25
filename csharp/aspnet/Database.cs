using System.Data.Common;
using Microsoft.EntityFrameworkCore;
using Microsoft.EntityFrameworkCore.Diagnostics;

namespace Playground;

class Book
{
    public long Id { get; set; }
    public string Title { get; set; } = "";
    public string Author { get; set; } = "";
}

class Database(DbContextOptions<Database> options) : DbContext(options)
{
    public DbSet<Book> Books => Set<Book>();

    protected override void OnModelCreating(ModelBuilder model) => model.Entity<Book>(book =>
    {
        book.ToTable("books");
        book.Property(b => b.Id).ValueGeneratedOnAdd().HasAnnotation("Sqlite:Autoincrement", true);
        book.Property(b => b.Title).HasMaxLength(255);
        book.Property(b => b.Author).HasMaxLength(255);
    });
}

/// <summary>SQLite forgets these settings when a connection closes. EF Core already turns on WAL when it creates the database.</summary>
class Pragmas : DbConnectionInterceptor
{
    public override void ConnectionOpened(DbConnection connection, ConnectionEndEventData eventData) => Set(connection);

    public override Task ConnectionOpenedAsync(
        DbConnection connection, ConnectionEndEventData eventData, CancellationToken cancellationToken = default)
    {
        Set(connection);
        return Task.CompletedTask;
    }

    private static void Set(DbConnection connection)
    {
        using var command = connection.CreateCommand();
        command.CommandText = "PRAGMA synchronous = NORMAL; PRAGMA busy_timeout = 5000;";
        command.ExecuteNonQuery();
    }
}
