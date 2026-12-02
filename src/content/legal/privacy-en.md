# IDEal Privacy Policy

Effective Date: December 1, 2026
Product & Service: IDEal (Windows desktop application and official website https://ideal-hrnss.github.io/)
Data Controller: Self-employed individual Batrakov Ilya Antonovich (Professional Income Tax payer, Republic of Belarus, UNP: BE9308509)
Customer Support & Privacy Contact: ideal.hrnss@gmail.com
Official Telegram Channel: https://t.me/IDEal_harness

## 1. General Provisions and Legal Bases
1.1. This Privacy Policy defines how personal data of Users of the IDEal software and online resources ("Service") is collected, processed, stored, and protected in accordance with Law of the Republic of Belarus No. 99-Z on Personal Data Protection, Russian Federal Law No. 152-FZ, and the EU GDPR. By using the Service, you confirm that you have read this Privacy Policy.
1.2. Personal data is processed on the basis of User consent, performance of a contract (Public Offer) to provide the Service and the IDEal in deal subscription, compliance with legal obligations, and other lawful grounds under applicable law.
1.3. Your email address is used strictly for subscription identification, transactional one-time verification codes (OTP), payment receipts, and license status notices. Marketing or promotional emails are never sent without separate explicit consent.

## 2. Categories of Data Processed and Local-First Architecture
2.1. Depending on the features you use, the Data Controller may process only the minimum necessary data:
- contact and account identifiers (email address, and profile name/ID if you voluntarily sign in via Google or contact support);
- order, redeemed promo code, and subscription records (plan, status, expiration date, auto-renewal flag);
- payment status metadata received from payment providers (transaction ID, amount, currency, payment status);
- anonymized technical device identifiers (device_id used to enforce the 3-device limit);
- information voluntarily submitted when contacting Customer Support.
2.2. The Data Controller never asks for personal account passwords, card PIN/CVV codes, SMS banking codes, cryptocurrency wallet seed phrases, or other confidential credentials.
2.3. Local-First PC Privacy: Third-party API keys, proxy passwords, Telegram bot tokens, and MCP secrets are stored strictly locally on your Windows PC encrypted via Windows DPAPI. Chat history, source code, notes, and the local SQLite database remain exclusively on your computer - the Data Controller has zero access to them.

## 3. Purposes of Processing
3.1. Personal data is processed strictly to:
- provide access to IDEal software, digital features, and subscriptions;
- identify your license account and manage up to 3 active devices;
- process payments and manage orders and subscriptions;
- provide technical and customer support;
- ensure Service security and prevent fraud and abuse;
- improve Service reliability and comply with applicable tax and legal requirements.

## 4. Third-Party Disclosures and Subprocessors
4.1. The Data Controller never sells User personal data to third parties or data brokers.
4.2. Data may be shared with payment, cloud, and transactional service providers strictly to the extent necessary to operate the Service:
1. Yandex Cloud / YDB Serverless (Russian Federation) - cloud storage of subscription records, promo codes, checkout sessions, and the 3-device limit.
2. Lava.top (Lavalane LTD) - payment processing for RUB/USD bank cards and SBP and signed webhook delivery of payment status.
3. RollyPay (OMNEXIS TECH LTD) - cryptocurrency payment processing (USDT and supported networks, CryptoBot, xRocket) and voluntary crypto donations with signed webhook status notifications.
4. Resend (Plus Five Five, Inc., United States, api.resend.com) - cross-border transfer of solely your email address to deliver transactional 6-digit one-time verification codes (OTP) for sign-in and data deletion.
4.3. Disclosure of data to public or government authorities occurs strictly in the cases and procedures required by applicable law.

## 5. Payment Data
5.1. Bank card payments, SBP transfers, cryptocurrency transactions, and payment credentials are processed directly by external payment providers (Lava.top and RollyPay) on their secure checkout pages.
5.2. The Data Controller never collects, receives, or stores full payment card numbers (PAN, CVV/CVC) or private cryptocurrency keys of Users.

## 6. Data Retention and Security Measures
6.1. Personal data is retained only for as long as necessary to fulfill processing purposes or comply with applicable law:
- one-time 6-digit verification codes (email_otps) - up to 10 minutes (automatic TTL expiration or immediate deletion upon verification);
- technical payment webhook idempotency logs (webhook_events) - 90 days (automatic TTL cleanup);
- active subscription records (email, bound device_id records, status, expiration) - for the duration of Service use until deleted by the User;
- after account deletion, plaintext email is erased while an irreversible anonymized SHA-256 hash of paid operations or redeemed promo codes is retained for up to 3 years solely for tax accounting and fraud prevention.
6.2. Reasonable technical and organizational safeguards (TLS encryption, Ed25519 and HMAC-SHA256 signatures, Windows DPAPI, strict access controls) are maintained to protect data against loss, alteration, disclosure, or unauthorized access.

## 7. Third-Party Model Providers, Google API User Data Policy, and Limited Use Compliance
7.1. Requests to IDEal Free Pool, OpenRouter, custom BYOK keys, the optional Mini-Model, and official local CLIs (Google Antigravity CLI, Claude Code CLI, OpenAI Codex CLI) travel directly from your PC to those providers without transiting prompts or source code through IDEal servers.
7.2. Google API Services User Data Disclosure (Access, Usage, Sharing, Storage, Retention & Deletion):
- Google User Data Accessed: Only when explicitly initiated by the User via Google OAuth 2.0 consent, IDEal accesses: (a) basic account identity (`openid`, `email`, `profile`: email address, display name, and profile avatar URL); (b) optional app-scoped Google Drive folder files (`drive.file`, solely for user-triggered IDEal settings backup and restore); (c) optional read-only Gmail Primary inbox metadata/messages (`gmail.readonly`, solely when the User enables the local Gmail inbox widget on their own PC); and (d) optional user-authorized Google AI subscription quota (`generative-language.peruserquota`, solely to run user-prompted software engineering assistance from the User's PC).
- How Google User Data Is Used: Google User Data is used exclusively inside the desktop IDE on the User's local Windows computer to display the signed-in profile, bind the User's software license, sync user-selected IDEal preferences to the User's own Google Drive, render the local Gmail widget, or execute user-requested coding prompts.
- Zero Selling, Zero Advertising, Zero Model Training: Google User Data is never sold, never transferred to data brokers or advertising platforms, never used for personalized or targeted advertising, and never used by IDEal to train generalized machine learning or foundation models.
- Data Storage & Protection: Google OAuth access tokens, refresh tokens, and DPoP keys are stored strictly locally on the User's Windows computer encrypted via Windows DPAPI bound to the OS user account (never stored on IDEal cloud servers). All communications with Google APIs occur directly from the User's PC over encrypted HTTPS (TLS 1.2/1.3) with PKCE (S256).
- Data Retention, Deletion & Revocation: Local Google User Data remains on the User's PC only while connected and can be permanently wiped in 1 click at any time inside IDEal (Profile -> Sign Out or Settings -> Data Deletion), and Users can revoke IDEal's access at any time at https://myaccount.google.com/permissions.
- Google Limited Use Compliance: IDEal's use and transfer to any other app of information received from Google APIs will adhere to the Google API Services User Data Policy (https://developers.google.com/terms/api-services-user-data-policy), including the Limited Use requirements.
7.3. Auto-update checks perform anonymous HTTPS GET requests to latest.json on GitHub Releases without personal data, and the local Export Diagnostics tool redacts keys, tokens, emails, and OS user paths before saving locally.

## 8. Age Restrictions
8.1. Basic use of IDEal is permitted for individuals aged 16+ (or 14+ with guardian consent), and paid subscriptions require being aged 18+ or having prior parental/guardian consent. Data of individuals under 16 is never knowingly collected and is promptly deleted upon notice to ideal.hrnss@gmail.com.

## 9. User Rights and Self-Service Data Deletion
9.1. You have the right to request access to, correction of, withdrawal of consent for, or deletion of your personal data and bound device records.
9.2. Self-service deletion is available directly inside IDEal (Settings -> About IDEal -> Data Deletion and Profile -> Data Deletion) via a 6-digit Email OTP code (automatically canceling active Lava.top auto-renewal and erasing server records), or by contacting Customer Support at ideal.hrnss@gmail.com (processed within 10 business days).

## 10. Policy Changes and Contact Information
10.1. The Data Controller may update this Privacy Policy to reflect legal, functional, or provider changes. The current version is permanently published at https://ideal-hrnss.github.io/privacy/ and inside the IDEal application.
10.2. Customer Support contacts for inquiries and privacy requests:
- Customer Support Email: ideal.hrnss@gmail.com
- Official Telegram Channel: https://t.me/IDEal_harness
