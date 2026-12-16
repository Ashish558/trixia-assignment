import seedTemplates from '../data/user_templates.json';
import type { EmailTemplate } from '../types/template';

const originalStyles = new Map(seedTemplates.map((template) => [template._id, template.styles]));
const SECTION_TEMPLATE_ID = 'tpl_5229af37d206415ab495a716116ead17';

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

export function applySampleLayout(template: EmailTemplate): EmailTemplate {
  // Upgrade original sample styles, including previously saved copies, while preserving CSS edits.
  if (originalStyles.get(template._id) !== template.styles) {
    return template;
  }

  const sections = template._id === SECTION_TEMPLATE_ID ? SECTION_SPACING.trimEnd() : '';
  return { ...template, styles: `${template.styles}\n\n${SAMPLE_SPACING}${sections}` };
}
