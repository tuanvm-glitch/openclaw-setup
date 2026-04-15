#!/bin/bash
# refresh-claude-proxy.sh — Auto-refresh Claude OAuth token + restart billing proxy
# Runs every 6h via launchd to prevent 8h token expiry breaking the bot

set -e

LOG_DIR="$HOME/.openclaw/logs"
mkdir -p "$LOG_DIR"
LOG_FILE="$LOG_DIR/refresh.log"

ts() { date '+%Y-%m-%d %H:%M:%S'; }

{
    echo ""
    echo "=== [$(ts)] Refresh cycle ==="

    # Step 1: Trigger Claude CLI to refresh OAuth token in macOS Keychain
    # Any claude command refreshes the token if expired/expiring
    echo "[$(ts)] Triggering Claude CLI token refresh..."
    if echo "ping" | /Users/vumanhtuan/.nvm/versions/node/v22.22.0/bin/claude -p --model claude-sonnet-4-6 > /dev/null 2>&1; then
        echo "[$(ts)] Claude CLI refresh OK"
    else
        echo "[$(ts)] WARN: Claude CLI ping failed (token may already be valid)"
    fi

    # Step 2: Delete stale credentials file so proxy re-extracts from Keychain on restart
    if [ -f "$HOME/.claude/.credentials.json" ]; then
        rm "$HOME/.claude/.credentials.json"
        echo "[$(ts)] Deleted stale credentials.json"
    fi

    # Step 3: Restart billing proxy (it will re-extract from Keychain on startup)
    if launchctl kickstart -k "gui/$(id -u)/com.openclaw.billing-proxy" 2>&1; then
        echo "[$(ts)] Billing proxy restarted"
    else
        echo "[$(ts)] ERROR: Failed to restart billing proxy"
        exit 1
    fi

    # Step 4: Wait for proxy to be ready, verify token validity
    sleep 3
    if [ -f "$HOME/.claude/.credentials.json" ]; then
        EXPIRES=$(/usr/bin/python3 -c "
import json, datetime
try:
    with open('$HOME/.claude/.credentials.json') as f:
        d = json.load(f)
    exp = d.get('claudeAiOauth', {}).get('expiresAt', 0)
    if exp:
        delta = datetime.datetime.fromtimestamp(exp/1000) - datetime.datetime.now()
        hours = int(delta.total_seconds() / 3600)
        mins = int((delta.total_seconds() % 3600) / 60)
        print(f'{hours}h{mins}m')
except: pass
")
        echo "[$(ts)] Token valid for: $EXPIRES"
    else
        echo "[$(ts)] WARN: credentials.json not regenerated"
    fi

    echo "[$(ts)] Refresh cycle complete"
} >> "$LOG_FILE" 2>&1
