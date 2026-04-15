export interface PodmanConfig {
    runtime: string;
    image: string;
    startupTimeout: number;
    idleTimeout: number;
    memory: string;
    cpus: string;
    network: string;
    apparmorProfile?: string;
    maxOutputSize: number;
}
export type ErrorType = "startup_timeout" | "idle_timeout" | "oom" | "crash" | "spawn_failed" | "rate_limit" | "auth_expired";
export interface ResourceMetrics {
    memoryUsageMB?: number;
    memoryLimitMB?: number;
    memoryPercent?: number;
    cpuPercent?: number;
}
/** Container status returned by getContainerStatus */
export interface ContainerStatus {
    running: boolean;
    exitCode: number | null;
    startedAt: string | null;
    finishedAt: string | null;
}
/** Container info returned by listContainersByPrefix */
export interface ContainerInfo {
    name: string;
    running: boolean;
    createdAt: string;
}
/** Result of starting a detached container */
export interface DetachedStartResult {
    containerName: string;
    containerId: string;
}
export declare class PodmanRunner {
    private config;
    constructor(config: PodmanConfig);
    checkImage(): Promise<boolean>;
    killContainer(sessionKey: string): Promise<void>;
    /**
     * Wait for a container to exit. Returns the exit code.
     * This blocks until the container stops.
     */
    waitForContainer(containerName: string): Promise<number>;
    verifyContainerRunning(containerName: string, retries?: number): Promise<boolean>;
    /**
     * Get resource metrics for a running container.
     * Returns undefined if container is not running or stats unavailable.
     */
    getContainerStats(containerName: string): Promise<ResourceMetrics | undefined>;
    /**
     * Parse memory string like "123.4MiB" or "1.2GiB" to MB
     */
    parseMemoryString(memStr: string | undefined): number | undefined;
    /**
     * Start a container in detached mode. Returns immediately with container ID.
     * Mounts hostClaudeDir directly so OAuth token refreshes persist to host.
     */
    startDetached(params: {
        sessionKey: string;
        prompt: string;
        hostClaudeDir: string;
        workspaceDir: string;
        resumeSessionId?: string;
        apiKey?: string;
        gitEnv?: {
            name: string;
            email: string;
        };
    }): Promise<DetachedStartResult>;
    /**
     * Get the status of a container by name.
     */
    getContainerStatus(containerName: string): Promise<ContainerStatus | null>;
    /**
     * Get logs from a container.
     */
    getContainerLogs(containerName: string, opts?: {
        since?: string;
        tail?: number;
    }): Promise<string | null>;
    /**
     * List all containers matching a name prefix.
     */
    listContainersByPrefix(prefix: string): Promise<ContainerInfo[]>;
    /**
     * Stream logs from a running container in real-time.
     * Calls onData for each chunk of output.
     * Returns when the container exits (via podman wait).
     */
    streamContainerLogs(containerName: string, onData: (chunk: string) => void): Promise<number>;
    /**
     * Generate container name from session key.
     */
    containerNameFromSessionKey(sessionKey: string): string;
    /**
     * Extract session key from container name.
     */
    sessionKeyFromContainerName(containerName: string): string | null;
}
//# sourceMappingURL=podman-runner.d.ts.map