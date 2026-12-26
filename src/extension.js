'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vscode = require('vscode');
const {
  CREEM_PRO_ANNUAL_URL,
  CREEM_PRO_MONTHLY_URL,
  CREEM_STARTER_PASS_9_URL,
  HOMEPAGE_URL,
  KEY_CLAIM_URL,
  MANAGER_EXPENSE_NOTE,
  buildMarkdownPrReport,
  buildSarifReport,
  claimKeyFromCheckoutId,
  classifyFirewallFile,
  extractCheckoutId,
  hardenIgnoreFiles,
  isProCacheValid,
  redactSecretsInText,
  scanFileContent,
  scanWorkspace,
  summarizeAudit,
} = require('./firewall');

const PRO_CACHE_SECRET_KEY = 'aiEnvFirewall.proCacheJson';
const REVIEW_COUNT_KEY = 'aiEnvFirewall.cleanAuditCount';
const REVIEW_DISMISSED_KEY = 'aiEnvFirewall.reviewDismissed';
const OPEN_VSX_REVIEW_URL = 'https://open-vsx.org/extension/flyinghippo/ai-env-context-firewall/reviews';

async function getActiveProSession(context) {
  try {
    const raw = await context.secrets.get(PRO_CACHE_SECRET_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return isProCacheValid(parsed) ? parsed : null;
  } catch {
    return null;
  }
}

async function maybePromptForReview(context) {
  try {
    if (context.globalState.get(REVIEW_DISMISSED_KEY)) return;
    const next = (Number(context.globalState.get(REVIEW_COUNT_KEY)) || 0) + 1;
    await context.globalState.update(REVIEW_COUNT_KEY, next);
    if (next !== 4) return;
    const choice = await vscode.window.showInformationMessage(
      'AI Env & Context Firewall has protected 4 workspace audits without popups. Would you leave a quick rating on Open VSX?',
      'Open VSX Review',
      "Don't ask again",
    );
    await context.globalState.update(REVIEW_DISMISSED_KEY, true);
    if (choice === 'Open VSX Review') {
      vscode.env.openExternal(vscode.Uri.parse(OPEN_VSX_REVIEW_URL));
    }
  } catch {
    // ignore UI prompt errors
  }
}

class FirewallItem extends vscode.TreeItem {
  constructor(label, description = '', command = undefined) {
    super(label, vscode.TreeItemCollapsibleState.None);
    this.description = description;
    this.command = command;
  }
}

class FirewallTreeProvider {
  constructor() {
    this._emitter = new vscode.EventEmitter();
    this.onDidChangeTreeData = this._emitter.event;
    this.lastAudit = null;
    this.hasPro = false;
  }

  refresh(audit, hasPro) {
    this.lastAudit = audit;
    this.hasPro = Boolean(hasPro);
    this._emitter.fire();
  }

  getTreeItem(el) {
    return el;
  }

  getChildren(el) {
    if (el) return [];
    const items = [
      new FirewallItem(
        this.hasPro ? 'Tier: PRO ACTIVE (14-Day Offline Grace)' : 'Tier: FREE LOCAL FIREWALL',
        this.hasPro ? 'SARIF + Auto-Redaction Active' : 'Unlock $9 Pass / $19/mo / $49/yr',
        { command: this.hasPro ? 'aiEnvFirewall.activateKey' : 'aiEnvFirewall.openUpgrade', title: 'Manage Plan' },
      ),
      new FirewallItem('Scan Workspace Now (Free)', '.env*, .cursorignore, rules, mcp.json', {
        command: 'aiEnvFirewall.scanWorkspace',
        title: 'Scan Workspace',
      }),
      new FirewallItem('Harden .cursorignore & .claudeignore (Free)', 'Block .env & PEM key ingestion', {
        command: 'aiEnvFirewall.hardenIgnoreFiles',
        title: 'Harden Ignore Files',
      }),
      new FirewallItem('Auto-Redact Exposed Context Secrets (Pro)', 'Replace live tokens with ${REDACTED_*}', {
        command: 'aiEnvFirewall.redactSecrets',
        title: 'Redact Exposed Secrets',
      }),
      new FirewallItem('Export SARIF 2.1.0 & PR Audit (Pro)', 'GitHub Code Scanning + PR summary', {
        command: 'aiEnvFirewall.exportSarifReport',
        title: 'Export SARIF & PR Report',
      }),
      new FirewallItem('Copy Manager Expense Note', 'Company card + instant Creem VAT receipt', {
        command: 'aiEnvFirewall.copyExpenseNote',
        title: 'Copy Manager Expense Note',
      }),
    ];

    if (!this.hasPro) {
      items.splice(
        1,
        0,
        new FirewallItem('Activate Pro Key or Checkout ID', 'Paste ch_... or hmg_live_... (1-field)', {
          command: 'aiEnvFirewall.activateKey',
          title: 'Activate Pro Key',
        }),
      );
    }

    if (this.lastAudit) {
      const m = this.lastAudit.metrics;
      items.push(
        new FirewallItem(
          `Findings: ${m.criticalCount} Critical, ${m.highCount} High, ${m.warnCount} Warn`,
          `${this.lastAudit.scannedFiles.length} firewall file(s)`,
        ),
      );
      for (const f of this.lastAudit.findings.slice(0, 25)) {
        const command = f.fullPath && fs.existsSync(f.fullPath)
          ? {
              command: 'vscode.open',
              title: 'Open Finding',
              arguments: [
                vscode.Uri.file(f.fullPath),
                { selection: new vscode.Range(Math.max(0, (f.line || 1) - 1), 0, Math.max(0, (f.line || 1) - 1), 0) },
              ],
            }
          : undefined;
        items.push(new FirewallItem(`[${f.severity}] ${f.rule}`, `${f.file}:${f.line || 1}`, command));
      }
    }
    return items;
  }
}

async function openUpgradePicker() {
  const pick = await vscode.window.showQuickPick(
    [
      {
        label: '$(pass) 30-Day Starter Pass - $9 one-time (Creem)',
        description: 'Auto-redaction mask + SARIF 2.1.0 + PR team security export for 30 days',
        url: CREEM_STARTER_PASS_9_URL,
      },
      {
        label: '$(credit-card) Starter Pro Monthly - $19/mo (Creem)',
        description: 'Recurring team license with 14-day offline grace cache & VAT/PDF receipt',
        url: CREEM_PRO_MONTHLY_URL,
      },
      {
        label: '$(verified) Annual Pro Bundle - $49/yr (Best Value)',
        description: 'Full year of Pro IDE + PR firewall automation via Creem',
        url: CREEM_PRO_ANNUAL_URL,
      },
      {
        label: '$(key) Claim Key from Creem Checkout ID (ch_...)',
        description: 'Already checked out? Claim or paste your Bearer key',
        url: KEY_CLAIM_URL,
      },
      {
        label: '$(note) Copy Manager Expense Approval Note',
        description: 'Copy 2-sentence manager note + Creem PDF/VAT receipt line',
        copyExpense: true,
      },
      {
        label: '$(globe) Open Security Audit Toolkit',
        description: 'tryouraitools.com/tools/vibecheck-rls-claude-audit/',
        url: HOMEPAGE_URL,
      },
    ],
    { placeHolder: 'AI Env & Context Firewall Pro (1-field key, no account, instant VAT receipt)' },
  );
  if (!pick) return;
  if (pick.copyExpense) {
    await vscode.env.clipboard.writeText(MANAGER_EXPENSE_NOTE);
    vscode.window.showInformationMessage('Copied Manager Expense Note to clipboard.');
    return;
  }
  if (pick.url) {
    await vscode.env.openExternal(vscode.Uri.parse(pick.url));
  }
}

async function activateKeyFlow(context, refreshCallback) {
  const raw = await vscode.window.showInputBox({
    prompt: 'Paste your Creem Checkout ID (ch_...) OR Pro Key (14-day offline grace cached locally)',
    placeHolder: 'ch_1234567890abcdef or hmg_live_...',
    ignoreFocusOut: true,
    password: true,
  });
  if (!raw || !raw.trim()) return false;
  const trimmed = raw.trim();

  if (extractCheckoutId(trimmed)) {
    try {
      const claimed = await claimKeyFromCheckoutId(trimmed);
      await context.secrets.store(PRO_CACHE_SECRET_KEY, JSON.stringify(claimed));
      await refreshCallback();
      vscode.window.showInformationMessage(`AI Env Firewall Pro (${claimed.tier}) activated with 14-day offline grace.`);
      return true;
    } catch (err) {
      vscode.window.showErrorMessage(err && err.message ? err.message : 'Checkout activation failed.');
      return false;
    }
  }

  if (/^(?:hmg_live_|creem_|pro_)[A-Za-z0-9_-]{8,}$/i.test(trimmed)) {
    const payload = { apiKey: trimmed, tier: 'pro', activatedAt: Date.now() };
    await context.secrets.store(PRO_CACHE_SECRET_KEY, JSON.stringify(payload));
    await refreshCallback();
    vscode.window.showInformationMessage('AI Env Firewall Pro key saved locally with 14-day offline grace.');
    return true;
  }

  vscode.window.showErrorMessage('Unrecognized format. Paste a Creem checkout ID (ch_...) or Pro key.');
  return false;
}

function updateDiagnostics(collection, audit) {
  collection.clear();
  if (!audit || !audit.findings) return;
  const grouped = new Map();
  for (const f of audit.findings) {
    if (!f.fullPath || !fs.existsSync(f.fullPath)) continue;
    const lineIdx = Math.max(0, (Number(f.line) || 1) - 1);
    const sev =
      f.severity === 'CRITICAL'
        ? vscode.DiagnosticSeverity.Error
        : f.severity === 'HIGH'
          ? vscode.DiagnosticSeverity.Warning
          : vscode.DiagnosticSeverity.Information;
    const diag = new vscode.Diagnostic(new vscode.Range(lineIdx, 0, lineIdx, 120), `[${f.rule}] ${f.detail}`, sev);
    diag.source = 'AI Env Firewall';
    diag.code = f.rule;
    if (!grouped.has(f.fullPath)) grouped.set(f.fullPath, []);
    grouped.get(f.fullPath).push(diag);
  }
  for (const [filePath, diags] of grouped.entries()) {
    collection.set(vscode.Uri.file(filePath), diags);
  }
}

function activate(context) {
  const diagnostics = vscode.languages.createDiagnosticCollection('ai-env-firewall');
  const treeProvider = new FirewallTreeProvider();
  const statusBar = vscode.window.createStatusBarItem(vscode.StatusBarAlignment.Right, 95);
  statusBar.command = 'aiEnvFirewall.scanWorkspace';
  statusBar.show();

  let criticalAlertShown = false;

  const getPrimaryRoot = () => {
    const folders = vscode.workspace.workspaceFolders;
    return folders && folders.length > 0 ? folders[0].uri.fsPath : '';
  };

  const runRefresh = async ({ interactive = false } = {}) => {
    const root = getPrimaryRoot();
    const proSession = await getActiveProSession(context);
    let audit = root ? scanWorkspace(root) : null;

    if (!audit || audit.scannedFiles.length === 0) {
      const doc = vscode.window.activeTextEditor?.document;
      if (doc && doc.uri?.scheme === 'file') {
        const rel = root ? path.relative(root, doc.uri.fsPath) : path.basename(doc.uri.fsPath);
        if (classifyFirewallFile(rel)) {
          const singleFindings = scanFileContent(rel, doc.getText(), doc.uri.fsPath);
          audit = summarizeAudit([rel], singleFindings);
        }
      }
    }

    if (!audit) {
      statusBar.text = '$(shield) Env Firewall: Ready';
      statusBar.tooltip = 'Open an AI/env workspace or file (.env, .cursorrules, mcp.json) to scan locally';
      treeProvider.refresh(null, Boolean(proSession));
      if (interactive) {
        vscode.window.showInformationMessage('Open a folder or .env / .cursorrules / mcp.json file to run AI Env Firewall.');
      }
      return null;
    }

    updateDiagnostics(diagnostics, audit);
    treeProvider.refresh(audit, Boolean(proSession));

    const { criticalCount, highCount, warnCount } = audit.metrics;
    const total = criticalCount + highCount + warnCount;
    if (criticalCount > 0) {
      statusBar.text = `$(warning) Env Firewall: ${criticalCount} CRITICAL (Fix)`;
      statusBar.tooltip = 'Click to preview remediation, harden .cursorignore, or auto-redact secrets';
    } else if (highCount > 0) {
      statusBar.text = `$(warning) Env Firewall: ${highCount} High (Fix)`;
      statusBar.tooltip = 'Click to harden .cursorignore & .claudeignore or export SARIF';
    } else if (warnCount > 0) {
      statusBar.text = `$(shield) Env Firewall: ${warnCount} Notice (Harden)`;
      statusBar.tooltip = 'Click to create baseline .cursorignore & .claudeignore rules (Free)';
    } else {
      statusBar.text = '$(shield) Env Firewall: Protected';
      statusBar.tooltip = `Scanned ${audit.scannedFiles.length} AI context & env file(s) locally`;
    }

    if (interactive) {
      if (total === 0) {
        vscode.window.showInformationMessage(`AI Env Firewall: Clean (${audit.scannedFiles.length} file(s) checked locally).`);
        await maybePromptForReview(context);
      } else {
        const pick = await vscode.window.showQuickPick(
          [
            {
              label: `$(eye) Preview Security Audit & Remediation Steps (${total} finding${total === 1 ? '' : 's'})`,
              description: 'Zero-upload local markdown preview (secrets masked by SHA-256)',
              action: 'preview',
            },
            {
              label: '$(shield) Harden .cursorignore & .claudeignore (Free 1-Click)',
              description: 'Block .env, *.pem, *.key, id_rsa* from AI context',
              action: 'harden',
            },
            {
              label: '$(wand) Auto-Redact Exposed Context Secrets ($9 Pass / Pro)',
              description: 'Replace live keys in AI rules/MCP files with ${REDACTED_*}',
              action: 'redact',
            },
            {
              label: '$(file-code) Export SARIF 2.1.0 & Team PR Audit ($9 Pass / Pro)',
              description: 'GitHub Code Scanning + PR sign-off markdown',
              action: 'export',
            },
            {
              label: '$(key) Unlock $9 Starter Pass / $19/mo / $49/yr (or Enter ch_... Key)',
              description: 'Instant Creem VAT/PDF receipt, slopsquat-api.tryouraitools.com/claim',
              action: 'upgrade',
            },
            {
              label: '$(note) Copy 60s Manager Expense Note',
              description: 'Company card reimbursement wording + Creem VAT invoice info',
              action: 'expense',
            },
          ],
          {
            placeHolder: `AI Env Firewall: ${criticalCount} CRIT, ${highCount} HIGH, ${warnCount} WARN - Choose action`,
          },
        );
        if (!pick) return audit;
        if (pick.action === 'preview') {
          const doc = await vscode.workspace.openTextDocument({
            language: 'markdown',
            content: buildMarkdownPrReport(audit),
          });
          await vscode.window.showTextDocument(doc, { preview: true });
        } else if (pick.action === 'harden') {
          await vscode.commands.executeCommand('aiEnvFirewall.hardenIgnoreFiles');
        } else if (pick.action === 'redact') {
          await vscode.commands.executeCommand('aiEnvFirewall.redactSecrets');
        } else if (pick.action === 'export') {
          await vscode.commands.executeCommand('aiEnvFirewall.exportSarifReport');
        } else if (pick.action === 'upgrade') {
          await openUpgradePicker();
        } else if (pick.action === 'expense') {
          await vscode.commands.executeCommand('aiEnvFirewall.copyExpenseNote');
        }
        await maybePromptForReview(context);
      }
    }

    return audit;
  };

  context.subscriptions.push(
    diagnostics,
    statusBar,
    vscode.window.registerTreeDataProvider('aiEnvFirewallView', treeProvider),
    vscode.languages.registerCodeActionsProvider(
      { scheme: 'file' },
      {
        provideCodeActions(document, _range, ctx) {
          const fwDiags = (ctx.diagnostics || []).filter((d) => d.source === 'AI Env Firewall');
          if (fwDiags.length === 0) return [];
          const actions = [];
          if (fwDiags.some((d) => String(d.code || '').includes('IGNORE') || String(d.code || '').startsWith('DOTENV_'))) {
            const fixIgnore = new vscode.CodeAction('Harden .cursorignore & .claudeignore (Free)', vscode.CodeActionKind.QuickFix);
            fixIgnore.command = { command: 'aiEnvFirewall.hardenIgnoreFiles', title: 'Harden Ignore Files' };
            actions.push(fixIgnore);
          }
          if (fwDiags.some((d) => String(d.code || '').startsWith('EXPOSED_') || String(d.code || '').startsWith('DOTENV_'))) {
            const redact = new vscode.CodeAction('Auto-Redact Exposed Secret to ${REDACTED} (Pro)', vscode.CodeActionKind.QuickFix);
            redact.command = { command: 'aiEnvFirewall.redactSecrets', title: 'Auto-Redact Secrets' };
            actions.push(redact);
          }
          return actions;
        },
      },
    ),
    vscode.commands.registerCommand('aiEnvFirewall.scanWorkspace', async () => runRefresh({ interactive: true })),
    vscode.commands.registerCommand('aiEnvFirewall.hardenIgnoreFiles', async () => {
      const root = getPrimaryRoot();
      if (!root) return;
      const updated = hardenIgnoreFiles(root);
      await runRefresh({ interactive: false });
      if (updated.length > 0) {
        vscode.window.showInformationMessage(
          `Hardened ${updated.map((u) => `${u.file} (+${u.addedPatterns} rules)`).join(', ')} cleanly.`,
        );
      } else {
        vscode.window.showInformationMessage('.cursorignore and .claudeignore already contain all recommended firewall globs.');
      }
    }),
    vscode.commands.registerCommand('aiEnvFirewall.redactSecrets', async () => {
      const root = getPrimaryRoot();
      if (!root) return;
      const proSession = await getActiveProSession(context);
      if (!proSession) {
        const choice = await vscode.window.showInformationMessage(
          '1-Click Workspace Auto-Redaction requires a $9 Starter Pass (30d), $19/mo Pro, or $49/yr Annual Key (instant Creem PDF/VAT receipt).',
          'Unlock ($9 / $19 / $49)',
          'Activate Key (ch_...)',
          'Copy Expense Note',
        );
        if (choice === 'Unlock ($9 / $19 / $49)') await openUpgradePicker();
        else if (choice === 'Activate Key (ch_...)') await activateKeyFlow(context, () => runRefresh());
        else if (choice === 'Copy Expense Note') {
          await vscode.env.clipboard.writeText(MANAGER_EXPENSE_NOTE);
          vscode.window.showInformationMessage('Copied Manager Expense Note to clipboard.');
        }
        return;
      }

      const audit = scanWorkspace(root);
      const targets = new Set(audit.findings.filter((f) => String(f.rule || '').startsWith('EXPOSED_')).map((f) => f.fullPath));
      let totalRedacted = 0;
      let filesModified = 0;
      for (const filePath of targets) {
        if (!filePath || !fs.existsSync(filePath)) continue;
        const orig = fs.readFileSync(filePath, 'utf8');
        const res = redactSecretsInText(orig);
        if (res.redactedCount > 0) {
          fs.writeFileSync(filePath, res.content, 'utf8');
          totalRedacted += res.redactedCount;
          filesModified += 1;
        }
      }
      await runRefresh({ interactive: false });
      vscode.window.showInformationMessage(
        totalRedacted > 0
          ? `Redacted ${totalRedacted} exposed secret(s) across ${filesModified} file(s).`
          : 'No unshielded exposed secrets required redaction.',
      );
    }),
    vscode.commands.registerCommand('aiEnvFirewall.exportSarifReport', async () => {
      const root = getPrimaryRoot();
      if (!root) return;
      const proSession = await getActiveProSession(context);
      if (!proSession) {
        const choice = await vscode.window.showInformationMessage(
          'Team SARIF 2.1.0 & PR Audit Export requires a $9 Starter Pass (30d), $19/mo Pro, or $49/yr Annual Key.',
          'Unlock ($9 / $19 / $49)',
          'Activate Key (ch_...)',
          'Copy Expense Note',
        );
        if (choice === 'Unlock ($9 / $19 / $49)') await openUpgradePicker();
        else if (choice === 'Activate Key (ch_...)') await activateKeyFlow(context, () => runRefresh());
        else if (choice === 'Copy Expense Note') {
          await vscode.env.clipboard.writeText(MANAGER_EXPENSE_NOTE);
          vscode.window.showInformationMessage('Copied Manager Expense Note to clipboard.');
        }
        return;
      }

      const audit = scanWorkspace(root);
      const outDir = path.join(root, '.ai-env-firewall');
      fs.mkdirSync(outDir, { recursive: true });
      const sarifPath = path.join(outDir, 'report.sarif.json');
      const mdPath = path.join(outDir, 'PR_FIREWALL_REPORT.md');
      fs.writeFileSync(sarifPath, JSON.stringify(buildSarifReport(audit), null, 2), 'utf8');
      fs.writeFileSync(mdPath, buildMarkdownPrReport(audit), 'utf8');
      vscode.window.showInformationMessage('Exported .ai-env-firewall/report.sarif.json & PR_FIREWALL_REPORT.md');
    }),
    vscode.commands.registerCommand('aiEnvFirewall.activateKey', async () => activateKeyFlow(context, () => runRefresh())),
    vscode.commands.registerCommand('aiEnvFirewall.openUpgrade', openUpgradePicker),
    vscode.commands.registerCommand('aiEnvFirewall.copyExpenseNote', async () => {
      await vscode.env.clipboard.writeText(MANAGER_EXPENSE_NOTE);
      vscode.window.showInformationMessage('Copied Manager Expense Note + Creem PDF/VAT receipt wording to clipboard.');
    }),
    vscode.workspace.onDidSaveTextDocument((doc) => {
      if (!doc || !doc.uri || doc.uri.scheme !== 'file') return;
      const root = getPrimaryRoot();
      const rel = root ? path.relative(root, doc.uri.fsPath) : path.basename(doc.uri.fsPath);
      if (classifyFirewallFile(rel)) {
        runRefresh({ interactive: false });
      }
    }),
    vscode.workspace.onDidOpenTextDocument((doc) => {
      if (!doc || !doc.uri || doc.uri.scheme !== 'file') return;
      const root = getPrimaryRoot();
      const rel = root ? path.relative(root, doc.uri.fsPath) : path.basename(doc.uri.fsPath);
      if (classifyFirewallFile(rel)) {
        runRefresh({ interactive: false });
      }
    }),
    vscode.window.onDidChangeActiveTextEditor((editor) => {
      const doc = editor?.document;
      if (!doc || !doc.uri || doc.uri.scheme !== 'file') return;
      const root = getPrimaryRoot();
      const rel = root ? path.relative(root, doc.uri.fsPath) : path.basename(doc.uri.fsPath);
      if (classifyFirewallFile(rel)) {
        runRefresh({ interactive: false });
      }
    }),
  );

  runRefresh({ interactive: false });
}

function deactivate() {}

module.exports = {
  activate,
  deactivate,
};
