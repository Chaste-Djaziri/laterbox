import { defineCloudflareConfig } from '@opennextjs/cloudflare';

// The dashboard is fully dynamic/client-driven, so the default (no persistent
// incremental cache) is sufficient. Add an R2 incremental cache here if ISR is
// introduced later: https://opennext.js.org/cloudflare/caching
export default defineCloudflareConfig({});
