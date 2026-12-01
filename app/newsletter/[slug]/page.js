import Link from 'next/link'
import Image from 'next/image'
import { notFound } from 'next/navigation'
import { ISSUES, getIssue, formatIssueDate } from '../../../lib/newsletterIssues'
import { getProductBySlug } from '../../../lib/products'
import AddToCartButton from '../../../components/AddToCartButton'
import NewsletterSignup from '../../../components/NewsletterSignup'

export const dynamicParams = false
export function generateStaticParams() {
  return ISSUES.map(i => ({ slug: i.slug }))
}

export function generateMetadata({ params }) {
  const issue = getIssue(params.slug)
  if (!issue) return {}
  const title = `${issue.title}: Research Brief #${issue.number}`
  return {
    title,
    description: issue.dek,
    alternates: { canonical: `https://www.forgeamino.com/newsletter/${issue.slug}` },
    openGraph: { title, description: issue.dek, url: `https://www.forgeamino.com/newsletter/${issue.slug}`, type: 'article' },
  }
}

const usd = n => `$${Number(n).toFixed(2)}`
const MONO = 'font-mono text-[11px] tracking-[0.12em] uppercase'
const DOT = ['bg-[#E0443E]', 'bg-[#3FA36B]', 'bg-[#D9B26A]']
const BULBS = ['bg-[#E0443E] shadow-[0_0_10px_#E0443E]', 'bg-[#D9B26A] shadow-[0_0_10px_#D9B26A]', 'bg-[#3FA36B] shadow-[0_0_10px_#3FA36B]', 'bg-[#F3EFE8] shadow-[0_0_10px_#F3EFE8]']

