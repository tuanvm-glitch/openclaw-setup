import { spawn } from "node:child_process";
function isPodmanStatsOutput(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const obj = value;
    return "MemUsage" in obj || "mem_usage" in obj || "MemPerc" in obj || "CPUPerc" in obj;
}
function isPodmanInspectOutput(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const obj = value;
    return "State" in obj || "Created" in obj || "Name" in obj;
}
function isPodmanPsOutput(value) {
    if (typeof value !== "object" || value === null)
        return false;
    const obj = value;
    return "Names" in obj || "State" in obj || "Status" in obj;
}
export class PodmanRunner {
    config;
    constructor(config) {
        this.config = config;
    }
    async checkImage() {
        return new Promise((resolve) => {
            const proc = spawn(this.config.runtime, ["image", "exists", this.config.image], {
                stdio: "ignore",
            });
            proc.on("error", () => resolve(false));
            proc.on("close", (code) => resolve(code === 0));
        });
    }
    async killContainer(sessionKey) {
        const containerName = `claude-${sessionKey.replace(/[^a-zA-Z0-9-]/g, "-")}`;
        // First try to kill, then remove (in case it's stopped but not removed)
        await new Promise((resolve) => {
            const proc = spawn(this.config.runtime, ["kill", containerName], {
                stdio: "ignore",
            });
            proc.on("error", () => resolve());
            proc.on("close", () => resolve());
        });
        await new Promise((resolve) => {
            const proc = spawn(this.config.runtime, ["rm", "-f", containerName], {
                stdio: "ignore",
            });
            proc.on("error", () => resolve());
            proc.on("close", () => resolve());
        });
    }
    /**
     * Wait for a container to exit. Returns the exit code.
     * This blocks until the container stops.
     */
    async waitForContainer(containerName) {
        return new Promise((resolve) => {
            const proc = spawn(this.config.runtime, ["wait", containerName], {
                stdio: ["ignore", "pipe", "ignore"],
            });
            let output = "";
            proc.stdout.on("data", (data) => {
                output += data.toString();
            });
            proc.on("close", (code) => {
                if (code === 0) {
                    const exitCode = parseInt(output.trim(), 10);
                    resolve(isNaN(exitCode) ? 1 : exitCode);
                }
                else {
                    // Container doesn't exist or error - treat as exit code 1
                    resolve(1);
                }
            });
            proc.on("error", () => resolve(1));
        });
    }
    async verifyContainerRunning(containerName, retries = 3) {
        for (let i = 0; i < retries; i++) {
            await new Promise((r) => setTimeout(r, 500));
            const exists = await new Promise((resolve) => {
                const proc = spawn(this.config.runtime, ["container", "exists", containerName], {
                    stdio: "ignore",
                });
                proc.on("close", (code) => resolve(code === 0));
                proc.on("error", () => resolve(false));
            });
            if (exists)
                return true;
        }
        return false;
    }
    /**
     * Get resource metrics for a running container.
     * Returns undefined if container is not running or stats unavailable.
     */
    getContainerStats(containerName) {
        return new Promise((resolve) => {
            const proc = spawn(this.config.runtime, ["stats", "--no-stream", "--format", "json", containerName], { stdio: ["ignore", "pipe", "ignore"] });
            let stdout = "";
            let timeoutId = null;
            proc.stdout.on("data", (data) => {
                stdout += data.toString();
            });
            proc.on("error", () => resolve(undefined));
            proc.on("close", (code) => {
                if (timeoutId)
                    clearTimeout(timeoutId);
                if (code !== 0) {
                    resolve(undefined);
                    return;
                }
                try {
                    const stats = JSON.parse(stdout);
                    // Podman stats JSON format - may be array or single object
                    const statArray = Array.isArray(stats) ? stats : [stats];
                    const stat = statArray[0];
                    if (!isPodmanStatsOutput(stat)) {
                        resolve(undefined);
                        return;
                    }
                    const memUsage = this.parseMemoryString(stat.MemUsage ?? stat.mem_usage);
                    const memLimit = this.parseMemoryString(stat.MemLimit ?? stat.mem_limit);
                    resolve({
                        memoryUsageMB: memUsage,
                        memoryLimitMB: memLimit,
                        memoryPercent: stat.MemPerc
                            ? parseFloat(String(stat.MemPerc).replace("%", ""))
                            : undefined,
                        cpuPercent: stat.CPUPerc
                            ? parseFloat(String(stat.CPUPerc).replace("%", ""))
                            : undefined,
                    });
                }
                catch {
                    resolve(undefined);
                }
            });
            // Timeout after 5s
            timeoutId = setTimeout(() => {
                proc.kill();
                resolve(undefined);
            }, 5000);
        });
    }
    /**
     * Parse memory string like "123.4MiB" or "1.2GiB" to MB
     */
    parseMemoryString(memStr) {
        if (!memStr)
            return undefined;
        // Handle "used / limit" format (e.g., "256MiB / 512MiB")
        const parts = memStr.split("/");
        const valueStr = parts[0].trim();
        const match = /^([\d.]+)\s*(B|KB|KiB|MB|MiB|GB|GiB)/i.exec(valueStr);
        if (!match)
            return undefined;
        const value = parseFloat(match[1]);
        const unit = match[2].toLowerCase();
        switch (unit) {
            case "b":
                return value / (1024 * 1024);
            case "kb":
            case "kib":
                return value / 1024;
            case "mb":
            case "mib":
                return value;
            case "gb":
            case "gib":
                return value * 1024;
            default:
                return undefined;
        }
    }
    /**
     * Start a container in detached mode. Returns immediately with container ID.
     * Mounts hostClaudeDir directly so OAuth token refreshes persist to host.
     */
    async startDetached(params) {
        const containerName = `claude-${params.sessionKey.replace(/[^a-zA-Z0-9-]/g, "-")}`;
        // Clean up stale container from previous run
        await this.killContainer(params.sessionKey);
        // Build the claude command
        const resumeFlag = params.resumeSessionId ? `--resume '${params.resumeSessionId}'` : "";
        const escapedPrompt = params.prompt.replace(/'/g, "'\\''");
        const claudeCmd = `claude --dangerously-skip-permissions ${resumeFlag} -p '${escapedPrompt}' --output-format stream-json --verbose --include-partial-messages < /dev/null 2>&1`;
        const args = [
            "run",
            "--detach",
            "--name",
            containerName,
            "--userns=keep-id:uid=1000,gid=1000",
            "--network",
            this.config.network,
            "--cap-drop",
            "ALL",
        ];
        if (this.config.apparmorProfile) {
            args.push("--security-opt", `apparmor=${this.config.apparmorProfile}`);
        }
        args.push("--memory", this.config.memory, "--cpus", this.config.cpus, "--pids-limit", "100", "--tmpfs", "/tmp:rw,nosuid,size=512m", "-v", `${params.hostClaudeDir}:/home/claude/.claude:rw`, "-v", `${params.workspaceDir}:/workspace:rw`);
        if (params.apiKey) {
            args.push("-e", `ANTHROPIC_API_KEY=${params.apiKey}`);
        }
        // Pass through selected host env vars for compatible proxy/auth setups.
        const passthroughEnvKeys = [
            "CLAUDE_CODE_DISABLE_NONESSENTIAL_TRAFFIC",
            "ANTHROPIC_BASE_URL",
            "ANTHROPIC_AUTH_TOKEN",
        ];
        for (const key of passthroughEnvKeys) {
            const value = process.env[key];
            if (value && value.length > 0) {
                args.push("-e", `${key}=${value}`);
            }
        }
        if (params.gitEnv) {
            args.push("-e", `GIT_AUTHOR_NAME=${params.gitEnv.name}`, "-e", `GIT_AUTHOR_EMAIL=${params.gitEnv.email}`, "-e", `GIT_COMMITTER_NAME=${params.gitEnv.name}`, "-e", `GIT_COMMITTER_EMAIL=${params.gitEnv.email}`);
        }
        args.push("-w", "/workspace", "--entrypoint", "/bin/bash", this.config.image, "-c", claudeCmd);
        return new Promise((resolve, reject) => {
            const proc = spawn(this.config.runtime, args, {
                stdio: ["ignore", "pipe", "pipe"],
            });
            let stdout = "";
            let stderr = "";
            proc.stdout.on("data", (data) => {
                stdout += data.toString();
            });
            proc.stderr.on("data", (data) => {
                stderr += data.toString();
            });
            proc.on("error", (err) => {
                reject(new Error(`Failed to spawn ${this.config.runtime}: ${err.message}`));
            });
            proc.on("close", (code) => {
                if (code !== 0) {
                    reject(new Error(`Failed to start container: ${stderr || stdout}`));
                    return;
                }
                const containerId = stdout.trim();
                resolve({ containerName, containerId });
            });
        });
    }
    /**
     * Get the status of a container by name.
     */
    async getContainerStatus(containerName) {
        return new Promise((resolve) => {
            const proc = spawn(this.config.runtime, ["inspect", "--format", "json", containerName], {
                stdio: ["ignore", "pipe", "ignore"],
            });
            let stdout = "";
            proc.stdout.on("data", (data) => {
                stdout += data.toString();
            });
            proc.on("error", () => resolve(null));
            proc.on("close", (code) => {
                if (code !== 0) {
                    resolve(null);
                    return;
                }
                try {
                    const parsed = JSON.parse(stdout);
                    const inspectArray = Array.isArray(parsed) ? parsed : [parsed];
                    const inspect = inspectArray[0];
                    if (!isPodmanInspectOutput(inspect) || !inspect.State) {
                        resolve(null);
                        return;
                    }
                    const state = inspect.State;
                    resolve({
                        running: state.Running ?? false,
                        exitCode: state.ExitCode ?? null,
                        startedAt: state.StartedAt ?? null,
                        finishedAt: state.FinishedAt ?? null,
                    });
                }
                catch {
                    resolve(null);
                }
            });
        });
    }
    /**
     * Get logs from a container.
     */
    async getContainerLogs(containerName, opts) {
        return new Promise((resolve) => {
            const args = ["logs"];
            if (opts?.since) {
                args.push("--since", opts.since);
            }
            if (opts?.tail !== undefined) {
                args.push("--tail", String(opts.tail));
            }
            args.push(containerName);
            const proc = spawn(this.config.runtime, args, {
                stdio: ["ignore", "pipe", "pipe"],
            });
            let output = "";
            proc.stdout.on("data", (data) => {
                output += data.toString();
            });
            proc.stderr.on("data", (data) => {
                output += data.toString();
            });
            proc.on("error", () => resolve(null));
            proc.on("close", (code) => {
                if (code !== 0) {
                    resolve(null);
                    return;
                }
                resolve(output);
            });
        });
    }
    /**
     * List all containers matching a name prefix.
     */
    async listContainersByPrefix(prefix) {
        return new Promise((resolve) => {
            const proc = spawn(this.config.runtime, ["ps", "-a", "--filter", `name=^${prefix}`, "--format", "json"], { stdio: ["ignore", "pipe", "ignore"] });
            let stdout = "";
            proc.stdout.on("data", (data) => {
                stdout += data.toString();
            });
            proc.on("error", () => resolve([]));
            proc.on("close", (code) => {
                if (code !== 0) {
                    resolve([]);
                    return;
                }
                try {
                    // Podman outputs one JSON object per line
                    const lines = stdout.trim().split("\n").filter(Boolean);
                    const containers = [];
                    for (const line of lines) {
                        const parsed = JSON.parse(line);
                        if (!isPodmanPsOutput(parsed))
                            continue;
                        const name = Array.isArray(parsed.Names) ? parsed.Names[0] : parsed.Names;
                        if (!name)
                            continue;
                        const running = parsed.State === "running" ||
                            (typeof parsed.Status === "string" && parsed.Status.startsWith("Up"));
                        containers.push({
                            name,
                            running,
                            createdAt: parsed.Created ?? parsed.CreatedAt ?? "",
                        });
                    }
                    resolve(containers);
                }
                catch {
                    resolve([]);
                }
            });
        });
    }
    /**
     * Stream logs from a running container in real-time.
     * Calls onData for each chunk of output.
     * Returns when the container exits (via podman wait).
     */
    async streamContainerLogs(containerName, onData) {
        return new Promise((resolve) => {
            // Use `podman logs -f` to follow logs in real-time
            const proc = spawn(this.config.runtime, ["logs", "-f", containerName], {
                stdio: ["ignore", "pipe", "pipe"],
            });
            proc.stdout.on("data", (data) => onData(data.toString()));
            proc.stderr.on("data", (data) => onData(data.toString()));
            proc.on("close", (code) => resolve(code ?? 0));
            proc.on("error", () => resolve(1));
        });
    }
    /**
     * Generate container name from session key.
     */
    containerNameFromSessionKey(sessionKey) {
        return `claude-${sessionKey.replace(/[^a-zA-Z0-9-]/g, "-")}`;
    }
    /**
     * Extract session key from container name.
     */
    sessionKeyFromContainerName(containerName) {
        if (!containerName.startsWith("claude-")) {
            return null;
        }
        return containerName.slice(7); // Remove "claude-" prefix
    }
}
//# sourceMappingURL=podman-runner.js.map