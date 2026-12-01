// Research Brief issues, newest first. Each issue renders at
// /newsletter/<slug>. Prices, names and stock come from lib/products.js at
// render time, so an issue never shows a stale price.
//
// To add an issue: copy the object below, give it a new slug/number/date,
// and fill in the fields. Keep research language preclinical and
// descriptive ("studied for", "in rat studies"); no human-use or dosing claims.

export const ISSUES = [
  {
    slug: '2026-12-bpc-157',
    number: 1,
    date: '2026-12-01',
    label: 'Holiday Issue · Dec 2026',
    holiday: true,
    title: 'BPC-157',
    dek: 'A small peptide (15 amino acids) first found in human gastric juice. It’s one of the most studied peptides in lab research on tissue repair.',
    product: 'bpc-157',
    facts: [
      { label: 'Type', value: 'Peptide, 15 amino acids' },
      { label: 'Studied for', value: 'Tissue repair (preclinical)' },
    ],
    studiedHeading: 'What researchers study',
    studied: [
      { title: 'Blood-vessel growth.', body: 'Animal studies look at whether it helps new blood vessels form around an injury.' },
      { title: 'Tendons and ligaments.', body: 'Rat studies look at how injured tendons and ligaments heal.' },
      { title: 'The gut.', body: 'Because it comes from the stomach, a lot of research looks at the stomach and gut lining.' },
    ],
    keyStudy: {
      title: 'BPC-157 and tendon healing',
      citation: 'Chang et al. · Journal of Applied Physiology · 2011',
      did: 'Grew rat tendon cells in the lab, with and without BPC-157.',
      found: 'Cells moved and spread faster and survived stress better. They didn’t multiply faster.',
      url: 'https://pubmed.ncbi.nlm.nih.gov/?term=Chang+2011+BPC+157+tendon+outgrowth+cell+survival+migration',
      linkLabel: 'Find the study on PubMed',
    },
    relatedHeading: 'Often studied with',
    related: [
      { slug: 'tb-500', blurb: 'Studied for how cells move.' },
      { slug: 'wolverine-blend', blurb: 'BPC-157 + TB-500 in one vial.' },
    ],
    signoff: 'Happy holidays from the Forge Amino lab.',
  },
]

export function getIssue(slug) {
  return ISSUES.find(i => i.slug === slug) || null
}

export function formatIssueDate(iso) {
  return new Date(`${iso}T12:00:00Z`).toLocaleDateString('en-US', { month: 'long', day: 'numeric', year: 'numeric', timeZone: 'America/Chicago' })
}
