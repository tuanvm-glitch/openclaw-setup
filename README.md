# OpenClaw Setup — CKU Guide Bot

OpenClaw configuration for running **CKU Guide Bot** — an AI-powered FAQ assistant for AOV.AI apps (CKU, FG, BU, PPU, CD, PO) via Telegram.

## Architecture

```
Telegram Group ─→ OpenClaw Gateway ─→ user-guide agent
                                          │
                      ┌───────────────────┘
                      ▼
              billing-proxy (port 18801)
                      │
              ┌───────┘
              ▼
    Claude API (Anthropic)
         via OAuth token
              │
    auto-refreshed every 4h
    by refresh-claude-proxy.sh
```

## Components

| Component | Description |
|-----------|-------------|
| `agents/user-guide/` | CKU Guide Bot — SOUL, IDENTITY, TOOLS, workspace config |
| `billing-proxy/` | API proxy that translates OpenClaw requests → Anthropic Claude API |
| `scripts/refresh-claude-proxy.sh` | Auto-refreshes Claude OAuth token every 4h |
| `extensions/claude-code/` | OpenClaw plugin for Claude Code integration |
| `skills/` | AOV-specific skills (debugger, planner, reviewer, etc.) |
| `launchd/` | macOS LaunchAgent plists for auto-start services |

## Setup

### 1. Install OpenClaw

```bash
npm i -g openclaw
```

### 2. Clone and configure

```bash
git clone https://github.com/tuanvm-glitch/openclaw-setup.git ~/.openclaw-setup

# Copy config template
cp ~/.openclaw-setup/openclaw.example.json ~/.openclaw/openclaw.json
# Edit with your actual values:
#   - <TELEGRAM_BOT_TOKEN>
#   - <TELEGRAM_GROUP_ID>
#   - <TELEGRAM_USER_ID>
#   - <GATEWAY_TOKEN>
#   - <YOUR_PROJECT> path
#   - <HOME> path
```

### 3. Configure agent credentials

```bash
# Copy example files and fill in real values
cd ~/.openclaw/agents/user-guide/agent/

cp auth-profiles.example.json auth-profiles.json
# Edit: add your Anthropic API key

cp crisp.example.env crisp.env
# Edit: add Crisp plugin credentials

cp github.example.env github.env
# Edit: add GitHub PAT

cp notion-faq.example.env notion-faq.env
# Edit: add Notion integration token & database IDs
```

### 4. Set up billing proxy

```bash
cd ~/.openclaw/billing-proxy/
cp config.example.json config.json
# Edit credentialsPath if needed
npm install  # if needed
```

### 5. Install LaunchAgents (macOS)

```bash
# Copy plists (edit paths inside to match your system)
cp launchd/*.plist ~/Library/LaunchAgents/

# Load services
launchctl load ~/Library/LaunchAgents/ai.openclaw.gateway.plist
launchctl load ~/Library/LaunchAgents/com.openclaw.billing-proxy.plist
launchctl load ~/Library/LaunchAgents/com.openclaw.token-refresh.plist
```

### 6. Verify

```bash
# Check gateway
curl http://127.0.0.1:18789/health

# Check billing proxy
curl http://127.0.0.1:18801/v1/models

# Check token refresh logs
tail -20 ~/.openclaw/logs/refresh.log

# Test bot
openclaw agent --message "ping" --session-id test-$(date +%s) --json
```

## Token Refresh

Claude OAuth tokens expire every ~8 hours. The `refresh-claude-proxy.sh` script runs every 4h via launchd to:

1. Trigger `claude -p` to refresh the OAuth token
2. Delete stale `~/.claude/.credentials.json`
3. Restart billing proxy (re-reads fresh token)

Logs: `~/.openclaw/logs/refresh.log`

## Knowledge Base

The bot reads from `knowledge-base/` in its workspace directory. Sync with:

```bash
node scripts/sync-kb.mjs           # sync all sources
node scripts/sync-kb.mjs --faq     # FAQ from Notion only
node scripts/sync-kb.mjs --devzone # dev_zone from Notion only
node scripts/sync-kb.mjs --guide   # User Guide from GitBook only
```

## Files NOT in this repo (secrets)

These must be created manually from the `.example` templates:

- `openclaw.json` — main config (contains bot token)
- `agents/*/agent/auth-profiles.json` — API keys
- `agents/*/agent/*.env` — integration credentials
- `billing-proxy/config.json` — proxy config
