import { mkdir, readFile, writeFile } from 'node:fs/promises';

const docs = [
  {
    slug: 'privacy-policy',
    sourcePath: '/tmp/postmypost_privacy_live.html',
    fallbackUrl: 'https://postmypost.io/privacy-policy/',
    pageUrl: 'https://postmypost.github.io/legal/privacy-policy/',
    canonical: 'https://postmypost.io/privacy-policy/',
  },
  {
    slug: 'terms-of-service',
    sourcePath: '/tmp/postmypost_terms_live.html',
    fallbackUrl: 'https://postmypost.io/terms-of-use/',
    pageUrl: 'https://postmypost.github.io/legal/terms-of-service/',
    canonical: 'https://postmypost.io/terms-of-use/',
  },
];

for (const doc of docs) {
  const liveHtml = applyCompanyRequisites(await loadSource(doc));
  const title = extract(liveHtml, /<title>([\s\S]*?)<\/title>/i) || 'Postmypost Legal Document';
  const description = extract(liveHtml, /<meta\s+name=["']description["']\s+content=["']([^"']*)["'][^>]*>/i) || '';
  const article = extract(liveHtml, /<article[^>]*class=["'][^"']*article[^"']*["'][^>]*>([\s\S]*?)<\/article>/i);
  const h1 = extract(liveHtml, /<h1[^>]*>([\s\S]*?)<\/h1>/i) || title;
  const body = sanitizeArticle(article || `<h1>${h1}</h1>`);
  const outputDir = new URL(`./${doc.slug}/`, import.meta.url);

  await mkdir(outputDir, { recursive: true });
  await writeFile(new URL('index.html', outputDir), renderPage({
    title: cleanText(title),
    description: cleanText(description),
    h1: sanitizeInline(h1),
    body,
    pageUrl: doc.pageUrl,
    canonical: doc.canonical,
  }));
}

await writeFile(new URL('./index.html', import.meta.url), renderIndex());
await writeFile(new URL('./robots.txt', import.meta.url), 'User-agent: *\nAllow: /\n');
await writeFile(new URL('./.nojekyll', import.meta.url), '');

async function loadSource(doc) {
  try {
    return await readFile(doc.sourcePath, 'utf8');
  } catch {
    const response = await fetch(doc.fallbackUrl, {
      headers: {
        'user-agent': 'PostmypostLegalGenerator/1.0',
      },
    });

    if (!response.ok) {
      throw new Error(`Failed to fetch ${doc.fallbackUrl}: ${response.status}`);
    }

    return await response.text();
  }
}

function renderIndex() {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="index,follow">
  <title>Postmypost Legal Documents</title>
  <link rel="stylesheet" href="style.css">
</head>
<body>
  <main class="page">
    <p class="brand">Postmypost</p>
    <h1>Legal Documents</h1>
    <nav class="doc-list" aria-label="Legal documents">
      <a href="privacy-policy/">Privacy Policy</a>
      <a href="terms-of-service/">Terms of Service</a>
    </nav>
  </main>
</body>
</html>
`;
}

function renderPage({ title, description, h1, body, pageUrl, canonical }) {
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="robots" content="index,follow">
  <title>${escapeHtml(title)}</title>
  <meta name="description" content="${escapeHtml(description)}">
  <link rel="canonical" href="${canonical}">
  <meta property="og:type" content="article">
  <meta property="og:site_name" content="Postmypost">
  <meta property="og:url" content="${pageUrl}">
  <meta property="og:title" content="${escapeHtml(title)}">
  <meta property="og:description" content="${escapeHtml(description)}">
  <link rel="stylesheet" href="../style.css">
</head>
<body>
  <main class="page">
    <p class="brand">Postmypost</p>
    <article class="document">
      <h1>${h1}</h1>
      ${body}
    </article>
  </main>
</body>
</html>
`;
}

function extract(value, pattern) {
  return value.match(pattern)?.[1]?.trim() || '';
}

function sanitizeArticle(value) {
  return value
    .replace(/<script[\s\S]*?<\/script>/gi, '')
    .replace(/<style[\s\S]*?<\/style>/gi, '')
    .replace(/\s(?:class|data-href|id)=["'][^"']*["']/gi, '')
    .replace(/<h1[\s\S]*?<\/h1>/i, '')
    .replace(/<(?!\/?(?:p|h2|h3|a|br|b|strong|em)\b)[^>]*>/gi, '')
    .replace(/<a\b([^>]*)>/gi, (tag, attrs) => {
      const href = attrs.match(/\shref=["']([^"']*)["']/i)?.[1] || '#';
      return `<a href="${escapeHtml(href)}">`;
    })
    .trim();
}

function sanitizeInline(value) {
  return value.replace(/<(?!\/?(?:b|strong|em)\b)[^>]*>/gi, '').trim();
}

function cleanText(value) {
  return value.replace(/<[^>]*>/g, ' ').replace(/\s+/g, ' ').trim();
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');
}

function applyCompanyRequisites(value) {
  return value
    .replaceAll('Post My Post LTD,', 'LLC “POSTMYPOST”')
    .replaceAll('Post My Post LTD', 'LLC “POSTMYPOST”')
    .replaceAll('Registration number: C24206679<br>Director: Ramlugon Khooshund', 'LLC “POSTMYPOST”,<br>BIN 260140021721<br>Director: Nikiforov Aleksandr')
    .replaceAll('Registration number: C24206679', 'LLC “POSTMYPOST”,<br>BIN 260140021721<br>Director: Nikiforov Aleksandr');
}
