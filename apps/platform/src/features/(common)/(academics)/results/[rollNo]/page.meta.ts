import type { Metadata } from "~/lib/seo";

export type Props = {
  params: { rollNo: string };
  searchParams?: { update?: string; new?: string };
};

export async function generateMetadata({ params }: Props): Promise<Metadata> {
  const { rollNo } = params;
  return {
    title: `${rollNo} | Academic Performance`,
    description: `Detailed academic results and performance analysis for ${rollNo}`,
    alternates: { canonical: `/results/${rollNo}` },
    robots: {
      index: false,
      follow: false,
      googleBot: { index: false, follow: false },
    },
  };
}
