import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { ToolWorkspace } from '@/components/tools/tool-workspace';
import { getTool, tools } from '@/lib/tools/catalog';

type Props = { params: Promise<{ slug: string }> };

export function generateStaticParams() {
  return tools.map((tool) => ({ slug: tool.slug }));
}

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) return { title: 'ابزار پیدا نشد' };
  return {
    title: tool.title,
    description: tool.description,
    alternates: { canonical: '/tools/' + tool.slug },
    openGraph: { title: tool.title + ' | AURORA', description: tool.description, type: 'website' },
  };
}

export default async function ToolPage({ params }: Props) {
  const { slug } = await params;
  const tool = getTool(slug);
  if (!tool) notFound();
  const structuredData = JSON.stringify({
    '@context': 'https://schema.org',
    '@type': 'SoftwareApplication',
    name: tool.title,
    description: tool.description,
    applicationCategory: 'BusinessApplication',
    operatingSystem: 'Any modern web browser',
  });

  return (
    <>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: structuredData }} />
      <article className="container-page py-10">
        <nav aria-label="مسیر صفحه" className="mb-8 text-xs text-ink-soft">
          <Link href="/" className="hover:text-sky-300">خانه</Link> / <Link href="/tools" className="hover:text-sky-300">ابزارها</Link> / <span aria-current="page">{tool.title}</span>
        </nav>
        <header className="mb-8 max-w-3xl">
          <p className="tool-eyebrow">{tool.category} / AURORA TOOL</p>
          <h1 className="mt-3 text-3xl font-black leading-tight sm:text-4xl">{tool.title}</h1>
          <p className="mt-4 text-sm leading-8 text-ink-soft">{tool.description}</p>
        </header>
        <section className="tool-workspace" aria-label={tool.title}>
          <ToolWorkspace slug={tool.slug} />
        </section>
        <section className="mt-10 max-w-3xl">
          <h2 className="text-xl font-extrabold">چطور از این ابزار استفاده کنید؟</h2>
          <ol className="mt-4 list-decimal space-y-3 pr-6 text-sm leading-8 text-ink-soft">
            {tool.steps.map((step, index) => <li key={index}>{step}</li>)}
          </ol>
          <h2 className="mt-8 text-lg font-bold">موارد استفاده</h2>
          <ul className="mt-3 space-y-2 text-sm leading-8 text-ink-soft">
            {tool.useCases.map((item) => <li key={item}>• {item}</li>)}
          </ul>
          <h2 className="mt-8 text-xl font-extrabold">دربارهٔ {tool.title}</h2>
          <p className="mt-3 text-sm leading-8 text-ink-soft">{tool.short} این ابزار برای انجام پردازش اصلی در مرورگر طراحی شده است؛ بنابراین داده‌هایی که وارد می‌کنید برای قابلیت‌های محلی به سرور ارسال نمی‌شوند.</p>
          <h2 className="mt-7 text-lg font-bold">عبارت‌های مرتبط</h2>
          <ul className="mt-3 flex flex-wrap gap-2">{tool.keywords.map((keyword) => <li className="tool-tag" key={keyword}>{keyword}</li>)}</ul>
        </section>
        <div className="mt-10"><Link href="/tools" className="btn btn-secondary">← بازگشت به همه ابزارها</Link></div>
      </article>
    </>
  );
}
