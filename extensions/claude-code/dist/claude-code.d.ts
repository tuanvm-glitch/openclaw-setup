/**
 * Plugin configuration interface
 */
export interface ClaudeCodePluginConfig {
    image: string;
    runtime: string;
    startupTimeout: number;
    idleTimeout: number;
    memory: string;
    cpus: string;
    network: string;
    sessionsDir: string;
    workspacesDir: string;
    sessionIdleTimeout: number;
    apparmorProfile?: string;
    maxOutputSize: number;
    notifyWebhookUrl: string;
    hooksToken: string;
}
/** Tool response content item */
interface ContentItem {
    type: string;
    text: string;
}
/**
 * OpenClaw Plugin API interface
 */
interface PluginApi {
    config: Record<string, unknown>;
    registerTool(config: {
        name: string;
        description: string;
        parameters: unknown;
        execute: (id: string, params: Record<string, unknown>) => Promise<{
            content: ContentItem[];
        }>;
    }): void;
}
/**
 * Claude Code Plugin for OpenClaw
 *
 * Registers tools that execute prompts in isolated Podman containers
 * running Claude Code CLI.
 */
export default function register(api: PluginApi): void;
export { SessionManager } from "./session-manager.js";
export { PodmanRunner } from "./podman-runner.js";
//# sourceMappingURL=claude-code.d.ts.map