export const publicPagesCopy = {
  en: {
    navigation: 'Main navigation',
    language: 'Language',
    home: 'Home',
    features: {
      eyebrow: 'ARGUS CAPABILITIES',
      title: 'Every Argus protection & dashboard tool, explained clearly.',
      intro: 'Explore all 10 Argus security modules and dashboard controls. Select any feature to preview it, or open its dedicated guide to learn how it works in Discord and how to enable it.',
      label: 'All Argus features',
      readFullGuide: 'Full guide & how to enable',
      backToFeatures: 'All features',
      openDashboard: 'Open dashboard',
      whatIsItTitle: 'What is this feature?',
      howInDiscordTitle: 'How does it work in Discord?',
      howToEnableTitle: 'How to enable & where from',
      dashboardLocationLabel: 'Dashboard path',
      discordCommandsLabel: 'Discord commands',
      sections: [
        {
          slug: 'anti-nuke',
          icon: 'shield',
          title: 'Anti-Nuke & Quarantine Containment',
          tag: 'Server-owner controlled',
          description: 'Monitors Discord audit-log events for rapid channel/role deletions or creations, mass member removals, and webhook creation, then isolates compromised accounts.',
          points: [
            'Configurable per-action limits and time windows, with owner and trusted-user exemptions.',
            'Enforce mode removes manageable roles, applies Quarantine/Timeout, and sends an interactive alert card showing stripped roles.',
            'Monitor mode records and alerts without containment; repeat breaches can escalate to a ban.'
          ],
          detail: {
            whatIsIt: 'Anti-Nuke protects your server from rogue administrators, compromised staff accounts, or malicious bots trying to wipe channels, roles, or members in seconds. You can configure separate thresholds for channel deletion/creation, role deletion/creation, member kicks/bans, and webhook creation.',
            howInDiscord: [
              'Argus continuously watches Discord’s Audit Log in real time.',
              'If an actor exceeds a configured limit within the time window (and is not on the Anti-Nuke whitelist), Argus triggers containment.',
              'In Enforce mode, Argus strips manageable roles, applies a Quarantine role or Discord timeout, and posts a detailed incident card in your security alerts channel listing every removed role.'
            ],
            howToEnable: [
              'Open your server in the Argus Web Dashboard and go to Settings → Anti-Nuke Controls.',
              'Toggle Anti-Nuke Protection ON, choose Enforce (contain) or Monitor (alert only), and set your Quarantine role & timeout duration.',
              'Add trusted admins to the whitelist in Permissions or Settings so legitimate staff actions are never blocked.'
            ],
            dashboardPath: 'Dashboard → Settings → Anti-Nuke Controls',
            commands: ['/setup', '/settings']
          }
        },
        {
          slug: 'raid-lockdown',
          icon: 'pulse',
          title: 'Raid Defense & Multi-Level Lockdown',
          tag: 'Soft · Medium · Hard',
          description: 'Detects sudden join spikes in short time windows and lets staff trigger Soft, Medium, or Hard emergency lockdown with one click.',
          points: [
            'Default detection: 5 joins in 30s (watch) and 10 joins in 15s with ≥50% suspicious accounts (raid alert).',
            'Soft Lockdown locks public channels/threads and blocks invites & links; Hard Lockdown also pauses new joins and webhook permissions.',
            'Reversible: ending lockdown restores saved channel permissions and server state.'
          ],
          detail: {
            whatIsIt: 'Raid Defense monitors member join velocity to spot coordinated bot attacks early, paired with a 3-tier Emergency Lockdown system (Soft, Medium, Hard) so moderators can respond proportionally without breaking the whole server.',
            howInDiscord: [
              'When join velocity crosses your watch or raid threshold, Argus alerts staff in the security channel with join metrics and suspicious account ratios.',
              'When Lockdown is started, Argus snapshots current channel overwrites, restricts @everyone send/invite permissions according to the chosen level, and pauses active invites.',
              'When Lockdown is lifted, Argus restores the saved channel permissions cleanly.'
            ],
            howToEnable: [
              'Configure join thresholds in Dashboard → Settings → Raid Protection.',
              'Start or lift Emergency Lockdown anytime from Dashboard → Overview → Emergency Lockdown or directly inside Discord.'
            ],
            dashboardPath: 'Dashboard → Overview (Lockdown) & Settings → Raid Protection',
            commands: ['/lockdown start', '/lockdown end']
          }
        },
        {
          slug: 'member-tracking',
          icon: 'user',
          title: 'Risk Scoring & Silent Member Tracking',
          tag: 'Real-time join analysis',
          description: 'Evaluates new accounts at join using account age, missing avatar, username entropy, and rejoin flags, placing risky accounts under quiet observation.',
          points: [
            'Calculates a transparent risk score and reason codes without auto-banning.',
            'High-risk accounts enter a configurable observation window (48 hours default).',
            'Staff can extend, reduce, jail/timeout, trust, or ban tracked members directly from the dashboard.'
          ],
          detail: {
            whatIsIt: 'Silent Member Tracking gives moderators early visibility into suspicious new accounts without disturbing normal members. Each join is scored using non-intrusive account signals and tracked temporarily.',
            howInDiscord: [
              'On member join, Argus computes a risk score from account age, default avatar, username randomness, and Discord’s rejoin flag.',
              'If the score crosses your configured tier, Argus logs the member in your silent-tracking channel and begins a timed observation window.',
              'Moderators can review the member’s Discord avatar, username, and risk reasons in the dashboard and take action if needed.'
            ],
            howToEnable: [
              'Go to Dashboard → Settings → Member Tracking to set risk score tiers and tracking duration (hours).',
              'Use the Automatic Setup (/setup) or select a tracking channel in Settings.',
              'Monitor active cases in Dashboard → Tracking.'
            ],
            dashboardPath: 'Dashboard → Tracking & Settings → Member Tracking',
            commands: ['/setup', '/tracking']
          }
        },
        {
          slug: 'link-security',
          icon: 'link',
          title: 'Proactive Link Guard & Unshortener',
          tag: 'Whitelist · Blacklist · Typosquatting',
          description: 'Scans up to 10 links per message, expands shortened URLs (bit.ly, tinyurl), detects lookalike phishing domains, and enforces per-channel rules.',
          points: [
            'Redirect Unshortener resolves hidden destinations behind URL shorteners with domain caching.',
            'Typosquatting detector catches fake domains impersonating official brands (e.g. discrod, dlscord).',
            'Supports All-Links Block mode, domain/URL/invite-ID whitelists, blacklists, and per-channel link filters.'
          ],
          detail: {
            whatIsIt: 'Link Security is a multi-layered URL defense system. Beyond blocking known malware and phishing links, it unshortens masked redirects, detects typosquatted domains, and lets you enforce strict whitelist/blacklist policies—even restricting Discord invite links to specific server IDs or specific YouTube/GitHub channels.',
            howInDiscord: [
              'Whenever a message is sent or edited with HTTP/HTTPS links, Argus extracts up to 10 URLs and checks them against your server’s Whitelist, Blacklist, and All-Links policy.',
              'Shortened links are resolved via HEAD/Location inspection to reveal their true destination before deciding.',
              'If a link violates policy or matches a typosquatting/malicious pattern, Argus deletes the message and logs an alert in your security channel.'
            ],
            howToEnable: [
              'Open Dashboard → Link Security to toggle All-Links Block, add allowed/blocked domains or Discord server IDs, and configure per-channel exceptions.',
              'Use the built-in Live Link Tester on the Link Security page to preview how any URL will be handled before saving.'
            ],
            dashboardPath: 'Dashboard → Link Security',
            commands: ['/setup', '/links']
          }
        },
        {
          slug: 'word-guard',
          icon: 'word',
          title: 'Smart AI Word Guard & Profanity Filter',
          tag: 'Multi-language · AI-assisted',
          description: 'Detects banned words and slurs across Arabic, English, French, and more with near-zero false positives, AI context checks, and instant timeout.',
          points: [
            'Includes a one-click 30-word starter preset (masked by default for safety) plus custom words.',
            'Normalizes leetspeak, symbols, and Arabic diacritics/tatweel to catch evasion.',
            'Triggers a 2-hour timeout and sends a Security Alert card with Kick / Keep / Release / Extend buttons.'
          ],
          detail: {
            whatIsIt: 'Smart Word Guard protects your chat from abusive language, slurs, or custom forbidden terms in any language. It combines smart text normalization with optional Gemini AI context verification so normal conversations aren’t falsely flagged.',
            howInDiscord: [
              'Messages are checked in memory (never stored) against your custom word list using smart normalization.',
              'When a violation is confirmed, Argus deletes the message and applies a 2-hour timeout to the member.',
              'Argus posts an interactive card in #security-alerts where staff can click Kick, Keep Timeout, Release Timeout, or Extend Timeout.'
            ],
            howToEnable: [
              'Go to Dashboard → Link Security / Word Guard (or Settings → Word Guard).',
              'Enable Word Guard, add your custom words or click to load the 30-word starter list, and save.'
            ],
            dashboardPath: 'Dashboard → Link Security (Word Guard) & Settings',
            commands: ['/setup']
          }
        },
        {
          slug: 'bot-screening',
          icon: 'bot',
          title: 'Unauthorized Bot Quarantine & Review',
          tag: 'Zero-trust bot entry',
          description: 'Automatically isolates newly invited bots, strips dangerous permissions, and sends an interactive review card to staff.',
          points: [
            'Supports All-bots, Untrusted-only, or Off screening modes.',
            'Quarantines the bot immediately and snapshots its original permissions.',
            'Owners or authorized admins can Trust (restore & whitelist) or Kick directly from the alert card.'
          ],
          detail: {
            whatIsIt: 'Malicious or unverified bots are one of the fastest ways a server gets nuked. Bot Screening intercepts every new bot addition and holds it safely in quarantine until the server owner or an authorized admin approves it.',
            howInDiscord: [
              'As soon as a new bot joins the server, Argus checks whether it is trusted.',
              'If not trusted, Argus quarantines the bot and posts a review card in #appeals-review / #security-alerts showing the bot account, who invited it, and its effective permissions.',
              'Authorized staff can click Trust to restore permissions and whitelist it, or Kick to remove it.'
            ],
            howToEnable: [
              'Open Dashboard → Settings → Anti-Nuke Controls.',
              'Set Bot Screening to Untrusted only or All bots, and make sure a Quarantine role is configured.'
            ],
            dashboardPath: 'Dashboard → Settings → Anti-Nuke Controls',
            commands: ['/setup']
          }
        },
        {
          slug: 'verification-appeals',
          icon: 'verify',
          title: 'Button Verification & Member Appeals',
          tag: 'Low-friction onboarding',
          description: 'Verifies newcomers with a clean Discord button panel and gives jailed/restricted members a structured appeals workflow.',
          points: [
            'Assigns verified roles on button click and optionally strips unverified roles.',
            'Dedicated #appeals-review channel lets staff approve or reject member appeals.',
            'Preserves protected staff/booster roles automatically.'
          ],
          detail: {
            whatIsIt: 'Button Verification stops automated self-bots from flooding your channels while keeping onboarding effortless for real humans. Paired with Appeals Review, members who were flagged or timed out can submit a review request for staff.',
            howInDiscord: [
              'Argus posts an interactive Verify button panel in your chosen verification channel.',
              'Clicking Verify grants the configured member role and optionally removes unverified/quarantine roles.',
              'Appeals submitted by restricted members arrive in #appeals-review with quick decision buttons for moderators.'
            ],
            howToEnable: [
              'Run /setup in Discord or click Automatic Setup in Dashboard → Settings to create and link verification & appeals channels.',
              'Customize Verification & Appeals options in Dashboard → Settings.'
            ],
            dashboardPath: 'Dashboard → Settings → Verification & Appeals',
            commands: ['/setup']
          }
        },
        {
          slug: 'backups',
          icon: 'backup',
          title: 'Server Backups v2, Diff & Partial Restore',
          tag: 'Structure only · Safe restore',
          description: 'Creates structural snapshots of roles, categories, channels, and permissions with live Diff previews and partial restore.',
          points: [
            'Backup Diff shows exact counts of resources to add, modify, or remove before restoring.',
            'Supports partial restore (e.g. roles or specific channels) without rebuilding the whole server.',
            'Protected by one-time owner confirmation codes; never stores chat messages.'
          ],
          detail: {
            whatIsIt: 'Argus Backups v2 protects your server blueprint—roles, categories, channels, and permission overwrites—without ever storing member messages. Before restoring anything, Argus runs a live Diff comparison so there are no surprises.',
            howInDiscord: [
              'Snapshots can be created manually anytime or automatically on a schedule (daily, weekly, monthly, yearly).',
              'Before restoration, Argus compares the snapshot against the live server and lists every role/channel to be added or updated.',
              'The server owner enters a 6-character one-time verification code to authorize restoration, and Administrator grants are stripped safely by default.'
            ],
            howToEnable: [
              'Open Dashboard → Backups to create, rename, preview Diff, or restore snapshots.',
              'Admins can create snapshots; only the server owner can preview, rename, delete, or restore them.'
            ],
            dashboardPath: 'Dashboard → Backups',
            commands: ['/backup create', '/backup list']
          }
        },
        {
          slug: 'security-logs-analytics',
          icon: 'analytics',
          title: 'Interactive Logs, 7-Day Analytics & Audit Feed',
          tag: 'Live insights & SVG cards',
          description: 'Tracks every security event with 7-day trend charts, severity breakdowns, localized audit logs, and an interactive Discord summary card.',
          points: [
            'Dashboard Overview & Analytics show 7-day event trends and Info/Warning/Critical breakdowns.',
            'Filterable Security Events feed by severity, event type, and up to 90-day date range.',
            'Interactive #argus-logs status card in Discord updates with Today / Week / Month stats.'
          ],
          detail: {
            whatIsIt: 'Visibility is half of security. Argus combines a live web analytics dashboard with clean, interactive Discord log cards in #argus-logs so you always know what happened, when, and why.',
            howInDiscord: [
              'Every security action (link blocked, word guard timeout, Anti-Nuke containment, lockdown) is posted cleanly to #argus-logs or #security-alerts in your server’s configured language.',
              'A single interactive summary card in #argus-logs lets staff switch between Today, Weekly, and Monthly statistics.',
              'All events are also searchable and filterable in the Web Dashboard.'
            ],
            howToEnable: [
              'Set your Security Log Channel and Bot Reply Language in Dashboard → Settings → General Settings.',
              'View charts in Dashboard → Overview / Analytics and full logs in Dashboard → Security Events.'
            ],
            dashboardPath: 'Dashboard → Overview, Analytics & Security Events',
            commands: ['/setup', '/settings']
          }
        },
        {
          slug: 'dashboard-permissions',
          icon: 'permissions',
          title: 'Dashboard Access Control & One-Click Setup',
          tag: 'Role/Member grants · Auto-setup',
          description: 'Delegate specific dashboard pages per Discord role or member, and run full server setup (/setup) directly from the web.',
          points: [
            'Grant Viewer, Moderator, or Full Access presets—or toggle individual page permissions.',
            'Smart debounced member & role search by username, display name, or ID.',
            'Run Automatic Setup from Settings to provision Argus channels and roles without typing commands.'
          ],
          detail: {
            whatIsIt: 'Not every staff member needs full server control. Argus Permissions lets the server owner grant fine-grained dashboard access to specific roles or individuals—while One-Click Setup lets you initialize the entire Argus workspace right from the browser.',
            howInDiscord: [
              'Access grants follow Discord roles or user IDs automatically when staff sign in to the Argus Web Dashboard.',
              'Triggering Automatic Setup from the dashboard runs the /setup workflow in the background to create #argus-logs, #security-alerts, #silent-tracking, #appeals-review, and the Quarantine role in Discord.'
            ],
            howToEnable: [
              'Open Dashboard → Permissions (server owner) to assign Viewer, Moderator, or custom page grants.',
              'Open Dashboard → Settings → Automatic Server Setup to run /setup with one click.'
            ],
            dashboardPath: 'Dashboard → Permissions & Settings (Automatic Setup)',
            commands: ['/setup']
          }
        }
      ],
      noteTitle: 'Capabilities depend on setup',
      note: 'Protection modules may be disabled or require configuration. Automatic actions also depend on Argus having the required Discord permissions and a suitable role position. Review the server settings and test changes before relying on them.'
    },
    setup: {
      eyebrow: 'GETTING STARTED',
      title: 'From invite to a ready server, step by step.',
      intro: 'Add Argus, let a server administrator provision its private security workspace, then verify permissions before enabling the protections you need.',
      stepsLabel: 'Choose a setup step',
      selectedStepLabel: 'STEP',
      copyCommand: 'Copy command',
      copied: 'Copied',
      copySuccess: 'Command copied. Paste it into a Discord server channel.',
      copyError: 'Could not copy automatically. Select the command and copy it manually.',
      openImage: 'View image',
      steps: [
        {
          icon: 'invite',
          title: 'Invite Argus to your server',
          description: 'Use the official Discord authorization link and choose the server where you have permission to add apps.',
          detail: 'Only invite the bot to servers you administer. Discord may ask you to review the requested access before confirming.'
        },
        {
          icon: 'permissions',
          title: 'Check permissions and role order',
          description: 'Place the Argus bot role above the member and staff roles it needs to manage.',
          detail: 'Core permissions include View Audit Log, Manage Roles, Manage Channels, Moderate Members, Send Messages, and Embed Links. Kick/Ban and Manage Server are needed for the corresponding containment and lockdown actions. Grant only what you plan to use. The screenshot shows the roles created by setup; move the Argus bot role above roles it must manage.',
          images: [
            {
              src: '/setup-guide/setup-roles.png',
              alt: 'Discord server role list showing Quarantined, Verified, Unverified, Member, and Argus Admin.',
              caption: 'Roles prepared by Argus setup'
            }
          ]
        },
        {
          icon: 'configure',
          title: 'Run /argus-setup',
          description: 'A server administrator runs this slash command once from the Discord server.',
          detail: 'Choose the Argus command in Discord’s slash-command menu and run it. Setup creates or links the private operations channels, prepares status roles and a separate verification area, and saves channel links in server settings. It also creates an Argus Admin role with Administrator permission, but does not assign it to anyone automatically. Review that role and Quarantined after setup.',
          command: '/argus-setup',
          images: [
            {
              src: '/setup-guide/setup-command.png',
              alt: 'Discord slash-command picker showing the /argus-setup command.',
              caption: 'Select /argus-setup from the Discord command menu'
            },
            {
              src: '/setup-guide/argus-channels.png',
              alt: 'Discord Argus System category showing its argus-logs, security-alerts, silent-tracking, and appeals-review channels.',
              caption: 'The private Argus operations channels'
            }
          ]
        },
        {
          icon: 'verify',
          title: 'Publish the verification panel if wanted',
          description: 'Setup prepares the verification channel and roles, but publishing the member-facing button is a separate step.',
          detail: 'Setup creates a separate SECURITY & VERIFICATION category with a #verify channel. Run /argus-verification panel to publish or update the bilingual button panel there. Button verification confirms a Discord interaction only; it does not establish a real-world identity.',
          command: '/argus-verification panel',
          images: [
            {
              src: '/setup-guide/verification-channel.png',
              alt: 'Discord channel list showing the SECURITY & VERIFICATION category and its verify channel.',
              caption: 'The separate verification channel'
            }
          ]
        },
        {
          icon: 'health',
          title: 'Review readiness and test carefully',
          description: 'Run /argus health to review configuration, permissions, and AutoMod rules.',
          detail: 'Review the health report for missing permissions and configuration issues. Start with monitoring and alerts; enable stronger actions intentionally. Raid detection alerts staff but does not automatically lock the server.',
          command: '/argus health'
        }
      ],
      needsTitle: 'Before you begin',
      needs: [
        'You need Administrator permission to run /argus-setup.',
        'Argus must be online and its slash commands must be available in the server.',
        'Database-backed features need the bot service and its database connection to be healthy.',
        'If setup reports permission or hierarchy errors, fix those in Discord and run /argus-setup again; it can find and repair existing Argus resources.'
      ],
      warningTitle: 'Give the bot only the access you need',
      warning: 'Some protections cannot work without their Discord permissions. Do not place the Argus role below roles it must manage. Setup creates a private operations area; review its visibility and channel permissions after provisioning.',
      commandsButton: 'Explore all bot commands'
    },
    commandsPage: {
      eyebrow: 'COMMAND REFERENCE',
      title: 'Every Argus command, explained with its purpose.',
      intro: 'A complete guide to all slash commands and context actions in Argus—highlighting the essential commands first, with copy-ready syntax and why each command matters.',
      backToSetup: 'Setup guide',
      searchPlaceholder: 'Search commands (e.g. lockdown, backup, antinuke)…',
      featuredTitle: 'Essential Commands',
      allTitle: 'All Bot Commands',
      whyLabel: 'Why use it?',
      permissionLabel: 'Required access',
      emptySearch: 'No commands match your search.',
      categories: [
        { id: 'all', label: 'All Commands' },
        { id: 'setup', label: 'Setup & Audit' },
        { id: 'protection', label: 'Protection & Lockdown' },
        { id: 'moderation', label: 'Moderation & Appeals' },
        { id: 'backup', label: 'Backups v2' }
      ],
      items: [
        {
          cmd: '/argus-setup',
          category: 'setup',
          featured: true,
          permission: 'Administrator',
          summary: 'Creates Argus security channels, Quarantine/Admin roles, and links server settings automatically.',
          why: 'Run this once right after inviting Argus so #argus-logs, #security-alerts, #silent-tracking, #appeals-review, and #verify are ready without manual setup.'
        },
        {
          cmd: '/argus health',
          category: 'setup',
          featured: true,
          permission: 'Administrator',
          summary: 'Audits bot permissions, role hierarchy, database connectivity, and AutoMod rules.',
          why: 'Verifies that Argus actually has the permissions and role position needed to contain raids or rogue bots before an incident happens.'
        },
        {
          cmd: '/lockdown on [level] [reason]',
          category: 'protection',
          featured: true,
          permission: 'Manage Channels / Admin',
          summary: 'Activates emergency lockdown in Soft, Medium, or Hard mode and journals channel overwrites.',
          why: 'Stops active raids or spam waves in seconds while keeping a clean snapshot so /lockdown off can restore every channel safely.'
        },
        {
          cmd: '/backup create',
          category: 'backup',
          featured: true,
          permission: 'Administrator',
          summary: 'Creates a sanitized structural snapshot of roles, categories, channels, and permissions.',
          why: 'Gives you an instant recovery point before making big server changes or in case a compromised staff account deletes channels.'
        },
        {
          cmd: '/argus audit',
          category: 'setup',
          permission: 'Administrator',
          summary: 'Scans server permissions, role hierarchy, log channel, and protections with a 0–100% readiness score.',
          why: 'Quickly spots security gaps (like missing log channels or misordered roles) with an actionable score.'
        },
        {
          cmd: '/argus inspect <target>',
          category: 'setup',
          permission: 'Moderator / Admin',
          summary: 'Inspects a member or server security posture in detail.',
          why: 'Useful when investigating a suspicious account or reviewing risk signals before deciding on a restriction.'
        },
        {
          cmd: '/ping',
          category: 'setup',
          permission: 'Everyone',
          summary: 'Displays WebSocket latency, memory metrics, and process uptime.',
          why: 'Confirms the bot is responsive and checks connection latency to Discord.'
        },
        {
          cmd: '/antinuke status',
          category: 'protection',
          permission: 'Administrator',
          summary: 'Shows current Anti-Nuke configuration, thresholds, and bot health status.',
          why: 'Lets staff verify whether Anti-Nuke is in Enforce or Monitor mode and check active rate limits.'
        },
        {
          cmd: '/antinuke set <setting> <value>',
          category: 'protection',
          permission: 'Server Owner',
          summary: 'Configures Anti-Nuke mode, quarantine role, bot screening, and escalation settings.',
          why: 'Lets the server owner tune how aggressively Argus isolates rogue admins or newly added bots.'
        },
        {
          cmd: '/antinuke threshold <category> <limit> <window_seconds>',
          category: 'protection',
          permission: 'Server Owner',
          summary: 'Sets sliding-window rate limits for channel/role deletions, creations, kicks, or webhooks.',
          why: 'Prevents false triggers on busy servers while catching rapid destructive bursts.'
        },
        {
          cmd: '/antinuke whitelist add|remove|list',
          category: 'protection',
          permission: 'Server Owner',
          summary: 'Manages trusted users, bots, and roles exempt from Anti-Nuke triggers.',
          why: 'Ensures trusted head admins or utility bots aren’t accidentally quarantined during legitimate maintenance.'
        },
        {
          cmd: '/lockdown off',
          category: 'protection',
          permission: 'Manage Channels / Admin',
          summary: 'Lifts emergency lockdown and restores saved channel overwrites and invites.',
          why: 'Cleanly reopens the server once a raid has passed without manually fixing dozens of channels.'
        },
        {
          cmd: '/lockdown status | set | clear-conflicts | resolve-invite',
          category: 'protection',
          permission: 'Admin / Server Owner',
          summary: 'Inspects lockdown journal health, tunes raid thresholds, or resolves invite/channel conflicts.',
          why: 'Gives owners full transparency and recovery tools if a channel was edited mid-lockdown.'
        },
        {
          cmd: '/argus-verification panel',
          category: 'protection',
          permission: 'Administrator',
          summary: 'Publishes or refreshes the bilingual button verification panel in #verify.',
          why: 'Blocks automated self-bots from entering main chats while letting real members verify in one click.'
        },
        {
          cmd: '/argus-verification strip-unverified-roles <enabled>',
          category: 'protection',
          permission: 'Administrator',
          summary: 'Controls whether flagged members lose manageable roles until they complete verification.',
          why: 'Adds strict containment for high-risk joins without touching protected staff roles.'
        },
        {
          cmd: '/argus trust | untrust | trusted',
          category: 'moderation',
          permission: 'Moderator / Admin',
          summary: 'Grants or revokes staff trust so a member bypasses silent-tracking risk scoring.',
          why: 'Prevents legitimate alt accounts or known community members from being repeatedly flagged.'
        },
        {
          cmd: '/argus jail <member> <duration> <reason>',
          category: 'moderation',
          permission: 'Moderate Members',
          summary: 'Times out a member (up to 28 days), sends a DM reason, and optionally announces it.',
          why: 'Provides a structured, logged timeout workflow with clear communication to the member.'
        },
        {
          cmd: '/argus unjail <member> [reason]',
          category: 'moderation',
          permission: 'Moderate Members',
          summary: 'Removes a member’s active timeout early and logs the release.',
          why: 'Used when an appeal is approved or a restriction is lifted ahead of schedule.'
        },
        {
          cmd: '/argus history <member>',
          category: 'moderation',
          permission: 'Moderator',
          summary: 'Shows recent Argus security events and moderation cases for a member.',
          why: 'Helps moderators see prior warnings or tracking history before making a final decision.'
        },
        {
          cmd: '/argus automod-audit | sync-automod',
          category: 'moderation',
          permission: 'Administrator',
          summary: 'Reviews or syncs Argus-managed Discord AutoMod rules.',
          why: 'Keeps Discord’s native AutoMod rules aligned with Argus protection without manual rule building.'
        },
        {
          cmd: '/appeal <reason> & /argus set-review-channel',
          category: 'moderation',
          permission: 'Everyone / Admin',
          summary: 'Allows restricted members to submit an appeal to #appeals-review for staff review.',
          why: 'Gives falsely flagged or timed-out members a fair, organized way to request review.'
        },
        {
          cmd: 'Argus Scan (Context Menu)',
          category: 'moderation',
          permission: 'Moderator',
          summary: 'Right-click any message or user → Apps → Argus Scan for an instant risk & link check.',
          why: 'Lets moderators inspect suspicious messages or users directly in chat without typing a command.'
        },
        {
          cmd: '/backup list',
          category: 'backup',
          permission: 'Administrator',
          summary: 'Lists stored structural snapshots for the server with timestamps and counts.',
          why: 'Helps you pick the right snapshot ID before previewing or restoring.'
        },
        {
          cmd: '/backup diff <snapshot_id>',
          category: 'backup',
          permission: 'Server Owner',
          summary: 'Runs a dry-run comparison between the live server and a saved snapshot.',
          why: 'Shows exact additions, edits, and deletions—plus a 6-character confirmation code—before anything is changed.'
        },
        {
          cmd: '/backup restore <snapshot_id> <confirm_code> <nonce>',
          category: 'backup',
          permission: 'Server Owner',
          summary: 'Restores server roles, categories, channels, and permissions from a snapshot.',
          why: 'Recovers your server layout after accidental deletions or an attack, while safely stripping Administrator grants by default.'
        },
        {
          cmd: '/backup resume | delete',
          category: 'backup',
          permission: 'Server Owner',
          summary: 'Resumes an interrupted restoration or permanently deletes an old snapshot.',
          why: 'Ensures large server restores can finish safely and keeps your backup archive tidy.'
        }
      ]
    },
    privacy: {
      eyebrow: 'DATA HANDLING',
      title: 'Security scanning without a message archive.',
      intro: 'Argus inspects message text in memory only to find HTTP/HTTPS links. It does not store the message body in its database. Some limited security metadata is retained so the bot can review incidents and suspicious joins.',
      promise: 'Message content is not written to Argus database records.',
      cards: [
        {
          icon: 'scan',
          title: 'What happens to message text',
          description: 'New messages and edits in servers are checked in-process when they contain a URL. The scanner extracts up to 10 links and discards the body after evaluation; there is no conversation-history feature.',
          points: [
            'URL credentials, query strings, and fragments are stripped before reputation lookup.',
            'A confirmed malicious-link event records the domain, detection source, category, action result, and relevant Discord event IDs—not the message body or full URL.',
            'A deletion attempt can fail if Discord permissions or message conditions prevent it; the audit event records the outcome.'
          ]
        },
        {
          icon: 'external',
          title: 'Optional external link reputation',
          description: 'Local checks run first. If Google Safe Browsing credentials are configured, the normalized URL (without credentials, query string, or fragment) may be sent to Google for a reputation check.',
          points: [
            'Discord CDN links are skipped by the external reputation lookup.',
            'Without provider credentials, the scanner operates with local sources; coverage is reduced.',
            'External providers process submitted URLs under their own terms and privacy practices.'
          ]
        },
        {
          icon: 'member',
          title: 'Member-risk records',
          description: 'When a join is flagged, the bot may store the server and user IDs, a risk score, signal reasons, status, and observation timestamps in order to support staff review.',
          points: [
            'The default observation window is 48 hours; server settings allow a duration from 12 to 168 hours.',
            'This window describes active observation; it does not mean every resolved database record is immediately deleted.',
            'Staff review and verification are configured per server. A risk score alone is not a finding of wrongdoing.'
          ]
        },
        {
          icon: 'database',
          title: 'Security logs, invites, and backups',
          description: 'Incident records may include actor/target Discord IDs, event summaries, security metadata, and (for link incidents) the domain and moderation outcome.',
          points: [
            'Security-event records are automatically purged after 90 days by default; the retention setting can be changed by server configuration.',
            'Invite attribution records are cleaned after 30 days.',
            'Backups persist server structure until deleted or removed by the configured backup-retention policy. They do not include chat messages, member rosters, or webhook secrets.'
          ]
        }
      ],
      noteTitle: 'Server administrators control the setup',
      note: 'Each Discord server chooses whether to enable protection, verification, external link checks, and relevant logging settings. Administrators should explain these controls to members and set access permissions for security logs and backups.',
      centerLabel: 'Trust & Legal Center',
      docs: {
        privacy: {
          slug: 'privacy',
          path: '/privacy',
          navTitle: 'Privacy Policy',
          navDesc: 'How messages, links, and member IDs are handled',
          eyebrow: 'PRIVACY POLICY',
          title: 'Security scanning without a message archive.',
          intro: 'Argus inspects message text in memory only to find HTTP/HTTPS links and banned patterns. It does not store message bodies in its database.',
          promise: 'Message content is never archived in Argus database records.'
        },
        terms: {
          slug: 'terms',
          path: '/privacy/terms',
          navTitle: 'Terms of Service',
          navDesc: 'Acceptable use, server owner responsibility, and bot availability',
          eyebrow: 'TERMS OF SERVICE',
          title: 'Clear terms for server owners & communities.',
          intro: 'By adding Argus to a Discord server or signing in to the web dashboard, you agree to use its security tools responsibly and in compliance with Discord’s Terms of Service.',
          promise: 'Server administrators remain responsible for configured moderation thresholds and actions.',
          cards: [
            {
              icon: 'scan',
              title: 'Authorized server administration',
              description: 'You may only configure Argus on Discord servers where you hold the required Administrator or server-owner permissions.',
              points: [
                'Dashboard access is authenticated through Discord OAuth2 and scoped to servers you are authorized to manage.',
                'Do not use Argus to harass, target, or mass-ban legitimate users outside your community’s moderation rules.',
                'Abuse of automated moderation or API endpoints may result in restricted bot access.'
              ]
            },
            {
              icon: 'external',
              title: 'Moderation actions & disclaimers',
              description: 'Argus automates containment based on rules configured by your server staff (Anti-Nuke, Raid Defense, Link Security, Word Guard).',
              points: [
                'Argus is a security assistant and cannot guarantee 100% prevention against all Discord raids or social engineering.',
                'Server owners are responsible for reviewing Quarantine roles, Backup Diff previews, and whitelist exceptions.',
                'Features may be updated, paused for maintenance, or adjusted to stay compatible with Discord API changes.'
              ]
            },
            {
              icon: 'member',
              title: 'Discord Terms & Community Guidelines',
              description: 'All servers using Argus must comply with Discord’s Terms of Service and Community Guidelines.',
              points: [
                'Do not configure word lists, verification panels, or log channels for unlawful or abusive purposes.',
                'You may remove Argus from your server at any time by kicking the bot or revoking OAuth2 access.'
              ]
            }
          ]
        },
        'data-retention': {
          slug: 'data-retention',
          path: '/privacy/data-retention',
          navTitle: 'Data Retention & Deletion',
          navDesc: 'How long logs, tracking, and backups are kept and how to delete them',
          eyebrow: 'DATA RETENTION & DELETION',
          title: 'Minimal storage with clear retention windows.',
          intro: 'Argus retains only operational security metadata and structural backups needed to protect your server, with automatic cleanup schedules.',
          promise: 'Automatic pruning keeps historical security data bounded.',
          cards: [
            {
              icon: 'database',
              title: 'Automatic retention schedules',
              description: 'Different security records have clear lifespans so stale data does not linger indefinitely.',
              points: [
                'Security Events & Audit Logs: retained for 90 days by default (configurable per server).',
                'Invite Attribution Records: automatically cleaned after 30 days.',
                'Active Member Tracking: default observation window is 48 hours (configurable 12–168 hours).'
              ]
            },
            {
              icon: 'member',
              title: 'Backups & server configuration',
              description: 'Server settings, link policies, and structural snapshots remain until modified or deleted by the server owner.',
              points: [
                'Backups store only roles, categories, channels, and permission overwrites—never message history.',
                'Server owners can delete any backup snapshot directly from Dashboard → Backups.'
              ]
            },
            {
              icon: 'scan',
              title: 'Requesting data removal',
              description: 'Server owners can clear policies, remove backups, or contact site administrators to purge guild records.',
              points: [
                'Removing Argus from a server stops all new event collection immediately.',
                'Sign-in sessions can be ended anytime via Sign out in the dashboard top bar.'
              ]
            }
          ]
        },
        security: {
          slug: 'security',
          path: '/privacy/security',
          navTitle: 'Security Practices',
          navDesc: 'How Argus protects dashboard sessions, backups, and permissions',
          eyebrow: 'SECURITY PRACTICES',
          title: 'Defense-in-depth for your server controls.',
          intro: 'Argus applies strict permission checks, owner-only safeguards, and sanitized lookups across both the Discord bot and the web dashboard.',
          promise: 'Critical actions require Discord permission verification and owner safeguards.',
          cards: [
            {
              icon: 'external',
              title: 'Dashboard authentication & access control',
              description: 'Every API request verifies your Discord session and checks your live role permissions in the target server.',
              points: [
                'Delegated dashboard permissions can be restricted per page (Overview, Tracking, Members, Settings, Backups).',
                'Sensitive actions such as Backup Restore, Backup Delete, and Anti-Nuke overrides are restricted to the server owner.'
              ]
            },
            {
              icon: 'database',
              title: 'Safe backup restoration & URL sanitization',
              description: 'Destructive operations include dry-run previews and multi-step confirmation.',
              points: [
                'Backup restoration requires a 6-character one-time owner verification code and strips Administrator grants by default.',
                'URLs checked for reputation have query strings, fragments, and credentials stripped before external lookup.'
              ]
            }
          ]
        }
      }
    },
    footer: 'Argus · Discord server security',
    login: 'Sign in',
    dashboardButton: 'Open dashboard',
    featuresLink: 'Features',
    privacyLink: 'Trust & Policies',
    setupLink: 'Setup guide'
  },
  ar: {
    navigation: 'التنقل الرئيسي',
    language: 'اللغة',
    home: 'الرئيسية',
    features: {
      eyebrow: 'قدرات ARGUS',
      title: 'جميع ميزات الحماية ولوحة التحكم، مشروحة بوضوح.',
      intro: 'استعرض جميع وحدات الحماية وأدوات لوحة التحكم الـ 10 في Argus. اختر أي ميزة لمعاينتها، أو افتح صفحتها الخاصة لمعرفة تفاصيلها وكيف تعمل داخل ديسكورد وطريقة تفعيلها.',
      label: 'جميع ميزات Argus',
      readFullGuide: 'الشرح الكامل وكيفية التفعيل',
      backToFeatures: 'جميع الميزات',
      openDashboard: 'افتح لوحة التحكم',
      whatIsItTitle: 'ما هي هذه الميزة؟',
      howInDiscordTitle: 'كيف تعمل داخل ديسكورد؟',
      howToEnableTitle: 'كيفية التفعيل ومن أين؟',
      dashboardLocationLabel: 'المسار في لوحة التحكم',
      discordCommandsLabel: 'أوامر ديسكورد',
      sections: [
        {
          slug: 'anti-nuke',
          icon: 'shield',
          title: 'مكافحة التخريب والعزل الذكي (Anti-Nuke)',
          tag: 'يتحكم بها مالك السيرفر',
          description: 'يراقب سجل أحداث Discord لرصد الحذف أو الإنشاء السريع للقنوات والرتب، وطرد الأعضاء، وإنشاء Webhooks، ثم يعزل الحساب المهاجم.',
          points: [
            'حدود وفترات زمنية قابلة للضبط لكل إجراء، مع استثناء المالك والموثوقين.',
            'وضع التنفيذ يسحب الرتب القابلة للإدارة ويطبق العزل أو المهلة، ويرسل بطاقة تنبيه تفاعلية تعرض الرتب المسحوبة.',
            'وضع المراقبة يسجل وينبّه دون عزل؛ ويمكن تصعيد التجاوزات المتكررة إلى حظر.'
          ],
          detail: {
            whatIsIt: 'تحمي ميزة Anti-Nuke سيرفرك من المشرفين المخترقين أو البوتات الخبيثة التي تحاول تدمير القنوات أو الرتب أو طرد الأعضاء خلال ثوانٍ. يمكنك ضبط حدود منفصلة لحذف وإنشاء القنوات، وحذف وإنشاء الرتب، وإزالة الأعضاء، وإنشاء Webhooks.',
            howInDiscord: [
              'يراقب Argus سجل التدقيق (Audit Log) في Discord لحظيًا.',
              'عند تجاوز أي حساب غير مستثنى للحد المسموح خلال الفترة الزمنية، يتدخل البوت فورًا.',
              'في وضع التنفيذ، يسحب البوت الرتب التي يقدر على إدارتها ويطبق رتبة العزل أو Timeout، ويرسل بطاقة تنبيه واضحة في روم السجلات تحتوي على قائمة الرتب المسحوبة.'
            ],
            howToEnable: [
              'افتح سيرفرك في لوحة تحكم Argus ثم انتقل إلى: الإعدادات ← التحكم بمكافحة التخريب.',
              'فعّل الحماية، واختر بين وضع التنفيذ (Enforce) أو المراقبة فقط (Monitor)، وحدد رتبة العزل ومدة المهلة.',
              'أضف المشرفين الموثوقين إلى القائمة المستثناة من الصلاحيات أو الإعدادات.'
            ],
            dashboardPath: 'لوحة التحكم ← الإعدادات ← التحكم بمكافحة التخريب',
            commands: ['/setup', '/settings']
          }
        },
        {
          slug: 'raid-lockdown',
          icon: 'pulse',
          title: 'حماية الغارات والإغلاق الطارئ المرن',
          tag: 'Soft · Medium · Hard',
          description: 'يرصد موجات الانضمام المفاجئة خلال ثوانٍ، ويتيح للمشرفين تفعيل إغلاق طارئ بثلاث مستويات (Soft / Medium / Hard) بضغطة زر.',
          points: [
            'الإعداد الافتراضي: مراقبة 5 انضمامات خلال 30 ثانية، ورصد الغارة عند 10 انضمامات خلال 15 ثانية إذا كان نصفها مشبوهًا.',
            'الإغلاق الخفيف (Soft) يقفل القنوات العامة والـ Threads ويمنع الدعوات والروابط؛ والصارم (Hard) يوقف الانضمامات الجديدة وصلاحيات الـ Webhook.',
            'قابل للاستعادة بالكامل: إنهاء الإغلاق يعيد صلاحيات القنوات والدعوات المحفوظة.'
          ],
          detail: {
            whatIsIt: 'تراقب حماية الغارات سرعة دخول الأعضاء الجدد لاكتشاف هجمات الحسابات الوهمية مبكرًا، وتتكامل مع نظام إغلاق طارئ من 3 مستويات (خفيف / متوسط / صارم) للسيطرة على السيرفر دون تعطيله بالكامل.',
            howInDiscord: [
              'عند تجاوز سرعة الانضمام للحد المحدد، يرسل Argus تنبيهًا في قناة الأمان يوضح عدد المنضمين ونسبة الحسابات المشبوهة.',
              'عند بدء الإغلاق الطارئ، يحفظ البوت صلاحيات القنوات الحالية ثم يقيّد الإرسال والدعوات حسب المستوى المختار.',
              'عند إنهاء الإغلاق، يستعيد البوت صلاحيات القنوات والدعوات كما كانت تمامًا.'
            ],
            howToEnable: [
              'اضبط حدود الانضمام من: لوحة التحكم ← الإعدادات ← حماية الغارات.',
              'ابدأ الإغلاق الطارئ أو أنهِه في أي وقت من: لوحة التحكم ← نظرة عامة ← الإغلاق الطارئ، أو عبر أوامر Discord.'
            ],
            dashboardPath: 'لوحة التحكم ← نظرة عامة (الإغلاق الطارئ) والإعدادات ← حماية الغارات',
            commands: ['/lockdown start', '/lockdown end']
          }
        },
        {
          slug: 'member-tracking',
          icon: 'user',
          title: 'تقييم المخاطر والتتبع الصامت للأعضاء',
          tag: 'تحليل فوري عند الانضمام',
          description: 'يقيّم الحسابات الجديدة عند الدخول بناءً على عمر الحساب، غياب الصورة الشخصية، عشوائية الاسم، وعلامة إعادة الانضمام، ويضعها تحت المراقبة.',
          points: [
            'يحسب نقاط خطورة واضحة مع أسباب محددة دون حظر تلقائي متسرع.',
            'تُوضع الحسابات مرتفعة المخاطر في نافذة مراقبة قابلة للتعديل (48 ساعة افتراضيًا).',
            'يمكن للمشرفين تمديد أو تقليص التتبع، سجن العضو، منحه الثقة، أو حظره من اللوحة مباشرة.'
          ],
          detail: {
            whatIsIt: 'يمنح التتبع الصامت المشرفين رؤية مبكرة للحسابات المشبوهة دون إزعاج الأعضاء الطبيعيين. يحصل كل عضو جديد على تقييم مخاطر مبني على إشارات الحساب فقط.',
            howInDiscord: [
              'فور انضمام عضو جديد، يحسب Argus درجة المخاطر من عمر الحساب، ووجود صورة مخصصة، ونمط الاسم، وإعادة الانضمام.',
              'إذا تجاوزت الدرجة الحد المضبوط، يسجل البوت العضو في قناة التتبع الصامت ويبدأ فترة المراقبة.',
              'تظهر صورة العضو واسمه الحقيقي وأسباب التقييم في صفحة التتبع باللوحة لاتخاذ القرار المناسب.'
            ],
            howToEnable: [
              'انتقل إلى: لوحة التحكم ← الإعدادات ← تتبع الأعضاء لضبط مستويات النقاط ومدة التتبع (بالساعات).',
              'استخدم التجهيز التلقائي (/setup) أو اختر قناة التتبع من الإعدادات.',
              'تابع الحالات النشطة من صفحة: لوحة التحكم ← التتبع.'
            ],
            dashboardPath: 'لوحة التحكم ← التتبع والإعدادات ← تتبع الأعضاء',
            commands: ['/setup', '/tracking']
          }
        },
        {
          slug: 'link-security',
          icon: 'link',
          title: 'حماية الروابط، فك المختصرات وكشف الانتحال',
          tag: 'قائمة بيضاء · سوداء · قنوات مخصصة',
          description: 'يفحص حتى 10 روابط في الرسالة، ويفك الروابط المختصرة (bit.ly, tinyurl)، ويكشف النطاقات المنتحلة (Typosquatting)، مع قواعد مخصصة لكل قناة.',
          points: [
            'فك الاختصارات (Redirect Unshortener) يكشف الوجهة الحقيقية للرابط قبل السماح به أو حذفه مع كاش ذكي.',
            'كشف الانتحال (Typosquatting) ينبه فورًا عند إرسال نطاق مشابه لنطاق رسمي مثل discrod أو dlscord.',
            'يدعم وضع حظر جميع الروابط، والقوائم البيضاء والسوداء، وحصر دعوات Discord على معرفات سيرفرات محددة، وتخصيص قواعد لكل قناة.'
          ],
          detail: {
            whatIsIt: 'نظام حماية متكامل للروابط لا يكتفي بحظر الروابط الضارة فقط، بل يفك تحويلات الروابط المختصرة، ويكشف محاولات انتحال المواقع الرسمية، ويتيح لك حظر جميع الروابط مع استثناء نطاقات معينة، أو حصر دعوات ديسكورد بسيرفرك فقط، أو تخصيص قناة لروابط معينة.',
            howInDiscord: [
              'عند إرسال أو تعديل أي رسالة تحتوي روابط HTTP/HTTPS، يفحص البوت حتى 10 روابط مقابل القائمة البيضاء والسوداء وسياسة الحظر.',
              'إذا كان الرابط مختصرًا، يتتبع Argus التوجيه (HEAD/Location) لمعرفة الوجهة النهائية قبل اتخاذ القرار.',
              'عند المخالفة أو اكتشاف رابط ضار/منتحل، يحذف البوت الرسالة فورًا ويرسل تنبيهًا إلى قناة السجل الأمني.'
            ],
            howToEnable: [
              'افتح: لوحة التحكم ← أمان الروابط لتفعيل الحظر الشامل أو إضافة نطاقات ومعرفات سيرفرات Discord في القائمة البيضاء أو السوداء.',
              'يمكنك ضبط استثناءات الرتب والأعضاء والقنوات، واستخدام «مختبر الروابط المباشر» في نفس الصفحة لتجربة أي رابط قبل الحفظ.'
            ],
            dashboardPath: 'لوحة التحكم ← أمان الروابط',
            commands: ['/setup', '/links']
          }
        },
        {
          slug: 'word-guard',
          icon: 'word',
          title: 'فلتر الكلمات الذكي المدعوم بالذكاء الاصطناعي',
          tag: 'متعدد اللغات · دقة عالية',
          description: 'يرصد الكلمات المسيئة والممنوعة بالعربية والإنجليزية والفرنسية وغيرها بدقة عالية، مع فحص سياقي بالذكاء الاصطناعي وتايم أوت فوري.',
          points: [
            'يحتوي قائمة جاهزة من 30 كلمة مسيئة يمكن إضافتها بضغطة زر (مع تشويش للنص حتى لا تظهر مباشرة) بالإضافة لكلماتك الخاصة.',
            'يعالج التمويه والتشكيل والحروف البديلة لمنع التحايل وتقليل الأخطاء للصفر تقريبًا.',
            'يطبق تايم أوت لمدة ساعتين ويرسل بطاقة تنبيه في #security-alerts بأزرار: طرد / إبقاء / فك / تمديد.'
          ],
          detail: {
            whatIsIt: 'ميزة حماية المحادثات من الألفاظ النابية أو الكلمات التي يمنعها صاحب السيرفر بأي لغة. تجمع بين التطبيع الذكي للنصوص والتحقق عبر الذكاء الاصطناعي (Gemini) لضمان عدم معاقبة الرسائل العادية بالخطأ.',
            howInDiscord: [
              'تُفحص الرسائل في الذاكرة (دون تخزينها) ومقارنتها بقائمة الكلمات الممنوعة مع تطبيع التشكيل والرموز.',
              'عند التأكد من وجود كلمة محظورة، يحذف Argus الرسالة ويعطي العضو تايم أوت لمدة ساعتين.',
              'يرسل البوت إشعارًا تفاعليًا في روم #security-alerts يتيح للمشرفين الطرد أو إبقاء التايم أوت أو فكه أو تمديده بضغطة زر.'
            ],
            howToEnable: [
              'انتقل إلى: لوحة التحكم ← أمان الروابط (قسم فلتر الكلمات) أو الإعدادات.',
              'فعّل الفلتر وأضف الكلمات الممنوعة أو أضف القائمة الجاهزة (30 كلمة) ثم احفظ الإعدادات.'
            ],
            dashboardPath: 'لوحة التحكم ← أمان الروابط (فلتر الكلمات) والإعدادات',
            commands: ['/setup']
          }
        },
        {
          slug: 'bot-screening',
          icon: 'bot',
          title: 'عزل وفحص البوتات غير المصرح بها',
          tag: 'حماية فورية عند إضافة أي بوت',
          description: 'يعزل أي بوت جديد يُضاف للسيرفر تلقائيًا، ويسحب صلاحياته الخطرة، ويرسل بطاقة مراجعة للمالك أو المشرفين المخوّلين.',
          points: [
            'يدعم أوضاع الفحص: البوتات غير الموثوقة فقط، أو جميع البوتات، أو إيقاف الفحص.',
            'يحفظ لقطة لصلاحيات البوت قبل عزله لضمان استعادة آمنة عند الموافقة.',
            'يمكن الوثوق بالبوت (استعادة الصلاحيات وإضافته للقائمة البيضاء) أو طرده مباشرة من البطاقة.'
          ],
          detail: {
            whatIsIt: 'إضافة بوت مخترق أو غير موثوق من أسرع طرق تخريب السيرفرات. تلتقط هذه الميزة أي بوت فور دخوله وتضعه في العزل المؤقت حتى يراجعه مالك السيرفر أو مسؤول مخوّل.',
            howInDiscord: [
              'فور انضمام أي بوت للسيرفر، يتحقق Argus مما إذا كان في قائمة الثقة.',
              'إذا لم يكن موثوقًا، يعزله البوت فورًا ويرسل بطاقة مراجعة توضح حساب البوت، والشخص الذي دعاه، وصلاحياته الفعلية.',
              'يضغط المالك أو المسؤول على زر «وثوق» لاستعادة صلاحياته، أو «طرد» لإزالته من السيرفر.'
            ],
            howToEnable: [
              'افتح: لوحة التحكم ← الإعدادات ← التحكم بمكافحة التخريب.',
              'اضبط خيار فحص البوتات على «غير الموثوقة فقط» أو «جميع البوتات»، وتأكد من ضبط رتبة العزل.'
            ],
            dashboardPath: 'لوحة التحكم ← الإعدادات ← التحكم بمكافحة التخريب',
            commands: ['/setup']
          }
        },
        {
          slug: 'verification-appeals',
          icon: 'verify',
          title: 'التحقق بالأزرار ومراجعة الاستئنافات',
          tag: 'دخول آمن للأعضاء',
          description: 'يوفر لوحة تحقق تفاعلية بالأزرار للأعضاء الجدد، مع نظام منظم لمراجعة استئنافات الأعضاء المعزولين أو المقيّدين.',
          points: [
            'يمنح العضو رتبة التحقق بضغطة زر مع إمكانية إزالة الرتب غير الموثقة.',
            'قناة مخصصة (#appeals-review) لاستقبال طلبات المراجعة والبت فيها من المشرفين.',
            'يحافظ تلقائيًا على رتب الإدارة والـ Booster المحمية.'
          ],
          detail: {
            whatIsIt: 'يمنع التحقق بالأزرار حسابات السبام الآلية من التفاعل داخل القنوات، بينما يتيح للأعضاء الحقيقيين الدخول بضغطة واحدة. كما يتيح نظام الاستئنافات للأعضاء المقيّدين تقديم طلب مراجعة للمشرفين.',
            howInDiscord: [
              'ينشر Argus رسالة تحقق تحتوي زرًا تفاعليًا في قناة التحقق المحددة.',
              'عند ضغط العضو على الزر، يحصل على رتبة الأعضاء وتُزال عنه رتبة العزل أو ما قبل التحقق.',
              'تصل طلبات الاستئناف إلى قناة #appeals-review بأزرار قبول أو رفض مباشرة للمشرفين.'
            ],
            howToEnable: [
              'شغّل التجهيز التلقائي من الإعدادات أو اكتب /setup في Discord لإنشاء القنوات وربطها تلقائيًا.',
              'خصّص إعدادات التحقق والاستئناف من: لوحة التحكم ← الإعدادات.'
            ],
            dashboardPath: 'لوحة التحكم ← الإعدادات ← التحقق والاستئنافات',
            commands: ['/setup']
          }
        },
        {
          slug: 'backups',
          icon: 'backup',
          title: 'النسخ الاحتياطي v2 ومقارنة الفروقات والاستعادة الجزئية',
          tag: 'البنية فقط · استعادة آمنة',
          description: 'ينشئ لقطات كاملة لهيكل السيرفر (الرتب، الفئات، القنوات، والصلاحيات) مع معاينة الفروقات (Diff) وإمكانية الاستعادة الجزئية.',
          points: [
            'مقارنة الفروقات تعرض بدقة عدد الرتب والقنوات التي ستُضاف أو تُعدّل قبل البدء.',
            'إمكانية استعادة جزء محدد فقط (مثل الرتب أو قناة محذوفة) دون إعادة بناء السيرفر كاملًا.',
            'محمية برمز تأكيد لمرة واحدة للمالك، ولا تخزّن أي رسائل أو محادثات.'
          ],
          detail: {
            whatIsIt: 'تحفظ ميزة النسخ الاحتياطي v2 هندسة سيرفرك بالكامل (الرتب، الفئات، القنوات، وتجاوزات الصلاحيات) دون تخزين محادثات الأعضاء. وقبل أي استعادة، يعرض لك مقارنة تفصيلية لتعرف ما سيتغير بالضبط.',
            howInDiscord: [
              'يمكن إنشاء النسخ يدويًا في أي وقت أو تلقائيًا (يوميًا / أسبوعيًا / شهريًا / سنويًا).',
              'عند طلب الاستعادة، يقارن Argus النسخة بالوضع الحالي للسيرفر ويعرض الفروقات وتحذيرات الصلاحيات.',
              'يُدخل مالك السيرفر رمز تحقق مكونًا من 6 أحرف لتأكيد التنفيذ، وتُزال صلاحية Administrator تلقائيًا للأمان.'
            ],
            howToEnable: [
              'انتقل إلى: لوحة التحكم ← النسخ الاحتياطية لإنشاء النسخ أو تسميتها أو معاينة الفروقات واستعادتها.',
              'يمكن للمشرفين إنشاء النسخ، بينما المعاينة وإعادة التسمية والحذف والاستعادة متاحة لمالك السيرفر فقط.'
            ],
            dashboardPath: 'لوحة التحكم ← النسخ الاحتياطية',
            commands: ['/backup create', '/backup list']
          }
        },
        {
          slug: 'security-logs-analytics',
          icon: 'analytics',
          title: 'السجلات التفاعلية وتحليلات الأمان لـ 7 أيام',
          tag: 'رسوم بيانية · بطاقات تفاعلية',
          description: 'يتابع كل حدث أمني عبر رسوم بيانية لاتجاهات 7 أيام وتوزيع الخطورة، مع سجل أحداث مترجم وبطاقة إحصائيات تفاعلية في ديسكورد.',
          points: [
            'صفحة النظرة العامة والتحليلات تعرض اتجاه الأحداث وتوزيعها (معلومات / تحذير / حرج).',
            'سجل أحداث قابل للتصفية حسب الشدة، نوع الحدث، والنطاق الزمني حتى 90 يومًا.',
            'بطاقة تفاعلية موحّدة في #argus-logs داخل Discord تتحدث بإحصائيات اليوم والأسبوع والشهر.'
          ],
          detail: {
            whatIsIt: 'تمنحك هذه الميزة صورة كاملة ومباشرة عن حالة الأمان في سيرفرك سواء داخل لوحة الويب عبر الرسوم البيانية، أو داخل Discord عبر بطاقات واضحة ومترجمة حسب لغة البوت المختارة.',
            howInDiscord: [
              'تُنشر التنبيهات والإجراءات الأمنية في #argus-logs و#security-alerts بلغة السيرفر المحددة (العربية أو الإنجليزية).',
              'توجد رسالة تفاعلية موحّدة في #argus-logs تضم رسمًا بيانيًا وأزرارًا للتبديل بين إحصائيات اليوم والأسبوع والشهر.',
              'تُحفظ جميع الأحداث الآمنة لتتمكن من تصفحها والبحث فيها من صفحة «أحداث الأمان» في الموقع.'
            ],
            howToEnable: [
              'حدد «قناة سجل الأمان» و«لغة ردود البوت» من: لوحة التحكم ← الإعدادات ← الإعدادات العامة.',
              'استعرض الرسوم من: نظرة عامة / تحليلات الأمان، والسجل الكامل من: أحداث الأمان.'
            ],
            dashboardPath: 'لوحة التحكم ← نظرة عامة، تحليلات الأمان، وأحداث الأمان',
            commands: ['/setup', '/settings']
          }
        },
        {
          slug: 'dashboard-permissions',
          icon: 'permissions',
          title: 'صلاحيات لوحة التحكم والتجهيز التلقائي بضغطة زر',
          tag: 'توزيع الصلاحيات · Setup تلقائي',
          description: 'امنح مشرفيك وصولًا مخصصًا لصفحات محددة في اللوحة حسب الرتبة أو العضو، وشغّل التجهيز الكامل للسيرفر (/setup) من الموقع مباشرة.',
          points: [
            'قوالب جاهزة (مشاهدة فقط / مشرف / وصول كامل) أو تخصيص كل صفحة على حدة.',
            'بحث ذكي وفوري عن الأعضاء والرتب بالاسم أو اليوزر أو المعرّف.',
            'زر «تجهيز السيرفر التلقائي» في الإعدادات ينفذ /setup في الخلفية وينشئ القنوات والرتب فورًا.'
          ],
          detail: {
            whatIsIt: 'تتيح لك صفحة الصلاحيات توزيع مهام إدارة الأمان على فريقك دون إعطاء صلاحيات كاملة للجميع، بينما يختصر لك التجهيز التلقائي إعداد السيرفر بالكامل من المتصفح دون كتابة أي أمر يدوي.',
            howInDiscord: [
              'تتحقق اللوحة تلقائيًا من رتب العضو أو معرّفه في Discord عند تسجيل الدخول وتفتح له الصفحات المصرّح بها فقط.',
              'عند الضغط على زر التجهيز التلقائي في الموقع، ينفّذ Argus أمر /setup في Discord وينشئ فئة Argus وقنوات #argus-logs و#security-alerts و#silent-tracking و#appeals-review ورتبة العزل ويربطها تلقائيًا.'
            ],
            howToEnable: [
              'لتفويض المشرفين: افتح لوحة التحكم ← الصلاحيات (لمالك السيرفر) واختر الرتبة أو العضو ثم حدد مستوى الوصول.',
              'لتجهيز السيرفر بضغطة زر: افتح لوحة التحكم ← الإعدادات ← التجهيز التلقائي للسيرفر (Setup).'
            ],
            dashboardPath: 'لوحة التحكم ← الصلاحيات والإعدادات (التجهيز التلقائي)',
            commands: ['/setup']
          }
        }
      ],
      noteTitle: 'الحماية تعتمد على الإعداد',
      note: 'قد تكون بعض الوحدات معطلة أو بحاجة إلى إعداد. كما تعتمد الإجراءات الآلية على منح Argus صلاحيات Discord اللازمة ووضع رتبته في مكان مناسب. راجع الإعدادات واختبرها قبل الاعتماد عليها.'
    },
    setup: {
      eyebrow: 'ابدأ مع ARGUS',
      title: 'من دعوة البوت إلى جاهزية السيرفر، خطوة بخطوة.',
      intro: 'أضف Argus، ودع مسؤول السيرفر يجهّز مساحة الأمن الخاصة به، ثم تحقق من الصلاحيات قبل تفعيل الحماية التي تحتاجها.',
      stepsLabel: 'اختر خطوة من خطوات الإعداد',
      selectedStepLabel: 'الخطوة',
      copyCommand: 'انسخ الأمر',
      copied: 'تم النسخ',
      copySuccess: 'تم نسخ الأمر. الصقه في قناة داخل سيرفر Discord.',
      copyError: 'تعذر النسخ تلقائيًا. حدّد الأمر وانسخه يدويًا.',
      openImage: 'عرض الصورة',
      steps: [
        {
          icon: 'invite',
          title: 'أضف Argus إلى سيرفرك',
          description: 'استخدم رابط التفويض الرسمي من Discord واختر سيرفرًا تملك صلاحية إضافة التطبيقات إليه.',
          detail: 'أضف البوت فقط إلى السيرفرات التي تديرها. قد يعرض Discord الصلاحيات المطلوبة لمراجعتها قبل التأكيد.'
        },
        {
          icon: 'permissions',
          title: 'راجع الصلاحيات وترتيب الرتب',
          description: 'ضع رتبة بوت Argus أعلى رتب الأعضاء والمشرفين التي يحتاج إلى إدارتها.',
          detail: 'تشمل الصلاحيات الأساسية عرض سجل التدقيق وإدارة الرتب والقنوات والإشراف على الأعضاء وإرسال الرسائل والتضمينات. تلزم صلاحيتا الطرد والحظر وإدارة السيرفر لإجراءات الاحتواء والإغلاق المرتبطة بهما. امنح فقط ما تنوي استخدامه. تعرض الصورة الرتب التي ينشئها الإعداد؛ ارفع رتبة البوت فوق الرتب التي يحتاج إلى إدارتها.',
          images: [
            {
              src: '/setup-guide/setup-roles.png',
              alt: 'قائمة رتب Discord وتظهر فيها Quarantined وVerified وUnverified وMember وArgus Admin.',
              caption: 'الرتب التي يجهزها Argus'
            }
          ]
        },
        {
          icon: 'configure',
          title: 'شغّل /argus-setup',
          description: 'يشغّل مسؤول السيرفر أمر Slash هذا مرة واحدة من داخل سيرفر Discord.',
          detail: 'اختر أمر Argus من قائمة أوامر Slash في Discord وشغّله. ينشئ الإعداد أو يربط قنوات العمليات الخاصة، ويجهز رتب الحالة ومنطقة تحقق منفصلة، ويحفظ روابط القنوات في إعدادات السيرفر. كما ينشئ رتبة Argus Admin بصلاحية Administrator، لكنه لا يمنحها لأي شخص تلقائيًا. راجعها وراجع رتبة Quarantined بعد الإعداد.',
          command: '/argus-setup',
          images: [
            {
              src: '/setup-guide/setup-command.png',
              alt: 'قائمة أوامر Discord وتظهر فيها /argus-setup.',
              caption: 'اختر /argus-setup من قائمة أوامر Discord'
            },
            {
              src: '/setup-guide/argus-channels.png',
              alt: 'فئة Argus System في Discord وتظهر قنوات argus-logs وsecurity-alerts وsilent-tracking وappeals-review.',
              caption: 'قنوات عمليات Argus الخاصة'
            }
          ]
        },
        {
          icon: 'verify',
          title: 'انشر لوحة التحقق إذا رغبت',
          description: 'يجهز الإعداد قناة التحقق ورتبها، لكن نشر زر التحقق للأعضاء خطوة منفصلة.',
          detail: 'ينشئ الإعداد فئة منفصلة باسم SECURITY & VERIFICATION وبداخلها قناة #verify. شغّل /argus-verification panel لنشر لوحة الزر ثنائية اللغة أو تحديثها فيها. يثبت التحقق إكمال تفاعل داخل Discord فقط، ولا يثبت الهوية الحقيقية.',
          command: '/argus-verification panel',
          images: [
            {
              src: '/setup-guide/verification-channel.png',
              alt: 'قائمة قنوات Discord وتظهر فئة SECURITY & VERIFICATION وقناة verify.',
              caption: 'قناة تحقق منفصلة'
            }
          ]
        },
        {
          icon: 'health',
          title: 'افحص الجاهزية واختبر بحذر',
          description: 'شغّل /argus health لمراجعة الإعدادات والصلاحيات وقواعد AutoMod.',
          detail: 'راجع تقرير الصحة لمعرفة الصلاحيات أو الإعدادات الناقصة. ابدأ بالمراقبة والتنبيهات، وفعّل الإجراءات الأقوى عن قصد. رصد الغارات ينبه المشرفين ولا يغلق السيرفر تلقائيًا.',
          command: '/argus health'
        }
      ],
      needsTitle: 'قبل البدء',
      needs: [
        'تحتاج إلى صلاحية Administrator لتشغيل /argus-setup.',
        'يجب أن يكون Argus متصلًا وأن تكون أوامر Slash متاحة في السيرفر.',
        'تحتاج الميزات المرتبطة بقاعدة البيانات إلى أن تكون خدمة البوت واتصال قاعدة بياناتها سليمين.',
        'إذا أظهر الإعداد أخطاء صلاحيات أو ترتيب رتب، أصلحها في Discord ثم أعد تشغيل /argus-setup؛ يستطيع العثور على موارد Argus الموجودة وإصلاحها.'
      ],
      warningTitle: 'امنح البوت الوصول الذي تحتاجه فقط',
      warning: 'لن تعمل بعض الحمايات دون صلاحيات Discord المناسبة. لا تضع رتبة Argus أسفل الرتب التي يجب أن يديرها. ينشئ الإعداد مساحة عمليات خاصة؛ راجع مستوى ظهورها وصلاحيات قنواتها بعد التجهيز.',
      commandsButton: 'استعراض جميع أوامر البوت'
    },
    commandsPage: {
      eyebrow: 'دليل الأوامر الكامل',
      title: 'كل أوامر Argus، مع شرح وظيفتها ولماذا تُستخدم.',
      intro: 'مرجع شامل لجميع أوامر Slash وقوائم الفحص في Argus — يبدأ بأهم الأوامر الأساسية، مع زر نسخ فوري وتوضيح الغرض والصلاحية المطلوبة لكل أمر.',
      backToSetup: 'دليل الإعداد',
      searchPlaceholder: 'ابحث عن أمر (مثل lockdown، backup، antinuke)…',
      featuredTitle: 'أهم الأوامر الأساسية',
      allTitle: 'جميع أوامر البوت',
      whyLabel: 'لماذا يُستخدم؟',
      permissionLabel: 'الصلاحية المطلوبة',
      emptySearch: 'لا توجد أوامر تطابق بحثك.',
      categories: [
        { id: 'all', label: 'كل الأوامر' },
        { id: 'setup', label: 'التجهيز والفحص' },
        { id: 'protection', label: 'الحماية والطوارئ' },
        { id: 'moderation', label: 'الإشراف والاستئنافات' },
        { id: 'backup', label: 'النسخ الاحتياطي v2' }
      ],
      items: [
        {
          cmd: '/argus-setup',
          category: 'setup',
          featured: true,
          permission: 'Administrator',
          summary: 'ينشئ قنوات أمان Argus ورتب العزل والإدارة ويربط إعدادات السيرفر تلقائيًا.',
          why: 'يُشغّل مرة واحدة فور إضافة البوت لتجهيز #argus-logs و#security-alerts و#silent-tracking و#appeals-review و#verify دون إعداد يدوي.'
        },
        {
          cmd: '/argus health',
          category: 'setup',
          featured: true,
          permission: 'Administrator',
          summary: 'يفحص صلاحيات البوت وترتيب الرتب واتصال قاعدة البيانات وقواعد AutoMod.',
          why: 'يتأكد أن البوت يملك الصلاحيات والترتيب الفعلي اللازم للتدخل وحماية السيرفر قبل وقوع أي هجوم.'
        },
        {
          cmd: '/lockdown on [level] [reason]',
          category: 'protection',
          featured: true,
          permission: 'Manage Channels / Admin',
          summary: 'يفعّل الإغلاق الطارئ بمستوى Soft أو Medium أو Hard مع حفظ صلاحيات القنوات.',
          why: 'يوقف الغارات أو موجات السبام خلال ثوانٍ مع الاحتفاظ بنسخة للصلاحيات حتى يعيد /lockdown off كل قناة كما كانت.'
        },
        {
          cmd: '/backup create',
          category: 'backup',
          featured: true,
          permission: 'Administrator',
          summary: 'ينشئ لقطة منظمة لهيكل السيرفر (الرتب، الفئات، القنوات، وتجاوزات الصلاحيات).',
          why: 'يوفر نقطة استعادة فورية قبل أي تعديلات كبيرة أو في حال قام حساب مخترق بحذف القنوات.'
        },
        {
          cmd: '/argus audit',
          category: 'setup',
          permission: 'Administrator',
          summary: 'يفحص صلاحيات السيرفر وترتيب الرتب وقناة السجل والحمايات مع تقييم جاهزية (0–100%).',
          why: 'يكشف الثغرات الإعدادية بسرعة (مثل غياب قناة السجلات أو انخفاض رتبة البوت) ويعطيك نسبة واضحة.'
        },
        {
          cmd: '/argus inspect <target>',
          category: 'setup',
          permission: 'Moderator / Admin',
          summary: 'يعرض فحصًا تفصيليًا لحالة عضو أو إعدادات أمان السيرفر.',
          why: 'مفيد عند التحقيق في حساب مشبوه أو مراجعة مؤشرات الخطر قبل اتخاذ إجراء إداري.'
        },
        {
          cmd: '/ping',
          category: 'setup',
          permission: 'الجميع',
          summary: 'يعرض سرعة الاستجابة (WebSocket latency) واستهلاك الذاكرة ومدة التشغيل.',
          why: 'للتأكد من أن البوت متصل ويعمل بسرعة طبيعية مع خوادم Discord.'
        },
        {
          cmd: '/antinuke status',
          category: 'protection',
          permission: 'Administrator',
          summary: 'يعرض إعدادات مكافحة التخريب الحالية والحدود الزمنية وحالة البوت.',
          why: 'يتيح للمشرفين التأكد من وضع التنفيذ أو المراقبة ومراجعة الحدود المضبوطة.'
        },
        {
          cmd: '/antinuke set <setting> <value>',
          category: 'protection',
          permission: 'مالك السيرفر',
          summary: 'يضبط نمط Anti-Nuke ورتبة العزل وفحص البوتات وإعدادات التصعيد.',
          why: 'يمكّن مالك السيرفر من تخصيص شدة استجابة البوت ضد المخربين أو البوتات الجديدة.'
        },
        {
          cmd: '/antinuke threshold <category> <limit> <window_seconds>',
          category: 'protection',
          permission: 'مالك السيرفر',
          summary: 'يحدد الحد الأقصى للإجراءات (حذف/إنشاء قنوات أو رتب، طرد، Webhooks) خلال نافذة زمنية.',
          why: 'يمنع الإنذارات الكاذبة في السيرفرات النشطة بينما يلتقط أي تخريب سريع فورًا.'
        },
        {
          cmd: '/antinuke whitelist add|remove|list',
          category: 'protection',
          permission: 'مالك السيرفر',
          summary: 'يدير قائمة الأعضاء والبوتات والرتب الموثوقة المستثناة من Anti-Nuke.',
          why: 'يضمن عدم عزل كبار المشرفين أو البوتات الموثوقة أثناء التنظيم والصيانة.'
        },
        {
          cmd: '/lockdown off',
          category: 'protection',
          permission: 'Manage Channels / Admin',
          summary: 'يرفع الإغلاق الطارئ ويعيد صلاحيات القنوات والدعوات المحفوظة.',
          why: 'يعيد فتح السيرفر بنظافة بعد انتهاء الغارة دون تعديل عشرات القنوات يدويًا.'
        },
        {
          cmd: '/lockdown status | set | clear-conflicts | resolve-invite',
          category: 'protection',
          permission: 'Admin / مالك السيرفر',
          summary: 'يعرض حالة سجل الإغلاق، أو يضبط حدود الغارات، أو يحل تعارضات الدعوات والقنوات.',
          why: 'يعطي المالك أدوات دقيقة لمعالجة أي تعديل حدث على قناة أثناء الإغلاق.'
        },
        {
          cmd: '/argus-verification panel',
          category: 'protection',
          permission: 'Administrator',
          summary: 'ينشر أو يحدّث لوحة التحقق التفاعلية بالأزرار في قناة #verify.',
          why: 'يمنع الحسابات الآلية من دخول القنوات بينما يتحقق العضو الحقيقي بضغطة زر.'
        },
        {
          cmd: '/argus-verification strip-unverified-roles <enabled>',
          category: 'protection',
          permission: 'Administrator',
          summary: 'يحدد ما إذا كان يُسحب من الأعضاء المشبوهين رتبهم القابلة للإدارة حتى إتمام التحقق.',
          why: 'يضيف عزلًا وقائيًا للانضمامات عالية الخطورة مع الحفاظ على رتب الإدارة المحمية.'
        },
        {
          cmd: '/argus trust | untrust | trusted',
          category: 'moderation',
          permission: 'Moderator / Admin',
          summary: 'يمنح أو يسحب ثقة الإدارة ليتجاوز العضو التتبع الصامت.',
          why: 'يمنع تكرر التنبيهات على الحسابات البديلة المعروفة أو الأعضاء الموثوقين.'
        },
        {
          cmd: '/argus jail <member> <duration> <reason>',
          category: 'moderation',
          permission: 'Moderate Members',
          summary: 'يعطي العضو تايم أوت (حتى 28 يومًا) مع إرسال السبب بالخاص وإعلان اختياري.',
          why: 'يوفر إجراء عقوبة منظمًا ومسجلًا مع إبلاغ العضو بالسبب بوضوح.'
        },
        {
          cmd: '/argus unjail <member> [reason]',
          category: 'moderation',
          permission: 'Moderate Members',
          summary: 'يفك التايم أوت عن العضو مبكرًا ويسجل الإجراء.',
          why: 'يُستخدم عند قبول استئناف العضو أو إنهاء التقييد قبل انتهاء مدته.'
        },
        {
          cmd: '/argus history <member>',
          category: 'moderation',
          permission: 'Moderator',
          summary: 'يعرض سجل الحالات الأمنية والإدارية السابقة للعضو.',
          why: 'يساعد المشرفين على معرفة سوابق العضو قبل اتخاذ قرار نهائي.'
        },
        {
          cmd: '/argus automod-audit | sync-automod',
          category: 'moderation',
          permission: 'Administrator',
          summary: 'يفحص أو يزامن قواعد Discord AutoMod المُدارة عبر Argus.',
          why: 'يبقي قواعد الحماية التلقائية في Discord متوافقة مع إعدادات Argus دون عناء يدوي.'
        },
        {
          cmd: '/appeal <reason> و /argus set-review-channel',
          category: 'moderation',
          permission: 'الجميع / Admin',
          summary: 'يتيح للأعضاء المقيّدين إرسال طلب مراجعة إلى قناة #appeals-review.',
          why: 'يمنح الأعضاء المقيّدين بالخطأ وسيلة منظمة لطلب مراجعة حالتهم من المشرفين.'
        },
        {
          cmd: 'Argus Scan (قائمة النقر بالزر الأيمن)',
          category: 'moderation',
          permission: 'Moderator',
          summary: 'انقر بالزر الأيمن على أي رسالة أو عضو ← Apps ← Argus Scan لفحص فوري.',
          why: 'يمكّن المشرف من فحص أي رسالة أو حساب مشبوه فورًا دون كتابة أي أمر.'
        },
        {
          cmd: '/backup list',
          category: 'backup',
          permission: 'Administrator',
          summary: 'يعرض قائمة النسخ الاحتياطية المحفوظة للسيرفر مع التواريخ والإحصائيات.',
          why: 'لتحديد معرّف اللقطة المطلوبة بسهولة قبل المعاينة أو الاستعادة.'
        },
        {
          cmd: '/backup diff <snapshot_id>',
          category: 'backup',
          permission: 'مالك السيرفر',
          summary: 'يقارن السيرفر الحالي مع النسخة المختارة (Dry-Run) قبل تنفيذ أي تغيير.',
          why: 'يعرض الإضافات والتعديلات بدقة مع رمز تأكيد من 6 أحرف لتفادي أي مفاجآت.'
        },
        {
          cmd: '/backup restore <snapshot_id> <confirm_code> <nonce>',
          category: 'backup',
          permission: 'مالك السيرفر',
          summary: 'يستعيد الرتب والفئات والقنوات والصلاحيات من النسخة المحددة.',
          why: 'يعيد بناء السيرفر بعد أي حذف أو تخريب مع إزالة صلاحية Administrator افتراضيًا للأمان.'
        },
        {
          cmd: '/backup resume | delete',
          category: 'backup',
          permission: 'مالك السيرفر',
          summary: 'يستكمل عملية استعادة متوقفة أو يحذف نسخة قديمة نهائيًا.',
          why: 'يضمن إكمال الاستعادة في السيرفرات الكبيرة والحفاظ على نظافة أرشيف النسخ.'
        }
      ]
    },
    privacy: {
      eyebrow: 'كيف تُستخدم البيانات',
      title: 'فحص أمني دون أرشيف للرسائل.',
      intro: 'يفحص Argus نص الرسائل في الذاكرة فقط للعثور على روابط HTTP/HTTPS، ولا يحفظ نص الرسالة في قاعدة بياناته. ويحتفظ ببعض البيانات الأمنية المحدودة لمراجعة الحوادث والانضمامات المشبوهة.',
      promise: 'لا يُكتب محتوى الرسالة ضمن سجلات قاعدة بيانات Argus.',
      cards: [
        {
          icon: 'scan',
          title: 'ما الذي يحدث لنص الرسالة؟',
          description: 'يفحص البوت الرسائل الجديدة وتعديلاتها داخل السيرفر عند احتوائها على رابط. يستخرج حتى 10 روابط ويفحصها داخل العملية؛ لا توجد ميزة لأرشفة المحادثات.',
          points: [
            'تُحذف بيانات اعتماد الرابط ومعاملات الاستعلام والجزء بعد # قبل فحص السمعة.',
            'يسجل حدث الرابط المؤكد النطاق ومصدر الكشف وفئته ونتيجة الإجراء ومعرّفات Discord اللازمة، لا نص الرسالة ولا الرابط كاملًا.',
            'قد يتعذر حذف الرسالة بسبب صلاحيات Discord أو ظروفها؛ ويسجل الحدث نتيجة محاولة الحذف.'
          ]
        },
        {
          icon: 'external',
          title: 'فحص خارجي اختياري لسمعة الروابط',
          description: 'تعمل الفحوص المحلية أولًا. وإذا ضُبطت بيانات Google Safe Browsing، فقد يُرسل الرابط بعد تنقيته (دون بيانات الاعتماد أو معاملات الاستعلام أو الجزء) إلى Google لفحص سمعته.',
          points: [
            'تُستثنى روابط CDN الخاصة بـ Discord من فحص السمعة الخارجي.',
            'من دون بيانات الخدمة، يعمل الفحص بالمصادر المحلية وتكون التغطية أقل.',
            'تعالج الخدمات الخارجية الروابط المرسلة وفق شروطها وممارسات الخصوصية الخاصة بها.'
          ]
        },
        {
          icon: 'member',
          title: 'سجلات مخاطر الأعضاء',
          description: 'عند رصد انضمام مشبوه، قد يحفظ البوت معرّف السيرفر والعضو ودرجة الخطر وأسبابها والحالة وتوقيت المراقبة لدعم مراجعة المشرفين.',
          points: [
            'نافذة المراقبة الافتراضية 48 ساعة، ويمكن ضبطها بين 12 و168 ساعة.',
            'هذه مدة المراقبة النشطة؛ ولا تعني أن كل سجل منتهٍ يُحذف فورًا من قاعدة البيانات.',
            'تُضبط مراجعة المشرفين والتحقق لكل سيرفر، ودرجة الخطر وحدها لا تثبت ارتكاب مخالفة.'
          ]
        },
        {
          icon: 'database',
          title: 'السجلات الأمنية والدعوات والنسخ',
          description: 'قد تتضمن سجلات الحوادث معرّفات منفذ وهدف الحدث، وملخصه وبيانات أمنية؛ وفي حوادث الروابط يُحفظ النطاق ونتيجة الإجراء.',
          points: [
            'تحذف أحداث الأمن الأقدم من 90 يومًا تلقائيًا افتراضيًا، ويمكن تغيير مدة الاحتفاظ من إعدادات السيرفر.',
            'تُنظف بيانات تتبع الدعوات بعد 30 يومًا.',
            'تظل النسخ محفوظة حتى حذفها أو إزالتها وفق سياسة الاحتفاظ المضبوطة. ولا تحتوي على الرسائل أو قائمة الأعضاء أو أسرار Webhooks.'
          ]
        }
      ],
      noteTitle: 'إعدادات السيرفر بيد مسؤوليه',
      note: 'يختار كل سيرفر تفعيل الحماية والتحقق وفحص الروابط الخارجي وإعدادات السجلات المناسبة. ينبغي للمشرفين توضيح ذلك للأعضاء وضبط صلاحيات الوصول إلى السجلات والنسخ الاحتياطية.',
      centerLabel: 'مركز السياسات والخصوصية',
      docs: {
        privacy: {
          slug: 'privacy',
          path: '/privacy',
          navTitle: 'سياسة الخصوصية',
          navDesc: 'كيف يتعامل البوت مع الرسائل والروابط ومعرّفات الأعضاء',
          eyebrow: 'سياسة الخصوصية',
          title: 'فحص أمني دون أرشيف للرسائل.',
          intro: 'يفحص Argus نص الرسائل في الذاكرة فقط للعثور على روابط HTTP/HTTPS والكلمات المخالفة، ولا يحفظ نص الرسالة في قاعدة بياناته.',
          promise: 'لا يُكتب محتوى الرسالة ضمن سجلات قاعدة بيانات Argus.'
        },
        terms: {
          slug: 'terms',
          path: '/privacy/terms',
          navTitle: 'شروط الاستخدام',
          navDesc: 'الاستخدام المصرّح به، مسؤولية مالك السيرفر، وتوافر الخدمة',
          eyebrow: 'شروط الاستخدام',
          title: 'شروط واضحة لمالكي السيرفرات والمجتمعات.',
          intro: 'بإضافة Argus إلى سيرفر Discord أو تسجيل الدخول إلى لوحة التحكم، فإنك توافق على استخدام أدوات الأمان بمسؤولية وبما يتوافق مع شروط Discord.',
          promise: 'يبقى مسؤولو السيرفر هم أصحاب القرار في حدود الحماية والإجراءات المضبوطة.',
          cards: [
            {
              icon: 'scan',
              title: 'الإدارة المصرّح بها للسيرفر',
              description: 'يُسمح بضبط إعدادات Argus فقط في السيرفرات التي تملك فيها صلاحية Administrator أو ملكية السيرفر.',
              points: [
                'يتم التحقق من الهوية عبر Discord OAuth2 ويقتصر الوصول على السيرفرات المصرح لك بإدارتها.',
                'يُمنع استخدام Argus لمضايقة الأعضاء أو الحظر الجماعي التعسفي خارج قواعد مجتمعك.',
                'قد يؤدي إساءة استخدام الأتمتة أو واجهات API إلى تقييد وصول البوت.'
              ]
            },
            {
              icon: 'external',
              title: 'إجراءات الحماية وإخلاء المسؤولية',
              description: 'ينفذ Argus إجراءات الاحتواء بناءً على القواعد التي يضبطها فريق السيرفر (Anti-Nuke، الغارات، الروابط، الكلمات).',
              points: [
                'Argus أداة مساعدة للأمان ولا يضمن منع كل الهجمات أو الهندسة الاجتماعية بنسبة 100%.',
                'يتحمل مالك السيرفر مسؤولية مراجعة رتب العزل ومعاينة الفروقات قبل الاستعادة وقوائم الاستثناء.',
                'قد تُحدّث الميزات أو تتوقف مؤقتًا للصيانة أو للتوافق مع تحديثات Discord API.'
              ]
            },
            {
              icon: 'member',
              title: 'الالتزام بشروط وإرشادات Discord',
              description: 'يجب أن تلتزم جميع السيرفرات التي تستخدم Argus بشروط خدمة Discord وإرشادات المجتمع.',
              points: [
                'لا تستخدم قوائم الكلمات أو لوحات التحقق أو قنوات السجلات لأي أغراض مخالفة.',
                'يمكنك إزالة Argus من سيرفرك في أي وقت عبر طرد البوت أو إلغاء تفويض OAuth2.'
              ]
            }
          ]
        },
        'data-retention': {
          slug: 'data-retention',
          path: '/privacy/data-retention',
          navTitle: 'الاحتفاظ بالبيانات وحذفها',
          navDesc: 'مدة حفظ السجلات والتتبع والنسخ الاحتياطية وكيفية حذفها',
          eyebrow: 'الاحتفاظ بالبيانات',
          title: 'تخزين محدود مع مدد تنظيف واضحة.',
          intro: 'يحتفظ Argus فقط بالبيانات الأمنية التشغيلية ولقطات البنية اللازمة لحماية سيرفرك، مع جداول حذف تلقائية.',
          promise: 'التنظيف التلقائي يحافظ على حجم محدود للبيانات التاريخية.',
          cards: [
            {
              icon: 'database',
              title: 'جداول الاحتفاظ التلقائي',
              description: 'تخضع كل فئة من السجلات لمدة حفظ محددة حتى لا تبقى البيانات القديمة دون داعٍ.',
              points: [
                'أحداث الأمان وسجلات التدقيق: تُحفظ لمدة 90 يومًا افتراضيًا (قابلة للتعديل من إعدادات السيرفر).',
                'سجلات الدعوات (Invite Attribution): تُنظف تلقائيًا بعد 30 يومًا.',
                'تتبع الأعضاء النشط: نافذة المراقبة الافتراضية 48 ساعة (قابلة للضبط بين 12 و168 ساعة).'
              ]
            },
            {
              icon: 'member',
              title: 'النسخ الاحتياطية وإعدادات السيرفر',
              description: 'تبقى إعدادات السيرفر وسياسات الروابط ولقطات البنية محفوظة حتى يحذفها مالك السيرفر.',
              points: [
                'تحفظ النسخ الاحتياطية الرتب والفئات والقنوات والصلاحيات فقط ولا تخزن أي رسائل.',
                'يستطيع مالك السيرفر حذف أي نسخة احتياطية فورًا من لوحة التحكم ← النسخ الاحتياطية.'
              ]
            },
            {
              icon: 'scan',
              title: 'طلب إزالة البيانات',
              description: 'يمكن لمالكي السيرفرات مسح السياسات أو حذف النسخ أو إزالة البوت لإيقاف الجمع فورًا.',
              points: [
                'إزالة Argus من السيرفر توقف تسجيل أي أحداث جديدة فورًا.',
                'يمكن إنهاء جلسة تسجيل الدخول في أي وقت عبر زر تسجيل الخروج في أعلى اللوحة.'
              ]
            }
          ]
        },
        security: {
          slug: 'security',
          path: '/privacy/security',
          navTitle: 'ممارسات الأمان',
          navDesc: 'كيف يحمي Argus جلسات اللوحة والنسخ الاحتياطية والصلاحيات',
          eyebrow: 'ممارسات الأمان',
          title: 'حماية متعددة الطبقات لإعدادات سيرفرك.',
          intro: 'يطبق Argus تحققًا صارمًا من الصلاحيات وضوابط خاصة بالمالك وتنقية للروابط في كل من البوت ولوحة التحكم.',
          promise: 'تتطلب الإجراءات الحساسة تحققًا من صلاحيات Discord وضوابط المالك.',
          cards: [
            {
              icon: 'external',
              title: 'مصادقة اللوحة والتحكم بالوصول',
              description: 'يتحقق كل طلب API من جلسة Discord وصلاحياتك الفعلية داخل السيرفر المستهدف.',
              points: [
                'يمكن تخصيص صلاحيات المشرفين لكل صفحة على حدة (النظرة العامة، التتبع، الأعضاء، الإعدادات، النسخ).',
                'الإجراءات الحساسة مثل استعادة النسخ وحذفها وتعديل Anti-Nuke مقصورة على مالك السيرفر.'
              ]
            },
            {
              icon: 'database',
              title: 'استعادة آمنة وتنقية الروابط',
              description: 'تشمل العمليات المؤثرة معاينة مسبقة (Dry-Run Diff) ورموز تأكيد لمرة واحدة.',
              points: [
                'استعادة النسخة تتطلب رمز تحقق مكونًا من 6 أحرف للمالك وتزيل صلاحية Administrator تلقائيًا للأمان.',
                'تُحذف بيانات الاعتماد والمعاملات من الروابط قبل إرسالها لأي فحص سمعة خارجي.'
              ]
            }
          ]
        }
      }
    },
    footer: 'Argus · أمان سيرفرات Discord',
    login: 'تسجيل الدخول',
    dashboardButton: 'افتح لوحة التحكم',
    featuresLink: 'الميزات',
    privacyLink: 'السياسات والخصوصية',
    setupLink: 'دليل الإعداد'
  }
};
