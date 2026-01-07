"use client";

import * as React from "react";
import Link from "next/link";
import Image from "next/image";
import { Skeleton } from "@/components/ui/skeleton";
import { Carousel, CarouselContent, CarouselItem, CarouselNext, CarouselPrevious } from "@/components/ui/carousel";
import Autoplay from "embla-carousel-autoplay";
import type { Banner } from "@/lib/types";
import { Button } from "@/components/ui/button";
import { ArrowRight } from "lucide-react";

interface AutoplayCarouselProps {
  banners: Banner[];
  isLoading?: boolean;
}

export function AutoplayCarousel({ banners, isLoading }: AutoplayCarouselProps) {
  const plugin = React.useRef(Autoplay({ delay: 5000, stopOnInteraction: true }));

  if (isLoading) return <Skeleton className="w-full aspect-[4/1] bg-muted/30" />;

  if (!banners || banners.length === 0) {
    return (
      <div className="w-full aspect-[3/1] md:aspect-[4/1] bg-gray-900 flex items-center justify-center">
        <div className="container text-center py-10">
          <h1 className="text-3xl font-bold tracking-tighter text-transparent bg-clip-text bg-gradient-to-r from-white via-gray-300 to-primary sm:text-4xl md:text-5xl font-headline">
            A Tecnologia ao seu Alcance
          </h1>
          <p className="mx-auto max-w-[700px] text-gray-300 md:text-lg mt-4">
            Descubra as últimas novidades em eletrônicos. Qualidade, inovação e os melhores preços em um só lugar.
          </p>
        </div>
      </div>
    );
  }

  return (
    <Carousel className="w-full" opts={{ loop: true }} plugins={[plugin.current]} onMouseEnter={plugin.current.stop} onMouseLeave={plugin.current.reset}>
      <CarouselContent>
        {banners.map((banner, idx) => (
          <CarouselItem key={banner.id}>
            <div className="relative w-full aspect-[3/1] md:aspect-[4/1] bg-muted overflow-hidden">
              {!!banner.link && <Link href={banner.link} className="absolute inset-0 z-10" aria-label={banner.title || "Ver oferta"} />}
              <Image
                src={banner.imageUrl}
                alt={banner.title || "Banner promocional"}
                fill
                sizes="100vw"
                priority={idx === 0}
                className="object-cover"
              />

              {(banner.title || banner.subtitle || banner.ctaText) && (
                <div className="absolute inset-0 bg-gradient-to-t from-black/55 via-black/25 to-transparent" />
              )}

              <div className="absolute inset-x-0 bottom-0 p-4 sm:p-6 md:p-8 text-white">
                {banner.title && <h3 className="text-xl md:text-3xl font-bold drop-shadow">{banner.title}</h3>}
                {banner.subtitle && <p className="mt-1 max-w-[700px] opacity-90">{banner.subtitle}</p>}

                {banner.ctaText && banner.link && (
                  <div className="mt-3">
                    <Button asChild variant="secondary" size="sm">
                      <Link href={banner.link}>
                        {banner.ctaText} <ArrowRight className="ml-2 h-4 w-4" />
                      </Link>
                    </Button>
                  </div>
                )}
              </div>
            </div>
          </CarouselItem>
        ))}
      </CarouselContent>
      <CarouselPrevious className="absolute left-2 sm:left-4 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 border-white/50 text-white" />
      <CarouselNext className="absolute right-2 sm:right-4 top-1/2 -translate-y-1/2 bg-black/30 hover:bg-black/50 border-white/50 text-white" />
    </Carousel>
  );
}
