# IDEal Privacy Policy

Effective Date: November 29, 2026
Product: IDEal (desktop application for Windows)
Data Controller: Self-employed individual Batrakov Ilya Antonovich (Professional Income Tax payer, Republic of Belarus, UNP: BE9308509)
Privacy Contact: ideal.hrnss@gmail.com
Official Channel: https://t.me/IDEal_harness

## 1. Legal Bases for Processing Personal Data
1.1. This Privacy Policy complies with Law of the Republic of Belarus No. 99-Z on Personal Data Protection, Russian Federal Law No. 152-FZ, and the EU General Data Protection Regulation (GDPR).
1.2. Our legal bases for processing personal data are:
- performance of a contract (Public Offer) to provide access to IDEal features and the IDEal in deal subscription;
- your freely given, specific, and informed consent provided when entering your email address, checking the consent box before payment, or requesting a one-time verification code.
1.3. Your email address is used STRICTLY for transactional one-time verification codes (OTP), payment receipts, and license status notices. Marketing or promotional emails are never sent without separate explicit consent.

## 2. Local-First Architecture
2.1. IDEal is built around local-first privacy on your Windows PC:
- Third-party AI API keys, proxy passwords, Telegram bot tokens, remote control tokens, and MCP secrets are stored strictly locally on your machine and encrypted using Windows DPAPI bound to your Windows user profile.
- Chat history, workspace metadata, UI customization, notes, custom Game Lounge URL bookmarks, and the local SQLite database remain solely on your device.
- The publisher never accesses your local files, source code, chat history, or encrypted secrets.

## 3. License Server Data, Subprocessors, and Cross-Border Transfers
3.1. To issue, verify, and manage subscriptions (IDEal in deal - $5.00 / 500 ₽ and account-linked IDEal but free - $0 / 0 ₽), only the minimum data required is processed:
- purchaser email address;
- anonymized device identifier (device_id) used to enforce the 3-device limit;
- active plan status, expiration timestamp, and auto-renewal flag;
- transaction metadata received via webhook from the payment agent (order ID, amount, currency, payment status).
3.2. The license server does not collect editor telemetry, prompts, source code, workspace file contents, or payment card numbers.
3.3. Complete list of subprocessors and cross-border data transfers:
1. Yandex Cloud / YDB Serverless (Russian Federation) - cloud storage of subscription records, promo codes, checkout sessions, and the 3-device limit.
2. Lava.top (Lavalane LTD) - payment processing for RUB/USD bank cards and SBP and webhook delivery of payment status; IDEal never receives or stores payment card details.
3. Resend (Plus Five Five, Inc., United States, api.resend.com) - cross-border transfer of solely your email address to deliver transactional 6-digit one-time verification codes (OTP) for subscription sign-in and account deletion.

## 4. Data Retention Periods
4.1. Personal and technical records on the license server are retained strictly no longer than necessary:
- one-time 6-digit verification codes (email_otps) - up to 10 minutes (automatic TTL expiration or immediate deletion upon verification);
- technical payment webhook idempotency logs (webhook_events) - 90 days (automatic TTL cleanup);
- subscription account records (email, bound device_id records, status, and expiration) - for the duration of subscription use until account deletion by the user;
- for paid transactions and redeemed promo codes, after account deletion your plaintext email is erased while an irreversible anonymized SHA-256 operation identifier is retained for up to 3 years solely for tax accounting and fraud/promo abuse prevention.

## 5. Local CLI Subscriptions, Mini-Model, and Third-Party AI Providers
5.1. When using IDEal Free Pool, OpenRouter, custom BYOK API keys, the optional auxiliary Mini-Model (fast explore scout and conversation compaction, disabled by default), and official local CLIs (Google Antigravity CLI, Claude Code CLI, OpenAI Codex CLI), requests travel directly from your device to the respective providers without transiting through IDEal servers.
5.2. Data handled by third-party AI providers is governed by their respective privacy policies. IDEal does not act as a proxy server for your prompts or source code.

## 6. Optional Google Drive Cloud Sync and Gmail Widget
6.1. You may optionally connect your personal Google account using OAuth 2.0 PKCE to back up and restore settings across your devices.
6.2. Synchronization happens directly between your PC and the dedicated IDEal folder (drive.file, with seamless migration/fallback from the hidden appDataFolder) inside your personal Google Drive. Your OAuth refresh_token is stored locally under Windows DPAPI protection.
6.3. You may also optionally grant read-only access to Gmail (gmail.readonly) to power the built-in Gmail widget. The publisher of IDEal has zero access to your Google Drive, emails, or Google account. You can disconnect and revoke access at any time in IDEal Profile settings or your Google Account security page.

## 7. Age Restrictions and Children's Privacy
7.1. Basic use of the IDEal software is permitted for individuals aged 16 or older (or aged 14 and older with parental/guardian consent), while purchasing a paid IDEal in deal subscription requires being 18 or older (full legal capacity) or having prior consent of parents or legal guardians.
7.2. The Publisher does not knowingly collect personal data from individuals under 16 years of age and will promptly delete any such data upon receiving notice at ideal.hrnss@gmail.com.

## 8. Auto-Updates and Safe Diagnostics
8.1. Every 4 hours (and upon manual check), IDEal sends an anonymous HTTPS GET request to the public latest.json manifest on GitHub Releases (https://github.com/ideal-hrnss/IDEal-releases) without sending personal data.
8.2. The optional Export Diagnostics tool generates a local JSON bundle containing OS/hardware summary and up to 300 journal lines, automatically redacting API keys, tokens, proxy credentials, DPAPI blobs, emails, and Windows user paths. Nothing is uploaded automatically.

## 9. Your Rights and Self-Service Data Deletion
9.1. You have the right to request access to, correction of, withdrawal of consent for, or permanent deletion of your license account and registered device records.
9.2. Self-service deletion is available directly inside IDEal (Settings -> About IDEal -> Data Deletion and Profile -> Data Deletion):
- delete account data from the license server via a confirmed 6-digit Email OTP code, which automatically cancels active Lava.top auto-renewal, removes subscriptions, devices, checkout_sessions, and email_otps records, and clears the local license token;
- wipe local data on this PC (chat sessions, notes, and Windows DPAPI encrypted provider/proxy/Telegram credentials).
9.3. You may also email ideal.hrnss@gmail.com from your registered email address. Written requests are fulfilled within 10 business days.
