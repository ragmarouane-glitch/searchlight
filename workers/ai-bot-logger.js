/**
 * Searchlight AI bot logger: a Cloudflare Worker placed in front of a client's site.
 * It serves the site as usual and, in the background, reports AI crawler visits and
 * visits referred by AI engines to Searchlight.
 *
 * Settings (Worker environment variables):
 *   SEARCHLIGHT_URL   e.g. https://app.searchlight.example/api/collect
 *   SEARCHLIGHT_KEY   the collect token
 *   PROJECT_ID        the client's project id in Searchlight
 */
const AI_UA = /GPTBot|OAI-SearchBot|ChatGPT-User|ClaudeBot|Claude-SearchBot|Claude-User|PerplexityBot|Perplexity-User|CCBot|Amazonbot|meta-externalagent|Bytespider|DuckAssistBot|MistralAI-User/i;
const AI_REF = /(chatgpt\.com|chat\.openai\.com|perplexity\.ai|gemini\.google\.com|copilot\.microsoft\.com|claude\.ai)/i;

const worker = {
  async fetch(request, env, ctx) {
    const response = await fetch(request);
    const ua = request.headers.get("user-agent") || "";
    const referrer = request.headers.get("referer") || "";
    if (AI_UA.test(ua) || AI_REF.test(referrer)) {
      const url = new URL(request.url);
      ctx.waitUntil(
        fetch(env.SEARCHLIGHT_URL, {
          method: "POST",
          headers: { "content-type": "application/json", "x-searchlight-key": env.SEARCHLIGHT_KEY },
          body: JSON.stringify({ projectId: env.PROJECT_ID, userAgent: ua, path: url.pathname, referrer }),
        }).catch(() => {}),
      );
    }
    return response;
  },
};

export default worker;
