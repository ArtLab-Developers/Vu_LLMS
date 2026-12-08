using Npgsql;

namespace VULms.Api.Data;

/// <summary>
/// Turns a postgres:// URL (as given by Neon, Render or Vercel) into an Npgsql
/// connection string. A value that is already a connection string is returned as-is.
/// </summary>
public static class PostgresConnection
{
    public static string FromUrl(string value)
    {
        if (!value.StartsWith("postgres://") && !value.StartsWith("postgresql://"))
        {
            return value;
        }

        var uri = new Uri(value);
        var userInfo = uri.UserInfo.Split(':', 2);

        var builder = new NpgsqlConnectionStringBuilder
        {
            Host = uri.Host,
            Port = uri.Port > 0 ? uri.Port : 5432,
            Username = Uri.UnescapeDataString(userInfo[0]),
            Password = userInfo.Length > 1 ? Uri.UnescapeDataString(userInfo[1]) : null,
            Database = uri.AbsolutePath.TrimStart('/'),
            SslMode = SslMode.Require,
        };

        return builder.ConnectionString;
    }
}
