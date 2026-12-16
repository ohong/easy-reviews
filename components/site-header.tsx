"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { LogoMark } from "@/components/brand/logo-mark";
import { Icon } from "@/components/ui/icon";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogTitle,
  DialogTrigger,
} from "@/components/ui/dialog";

export function SiteHeader() {
  const business = usePathname() === "/for-business";
  return (
    <header className="relative z-10 flex items-center justify-between gap-1 px-[4.5%] py-4 sm:py-7">
      <Link
        href="/"
        className="flex min-h-11 items-center gap-1.5 whitespace-nowrap font-heading text-[clamp(1rem,5.1vw,1.4rem)] font-semibold tracking-[-.05em] sm:text-[1.65rem]"
      >
        <LogoMark className="h-auto w-[clamp(2.5rem,12vw,3.5rem)] sm:w-16" />
        Easy Reviews
      </Link>
      <nav className="flex items-center gap-0 text-sm sm:gap-6 font-medium">
        <Dialog>
          <DialogTrigger
            aria-label="How it works"
            className="grid min-h-11 min-w-11 place-items-center hover:underline hover:underline-offset-4"
          >
            <span className="hidden sm:block">How it works</span>
            <Icon name="help" className="size-5 sm:hidden" />
          </DialogTrigger>
          <DialogContent
            className="max-h-[calc(100dvh-2rem)] gap-6 overflow-y-auto rounded-3xl p-7 sm:max-w-md [@media(height<400px)]:gap-3 [@media(height<400px)]:p-4"
            showCloseButton={false}
          >
            <DialogTitle className="font-heading text-3xl tracking-tight">How it works</DialogTitle>
            <ol className="grid list-decimal gap-4 pl-5 text-base leading-relaxed marker:font-semibold marker:text-primary">
              <li>
                Type a business name and choose the right address, or paste a Google Maps link.
              </li>
              <li>Rate your visit and pick the details you want to include.</li>
              <li>
                Edit your draft, then copy it into Google and set your stars. Only you can post it.
              </li>
            </ol>
            <a
              className="text-center text-sm text-primary underline underline-offset-4"
              href="/terms.html"
              target="_blank"
              rel="noreferrer"
            >
              Terms and privacy
            </a>
            <DialogClose className="primary-action">Got it</DialogClose>
          </DialogContent>
        </Dialog>
        <Link
          href={business ? "/" : "/for-business"}
          className="flex min-h-11 items-center gap-2 whitespace-nowrap rounded-full border border-primary/30 px-3 text-[.8rem] transition-colors hover:bg-secondary sm:px-5 sm:text-sm"
        >
          <Icon
            name={business ? "arrow" : "store"}
            className={
              business
                ? "hidden min-[460px]:block size-4 rotate-180"
                : "hidden min-[460px]:block size-[18px]"
            }
          />
          {business ? "Write a review" : "For businesses"}
        </Link>
      </nav>
    </header>
  );
}
