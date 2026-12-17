import type { EmailTemplate, SerializedBlock } from '../types/template';

const LEGACY_ASSET_SERVER = 'http://localhost:8089/api/internal/content/templates/assets/';
const BUNDLED_IMAGES = new Map<string, { file: string; alt?: string }>([
  [`${LEGACY_ASSET_SERVER}a7403da8-bac6-4943-9dda-5014c12f6d79_pre7.png`, {
    file: 'product-launch.png',
    alt: 'Graphite desktop productivity dial on a pink display stand',
  }],
  [`${LEGACY_ASSET_SERVER}asset_08218199d69b494086821965bf4876cc`, {
    file: 'holiday-greetings.png',
    alt: 'Blue and ivory gift boxes with an evergreen sprig',
  }],
  [`${LEGACY_ASSET_SERVER}asset_4ffae4ee2b274de6bbe069311e984bd6`, {
    file: 'marketing-collection.png',
    alt: 'Canvas pouch, notebook, and ceramic vessel',
  }],
  ['https://placehold.co/37x37', { file: 'service-icon.svg' }],
  ['https://placehold.co/34x35', { file: 'vision-icon.svg' }],
  ['https://placehold.co/13x12', { file: 'arrow-icon.svg' }],
  ['https://placehold.co/336x334', { file: 'testimonial-portrait.png' }],
]);

function resolveSampleImage(url: string, alt?: string | null) {
  const source = url.trim();
  const asset = source === 'https://placehold.co/37x37' && alt === 'Face Recognition'
    ? { file: 'face-icon.svg' }
    : BUNDLED_IMAGES.get(source);
  return asset && {
    src: `${import.meta.env.BASE_URL}sample-assets/${asset.file}`,
    alt: asset.alt,
  };
}

export function replaceSampleHtmlImages(html: string): string {
  if (typeof document === 'undefined' ||
      (!html.includes(LEGACY_ASSET_SERVER) && !html.includes('https://placehold.co/'))) {
    return html;
  }

  const fragment = document.createElement('template');
  fragment.innerHTML = html;
  let changed = false;
  for (const image of fragment.content.querySelectorAll('img[src]')) {
    const asset = resolveSampleImage(image.getAttribute('src') ?? '', image.getAttribute('alt'));
    if (asset) {
      image.setAttribute('src', asset.src);
      if (asset.alt && !image.hasAttribute('alt')) {
        image.setAttribute('alt', asset.alt);
      }
      changed = true;
    }
  }
  return changed ? fragment.innerHTML : html;
}

export function replaceSampleBlockImage<T extends SerializedBlock>(block: T): T {
  if (block.type === 'image') {
    const asset = resolveSampleImage(block.text, block.alt);
    return asset ? { ...block, text: asset.src, alt: block.alt ?? asset.alt } : block;
  }
  if (block.type === 'rawHtml') {
    const text = replaceSampleHtmlImages(block.text);
    return text === block.text ? block : { ...block, text };
  }
  return block;
}

export function replaceSampleImages(template: EmailTemplate): EmailTemplate {
  return { ...template, blocks: template.blocks.map(replaceSampleBlockImage) };
}
