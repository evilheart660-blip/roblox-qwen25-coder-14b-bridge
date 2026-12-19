// Explicit nested route for OpenAI-compatible chat completions.
// Reuse the same authenticated forwarding handler as the catch-all endpoint.
export { config, default } from "../[...path].js";
