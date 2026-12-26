using System.Text;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using Microsoft.EntityFrameworkCore;
using Microsoft.IdentityModel.Tokens;
using Playground;

var builder = WebApplication.CreateBuilder(args);

var secret = builder.Configuration["JWT_SECRET"];
if (string.IsNullOrEmpty(secret)) throw new InvalidOperationException("JWT_SECRET must be set");
var limit = builder.Configuration.GetValue("RATE_LIMIT", 100);
var key = new SymmetricSecurityKey(Encoding.UTF8.GetBytes(secret));

builder.Logging.AddFilter("Microsoft.AspNetCore", LogLevel.Warning);
builder.Logging.AddFilter("Microsoft.EntityFrameworkCore", LogLevel.Warning);
builder.Logging.AddFilter("System.Net.Http.HttpClient", LogLevel.Warning);
if (builder.Configuration["ACCESS_LOG"] != "off")
{
    builder.Logging.AddFilter("Microsoft.AspNetCore.Hosting.Diagnostics", LogLevel.Information);
}

builder.Services.AddDbContext<Database>(options => options
    .UseSqlite($"Data Source={builder.Configuration["DATABASE_PATH"] ?? "database.sqlite"}")
    .AddInterceptors(new Pragmas()));

builder.Services.AddAuthentication(JwtBearerDefaults.AuthenticationScheme).AddJwtBearer(options =>
{
    options.MapInboundClaims = false;
    options.TokenValidationParameters = new TokenValidationParameters
    {
        IssuerSigningKey = key,
        ValidAlgorithms = [SecurityAlgorithms.HmacSha256],
        ValidateIssuer = false,
        ValidateAudience = false,
        ClockSkew = TimeSpan.Zero,
        NameClaimType = "sub",
    };
    options.Events = new JwtBearerEvents
    {
        OnChallenge = context =>
        {
            context.HandleResponse();
            return Envelope.Error(StatusCodes.Status401Unauthorized, "Unauthenticated.").ExecuteAsync(context.HttpContext);
        },
    };
});
builder.Services.AddAuthorization();
builder.Services.AddRequestLimit(limit);
builder.Services.AddWork(builder.Configuration["UPSTREAM_URL"] ?? "http://upstream:3000");

var app = builder.Build();

using (var scope = app.Services.CreateScope())
{
    scope.ServiceProvider.GetRequiredService<Database>().Database.EnsureCreated();
}

app.UseExceptionHandler(errors => errors.Run(context =>
    Envelope.Error(StatusCodes.Status500InternalServerError, "Something went wrong.").ExecuteAsync(context)));
// Routing leaves these without a body.
app.UseStatusCodePages(context => Envelope.Error(context.HttpContext.Response.StatusCode,
    context.HttpContext.Response.StatusCode == StatusCodes.Status405MethodNotAllowed
        ? "The method is not allowed."
        : "The page could not be found.").ExecuteAsync(context.HttpContext));
app.UseRequestLimit(limit);
app.Use(Negotiation.RequireJson);
app.UseAuthentication();
app.UseAuthorization();

app.MapRead("/", () => Envelope.Okay(new
{
    message = "Okay",
    language = "C#",
    framework = "ASP.NET Core",
    packages = new[] { "Entity Framework Core", "JwtBearer" },
}));
app.MapSessions(key);
app.MapBooks();
app.MapWork();

app.Run();
