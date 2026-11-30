import type { Metadata } from "next";
import { CalendarDays, Clock, Mail, MapPin } from "lucide-react";
import { FaWhatsapp } from "react-icons/fa";

import { applyMailto, applyWhatsApp } from "@/lib/careers";
import { getOpenJobs } from "@/lib/cms/jobs";
import { getSiteSettings } from "@/lib/cms/site";
import type { JobOpening } from "@/lib/cms/types";
import { pageMetadata } from "@/lib/seo";

// A job leaves the page after its last day without anyone saving in the
// CMS, so the page is rebuilt at least hourly (saves rebuild it at once).
export const revalidate = 3600;

export async function generateMetadata(): Promise<Metadata> {
  const settings = await getSiteSettings();

  return pageMetadata(
    {
      title: "Careers",
      description: `Current job openings at ${settings.name}. Join a small team planning journeys across the Himalayas.`,
      path: "/careers",
    },
    settings
  );
}

/** "20 December 2026" from a `YYYY-MM-DD` day. */
function formatDay(day: string): string {
  return new Intl.DateTimeFormat("en-GB", {
    day: "numeric",
    month: "long",
    year: "numeric",
    timeZone: "Asia/Kolkata",
  }).format(new Date(`${day}T00:00:00+05:30`));
}

const APPLY_BUTTON =
  "inline-flex items-center justify-center gap-2 rounded-full px-5 py-3 text-[11px] font-bold uppercase tracking-[0.15em] transition-colors";

function JobCard({ job, email, whatsapp }: { job: JobOpening; email: string; whatsapp: string }) {
  return (
    <article className="rounded-[22px] border border-[#10264A]/10 bg-white p-6 shadow-[0_10px_35px_rgba(16,38,74,0.06)] sm:p-8">
      <h2 className="font-serif text-2xl font-medium text-[#10264A] sm:text-[1.75rem]">{job.title}</h2>

      <ul className="mt-3 flex flex-wrap gap-x-5 gap-y-2 text-sm text-[#10264A]/70">
        <li className="flex items-center gap-1.5">
          <MapPin size={15} className="text-[#C89A3D]" aria-hidden />
          {job.location}
        </li>
        <li className="flex items-center gap-1.5">
          <Clock size={15} className="text-[#C89A3D]" aria-hidden />
          {job.type}
        </li>
        {job.closesOn && (
          <li className="flex items-center gap-1.5">
            <CalendarDays size={15} className="text-[#C89A3D]" aria-hidden />
            Apply by {formatDay(job.closesOn)}
          </li>
        )}
      </ul>

      <div className="mt-5 space-y-4 leading-7 text-[#10264A]/85">
        {job.paragraphs.map((paragraph, index) => (
          <p key={index} className="whitespace-pre-line">
            {paragraph}
          </p>
        ))}
      </div>

      <p className="mt-6 text-sm text-[#10264A]/70">Send us your CV by email or WhatsApp.</p>

      <div className="mt-3 flex flex-col gap-3 sm:flex-row">
        <a
          href={applyMailto(email, job.title)}
          className={`${APPLY_BUTTON} bg-[#10264A] text-white hover:bg-[#1B3A6B]`}
        >
          <Mail size={15} aria-hidden />
          Apply by email
        </a>
        <a
          href={applyWhatsApp(whatsapp, job.title)}
          target="_blank"
          rel="noopener noreferrer"
          className={`${APPLY_BUTTON} border border-[#10264A]/25 text-[#10264A] hover:border-[#10264A]`}
        >
          <FaWhatsapp size={16} aria-hidden />
          Apply on WhatsApp
        </a>
      </div>
    </article>
  );
}

export default async function CareersPage() {
  const [settings, jobs] = await Promise.all([getSiteSettings(), getOpenJobs()]);

  return (
    <div className="min-h-screen bg-[#F8F7F3] pt-[82px]">
      <section className="relative overflow-hidden bg-[#10264A]">
        <div className="pointer-events-none absolute left-1/2 top-[-180px] h-[420px] w-[420px] -translate-x-1/2 rounded-full bg-[#C89A3D]/10 blur-3xl" />

        <div className="relative mx-auto max-w-6xl px-6 py-20 text-center md:py-24">
          <div className="mb-5 flex items-center justify-center gap-3">
            <span className="h-px w-10 bg-[#C89A3D]/70" />
            <p className="text-[10px] font-semibold uppercase tracking-[0.42em] text-[#D9B255]">Work with us</p>
            <span className="h-px w-10 bg-[#C89A3D]/70" />
          </div>

          <h1 className="font-serif text-[2.8rem] font-medium leading-tight tracking-[-0.025em] text-white sm:text-5xl md:text-6xl">
            Careers
          </h1>

          <p className="mx-auto mt-6 max-w-2xl text-base leading-7 text-white/75">
            We are a small team that plans journeys across the Himalayas. If you love the mountains and
            looking after travellers, we would like to hear from you.
          </p>
        </div>
      </section>

      <section className="mx-auto max-w-3xl px-5 py-12 sm:px-6 md:py-16">
        {jobs.length > 0 ? (
          <div className="space-y-6">
            {jobs.map((job) => (
              <JobCard key={job.id} job={job} email={settings.email} whatsapp={settings.phone.whatsapp} />
            ))}
          </div>
        ) : (
          <div className="rounded-[22px] border border-[#10264A]/10 bg-white p-8 text-center shadow-[0_10px_35px_rgba(16,38,74,0.06)]">
            <h2 className="font-serif text-2xl font-medium text-[#10264A]">No openings right now</h2>
            <p className="mt-3 leading-7 text-[#10264A]/75">
              We are not hiring at the moment. You can still write to us at{" "}
              <a
                href={`mailto:${settings.email}`}
                className="font-semibold text-[#10264A] underline hover:text-[#A97925]"
              >
                {settings.email}
              </a>{" "}
              and we will keep you in mind.
            </p>
          </div>
        )}
      </section>
    </div>
  );
}
