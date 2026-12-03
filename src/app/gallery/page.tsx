'use client';

import React from 'react';
import Link from 'next/link';
import GalleryExhibition from '@/components/GalleryExhibition';
import { ArrowLeft } from 'lucide-react';

export default function GalleryPage() {
  return (
    <div className="space-y-6">
      {/* Seamless Back to Home pill (blends directly into the gallery gradient) */}
      <div className="relative z-10">
        <Link
          href="/"
          className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-white/30 dark:bg-white/[0.06] hover:bg-white/50 dark:hover:bg-white/[0.12] backdrop-blur-md border border-white/50 dark:border-white/12 text-xs font-medium text-wine-800 dark:text-rose-100 transition-colors"
        >
          <ArrowLeft className="w-3.5 h-3.5" />
          <span>Back to Home</span>
        </Link>
      </div>

      {/* Exhibition */}
      <GalleryExhibition />
    </div>
  );
}
