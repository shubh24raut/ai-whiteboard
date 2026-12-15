import Image, { type StaticImageData } from "next/image";

/** A picture of the app that matches the visitor's light or dark theme. */
export function Screenshot({
  light,
  dark,
  alt,
  preload,
  sizes,
}: {
  light: StaticImageData;
  dark: StaticImageData;
  alt: string;
  preload?: boolean;
  sizes: string;
}) {
  const shared = { sizes, preload };
  return (
    <div className="overflow-hidden rounded-xl border shadow-xl">
      <Image
        src={light}
        alt={alt}
        {...shared}
        className="h-auto w-full dark:hidden"
      />
      <Image
        src={dark}
        alt={alt}
        {...shared}
        className="hidden h-auto w-full dark:block"
      />
    </div>
  );
}
