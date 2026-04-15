/**
 * Parser for Claude Code's stream-json output format.
 * Extracts text content from newline-delimited JSON events.
 */
export interface StreamEvent {
    timestamp: Date;
    type: "text" | "tool_use" | "thinking" | "rate_limit" | "other";
    content: string;
}
export interface RateLimitInfo {
    resetTime: string;
    waitMinutes: number;
}
export interface AuthErrorInfo {
    errorType: "token_expired" | "authentication_failed";
    message: string;
}
/**
 * Parse a single line of stream-json output.
 * Returns null for non-text events or malformed JSON.
 */
export declare function parseStreamLine(line: string): StreamEvent | null;
/**
 * Extract all text content from an array of stream-json lines.
 */
export declare function extractTextFromStream(lines: string[]): string;
/**
 * Extract session_id from a stream-json line, if present.
 * Claude Code emits session_id as a top-level field on certain events.
 */
export declare function parseSessionId(line: string): string | null;
/**
 * Check if a line is a result event indicating a rate limit error.
 * Returns rate limit info if detected, null otherwise.
 */
export declare function parseRateLimitError(line: string): RateLimitInfo | null;
/**
 * Check if a line is a result event indicating an authentication error.
 * Returns auth error info if detected, null otherwise.
 */
export declare function parseAuthError(line: string): AuthErrorInfo | null;
//# sourceMappingURL=stream-parser.d.ts.map