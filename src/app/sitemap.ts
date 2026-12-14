import { MetadataRoute } from 'next';
import { LEGAL_ROUTES } from '@/config/legal';

export default function sitemap(): MetadataRoute.Sitemap {
  const baseUrl = 'https://admissionsintelligence.ai';

  return [
    {
      url: baseUrl,
      lastModified: new Date(),
      changeFrequency: 'weekly',
      priority: 1,
    },
    {
      url: `${baseUrl}/essay-wizard`,
      lastModified: new Date(),
      changeFrequency: 'monthly',
      priority: 0.8,
    },
    ...Object.values(LEGAL_ROUTES).map(path => ({
      url: `${baseUrl}${path}`,
      lastModified: new Date(),
      changeFrequency: 'yearly' as const,
      priority: 0.3,
    })),
  ];
}
