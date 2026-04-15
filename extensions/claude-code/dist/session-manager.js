import * as fs from "node:fs/promises";
import * as path from "node:path";
import { homedir } from "node:os";
import { randomUUID } from "node:crypto";
export class SessionManager {
    config;
    constructor(config) {
        this.config = {
            ...config,
            sessionsDir: this.expandPath(config.sessionsDir),
            workspacesDir: this.expandPath(config.workspacesDir),
        };
    }
    expandPath(p) {
        if (p.startsWith("~")) {
            return path.join(homedir(), p.slice(1));
        }
        return p;
    }
    sessionDir(sessionKey) {
        return path.join(this.config.sessionsDir, sessionKey);
    }
    sessionFile(sessionKey) {
        return path.join(this.sessionDir(sessionKey), "session.json");
    }
    claudeDir(sessionKey) {
        return path.join(this.sessionDir(sessionKey), ".claude");
    }
    jobsDir(sessionKey) {
        return path.join(this.sessionDir(sessionKey), "jobs");
    }
    jobFile(sessionKey, jobId) {
        return path.join(this.jobsDir(sessionKey), `${jobId}.json`);
    }
    jobOutputFile(sessionKey, jobId) {
        return path.join(this.jobsDir(sessionKey), `${jobId}.log`);
    }
    workspaceDir(sessionKey) {
        return path.join(this.config.workspacesDir, sessionKey);
    }
    async getSession(sessionKey) {
        const sessionPath = this.sessionFile(sessionKey);
        try {
            const data = await fs.readFile(sessionPath, "utf-8");
            return JSON.parse(data);
        }
        catch (err) {
            if (err.code === "ENOENT") {
                return null;
            }
            throw err;
        }
    }
    async createSession(sessionKey) {
        const sessionPath = this.sessionDir(sessionKey);
        const claudePath = this.claudeDir(sessionKey);
        const workspacePath = this.workspaceDir(sessionKey);
        await fs.mkdir(sessionPath, { recursive: true });
        await fs.mkdir(claudePath, { recursive: true });
        await fs.mkdir(workspacePath, { recursive: true });
        const now = new Date().toISOString();
        const session = {
            sessionKey,
            claudeSessionId: null,
            createdAt: now,
            lastActivity: now,
            messageCount: 0,
            activeJobId: null,
        };
        await fs.writeFile(this.sessionFile(sessionKey), JSON.stringify(session, null, 2));
        return session;
    }
    async getOrCreateSession(sessionKey) {
        const existing = await this.getSession(sessionKey);
        if (existing) {
            return existing;
        }
        return this.createSession(sessionKey);
    }
    async updateSession(sessionKey, claudeSessionId) {
        const session = await this.getSession(sessionKey);
        if (!session) {
            throw new Error(`Session not found: ${sessionKey}`);
        }
        session.claudeSessionId = claudeSessionId;
        session.lastActivity = new Date().toISOString();
        session.messageCount += 1;
        await fs.writeFile(this.sessionFile(sessionKey), JSON.stringify(session, null, 2));
        return session;
    }
    async deleteSession(sessionKey) {
        const sessionPath = this.sessionDir(sessionKey);
        try {
            await fs.rm(sessionPath, { recursive: true, force: true });
        }
        catch (err) {
            console.log(`[session-manager] Failed to delete session directory ${sessionKey}:`, err);
        }
    }
    async deleteWorkspace(sessionKey) {
        const workspacePath = this.workspaceDir(sessionKey);
        try {
            await fs.rm(workspacePath, { recursive: true, force: true });
        }
        catch (err) {
            console.log(`[session-manager] Failed to delete workspace directory ${sessionKey}:`, err);
        }
    }
    async listSessions() {
        const sessions = [];
        try {
            const entries = await fs.readdir(this.config.sessionsDir, { withFileTypes: true });
            for (const entry of entries) {
                if (!entry.isDirectory())
                    continue;
                const session = await this.getSession(entry.name);
                if (session) {
                    sessions.push(session);
                }
            }
        }
        catch (err) {
            if (err.code !== "ENOENT") {
                throw err;
            }
        }
        return sessions;
    }
    async cleanupIdleSessions() {
        const sessions = await this.listSessions();
        const cutoff = Date.now() - this.config.idleTimeout * 1000;
        const deleted = [];
        for (const session of sessions) {
            const lastActivity = new Date(session.lastActivity).getTime();
            if (lastActivity < cutoff) {
                await this.deleteSession(session.sessionKey);
                deleted.push(session.sessionKey);
            }
        }
        return deleted;
    }
    // ============ Job Management ============
    /**
     * Create a new job for a session.
     */
    async createJob(sessionKey, params) {
        const jobId = randomUUID();
        const jobDir = this.jobsDir(sessionKey);
        await fs.mkdir(jobDir, { recursive: true });
        const outputFile = this.jobOutputFile(sessionKey, jobId);
        const job = {
            jobId,
            sessionKey,
            containerName: params.containerName,
            status: "pending",
            prompt: params.prompt,
            createdAt: new Date().toISOString(),
            startedAt: null,
            completedAt: null,
            exitCode: null,
            errorType: null,
            errorMessage: null,
            outputFile,
            outputSize: 0,
            outputTruncated: false,
            metrics: null,
            lastOutputAt: null,
        };
        await fs.writeFile(this.jobFile(sessionKey, jobId), JSON.stringify(job, null, 2));
        // Create empty output file
        await fs.writeFile(outputFile, "");
        return job;
    }
    /**
     * Get a job by ID.
     * Retries on JSON parse errors to handle concurrent write race conditions.
     */
    async getJob(sessionKey, jobId, retries = 3) {
        const jobPath = this.jobFile(sessionKey, jobId);
        for (let attempt = 0; attempt < retries; attempt++) {
            try {
                const data = await fs.readFile(jobPath, "utf-8");
                if (!data.trim()) {
                    // Empty file - likely being written, retry
                    if (attempt < retries - 1) {
                        await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
                        continue;
                    }
                    return null;
                }
                return JSON.parse(data);
            }
            catch (err) {
                if (err.code === "ENOENT") {
                    return null;
                }
                if (err instanceof SyntaxError && attempt < retries - 1) {
                    // JSON parse error - file may be partially written, retry
                    await new Promise((r) => setTimeout(r, 50 * (attempt + 1)));
                    continue;
                }
                throw err;
            }
        }
        return null;
    }
    /**
     * Update a job with partial fields.
     * Uses atomic write (temp file + rename) to prevent read-during-write corruption.
     */
    async updateJob(sessionKey, jobId, updates) {
        const job = await this.getJob(sessionKey, jobId);
        if (!job) {
            throw new Error(`Job not found: ${jobId}`);
        }
        const updated = { ...job, ...updates };
        const jobPath = this.jobFile(sessionKey, jobId);
        const tempPath = `${jobPath}.${randomUUID()}.tmp`;
        await fs.writeFile(tempPath, JSON.stringify(updated, null, 2));
        await fs.rename(tempPath, jobPath);
        return updated;
    }
    /**
     * Get the active job for a session.
     */
    async getActiveJob(sessionKey) {
        const session = await this.getSession(sessionKey);
        if (!session?.activeJobId) {
            return null;
        }
        return this.getJob(sessionKey, session.activeJobId);
    }
    /**
     * Set the active job ID for a session.
     */
    async setActiveJob(sessionKey, jobId) {
        const session = await this.getSession(sessionKey);
        if (!session) {
            throw new Error(`Session not found: ${sessionKey}`);
        }
        session.activeJobId = jobId;
        session.lastActivity = new Date().toISOString();
        await fs.writeFile(this.sessionFile(sessionKey), JSON.stringify(session, null, 2));
    }
    /**
     * List all jobs for a session.
     */
    async listJobs(sessionKey) {
        const jobs = [];
        const jobDir = this.jobsDir(sessionKey);
        try {
            const entries = await fs.readdir(jobDir);
            for (const entry of entries) {
                if (!entry.endsWith(".json"))
                    continue;
                const jobId = entry.slice(0, -5); // Remove .json
                const job = await this.getJob(sessionKey, jobId);
                if (job) {
                    jobs.push(job);
                }
            }
        }
        catch (err) {
            if (err.code !== "ENOENT") {
                throw err;
            }
        }
        return jobs;
    }
    /**
     * Read job output with offset and limit support.
     */
    async readJobOutput(sessionKey, jobId, opts) {
        const job = await this.getJob(sessionKey, jobId);
        if (!job) {
            throw new Error(`Job not found: ${jobId}`);
        }
        const offset = opts?.offset ?? 0;
        const limit = opts?.limit ?? 65536; // 64KB default
        try {
            const stat = await fs.stat(job.outputFile);
            const totalSize = stat.size;
            if (offset >= totalSize) {
                return { content: "", size: 0, totalSize, hasMore: false };
            }
            const handle = await fs.open(job.outputFile, "r");
            try {
                const buffer = Buffer.alloc(Math.min(limit, totalSize - offset));
                const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset);
                return {
                    content: buffer.toString("utf-8", 0, bytesRead),
                    size: bytesRead,
                    totalSize,
                    hasMore: offset + bytesRead < totalSize,
                };
            }
            finally {
                await handle.close();
            }
        }
        catch (err) {
            if (err.code === "ENOENT") {
                return { content: "", size: 0, totalSize: 0, hasMore: false };
            }
            throw err;
        }
    }
    /**
     * Append content to job output file.
     * Note: Does not update job metadata to avoid race conditions during rapid streaming.
     * Output size and last output time are computed on-demand when reading.
     */
    async appendJobOutput(sessionKey, jobId, content) {
        const job = await this.getJob(sessionKey, jobId);
        if (!job) {
            throw new Error(`Job not found: ${jobId}`);
        }
        await fs.appendFile(job.outputFile, content);
    }
    /**
     * Read the last N bytes from job output (tail).
     * Also returns the time since last output was received.
     */
    async readJobOutputTail(sessionKey, jobId, tailBytes = 500) {
        const job = await this.getJob(sessionKey, jobId);
        if (!job) {
            throw new Error(`Job not found: ${jobId}`);
        }
        try {
            const stat = await fs.stat(job.outputFile);
            const totalSize = stat.size;
            // Use file mtime for accurate last output tracking
            const lastOutputSecondsAgo = totalSize > 0 ? (Date.now() - stat.mtimeMs) / 1000 : null;
            if (totalSize === 0) {
                return { tail: "", lastOutputSecondsAgo, totalSize };
            }
            const offset = Math.max(0, totalSize - tailBytes);
            const handle = await fs.open(job.outputFile, "r");
            try {
                const buffer = Buffer.alloc(Math.min(tailBytes, totalSize));
                const { bytesRead } = await handle.read(buffer, 0, buffer.length, offset);
                let tail = buffer.toString("utf-8", 0, bytesRead);
                // If we're not at the start, prefix with "..." to indicate truncation
                if (offset > 0) {
                    tail = "..." + tail;
                }
                return { tail, lastOutputSecondsAgo, totalSize };
            }
            finally {
                await handle.close();
            }
        }
        catch (err) {
            if (err.code === "ENOENT") {
                return { tail: "", lastOutputSecondsAgo: null, totalSize: 0 };
            }
            throw err;
        }
    }
}
//# sourceMappingURL=session-manager.js.map