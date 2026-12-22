namespace FrontendMovil.Utilitarios;

public static class ApiConfiguration
{
    // Edit these local defaults for a physical device or configure environment variables.
    public const string DefaultApiBase = "https://localhost:44396/";
    public static HttpClient Client { get; } = new HttpClient { Timeout = TimeSpan.FromSeconds(20) };
    public const string DefaultChatBase = "https://localhost:7085/";

    private static Uri Base(string key, string fallback)
    {
        var configured = Environment.GetEnvironmentVariable(key) ?? fallback;
        if (!Uri.TryCreate(configured, UriKind.Absolute, out var uri) ||
            (uri.Scheme != Uri.UriSchemeHttp && uri.Scheme != Uri.UriSchemeHttps))
            throw new InvalidOperationException($"Invalid configuration: {key}");
        return new Uri(uri.AbsoluteUri.TrimEnd('/') + "/");
    }
    public static string Api(string path) => new Uri(Base("ECOMMERCE_API_URL", DefaultApiBase), path.TrimStart('/')).AbsoluteUri;
    public static string ChatHub => new Uri(Base("ECOMMERCE_CHAT_URL", DefaultChatBase), "chatHub").AbsoluteUri;
}
