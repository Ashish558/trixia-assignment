import seedTemplates from '../data/user_templates.json';
import type { EmailTemplate } from '../types/template';

const originalStyles = new Map(seedTemplates.map((template) => [template._id, template.styles]));
const SECTION_TEMPLATE_ID = 'tpl_5229af37d206415ab495a716116ead17';
const NEWSLETTER_ID = 'tpl_34481a4468f74f8f823b97ab09c1f445';
const PRODUCT_LAUNCH_ID = 'tpl_81b5dac08f83493daf22c8d406bbe5d3';
const ORIGINAL_PRODUCT_IMAGE = 'http://localhost:8089/api/internal/content/templates/assets/a7403da8-bac6-4943-9dda-5014c12f6d79_pre7.png';
const PRODUCT_IMAGE = `${import.meta.env.BASE_URL}sample-assets/product-launch.png`;
const newsletterBlocks = seedTemplates.find((template) => template._id === NEWSLETTER_ID)?.blocks ?? [];

const SAMPLE_SPACING = `
/* Responsive email spacing */
body {
  box-sizing: border-box;
  max-width: 640px;
  margin: 0 auto;
  padding: 36px 32px;
  overflow-wrap: anywhere;
}
body > h1 { margin: 0 0 20px; line-height: 1.2; }
body > p { margin: 0 0 18px; }
body > a.button { margin: 4px 0 0; }
body > img { max-width: 100%; height: auto; }
body > .footer { margin-top: 20px; }
table.columns td.column { padding: 0 12px 12px; }
table.columns td.column:first-child { padding-left: 0; }
table.columns td.column:last-child { padding-right: 0; }

@media screen and (max-width: 480px) {
  body { padding: 24px 18px; }
  body > h1 { font-size: 28px; }
  table.columns, table.columns tbody, table.columns tr, table.columns td.column {
    display: block;
    width: 100%;
  }
  table.columns td.column { box-sizing: border-box; padding-inline: 0; }
}
`.trim();

const SECTION_SPACING = `

/* Responsive sizing for this template's custom sections */
.services, .about, .testimonials, .pricing { padding: 36px 20px; }
.content-wrapper, .pricing-cards { gap: 22px; }
.card, .image-placeholder, .image-wrapper {
  box-sizing: border-box;
  max-width: 100%;
}
.image-placeholder { height: auto; aspect-ratio: 339 / 416; }
.portrait { height: auto; }
.circle-bg { max-width: 100%; }
.circle-gradient { max-width: calc(100% - 16px); }
.text-content, .testimonial-content { min-width: 0; }

@media screen and (max-width: 480px) {
  .services, .about, .testimonials, .pricing { padding: 24px 12px; }
  .text-content h2 { font-size: 28px; }
}
`;

const NEWSLETTER_STYLES = `
html { background: #edf2ee; }
body {
  box-sizing: border-box;
  max-width: 600px;
  margin: 24px auto;
  padding: 36px 34px 28px;
  border: 1px solid #dce6df;
  border-radius: 14px;
  background: #ffffff;
  color: #20382d;
  font-family: Arial, sans-serif;
  overflow-wrap: anywhere;
}
body > h1 {
  margin: 0 0 12px;
  color: #173c30;
  font-size: 34px;
  line-height: 1.12;
  letter-spacing: -0.03em;
}
body > p { margin: 0 0 24px; color: #47594f; font-size: 16px; line-height: 1.55; }
body > img { max-width: 100%; height: auto; border-radius: 8px; }
table.columns {
  width: calc(100% + 20px);
  margin: 0 -10px 22px;
  border-collapse: separate;
  border-spacing: 10px 0;
}
table.columns td.column {
  box-sizing: border-box;
  padding: 16px;
  border: 1px solid #d9e7dd;
  border-radius: 10px;
  background: #eff6f1;
  font-size: 15px;
  line-height: 1.45;
  vertical-align: top;
}
a.button {
  display: inline-block;
  padding: 12px 22px;
  border-radius: 8px;
  background: #235a44;
  color: #ffffff;
  font-weight: bold;
  text-decoration: none;
}
.divider { border-top: 1px solid #dce6df; margin: 24px 0 16px; }
.footer { color: #54665c; font-size: 13px; line-height: 1.5; }

@media screen and (max-width: 640px) {
  body { margin: 12px; }
}
@media screen and (max-width: 480px) {
  body { margin: 8px; padding: 24px 18px; }
  body > h1 { font-size: 28px; }
  table.columns { margin: 0 0 16px; }
  table.columns, table.columns tbody, table.columns tr, table.columns td.column {
    display: block;
    width: 100%;
  }
  table.columns td.column { padding: 12px 14px; }
  table.columns td.column + td.column { margin-top: 8px; }
}
`.trim();

export function hasBundledSample(templateId: string): boolean {
  return originalStyles.has(templateId);
}

export function replaceSampleImage(template: EmailTemplate): EmailTemplate {
  if (template._id !== PRODUCT_LAUNCH_ID) {
    return template;
  }

  return {
    ...template,
    blocks: template.blocks.map((block) =>
      block.type === 'image' && block.text.trim() === ORIGINAL_PRODUCT_IMAGE
        ? {
            ...block,
            text: PRODUCT_IMAGE,
            alt: block.alt ?? 'Graphite desktop productivity dial on a pink display stand',
          }
        : block,
    ),
  };
}

export function applySampleLayout(template: EmailTemplate): EmailTemplate {
  const original = originalStyles.get(template._id);
  if (original === undefined) {
    return template;
  }

  const sections = template._id === SECTION_TEMPLATE_ID ? SECTION_SPACING.trimEnd() : '';
  const spaced = `${original}\n\n${SAMPLE_SPACING}${sections}`;
  if (template._id === NEWSLETTER_ID && (template.styles === original || template.styles === spaced)) {
    // Recover the original reading order only when every block still has its sample content.
    const orderedBlocks = newsletterBlocks.map((sample) =>
      template.blocks.find((block) => block.type === sample.type && block.text === sample.text),
    );
    const blocks = template.blocks.length === orderedBlocks.length &&
      orderedBlocks.every((block) => block !== undefined) ? orderedBlocks : template.blocks;
    return { ...template, blocks, styles: NEWSLETTER_STYLES };
  }

  return template.styles === original ? { ...template, styles: spaced } : template;
}
