/**
 * Job completion notification service for OpenClaw webhook integration
 */
export interface JobCompletionEvent {
    jobId: string;
    sessionKey: string;
    status: "completed" | "failed" | "cancelled";
    elapsedSeconds: number;
    outputSize: number;
    exitCode: number | null;
    errorType: string | null;
}
export interface NotificationConfig {
    webhookUrl: string;
    webhookToken: string;
}
/**
 * Send a job completion notification to OpenClaw via webhook
 */
export declare function notifyJobCompletion(config: NotificationConfig, event: JobCompletionEvent): Promise<void>;
//# sourceMappingURL=notification.d.ts.map