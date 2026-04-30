// netlify/edge-functions/proxy.js

// Read the backend URL from environment variables,
// fallback value is just a placeholder – you must set it in Netlify.
const ORIGIN_SERVER_URL = Netlify.env.get("ORIGIN_SERVER_URL") || "https://your-backend-server.com";

export default async function proxyHandler(request, context) {
  try {
    const url = new URL(request.url);
    // Keep the original path + query string
    const targetPath = url.pathname + url.search;
    const targetUrl = new URL(targetPath, ORIGIN_SERVER_URL).toString();

    // Copy headers from the incoming request
    const headers = new Headers(request.headers);
    headers.delete("host");
    headers.delete("x-forwarded-proto");
    headers.delete("x-forwarded-host");

    // Build the request to your backend – the body is streamed directly
    const originRequest = new Request(targetUrl, {
      method: request.method,
      headers: headers,
      body: request.body,   // ReadableStream, no buffering
      redirect: "manual",
    });

    // Forward the request
    const originResponse = await fetch(originRequest);

    // Prepare response headers, drop hop‑by‑hop headers
    const responseHeaders = new Headers();
    for (const [key, value] of originResponse.headers.entries()) {
      if (!["transfer-encoding", "connection", "keep-alive"].includes(key.toLowerCase())) {
        responseHeaders.set(key, value);
      }
    }

    // Return the upstream response, its body remains a ReadableStream
    return new Response(originResponse.body, {
      status: originResponse.status,
      statusText: originResponse.statusText,
      headers: responseHeaders,
    });
  } catch (error) {
    console.error("Gateway Error:", error);
    return new Response(`Gateway Error: ${error.message}`, { status: 502 });
  }
}
