# AI Env & Context Firewall (Open VSX, VS Code & GitHub Action)

Protect **Cursor, Windsurf, Claude Code, Cline, and VS Code** workspaces from silent **`.env` secret ingestion** and **poisoned `.cursorrules` / `AGENTS.md` / `CLAUDE.md` prompt injections** (100% local zero-upload scanning).

> **Company Card Friendly (Instant Creem PDF/VAT Receipt, Zero Account Required):**
> - **Free Local Firewall**: Unlimited local scans of `.env*`, `.cursorignore`, `.claudeignore`, `.windsurfignore`, `.cursorrules`, `CLAUDE.md`, `AGENTS.md`, and `mcp.json`, plus **1-Click `.cursorignore` & `.claudeignore` Hardening**!
> - **30-Day Starter Pass ($9 one-time for 30 days)**: [Get $9 Starter Pass via Creem](https://www.creem.io/product/prod_34dKCEf27Tx4xWTisGufUx)
> - **Starter Pro Monthly ($19/mo, cancel anytime)**: [Get Monthly Pro via Creem](https://www.creem.io/product/prod_6NCTbAQpNbz0gJk1asA9P1)
> - **Annual Pro Bundle ($49/yr - Best Value)**: [Get Annual Pro via Creem](https://www.creem.io/product/prod_4jslo9QjLAJehF1jED0zLv)
> - **Instant 1-Field Activation**: Paste your Creem Checkout ID (`ch_...`) via `AI Env Firewall: Activate Pro Key or Creem Checkout ID` (14-day offline grace cache included, or claim online at [/claim](https://ai-slopsquat-osv-license-guard-mcp-gateway.f76560453.workers.dev/claim)). Run `AI Env Firewall: Copy Manager Expense Note` to expense in 60 seconds.

| Capability | Free Local | 30-Day Pass ($9) | Pro Monthly ($19/mo) | Annual Pro ($49/yr) |
| :--- | :---: | :---: | :---: | :---: |
| Real-time `.env*` secret leak & unshielded context audit | Unlimited | Unlimited | Unlimited | Unlimited |
| Free 1-Click `.cursorignore` & `.claudeignore` Hardening | Included | Included | Included | Included |
| Hidden Unicode & exfiltration prompt-injection guard | Included | Included | Included | Included |
| 1-Click Auto-Redact (`${REDACTED_*}`) across AI context | - | Included | Included | Included |
| SARIF 2.1.0 & Markdown PR Security Audit Export | - | Included | Included | Included |

## What It Catches Locally (Zero Secrets Uploaded)

1. **Missing or Bypassed AI Ignore Rules (`.cursorignore`, `.claudeignore`, `.windsurfignore`, `.aiignore`)**:
   - Detects workspaces with `.env*` credentials missing ignore files or missing critical exclusions (`.env`, `.env.*`, `*.pem`, `*.key`, `id_rsa*`).
   - Catches dangerous `!.env` negations that accidentally expose production secrets back to cloud LLM context windows.
2. **Exposed Secrets in AI Context & MCP Configs**:
   - Flags unshielded OpenAI (`sk-`), Anthropic (`sk-ant-`), AWS (`AKIA`/`ASIA`), GitHub (`ghp_`/`github_pat_`), Stripe (`sk_live_`), Slack (`xoxb-`), PEM private keys, and Database URIs with passwords inside `.env*`, `.cursorrules`, `CLAUDE.md`, `AGENTS.md`, and `.mcp.json` (returning SHA-256 masked previews only).
3. **Poisoned Rules & Prompt Injection Detection**:
   - Catches invisible Unicode bidi/zero-width override payloads (`U+202E`, `U+200B`, non-BOM `U+FEFF`), `ignore previous instructions` hijacks, `curl | bash` exfiltration pipes, broad `/` MCP mounts, and unpinned `npx -y` commands.

## Free Companion GitHub PR Firewall Action (`@v1`)

Block `.env` leaks and poisoned `.cursorrules` files directly in Pull Requests with SARIF 2.1.0 Code Scanning integration:

```yaml
name: AI Env & Context Firewall
on: [pull_request]
jobs:
  ai-context-firewall:
    runs-on: ubuntu-latest
    steps:
      - uses: actions/checkout@v4
      - uses: xiaomo945/ai-env-context-firewall@v1
        with:
          target-dir: '.'
          sarif-output: '.ai-env-firewall/report.sarif.json'
          fail-on-critical: 'true'
```

## Related Track B Developer Security Toolkits

- **VibeCheck RLS & Claude Security Audit**: [tryouraitools.com/tools/vibecheck-rls-claude-audit/](https://tryouraitools.com/tools/vibecheck-rls-claude-audit/?utm_source=openvsx&utm_medium=ext&utm_campaign=exp014_env_firewall)
- **Full Indie & Team Toolkit Catalog**: [tryouraitools.com/kit/](https://tryouraitools.com/kit/?utm_source=openvsx&utm_medium=ext&utm_campaign=exp014_env_firewall)

## License

MIT
