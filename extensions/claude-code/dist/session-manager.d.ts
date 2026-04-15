import type { ErrorType, ResourceMetrics } from "./podman-runner.js";
export interface SessionState {
    sessionKey: string;
    claudeSessionId: string | null;
    createdAt: string;
    lastActivity: string;
    messageCount: number;
    activeJobId: string | null;
}
export type JobStatus = "pending" | "running" | "completed" | "failed" | "cancelled";
export interface JobState {
    jobId: string;
    sessionKey: string;
    containerName: string;
    status: JobStatus;
    prompt: string;
    createdAt: string;
    startedAt: string | null;
    completedAt: string | null;
    exitCode: number | null;
    errorType: ErrorType | null;
    errorMessage: string | null;
    outputFile: string;
    outputSize: number;
    outputTruncated: boolean;
    metrics: ResourceMetrics | null;
    lastOutputAt: string | null;
}
export interface JobOutputResult {
    content: string;
    size: number;
    totalSize: number;
    hasMore: boolean;
}
export interface SessionManagerConfig {
    sessionsDir: string;
    workspacesDir: string;
    idleTimeout: number;
}
export declare class SessionManager {
    private config;
    constructor(config: SessionManagerConfig);
    private expandPath;
    private sessionDir;
    private sessionFile;
    private claudeDir;
    private jobsDir;
    private jobFile;
    private jobOutputFile;
    workspaceDir(sessionKey: string): string;
    getSession(sessionKey: string): Promise<SessionState | null>;
    createSession(sessionKey: string): Promise<SessionState>;
    getOrCreateSession(sessionKey: string): Promise<SessionState>;
    updateSession(sessionKey: string, claudeSessionId: string | null): Promise<SessionState>;
    deleteSession(sessionKey: string): Promise<void>;
    deleteWorkspace(sessionKey: string): Promise<void>;
    listSessions(): Promise<SessionState[]>;
    cleanupIdleSessions(): Promise<string[]>;
    /**
     * Create a new job for a session.
     */
    createJob(sessionKey: string, params: {
        prompt: string;
        containerName: string;
    }): Promise<JobState>;
    /**
     * Get a job by ID.
     * Retries on JSON parse errors to handle concurrent write race conditions.
     */
    getJob(sessionKey: string, jobId: string, retries?: number): Promise<JobState | null>;
    /**
     * Update a job with partial fields.
     * Uses atomic write (temp file + rename) to prevent read-during-write corruption.
     */
    updateJob(sessionKey: string, jobId: string, updates: Partial<JobState>): Promise<JobState>;
    /**
     * Get the active job for a session.
     */
    getActiveJob(sessionKey: string): Promise<JobState | null>;
    /**
     * Set the active job ID for a session.
     */
    setActiveJob(sessionKey: string, jobId: string | null): Promise<void>;
    /**
     * List all jobs for a session.
     */
    listJobs(sessionKey: string): Promise<JobState[]>;
    /**
     * Read job output with offset and limit support.
     */
    readJobOutput(sessionKey: string, jobId: string, opts?: {
        offset?: number;
        limit?: number;
    }): Promise<JobOutputResult>;
    /**
     * Append content to job output file.
     * Note: Does not update job metadata to avoid race conditions during rapid streaming.
     * Output size and last output time are computed on-demand when reading.
     */
    appendJobOutput(sessionKey: string, jobId: string, content: string): Promise<void>;
    /**
     * Read the last N bytes from job output (tail).
     * Also returns the time since last output was received.
     */
    readJobOutputTail(sessionKey: string, jobId: string, tailBytes?: number): Promise<{
        tail: string;
        lastOutputSecondsAgo: number | null;
        totalSize: number;
    }>;
}
//# sourceMappingURL=session-manager.d.ts.map