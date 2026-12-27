# Hey Tribe: access

Every service Hey Tribe uses, who owns it, and the settings each needs (names only, never values).
Last checked 11 Dec 2026.

| Service | Account | Where the settings live | Setting names |
|---|---|---|---|
| GitHub | `Hey-Tribe/heytribe-app` | Actions secrets | `SUPABASE_ACCESS_TOKEN`, `EXPO_TOKEN`, `SUPABASE_DB_URL`, `BACKUP_PASSPHRASE` |
| Vercel | team Hey Tribe: `heytribe`, `heytribe-site`, `heytribe-admin` | Project settings › Environment Variables (server keys on `heytribe` only; the other two set `HT_API_ORIGIN`) | `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY`, `STRIPE_SECRET_KEY`, `STRIPE_WEBHOOK_SECRET`, `STRIPE_PRICE_ID`, `STRIPE_PRICE_ID_YEARLY`, `BILLING_SYNC_SECRET`, `CRON_SECRET`, `RESEND_API_KEY`, `RESEND_WEBHOOK_SECRET`, `EMAIL_FROM`, `ALERT_EMAIL`, `FORWARD_TO`, `ANTHROPIC_API_KEY`, `ANTHROPIC_MODEL`, `NEXT_PUBLIC_POSTHOG_KEY`, `NEXT_PUBLIC_POSTHOG_HOST`, `SENTRY_DSN`, `NEXT_PUBLIC_SENTRY_DSN`, `SENTRY_AUTH_TOKEN`, `SENTRY_ORG`, `SENTRY_PROJECT`, `VAPID_PUBLIC_KEY`, `VAPID_PRIVATE_KEY`, `APNS_KEY_ID`, `APNS_KEY_P8`, `APNS_TEAM_ID`, `APNS_BUNDLE_ID`, `APNS_SANDBOX`, `FCM_SERVICE_ACCOUNT`, `EXPO_ACCESS_TOKEN`, `APPLE_TEAM_ID`, `APPLE_BUNDLE_ID`, `APPLE_PRODUCT_ID`, `APPLE_PRODUCT_ID_YEARLY`, `APPLE_SERVICES_ID`, `APPLE_SIGNIN_KEY_ID`, `APPLE_SIGNIN_KEY_P8`, `GOOGLE_PLAY_PACKAGE`, `GOOGLE_PLAY_SERVICE_ACCOUNT`, `GOOGLE_RTDN_SECRET`, `ANDROID_PACKAGE`, `ANDROID_CERT_SHA256`, `MIN_SUPPORTED_APP_VERSION`, `PREMIUM_LIMITS`, `SITE_URL`, `HT_API_ORIGIN`, `UPTIME_SITE`, `UPTIME_ADMIN` |
| Supabase | project `ayafbypcbsfmqckuwqom` | | |
| Stripe | Hey Tribe production: live mode, Squared Away Labs LLC (verified Dec 27, 2026) | Vercel settings above; live webhook `we_1UcrTd5TFbyxT2b0c6ucZE5k` sends to `https://www.heytribe.app/api/stripe-webhook` | |
| App Store / Google Play | direct billing (no RevenueCat) | Vercel settings above | |
| Expo / EAS | project `22857876-d5ee-41b1-9e55-90c106eab2c9` | EAS environment | `EXPO_PUBLIC_POSTHOG_KEY`, `EXPO_PUBLIC_SENTRY_DSN` |
| Resend | domain heytribe.app (verified) | | |
| PostHog | shared Squared Away Labs project | | `app = hey-tribe` |
| Sentry | Squared Away Labs org | | |

## Missing

- `SUPABASE_DB_URL` and `BACKUP_PASSPHRASE` (GitHub secrets): the daily backup cannot run without them.
- RevenueCat project (when phone purchases move to it).
