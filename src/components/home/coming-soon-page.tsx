import Image from "next/image";
import Link from "next/link";
import { ArrowDown, ArrowUpRight, Instagram, Music2, Facebook, Sparkles } from "lucide-react";

const tiktokUrl = "https://www.tiktok.com/@zorix992";
const instagramUrl = "https://www.instagram.com/zorix_992/";
const facebookUrl = process.env.NEXT_PUBLIC_FACEBOOK_URL;

export function ComingSoonPage() {
  return (
    <main className="min-h-screen overflow-hidden bg-[#f8f5f0] text-[#201c1a]">
      <div className="relative mx-auto flex min-h-screen max-w-[1600px] flex-col px-5 sm:px-8 lg:px-12">
        <header className="relative z-20 flex items-center justify-between py-5 sm:py-7">
          <Link href="/" aria-label="ZORIX home" className="inline-flex items-center">
            <Image src="https://res.cloudinary.com/uveuhfoo/image/upload/v1796844837/zorix/site/brand/logo-black-5e86e68c.webp" alt="ZORIX" width={220} height={120} priority className="h-[62px] w-auto object-contain sm:h-[78px]" />
          </Link>
          <span className="hidden items-center gap-2 text-[9px] font-semibold uppercase tracking-[.28em] text-[#81766e] sm:flex">
            <span className="h-1.5 w-1.5 rounded-full bg-[#a77c69]" /> A new chapter is unfolding
          </span>
          <a href="#stay-connected" className="border-b border-[#8e776a] pb-1 text-[9px] font-semibold uppercase tracking-[.2em] transition hover:text-[#9b6d5c]">
            Stay connected
          </a>
        </header>

        <section className="relative grid flex-1 items-center gap-10 pb-12 pt-3 lg:grid-cols-[.86fr_1.14fr] lg:gap-14 lg:pb-16">
          <div className="relative z-10 order-2 max-w-[590px] pb-5 lg:order-1 lg:pb-0">
            <div className="mb-7 inline-flex items-center gap-2 rounded-full border border-[#e3d9d0] bg-white/60 px-4 py-2 text-[9px] font-semibold uppercase tracking-[.22em] text-[#92796b]">
              <Sparkles size={12} strokeWidth={1.5} /> Coming soon
            </div>
            <p className="mb-5 text-[10px] font-semibold uppercase tracking-[.32em] text-[#a27b69]">The feeling of being you</p>
            <h1 className="font-serif text-[clamp(3.5rem,7.2vw,7.2rem)] leading-[.91] tracking-[-.065em] text-[#211c19]">
              Comfort, <em className="font-normal text-[#a77e6b]">reimagined.</em>
            </h1>
            <p className="mt-7 max-w-[420px] text-[13px] leading-7 text-[#766b64] sm:text-sm sm:leading-8">
              A thoughtful world of intimate essentials, made to celebrate comfort, confidence and the beauty of your everyday. Something special is on its way.
            </p>
            <div className="mt-9 flex flex-wrap items-center gap-4">
              <a href="#stay-connected" className="group inline-flex items-center gap-8 bg-[#211c19] px-6 py-4 text-[9px] font-semibold uppercase tracking-[.2em] !text-white transition-colors hover:bg-[#a77e6b] hover:!text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-[#a77e6b]">
                Follow our journey <ArrowUpRight size={15} className="transition-transform group-hover:translate-x-1 group-hover:-translate-y-1" />
              </a>
              <span className="text-[9px] uppercase tracking-[.18em] text-[#9a8d84]">Launching soon · zorix.fit</span>
            </div>
            <div className="mt-14 hidden items-center gap-4 text-[9px] uppercase tracking-[.22em] text-[#9a8d84] lg:flex">
              <span className="flex h-9 w-9 items-center justify-center rounded-full border border-[#d9cec5]"><ArrowDown size={14}/></span>
              A little more about us
            </div>
          </div>

          <div className="relative order-1 min-h-[390px] overflow-hidden bg-[#e8ddd4] sm:min-h-[520px] lg:order-2 lg:min-h-[690px]">
            <Image src="https://res.cloudinary.com/uveuhfoo/image/upload/v1796846005/zorix/site/banners/home-page-banner-4a66a312.webp" alt="ZORIX campaign banner" fill priority sizes="(max-width: 1024px) 100vw, 58vw" className="object-cover object-center" />
            <div className="absolute inset-0 bg-gradient-to-t from-[#211c19]/25 via-transparent to-white/5" />
            <div className="absolute bottom-5 left-5 flex items-center gap-3 text-white sm:bottom-8 sm:left-8">
              <span className="h-px w-8 bg-white/80" />
              <span className="text-[8px] font-medium uppercase tracking-[.26em]">Feel good in every moment</span>
            </div>
            <div className="absolute right-5 top-5 border border-white/65 bg-[#f8f5f0]/80 px-3 py-2 text-[8px] font-semibold uppercase tracking-[.2em] text-[#443932] backdrop-blur-sm sm:right-7 sm:top-7">
              Z · Est. 2026
            </div>
          </div>
        </section>

        <section id="story" className="grid gap-8 border-t border-[#e5dcd4] py-12 sm:py-16 lg:grid-cols-[1fr_1fr] lg:items-center lg:gap-16">
          <div className="relative min-h-[260px] overflow-hidden bg-[#e7ddd5] sm:min-h-[360px]">
            <Image src="https://res.cloudinary.com/uveuhfoo/image/upload/v1796844853/zorix/site/banners/about-page-banner-533caca2.webp" alt="ZORIX brand editorial" fill sizes="(max-width: 1024px) 100vw, 50vw" className="object-cover object-center" />
          </div>
          <div className="max-w-[510px]">
            <p className="mb-4 text-[9px] font-semibold uppercase tracking-[.28em] text-[#a27b69]">A new kind of everyday</p>
            <h2 className="font-serif text-4xl leading-[1.02] tracking-[-.045em] sm:text-6xl">Made for your <em className="font-normal text-[#a77e6b]">own rhythm.</em></h2>
            <p className="mt-6 text-[13px] leading-7 text-[#766b64] sm:text-sm sm:leading-8">
              ZORIX is being created around one simple idea: what you wear should feel as good as it looks. We are bringing together considered details, effortless style and comfort you can come back to.
            </p>
            <div className="mt-7 flex items-center gap-3 text-[9px] font-semibold uppercase tracking-[.2em] text-[#8f7567]">
              <span className="h-px w-8 bg-[#b99481]" /> The ZORIX point of view
            </div>
          </div>
        </section>

        <section className="relative mb-12 overflow-hidden bg-[#28211e] text-[#f8f5f0] sm:mb-16">
          <div className="absolute inset-0 opacity-35">
            <Image src="https://res.cloudinary.com/uveuhfoo/image/upload/v1796844967/zorix/site/banners/collection-banner-14-7b59965d.webp" alt="" fill sizes="100vw" className="object-cover object-center" />
          </div>
          <div className="absolute inset-0 bg-[#211c19]/65" />
          <div className="relative flex flex-col items-center px-6 py-14 text-center sm:py-20">
            <p className="mb-4 text-[9px] font-semibold uppercase tracking-[.3em] text-[#d7b7a5]">The wait will be worth it</p>
            <h2 className="max-w-2xl font-serif text-4xl leading-[1.02] tracking-[-.045em] sm:text-6xl">Your next favourite feeling is closer than you think.</h2>
            <p className="mt-5 max-w-lg text-[12px] leading-6 text-white/75 sm:text-sm">Follow ZORIX for first looks, behind-the-scenes moments and launch updates.</p>
            <a href="#stay-connected" className="mt-8 inline-flex items-center gap-5 border border-white/55 px-6 py-3.5 text-[9px] font-semibold uppercase tracking-[.2em] !text-white transition-colors hover:bg-white hover:!text-[#28211e] focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-4 focus-visible:outline-white">
              Find us on social <ArrowUpRight size={14}/>
            </a>
          </div>
        </section>

        <footer id="stay-connected" className="mt-auto border-t border-[#e5dcd4] py-8 sm:py-10">
          <div className="flex flex-col gap-7 sm:flex-row sm:items-end sm:justify-between">
            <div>
              <p className="text-[9px] font-semibold uppercase tracking-[.28em] text-[#a27b69]">Stay in the loop</p>
              <h2 className="mt-2 font-serif text-3xl tracking-[-.04em] sm:text-4xl">The story starts here.</h2>
              <p className="mt-2 text-[11px] text-[#887b72]">Follow along. We cannot wait to meet you.</p>
            </div>
            <div className="flex items-center gap-3">
              <a href={tiktokUrl} target="_blank" rel="noreferrer" aria-label="ZORIX on TikTok" className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d9cec5] !text-[#211c19] transition-colors hover:border-[#211c19] hover:bg-[#211c19] hover:!text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#a77e6b]"><Music2 size={17}/></a>
              <a href={instagramUrl} target="_blank" rel="noreferrer" aria-label="ZORIX on Instagram" className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d9cec5] !text-[#211c19] transition-colors hover:border-[#211c19] hover:bg-[#211c19] hover:!text-white focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-3 focus-visible:outline-[#a77e6b]"><Instagram size={17}/></a>
              {facebookUrl && <a href={facebookUrl} target="_blank" rel="noreferrer" aria-label="ZORIX on Facebook" className="flex h-11 w-11 items-center justify-center rounded-full border border-[#d9cec5] transition hover:border-[#211c19] hover:bg-[#211c19] hover:text-white"><Facebook size={17}/></a>}
              <span className="ml-2 text-[9px] uppercase tracking-[.16em] text-[#887b72]">@zorix992</span>
            </div>
          </div>
          <div className="mt-8 flex flex-col gap-2 border-t border-[#e5dcd4] pt-5 text-[8px] uppercase tracking-[.18em] text-[#a09288] sm:flex-row sm:items-center sm:justify-between">
            <span>© {new Date().getFullYear()} ZORIX. All rights reserved.</span>
            <span>Comfort · Confidence · Everyday</span>
          </div>
        </footer>
      </div>
    </main>
  );
}
