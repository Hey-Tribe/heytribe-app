import { watch } from "../../lib/api/_watch.js";
import { handleRevenueCatWebhook } from "../../lib/api/revenuecat-webhook.js";

// RevenueCat webhook: keeps public.subscriptions in sync with iOS and Android purchases.
// Point RevenueCat webhook at https://app.heytribe.app/api/revenuecat-webhook with Authorization: Bearer <REVENUECAT_WEBHOOK_SECRET>.
export default watch(handleRevenueCatWebhook);
