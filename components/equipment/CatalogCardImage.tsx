"use client";
import { useState } from 'react';
import type { CatalogCardImageValue } from '@/lib/catalog/card-image';

function ImageSlot({ image, className, thumbnail }: { image: CatalogCardImageValue; className: string; thumbnail: boolean }) {
  const [failed, setFailed] = useState(false);
  return <span className={`flex min-w-0 items-center justify-center overflow-hidden rounded-xl bg-slate-100 ${thumbnail ? "h-14 w-14 shrink-0 sm:h-[4.5rem] sm:w-[4.5rem]" : "mb-4 aspect-[4/3] w-full"} ${className}`}>
    {image.src && !failed ? (
      // Plain images support catalog-admin public CDN URLs without a server-side fetch proxy.
      // eslint-disable-next-line @next/next/no-img-element
      <img src={image.src} alt={image.alt} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={() => setFailed(true)} className={`h-full w-full object-contain ${thumbnail ? "p-1" : "p-3"}`} />
    ) : <span className={thumbnail ? "px-1 text-center text-[10px] font-medium text-slate-500" : "px-4 text-center text-sm font-medium text-slate-500"}>{thumbnail ? "No photo" : `Image unavailable for ${image.alt}`}</span>}
  </span>;
}
/** A changed saved URL gets a fresh load, including returning to a previously failed URL. */
export default function CatalogCardImage({ image, className = '', thumbnail = false }: { image: CatalogCardImageValue | null; className?: string; thumbnail?: boolean }) {
  return image ? <ImageSlot key={image.src ?? 'missing'} image={image} className={className} thumbnail={thumbnail}/> : null;
}
