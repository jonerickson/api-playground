using System.Net.Http.Headers;
using System.Security.Claims;
using System.Text;
using Microsoft.IdentityModel.JsonWebTokens;
using Microsoft.IdentityModel.Tokens;

namespace Playground;

static class Sessions
{
    private static readonly TimeSpan TokenLifetime = TimeSpan.FromHours(1);
    private static readonly string Credentials = Convert.ToBase64String(Encoding.UTF8.GetBytes("test:test"));

    public static void MapSessions(this WebApplication app, SecurityKey key)
    {
        var signing = new SigningCredentials(key, SecurityAlgorithms.HmacSha256);

        app.MapPost("/login", (HttpRequest request) =>
        {
            if (!AuthenticationHeaderValue.TryParse(request.Headers.Authorization, out var sent)
                || !sent.Scheme.Equals("Basic", StringComparison.OrdinalIgnoreCase)
                || sent.Parameter != Credentials)
            {
                return Envelope.Error(StatusCodes.Status401Unauthorized, "Bad username or password.");
            }

            var token = new JsonWebTokenHandler().CreateToken(new SecurityTokenDescriptor
            {
                Subject = new ClaimsIdentity([new Claim("sub", "test")]),
                Expires = DateTime.UtcNow.Add(TokenLifetime),
                SigningCredentials = signing,
            });
            return Envelope.Okay(new { access_token = token, type = "bearer", expires_in = (int)TokenLifetime.TotalSeconds });
        });

        app.MapRead("/me", (ClaimsPrincipal user) => Envelope.Okay(new { logged_in_as = user.Identity!.Name }))
            .RequireAuthorization();
    }
}
