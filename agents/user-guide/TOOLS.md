# TOOLS.md - API & Scripts Reference

## Crisp Chat History (Read-only)

**Search conversations:**
```bash
curl -s "https://api.crisp.chat/v1/website/$CRISP_WEBSITE_ID/conversations/1?search_query=<keyword>&search_type=text" \
  --user "$CRISP_IDENTIFIER:$CRISP_APP_KEY" \
  -H "X-Crisp-Tier: plugin"
```

**Read messages from a conversation:**
```bash
curl -s "https://api.crisp.chat/v1/website/$CRISP_WEBSITE_ID/conversation/<session_id>/messages" \
  --user "$CRISP_IDENTIFIER:$CRISP_APP_KEY" \
  -H "X-Crisp-Tier: plugin"
```

Credentials are loaded from `agent/crisp.env`. See `agent/crisp.example.env` for format.

**IMPORTANT — session_id format:** API requires the `session_` prefix — use `session_854117d8-...`, do NOT strip the prefix or you'll get `conversation_not_found`.

---

## Sync Scripts

**Sync Knowledge Base (FAQ + Dev_zone + User Guide):**
```bash
node scripts/sync-kb.mjs           # sync all
node scripts/sync-kb.mjs --faq     # FAQ only
node scripts/sync-kb.mjs --devzone # dev_zone only
node scripts/sync-kb.mjs --guide   # User Guide only
```
Script pulls data from Notion (FAQ, dev_zone) and GitBook (User Guide) into `knowledge-base/`.

**ALWAYS ask user before running sync scripts.**
