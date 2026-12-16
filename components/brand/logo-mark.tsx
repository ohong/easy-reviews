import Image from "next/image";

export function LogoMark({ className }: { className?: string }) {
  return (
    <Image
      src="/easy-reviews.webp"
      alt=""
      width={384}
      height={256}
      className={className}
      unoptimized
    />
  );
}
