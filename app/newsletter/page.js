import Link from 'next/link'
import { ISSUES, formatIssueDate } from '../../lib/newsletterIssues'
import NewsletterSignup from '../../components/NewsletterSignup'

export const metadata = {
  title: 'The Research Brief: Weekly Peptide Research Newsletter',
  description: 'The Forge Amino Research Brief: one compound per issue, the published preclinical research behind it, and the COAs. Free every week.',
  alternates: { canonical: 'https://www.forgeamino.com/newsletter' },
}

export default function NewsletterIndex() {
  return (
    <div className="max-w-4xl mx-auto px-5 sm:px-8 py-12 sm:py-16">
      <p className="text-[11px] font-bold tracking-[0.25em] uppercase text-[#2196f3]">Forge Amino</p>
      <h1 className="text-4xl sm:text-5xl font-black text-[#0d1b2a] uppercase tracking-tight mt-2">The Research Brief</h1>
      <p className="text-gray-600 mt-4 max-w-2xl leading-relaxed">
        One compound per issue: what researchers study, a key published study in plain English, and what it&apos;s often studied with.
        Free every week. Sign up and get 15% off one order.
      </p>

      <div className="mt-8 bg-white rounded-xl shadow-sm border border-gray-100 p-5 sm:p-6 max-w-2xl">
        <NewsletterSignup source="newsletter_page" />
      </div>

      <h2 className="text-xl font-black text-[#0d1b2a] uppercase tracking-tight mt-14 mb-5 pb-3 border-b border-gray-200">Issues</h2>
      <ul className="grid gap-4">
        {ISSUES.map(issue => (
          <li key={issue.slug}>
            <Link href={`/newsletter/${issue.slug}`} className="group block bg-white rounded-xl border border-gray-100 shadow-sm p-5 sm:p-6 hover:border-[#2196f3] transition-colors">
              <p className="text-xs font-semibold tracking-widest uppercase text-gray-400">
                Issue #{issue.number} · {formatIssueDate(issue.date)}{issue.label ? ` · ${issue.label}` : ''}
              </p>
              <p className="text-2xl font-black text-[#0d1b2a] mt-1 group-hover:text-[#2196f3]">{issue.title}</p>
              <p className="text-sm text-gray-600 mt-1.5 leading-relaxed">{issue.dek}</p>
              <span className="inline-block mt-3 text-xs font-bold tracking-widest uppercase text-[#2196f3]">Read the issue →</span>
            </Link>
          </li>
        ))}
      </ul>

      <p className="text-xs text-gray-400 mt-10 leading-relaxed">
        All products are for research and development use only and not for human consumption. Research summaries describe published preclinical findings and are not health claims.
      </p>
    </div>
  )
}
