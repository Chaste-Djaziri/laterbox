import type { MetadataRoute } from 'next';

export default function robots(): MetadataRoute.Robots {
  // Allow app pages to be crawled so their noindex headers can be observed.
  return {
    rules: {
      userAgent: '*',
      disallow: ['/api/'],
    },
  };
}