export default function IssuePage({ params }) {
  const issue = getIssue(params.slug)
  if (!issue) notFound()
  const product = getProductBySlug(issue.product)
  const related = issue.related.map(r => ({ ...r, p: getProductBySlug(r.slug) })).filter(r => r.p && !r.p.hidden)

  return (
    <div className="bg-[#060607] px-3 py-8 sm:py-12">
      <article className="max-w-[680px] mx-auto bg-[#111113] border border-[#26262A] rounded-xl overflow-hidden text-[#C9C5BE] leading-relaxed">

        {issue.holiday && (
          <div className="relative bg-[#0B0B0C] pt-3.5 pb-1 text-center whitespace-nowrap overflow-hidden" aria-hidden="true">
            <div className="absolute left-0 right-0 top-[14px] h-[2px] bg-[#2A2A2E]" />
            {Array.from({ length: 12 }, (_, i) => (
              <i key={i} className={`relative inline-block w-2.5 h-3.5 mx-3.5 rounded-[50%_50%_50%_50%/40%_40%_60%_60%] ${BULBS[i % 4]}`} />
            ))}
          </div>
        )}

        <div className={`flex flex-col sm:flex-row sm:justify-between gap-1 px-5 sm:px-8 py-4 bg-[#0B0B0C] border-b border-[#26262A] text-[#9A968F] ${MONO}`}>
          <Link href="/newsletter" className="hover:text-white">Forge Amino · Research Brief #{issue.number}</Link>
          <span className="text-[#D9B26A]">{issue.holiday ? '❄ ' : ''}{issue.label}</span>
        </div>

        <header className="px-5 sm:px-8 pt-10 pb-9 bg-[#0B0B0C] bg-[radial-gradient(circle_at_85%_10%,rgba(224,68,62,.18),transparent_45%)]">
          <p className={`${MONO} text-[12px] text-[#E0443E]`}>This week&apos;s compound {issue.holiday && <span className="text-[#D9B26A]">✦ Season&apos;s greetings</span>}</p>
          <h1 className="text-white font-black text-5xl sm:text-6xl leading-none tracking-tight mt-3">{issue.title}</h1>
          <p className="text-lg sm:text-[19px] mt-4">{issue.dek}</p>
          <p className="text-xs text-[#9A968F] mt-3">{formatIssueDate(issue.date)}</p>
          {product?.image && (
            <div className="mt-7 rounded-lg bg-[#F3EFE8] flex items-center justify-center h-[240px] relative overflow-hidden">
              <Image src={product.image} alt={product.name} width={220} height={220} className="h-[210px] w-auto object-contain" />
            </div>
          )}
        </header>
        <div className="h-1.5 bg-[repeating-linear-gradient(135deg,#E0443E_0_12px,#F3EFE8_12px_24px)]" aria-hidden="true" />

        <dl className="grid grid-cols-1 sm:grid-cols-2 border-b border-[#26262A]">
          {issue.facts.map((f, i) => (
            <div key={f.label} className={`px-5 sm:px-8 py-4 ${i === 0 ? 'border-b sm:border-b-0 sm:border-r border-[#26262A]' : ''}`}>
              <dt className={`${MONO} text-[#9A968F]`}>{f.label}</dt>
              <dd className="text-white font-semibold mt-1">{f.value}</dd>
            </div>
          ))}
        </dl>

        <section className="px-5 sm:px-8 pt-9">
          <h2 className="text-white font-bold text-2xl">{issue.studiedHeading} {issue.holiday && <span className="text-[#D9B26A] text-lg">❄</span>}</h2>
          <ol className="mt-5 grid gap-3.5">
            {issue.studied.map((s, i) => (
              <li key={i} className="flex gap-3.5 items-start">
                <span className={`flex-none w-7 h-7 rounded-full grid place-items-center font-mono text-xs font-semibold text-[#111] ${DOT[i % 3]}`}>{i + 1}</span>
                <p><b className="text-white">{s.title}</b> {s.body}</p>
              </li>
            ))}
          </ol>
        </section>

        <div className="mx-5 sm:mx-8 mt-8 p-5 sm:p-6 bg-[#1A1A1D] rounded-lg border-l-4 border-[#E0443E]">
          <p className={`${MONO} text-[#D9B26A]`}>✦ Key study</p>
          <h3 className="text-white font-bold text-lg leading-snug mt-2">{issue.keyStudy.title}</h3>
          <p className="text-[13px] text-[#9A968F] mt-1">{issue.keyStudy.citation}</p>
          <p className="mt-3"><b className="text-white">What they did:</b> {issue.keyStudy.did}</p>
          <p className="mt-1.5"><b className="text-white">What they found:</b> {issue.keyStudy.found}</p>
          <a href={issue.keyStudy.url} target="_blank" rel="noopener noreferrer" className="inline-block mt-3 font-semibold text-[#E0443E] hover:underline">
            {issue.keyStudy.linkLabel} →
          </a>
        </div>

        {related.length > 0 && (
          <section className="px-5 sm:px-8 pt-9">
            <h2 className="text-white font-bold text-2xl">{issue.relatedHeading}</h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5 mt-5">
              {related.map((r, i) => (
                <div key={r.slug} className={`p-4 sm:p-5 border border-[#26262A] rounded-lg border-t-[3px] ${i % 2 ? 'border-t-[#E0443E]' : 'border-t-[#3FA36B]'}`}>
                  <Link href={`/shop/p/${r.p.slug}`} className="text-white font-bold hover:underline">{r.p.name}</Link>
                  <p className="text-sm mt-1">{r.blurb}</p>
                  <div className="flex items-center justify-between gap-3 mt-3">
                    <span className="font-mono text-[13px] text-[#E0443E]">{usd(r.p.price)}</span>
                    <AddToCartButton product={r.p} className="text-xs font-bold tracking-wider uppercase px-3 py-2 rounded-md border border-[#D9B26A] text-[#D9B26A] hover:bg-[#D9B26A]/10 disabled:opacity-50" />
                  </div>
                </div>
              ))}
            </div>
          </section>
        )}

        {product && (
          <div className="px-5 sm:px-8 py-9 text-center">
            <AddToCartButton product={product}
              className="inline-block px-8 py-4 bg-[#E0443E] text-white font-semibold rounded-md shadow-[0_0_0_3px_#111113,0_0_0_4px_#D9B26A] hover:brightness-110 disabled:opacity-60">
              Add {product.qbo_name || product.name} to cart · {usd(product.price)}
            </AddToCartButton>
            <p className="mt-4 text-[13px] text-[#9A968F]">
              <Link href={`/shop/p/${product.slug}`} className="text-[#D9B26A] hover:underline">Product page</Link>
              {' · '}
              <Link href="/lab-results" className="text-[#D9B26A] hover:underline">Lab results (COA)</Link>
              {' · '}Free FedEx 2-Day on orders $250+
            </p>
          </div>
        )}

        <div className="mx-5 sm:mx-8 mb-8 p-5 sm:p-6 rounded-lg border border-dashed border-[#D9B26A] bg-[#D9B26A]/[.06]">
          <p className={`${MONO} text-[#D9B26A]`}>Get the next issue</p>
          <p className="text-white font-semibold mt-1 mb-3">Free every week, plus 15% off one order when you sign up.</p>
          <NewsletterSignup source="issue" variant="dark" />
        </div>

        {issue.signoff && (
          <div className="px-5 sm:px-8 pb-8 text-center">
            <div className="tracking-[0.5em] text-[#3A3A3F]" aria-hidden="true">❄ ✦ ❄</div>
            <p className="text-[#F3EFE8] font-bold text-xl mt-1.5">{issue.signoff}</p>
          </div>
        )}

        <footer className="px-5 sm:px-8 pt-6 pb-8 bg-[#0B0B0C] border-t border-[#26262A] text-[11px] leading-relaxed text-[#8C887F]">
          <p>
            All products are intended exclusively for research and development purposes and are strictly not for human consumption or therapeutic use.
            Not approved by the FDA; not intended to diagnose, treat, cure, or prevent any disease. Research summaries describe published preclinical findings and are not health claims.
          </p>
        </footer>
        <div className="h-1.5 bg-[repeating-linear-gradient(135deg,#1E4A36_0_12px,#D9B26A_12px_24px)]" aria-hidden="true" />
      </article>
    </div>
  )
}
