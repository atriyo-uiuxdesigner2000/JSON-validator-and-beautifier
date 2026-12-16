import type { SeoRouteConfig } from '../data/seoRoutes';

function setMetaContent(selector: string, content: string, createAttr?: { attr: 'name' | 'property'; key: string }) {
  let el = document.head.querySelector<HTMLMetaElement>(selector);
  if (!el && createAttr) {
    el = document.createElement('meta');
    el.setAttribute(createAttr.attr, createAttr.key);
    document.head.appendChild(el);
  }
  if (el) {
    el.setAttribute('content', content);
  }
}

export function syncSeoHead(route: SeoRouteConfig): void {
  document.title = route.metaTitle;

  setMetaContent('meta[name="description"]', route.metaDescription, {
    attr: 'name',
    key: 'description',
  });
  setMetaContent('meta[property="og:title"]', route.metaTitle, {
    attr: 'property',
    key: 'og:title',
  });
  setMetaContent('meta[property="og:description"]', route.metaDescription, {
    attr: 'property',
    key: 'og:description',
  });
  setMetaContent('meta[name="twitter:title"]', route.metaTitle, {
    attr: 'name',
    key: 'twitter:title',
  });
  setMetaContent('meta[name="twitter:description"]', route.metaDescription, {
    attr: 'name',
    key: 'twitter:description',
  });

  const canonicalUrl = `${window.location.origin}${route.path}`;
  setMetaContent('meta[property="og:url"]', canonicalUrl, {
    attr: 'property',
    key: 'og:url',
  });

  let canonicalLink = document.head.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonicalLink) {
    canonicalLink = document.createElement('link');
    canonicalLink.setAttribute('rel', 'canonical');
    document.head.appendChild(canonicalLink);
  }
  canonicalLink.setAttribute('href', canonicalUrl);

  // Inject or update FAQPage JSON-LD structured data
  const faqSchema = {
    '@context': 'https://schema.org',
    '@type': 'FAQPage',
    mainEntity: route.faqs.map((faq) => ({
      '@type': 'Question',
      name: faq.question,
      acceptedAnswer: {
        '@type': 'Answer',
        text: faq.answer.replace(/\*\*/g, ''),
      },
    })),
  };

  let faqScript = document.getElementById('faq-jsonld') as HTMLScriptElement | null;
  if (!faqScript) {
    faqScript = document.createElement('script');
    faqScript.id = 'faq-jsonld';
    faqScript.type = 'application/ld+json';
    document.head.appendChild(faqScript);
  }
  faqScript.textContent = JSON.stringify(faqSchema);
}
