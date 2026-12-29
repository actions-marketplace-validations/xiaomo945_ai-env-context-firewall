# Changelog

## 1.0.7 (2026-12-29)
- Embedded PMM `1200x627` showcase banner (`media/banner.png`) locally inside VSIX above the fold and deduplicated the `$9` 30-Day Solo Pass row in the README pricing table.

## 1.0.6 (2026-12-29)
- Wired live `402/429` JSON parsing in Webview (`error.data.auto_fix_preview`, `checkout_note`, `activate_hint`, `resetAt`) so quota exhaustion shows concise diagnostic details, Creem MoR EU VAT / Beleg note, and 1-field `ch_...` activation.
- Backfilled missing `1.0.5` changelog header below.

## 1.0.5 (2026-12-29)
- Unified above-the-fold pricing and quota copy to `2 free calls/day per IP`, `$9` 30d Solo Pass (`prod_34dKCEf27Tx4xWTisGufUx`, zero auto-renew), and `$49` 90d Team Pass (`prod_1CENIyBiLdpYRZkObnGTce`, up to 5 devs, 15,000 calls, zero auto-renew); removed stale `$19/mo` and `$49/yr` offers.

## 1.0.4 (2026-12-26)
- Upgraded StatusBar click into an interactive AI Env & Context Firewall Auto-Fix Webview Panel (`createWebviewPanel`) featuring CSS `blur(4px)` redaction & `.cursorignore` diff preview, live `slopsquat-api.tryouraitools.com` gateway check, `$9` 30d Solo / `$49` 90d Team Pass (`prod_1CENIyBiLdpYRZkObnGTce`), and inline `ch_...` activation; tightened description under 180 chars.

## 1.0.3 (2026-12-26)
- Added lazy `onLanguage` (`dotenv`, `properties`, `json`, `jsonc`, `markdown`) + active/opened file auto-scan fallback for standalone `.env`/`.cursorrules`/`mcp.json` opens.
- Upgraded Status Bar click action to open a 1-click Remediation & Redaction QuickPick (`Harden .cursorignore`, `Preview Redaction`, `$9 Pass`, `Copy Manager Expense Note`) whenever findings exist.

## 1.0.2 (2026-12-26)
- Migrated Creem checkout key-claim endpoint from `*.workers.dev` to branded custom domain `https://slopsquat-api.tryouraitools.com/claim` (`workers_dev` preserved upstream for full backward compatibility).

## 1.0.1 (2026-12-26)
- Added silent workspace auto-activation on `package.json`, `requirements.txt`, and `pyproject.toml` with zero-popup status bar baseline firewall alerts (`AI_IGNORE_NO_BASELINE`).
- Moved Free vs `$9` / `$19/mo` / `$49/yr` comparison table, Creem VAT/PDF expense note CTA, and UTM tracking directly above the fold in README.

## 1.0.0 (2026-12-26)
- Initial Open VSX, VS Code, and GitHub Action (`@v1`) release.
- 100% local zero-upload firewall scanner for `.env*` secrets, missing `.cursorignore` / `.claudeignore` / `.windsurfignore` patterns, poisoned `.cursorrules` / `CLAUDE.md` / `AGENTS.md` prompt injections (hidden Unicode & exfiltration directives), and insecure MCP server configs.
- Added free 1-click `.cursorignore` + `.claudeignore` hardening generator.
- Added Pro auto-redaction mask, SARIF 2.1.0 & Markdown PR blocker report export, 1-step Creem Checkout ID activation with 14-day offline grace cache, and Manager Expense Note copy command.
