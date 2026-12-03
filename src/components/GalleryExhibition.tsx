'use client';

import React, { useState, useEffect, useRef } from 'react';
import { useApp } from '@/lib/store';
import { compressImageFile } from '@/lib/media-helper';
import {
  Plus,
  X,
  Image as ImageIcon,
  Upload,
  Link2,
  Trash2,
  Pencil,
  Star,
} from 'lucide-react';

type ArtistFilter = 'all' | 'his' | 'her';
type Orientation = 'vertical' | 'horizontal' | 'square';

interface GalleryArtwork {
  id: string;
  title: string;
  artist: 'his' | 'her';
  medium: string;
  date: string;
  note: string;
  imageUrl: string;
  width: number;
  height: number;
  orientation: Orientation;
  isFeatured?: boolean;
  createdAt: number;
}

const STORAGE_KEY = 'ever_together_gallery_artworks_v1';

const MEDIUM_PRESETS = ['Procreate', 'Pencil', 'Watercolor', 'Digital', 'Doodle', 'Ink'];

function classifyOrientation(width: number, height: number): Orientation {
  if (!width || !height) return 'square';
  const ratio = width / height;
  if (ratio < 0.85) return 'vertical';
  if (ratio > 1.2) return 'horizontal';
  return 'square';
}

function detectImageDimensions(
  src: string
): Promise<{ width: number; height: number; orientation: Orientation }> {
  return new Promise((resolve) => {
    const img = new window.Image();
    img.onload = () => {
      const width = img.naturalWidth || 1000;
      const height = img.naturalHeight || 1000;
      resolve({
        width,
        height,
        orientation: classifyOrientation(width, height),
      });
    };
    img.onerror = () => {
      resolve({ width: 1000, height: 1000, orientation: 'square' });
    };
    img.src = src;
  });
}

function getGridSpanClass(item: GalleryArtwork): string {
  const ratio = item.width / (item.height || 1);
  if (item.orientation === 'horizontal') {
    return ratio >= 1.75
      ? 'sm:col-span-2 lg:col-span-4'
      : 'sm:col-span-2 lg:col-span-3';
  }
  return 'sm:col-span-1 lg:col-span-2';
}

function getOrientationLabel(orientation: Orientation): string {
  if (orientation === 'vertical') return 'Vertical';
  if (orientation === 'horizontal') return 'Horizontal';
  return 'Square';
}

function getDefaultDateLabel(): string {
  return new Date().toLocaleDateString('en-US', {
    month: 'short',
    year: 'numeric',
  });
}

export default function GalleryExhibition() {
  const { theme } = useApp();
  const isDark = theme === 'dark';

  const [filter, setFilter] = useState<ArtistFilter>('all');
  const [prevFilter, setPrevFilter] = useState<ArtistFilter>('all');
  const [wipeCount, setWipeCount] = useState(0);
  const [artworks, setArtworks] = useState<GalleryArtwork[]>([]);
  const [hasLoaded, setHasLoaded] = useState(false);

  // Lightbox (pure image view)
  const [selectedArtwork, setSelectedArtwork] = useState<GalleryArtwork | null>(null);

  // Add / Edit Modal state
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [uploadMode, setUploadMode] = useState<'file' | 'link'>('file');
  const [isDragging, setIsDragging] = useState(false);
  const [draftImageUrl, setDraftImageUrl] = useState('');
  const [draftDims, setDraftDims] = useState<{
    width: number;
    height: number;
    orientation: Orientation;
  } | null>(null);
  const [draftTitle, setDraftTitle] = useState('');
  const [draftArtist, setDraftArtist] = useState<'his' | 'her'>('his');
  const [draftMedium, setDraftMedium] = useState('');
  const [draftDate, setDraftDate] = useState('');
  const [draftNote, setDraftNote] = useState('');
  const [draftFeatured, setDraftFeatured] = useState(false);
  const [isProcessingImage, setIsProcessingImage] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);
  const [formError, setFormError] = useState('');
  const fileInputRef = useRef<HTMLInputElement | null>(null);

  const handleFilterChange = (next: ArtistFilter) => {
    if (next === filter) return;
    setPrevFilter(filter);
    setFilter(next);
    setWipeCount((c) => c + 1);
  };

  // Load saved artworks from localStorage
  useEffect(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          setArtworks(parsed.filter((item) => item && typeof item.imageUrl === 'string' && item.imageUrl));
        }
      }
    } catch {
      // ignore storage errors
    } finally {
      setHasLoaded(true);
    }
  }, []);

  const persistArtworks = (next: GalleryArtwork[]) => {
    setArtworks(next);
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
    } catch {
      setFormError('Storage is full — try a smaller image or paste an image link.');
    }
  };

  // Filtered artworks (featured pinned piece first, then newest)
  const visibleArtworks = (
    filter === 'all'
      ? artworks
      : artworks.filter((item) => item.artist === filter)
  ).slice().sort((a, b) => {
    if (a.isFeatured && !b.isFeatured) return -1;
    if (!a.isFeatured && b.isFeatured) return 1;
    return (b.createdAt || 0) - (a.createdAt || 0);
  });

  const featured = visibleArtworks[0] ?? null;
  const wallItems = visibleArtworks.slice(1);

  // Dynamic theme tokens driven by All Works (neutral) / By Him (blue) / By Her (pink)
  const glassVariantClass =
    filter === 'his'
      ? 'gallery-glass gallery-glass-his'
      : filter === 'her'
      ? 'gallery-glass gallery-glass-her'
      : 'gallery-glass gallery-glass-neutral';

  const headingAccentClass =
    filter === 'his'
      ? 'text-blue-900 dark:text-blue-100'
      : filter === 'her'
      ? 'text-pink-900 dark:text-pink-100'
      : 'text-wine-800 dark:text-rose-100';

  const subtleAccentClass =
    filter === 'his'
      ? 'text-blue-700/80 dark:text-blue-300/80'
      : filter === 'her'
      ? 'text-pink-700/80 dark:text-pink-300/80'
      : 'text-warmText-light dark:text-[#A8969E]';

  const primaryButtonClass =
    filter === 'his'
      ? 'bg-blue-700 hover:bg-blue-800 text-white border-blue-500/40 dark:bg-blue-600/90 dark:hover:bg-blue-500'
      : filter === 'her'
      ? 'bg-pink-600 hover:bg-pink-700 text-white border-pink-400/40 dark:bg-pink-600/90 dark:hover:bg-pink-500'
      : 'bg-wine-700 hover:bg-wine-800 text-white border-wine-500/30 dark:bg-rose-200 dark:text-[#1A1015] dark:hover:bg-rose-100';

  // Ambient page backdrop layers (slow color-eating transition)
  const neutralBackdropStyle: React.CSSProperties = {
    backgroundColor: isDark ? '#0E0B10' : '#FDFBF7',
    backgroundImage: isDark
      ? 'radial-gradient(circle at 50% 20%, rgba(120, 92, 105, 0.12) 0%, rgba(18, 13, 20, 0.96) 70%, #0D0A10 100%)'
      : 'radial-gradient(circle at 50% 20%, rgba(218, 204, 186, 0.18) 0%, rgba(253, 251, 247, 0.96) 72%, #FDFBF7 100%)',
  };

  const hisBackdropStyle: React.CSSProperties = {
    backgroundColor: isDark ? '#0A0D14' : '#F8FAFD',
    backgroundImage: isDark
      ? 'radial-gradient(circle at 12% 35%, rgba(28, 96, 204, 0.22) 0%, rgba(16, 48, 108, 0.11) 38%, rgba(11, 15, 24, 0.96) 76%, #0A0D14 100%)'
      : 'radial-gradient(circle at 12% 35%, rgba(42, 112, 222, 0.13) 0%, rgba(92, 148, 238, 0.06) 40%, rgba(247, 249, 253, 0.96) 76%, #FAFBFD 100%)',
  };

  const herBackdropStyle: React.CSSProperties = {
    backgroundColor: isDark ? '#120B0F' : '#FDFBFC',
    backgroundImage: isDark
      ? 'radial-gradient(circle at 88% 35%, rgba(214, 62, 122, 0.20) 0%, rgba(118, 26, 64, 0.10) 38%, rgba(19, 12, 16, 0.96) 76%, #110B0E 100%)'
      : 'radial-gradient(circle at 88% 35%, rgba(224, 82, 138, 0.11) 0%, rgba(238, 128, 172, 0.05) 40%, rgba(253, 249, 251, 0.96) 76%, #FDFBFC 100%)',
  };

  const getBackdropStyleFor = (mode: ArtistFilter): React.CSSProperties => {
    if (mode === 'his') return hisBackdropStyle;
    if (mode === 'her') return herBackdropStyle;
    return neutralBackdropStyle;
  };

  const eatOriginVars = (mode: ArtistFilter): React.CSSProperties =>
    ({
      '--eat-x': mode === 'his' ? '8%' : mode === 'her' ? '92%' : '50%',
      '--eat-y': mode === 'all' ? '38%' : '45%',
    }) as React.CSSProperties;

  const openAddModal = () => {
    setEditingId(null);
    setUploadMode('file');
    setDraftImageUrl('');
    setDraftDims(null);
    setDraftTitle('');
    setDraftArtist(filter === 'her' ? 'her' : 'his');
    setDraftMedium('');
    setDraftDate(getDefaultDateLabel());
    setDraftNote('');
    setDraftFeatured(false);
    setConfirmDelete(false);
    setFormError('');
    setIsModalOpen(true);
  };

  const openEditModal = (item: GalleryArtwork, e?: React.MouseEvent) => {
    e?.stopPropagation();
    setEditingId(item.id);
    setUploadMode(item.imageUrl.startsWith('data:') ? 'file' : 'link');
    setDraftImageUrl(item.imageUrl);
    setDraftDims({
      width: item.width,
      height: item.height,
      orientation: item.orientation,
    });
    setDraftTitle(item.title);
    setDraftArtist(item.artist);
    setDraftMedium(item.medium);
    setDraftDate(item.date);
    setDraftNote(item.note);
    setDraftFeatured(Boolean(item.isFeatured));
    setConfirmDelete(false);
    setFormError('');
    setIsModalOpen(true);
  };

  const closeModal = () => {
    setIsModalOpen(false);
    setEditingId(null);
    setConfirmDelete(false);
    setFormError('');
  };

  const handleFileSelected = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setFormError('Please select a valid image file.');
      return;
    }
    setFormError('');
    setIsProcessingImage(true);
    try {
      const dataUrl = await compressImageFile(file, 1600, 0.88);
      const dims = await detectImageDimensions(dataUrl);
      setDraftImageUrl(dataUrl);
      setDraftDims(dims);
    } catch {
      setFormError('Could not read that image. Try another file.');
    } finally {
      setIsProcessingImage(false);
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) handleFileSelected(file);
  };

  const handleLinkChange = async (url: string) => {
    setFormError('');
    setDraftImageUrl(url);
    if (!url.trim()) {
      setDraftDims(null);
      return;
    }
    const dims = await detectImageDimensions(url.trim());
    setDraftDims(dims);
  };

  const handleSaveArtwork = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!draftImageUrl.trim()) {
      setFormError('Please upload an image or paste an image link first.');
      return;
    }

    const dims = draftDims ?? (await detectImageDimensions(draftImageUrl.trim()));
    const cleanTitle = draftTitle.trim() || 'Untitled Piece';
    const cleanMedium = draftMedium.trim() || 'Drawing';
    const cleanDate = draftDate.trim() || getDefaultDateLabel();
    const cleanNote = draftNote.trim();

    if (editingId) {
      const next = artworks.map((item) => {
        if (item.id === editingId) {
          return {
            ...item,
            title: cleanTitle,
            artist: draftArtist,
            medium: cleanMedium,
            date: cleanDate,
            note: cleanNote,
            imageUrl: draftImageUrl.trim(),
            width: dims.width,
            height: dims.height,
            orientation: dims.orientation,
            isFeatured: draftFeatured,
          };
        }
        return draftFeatured ? { ...item, isFeatured: false } : item;
      });
      persistArtworks(next);
    } else {
      const base = draftFeatured
        ? artworks.map((item) => ({ ...item, isFeatured: false }))
        : artworks;
      const newItem: GalleryArtwork = {
        id: `art-${Date.now()}`,
        title: cleanTitle,
        artist: draftArtist,
        medium: cleanMedium,
        date: cleanDate,
        note: cleanNote,
        imageUrl: draftImageUrl.trim(),
        width: dims.width,
        height: dims.height,
        orientation: dims.orientation,
        isFeatured: draftFeatured,
        createdAt: Date.now(),
      };
      persistArtworks([newItem, ...base]);
    }

    closeModal();
  };

  const handleDeleteArtwork = (id: string) => {
    const next = artworks.filter((a) => a.id !== id);
    persistArtworks(next);
    if (selectedArtwork?.id === id) setSelectedArtwork(null);
    if (editingId === id) closeModal();
  };

  const handleImageNaturalLoad = (id: string, imgEl: HTMLImageElement) => {
    const nw = imgEl.naturalWidth;
    const nh = imgEl.naturalHeight;
    if (!nw || !nh) return;
    setArtworks((prev) => {
      const target = prev.find((p) => p.id === id);
      if (!target || (target.width === nw && target.height === nh)) return prev;
      const next = prev.map((p) =>
        p.id === id
          ? { ...p, width: nw, height: nh, orientation: classifyOrientation(nw, nh) }
          : p
      );
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  };

  const artistLabel = (artist: 'his' | 'her') =>
    artist === 'his' ? 'By Google' : 'By Nami';
  const forLabel = (artist: 'his' | 'her') =>
    artist === 'his' ? 'For Nami' : 'For Google';

  return (
    <>
      {/* Ambient Gallery Backdrop: Previous color stays underneath while new color slowly eats across it */}
      <div
        aria-hidden="true"
        className="fixed inset-0 pointer-events-none z-0 overflow-hidden"
      >
        <div
          className="absolute inset-0"
          style={getBackdropStyleFor(prevFilter)}
        />
        <div
          key={`${filter}-${wipeCount}`}
          className={`absolute inset-0 ${wipeCount > 0 ? 'gallery-eat-wave' : ''}`}
          style={{
            ...getBackdropStyleFor(filter),
            ...eatOriginVars(filter),
          }}
        />
      </div>

      <div className="relative z-10 space-y-10">
        {/* Seamless Flowing Header + Gradient Slider (No top bar or horizontal divider) */}
        <div className="space-y-6">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
            <div className="space-y-1">
              <p className={`text-[11px] uppercase tracking-widest transition-colors duration-700 ${subtleAccentClass}`}>
                Private Exhibition
              </p>
              <h1 className={`font-serif text-3xl sm:text-4xl font-semibold transition-colors duration-700 ${headingAccentClass}`}>
                Gallery
              </h1>
              <p className="text-xs sm:text-sm text-warmText-body dark:text-[#C5B2BA]">
                Art, sketches, and drawings we made for each other.
              </p>
            </div>

            <button
              type="button"
              onClick={openAddModal}
              className={`inline-flex items-center gap-2 self-start sm:self-auto px-4 py-2 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${primaryButtonClass}`}
            >
              <Plus className="w-4 h-4" />
              <span>Add Artwork</span>
            </button>
          </div>

          {/* Gradient Slider (By Him [Blue] — All Works [Neutral] — By Her [Pink]) */}
          <div className="flex items-center justify-between flex-wrap gap-4">
            <div className="w-full max-w-xs space-y-2">
              <div className="grid grid-cols-3 text-[11px] font-semibold">
                <button
                  type="button"
                  onClick={() => handleFilterChange('his')}
                  className={`text-left transition-colors duration-500 cursor-pointer ${
                    filter === 'his'
                      ? 'text-blue-700 dark:text-blue-300'
                      : 'text-warmText-light/80 dark:text-[#9A8A92] hover:text-blue-600 dark:hover:text-blue-300'
                  }`}
                >
                  By Him
                </button>
                <button
                  type="button"
                  onClick={() => handleFilterChange('all')}
                  className={`text-center transition-colors duration-500 cursor-pointer ${
                    filter === 'all'
                      ? 'text-wine-800 dark:text-rose-100'
                      : 'text-warmText-light/80 dark:text-[#9A8A92] hover:text-wine-700 dark:hover:text-rose-200'
                  }`}
                >
                  All Works
                </button>
                <button
                  type="button"
                  onClick={() => handleFilterChange('her')}
                  className={`text-right transition-colors duration-500 cursor-pointer ${
                    filter === 'her'
                      ? 'text-pink-600 dark:text-pink-300'
                      : 'text-warmText-light/80 dark:text-[#9A8A92] hover:text-pink-600 dark:hover:text-pink-300'
                  }`}
                >
                  By Her
                </button>
              </div>

              <div className="relative flex items-center h-6">
                <div
                  className="w-full h-2.5 rounded-full border border-white/60 dark:border-white/15 shadow-inner"
                  style={{
                    background: isDark
                      ? 'linear-gradient(90deg, rgba(59, 130, 246, 0.85) 0%, rgba(168, 150, 158, 0.45) 50%, rgba(236, 72, 153, 0.85) 100%)'
                      : 'linear-gradient(90deg, rgba(59, 130, 246, 0.72) 0%, rgba(226, 214, 198, 0.85) 50%, rgba(236, 72, 153, 0.72) 100%)',
                  }}
                />

                <div
                  aria-hidden="true"
                  className={`pointer-events-none absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-5 h-5 rounded-full border-2 shadow-md transition-all duration-500 ease-out ${
                    filter === 'his'
                      ? 'bg-blue-600 border-white dark:bg-blue-400 dark:border-[#0A0D14]'
                      : filter === 'her'
                      ? 'bg-pink-500 border-white dark:bg-pink-400 dark:border-[#120B0F]'
                      : 'bg-[#FDFBF7] border-wine-600 dark:bg-rose-100 dark:border-[#1B1318]'
                  }`}
                  style={{
                    left:
                      filter === 'his'
                        ? '10px'
                        : filter === 'her'
                        ? 'calc(100% - 10px)'
                        : '50%',
                  }}
                />

                <input
                  type="range"
                  min={0}
                  max={2}
                  step={1}
                  aria-label="Filter gallery by artist"
                  value={filter === 'his' ? 0 : filter === 'all' ? 1 : 2}
                  onChange={(e) => {
                    const val = Number(e.target.value);
                    handleFilterChange(val === 0 ? 'his' : val === 1 ? 'all' : 'her');
                  }}
                  className="absolute inset-0 w-full h-full opacity-0 cursor-pointer"
                />
              </div>
            </div>

            <span className={`text-xs transition-colors duration-700 ${subtleAccentClass}`}>
              {visibleArtworks.length} {visibleArtworks.length === 1 ? 'piece' : 'pieces'} on display
            </span>
          </div>
        </div>

        {/* Empty State */}
        {hasLoaded && visibleArtworks.length === 0 && (
          <div className={`rounded-3xl p-10 sm:p-14 text-center space-y-4 ${glassVariantClass}`}>
            <div className="relative z-10 flex flex-col items-center gap-3 max-w-sm mx-auto">
              <div className="w-12 h-12 rounded-2xl bg-white/50 dark:bg-white/10 border border-white/60 dark:border-white/15 flex items-center justify-center">
                <ImageIcon className={`w-6 h-6 stroke-[1.5] ${subtleAccentClass}`} />
              </div>
              <h2 className={`font-serif text-xl font-semibold ${headingAccentClass}`}>
                {filter === 'all'
                  ? 'Your gallery wall is ready'
                  : filter === 'his'
                  ? 'No pieces by Him yet'
                  : 'No pieces by Her yet'}
              </h2>
              <p className="text-xs text-warmText-body dark:text-[#C5B2BA] leading-relaxed">
                Upload a drawing, sketch, or painting you made for each other — the frame automatically adapts to vertical, horizontal, or square art.
              </p>
              <button
                type="button"
                onClick={openAddModal}
                className={`mt-1 inline-flex items-center gap-2 px-5 py-2.5 rounded-full border text-xs font-semibold transition-colors cursor-pointer ${primaryButtonClass}`}
              >
                <Upload className="w-3.5 h-3.5" />
                <span>Upload First Artwork</span>
              </button>
            </div>
          </div>
        )}

        {/* Featured / Centerpiece Slot */}
        {featured && (
          <section className="space-y-3">
            <p className={`text-[11px] uppercase tracking-widest transition-colors duration-700 ${subtleAccentClass}`}>
              Featured Piece
            </p>
            <div
              onClick={() => setSelectedArtwork(featured)}
              className={`group rounded-3xl overflow-hidden p-5 sm:p-7 cursor-pointer ${glassVariantClass}`}
            >
              <div className="relative z-10 grid grid-cols-1 md:grid-cols-12 gap-6 items-center">
                {/* Adaptive Framed Canvas */}
                <div
                  className={
                    featured.orientation === 'vertical'
                      ? 'md:col-span-5 max-w-sm mx-auto w-full'
                      : 'md:col-span-7 w-full'
                  }
                >
                  <div className="p-3 sm:p-4 rounded-2xl bg-white/55 dark:bg-black/25 border border-white/60 dark:border-white/10">
                    <div
                      style={{ aspectRatio: `${featured.width} / ${featured.height}` }}
                      className="w-full max-h-[460px] mx-auto overflow-hidden rounded-xl flex items-center justify-center bg-black/[0.03] dark:bg-white/[0.03]"
                    >
                      <img
                        src={featured.imageUrl}
                        alt={featured.title}
                        onLoad={(e) => handleImageNaturalLoad(featured.id, e.currentTarget)}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>
                </div>

                {/* Museum Placard */}
                <div
                  className={
                    featured.orientation === 'vertical'
                      ? 'md:col-span-7 flex flex-col justify-between gap-4 py-1'
                      : 'md:col-span-5 flex flex-col justify-between gap-4 py-1'
                  }
                >
                  <div className="space-y-3">
                    <div className={`flex flex-wrap items-center gap-2 text-[11px] uppercase tracking-wider ${subtleAccentClass}`}>
                      <span>{artistLabel(featured.artist)}</span>
                      <span>→</span>
                      <span>{forLabel(featured.artist)}</span>
                      <span>·</span>
                      <span>{getOrientationLabel(featured.orientation)}</span>
                    </div>
                    <h2 className={`font-serif text-2xl sm:text-3xl font-semibold ${headingAccentClass}`}>
                      {featured.title}
                    </h2>
                    <p className="text-xs text-warmText-light dark:text-[#A8969E]">
                      {featured.medium} · {featured.date}
                    </p>
                    {featured.note && (
                      <p className="text-sm text-warmText-body dark:text-[#D5C2CA] leading-relaxed">
                        {featured.note}
                      </p>
                    )}
                  </div>

                  <div className="flex items-center gap-3 pt-1">
                    <button
                      type="button"
                      onClick={(e) => openEditModal(featured, e)}
                      className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-white/50 dark:bg-white/10 hover:bg-white/80 dark:hover:bg-white/20 border border-white/60 dark:border-white/15 text-[11px] font-semibold text-warmText-body dark:text-rose-100 transition-colors cursor-pointer"
                    >
                      <Pencil className="w-3 h-3" />
                      <span>Edit</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          </section>
        )}

        {/* Adaptive Exhibition Wall Grid */}
        {wallItems.length > 0 && (
          <section className="space-y-4">
            <p className={`text-[11px] uppercase tracking-widest transition-colors duration-700 ${subtleAccentClass}`}>
              Exhibition Wall
            </p>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-6 gap-6 items-start">
              {wallItems.map((item) => (
                <article
                  key={item.id}
                  onClick={() => setSelectedArtwork(item)}
                  className={`group rounded-3xl overflow-hidden p-4 sm:p-5 space-y-3.5 cursor-pointer ${getGridSpanClass(item)} ${glassVariantClass}`}
                >
                  {/* Adaptive Frame Container */}
                  <div className="relative z-10 p-3 rounded-2xl bg-white/55 dark:bg-black/25 border border-white/60 dark:border-white/10">
                    <div
                      style={{ aspectRatio: `${item.width} / ${item.height}` }}
                      className="w-full max-h-[420px] mx-auto overflow-hidden rounded-xl flex items-center justify-center bg-black/[0.03] dark:bg-white/[0.03]"
                    >
                      <img
                        src={item.imageUrl}
                        alt={item.title}
                        onLoad={(e) => handleImageNaturalLoad(item.id, e.currentTarget)}
                        className="w-full h-full object-contain"
                      />
                    </div>
                  </div>

                  {/* Museum Placard + Edit Button */}
                  <div className="relative z-10 px-1 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <h3 className={`font-serif text-base font-semibold ${headingAccentClass}`}>
                        {item.title}
                      </h3>
                      <div className="flex items-center gap-1.5 shrink-0">
                        <span className="text-[11px] text-warmText-light dark:text-[#A8969E]">
                          {item.date}
                        </span>
                        <button
                          type="button"
                          onClick={(e) => openEditModal(item, e)}
                          className="p-1.5 rounded-full bg-white/50 dark:bg-white/10 hover:bg-white/85 dark:hover:bg-white/20 border border-white/60 dark:border-white/15 text-warmText-body dark:text-rose-100 transition-colors cursor-pointer"
                          aria-label={`Edit ${item.title}`}
                          title="Edit artwork"
                        >
                          <Pencil className="w-3 h-3" />
                        </button>
                      </div>
                    </div>
                    <p className={`text-[11px] ${subtleAccentClass}`}>
                      {artistLabel(item.artist)} → {forLabel(item.artist)} · {item.medium}
                    </p>
                    {item.note && (
                      <p className="text-xs text-warmText-body dark:text-[#C5B2BA] line-clamp-2">
                        {item.note}
                      </p>
                    )}
                  </div>
                </article>
              ))}
            </div>
          </section>
        )}

        {/* Pure Image-Only Lightbox when clicking an art piece */}
        {selectedArtwork && (
          <div
            onClick={() => setSelectedArtwork(null)}
            className="fixed inset-0 z-50 bg-black/80 backdrop-blur-md flex items-center justify-center p-4 sm:p-8"
          >
            <div
              onClick={(e) => e.stopPropagation()}
              className="fixed top-4 right-4 sm:top-6 sm:right-6 z-10 flex items-center gap-2"
            >
              <button
                type="button"
                onClick={() => setSelectedArtwork(null)}
                className="p-2 rounded-full bg-white/10 hover:bg-white/20 border border-white/20 text-white transition-colors cursor-pointer"
                aria-label="Close"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div
              onClick={(e) => e.stopPropagation()}
              className="max-w-[92vw] max-h-[88vh] flex items-center justify-center"
            >
              <img
                src={selectedArtwork.imageUrl}
                alt={selectedArtwork.title}
                className="max-w-[92vw] max-h-[88vh] w-auto h-auto object-contain rounded-xl shadow-2xl"
              />
            </div>
          </div>
        )}

        {/* Add / Edit Artwork Modal */}
        {isModalOpen && (
          <div
            onClick={closeModal}
            className="fixed inset-0 z-50 bg-black/65 backdrop-blur-sm flex items-center justify-center p-4"
          >
            <form
              onSubmit={handleSaveArtwork}
              onClick={(e) => e.stopPropagation()}
              className={`w-full max-w-lg max-h-[90vh] overflow-y-auto rounded-3xl p-6 space-y-4 ${glassVariantClass}`}
            >
              <div className="relative z-10 flex items-center justify-between">
                <h2 className={`font-serif text-xl font-semibold ${headingAccentClass}`}>
                  {editingId ? 'Edit Artwork' : 'Hang New Artwork'}
                </h2>
                <button
                  type="button"
                  onClick={closeModal}
                  className="p-1.5 rounded-full border border-white/50 dark:border-white/15 cursor-pointer"
                  aria-label="Close"
                >
                  <X className="w-4 h-4" />
                </button>
              </div>

              {/* Upload vs Link Switcher */}
              <div className="relative z-10 flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => setUploadMode('file')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                    uploadMode === 'file'
                      ? primaryButtonClass
                      : 'border-white/50 dark:border-white/15 bg-white/40 dark:bg-white/5 text-warmText-body dark:text-[#C5B2BA]'
                  }`}
                >
                  <Upload className="w-3.5 h-3.5" />
                  <span>{editingId && draftImageUrl ? 'Change Photo' : 'Upload Image'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setUploadMode('link')}
                  className={`flex-1 inline-flex items-center justify-center gap-1.5 py-2 rounded-xl text-xs font-semibold border cursor-pointer transition-colors ${
                    uploadMode === 'link'
                      ? primaryButtonClass
                      : 'border-white/50 dark:border-white/15 bg-white/40 dark:bg-white/5 text-warmText-body dark:text-[#C5B2BA]'
                  }`}
                >
                  <Link2 className="w-3.5 h-3.5" />
                  <span>Paste Link</span>
                </button>
              </div>

              {/* Image Dropzone / Link Input + Auto-Detected Orientation Preview */}
              <div className="relative z-10 space-y-2">
                {uploadMode === 'file' ? (
                  <>
                    <input
                      ref={fileInputRef}
                      type="file"
                      accept="image/*"
                      className="hidden"
                      onChange={(e) => {
                        const file = e.target.files?.[0];
                        if (file) handleFileSelected(file);
                        e.target.value = '';
                      }}
                    />
                    <div
                      onClick={() => fileInputRef.current?.click()}
                      onDragOver={(e) => {
                        e.preventDefault();
                        setIsDragging(true);
                      }}
                      onDragLeave={() => setIsDragging(false)}
                      onDrop={handleDrop}
                      className={`w-full min-h-[140px] p-4 rounded-2xl border border-dashed flex flex-col items-center justify-center gap-2 cursor-pointer transition-colors ${
                        isDragging
                          ? 'border-wine-600 dark:border-rose-300 bg-white/70 dark:bg-white/10'
                          : 'border-current/25 bg-white/40 dark:bg-black/20 hover:bg-white/55 dark:hover:bg-black/30'
                      }`}
                    >
                      {isProcessingImage ? (
                        <span className="text-xs">Detecting dimensions &amp; optimizing...</span>
                      ) : draftImageUrl ? (
                        <div className="space-y-2 text-center">
                          <img
                            src={draftImageUrl}
                            alt="Preview"
                            className="max-h-48 w-auto mx-auto object-contain rounded-lg"
                          />
                          <span className="block text-[11px] opacity-75">
                            Click or drop a new image to replace
                          </span>
                        </div>
                      ) : (
                        <>
                          <Upload className="w-5 h-5 opacity-70" />
                          <span className="text-xs font-medium">
                            Drag &amp; drop or click to upload drawing
                          </span>
                          <span className="text-[11px] opacity-65">
                            PNG, JPG, WebP — auto-detects vertical, horizontal, or square
                          </span>
                        </>
                      )}
                    </div>
                  </>
                ) : (
                  <div className="space-y-2">
                    <input
                      type="url"
                      value={draftImageUrl}
                      onChange={(e) => handleLinkChange(e.target.value)}
                      placeholder="https://... direct image URL"
                      className="w-full px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-black/30 border border-white/60 dark:border-white/15 text-xs outline-none"
                    />
                    {draftImageUrl && (
                      <div className="p-3 rounded-2xl bg-white/40 dark:bg-black/20 flex justify-center">
                        <img
                          src={draftImageUrl}
                          alt="Preview"
                          className="max-h-44 w-auto object-contain rounded-lg"
                        />
                      </div>
                    )}
                  </div>
                )}

                {draftDims && (
                  <p className={`text-[11px] font-medium ${subtleAccentClass}`}>
                    Auto-detected: {getOrientationLabel(draftDims.orientation)} · {draftDims.width}×{draftDims.height}px
                  </p>
                )}
              </div>

              {/* Metadata Fields */}
              <div className="relative z-10 space-y-3">
                <input
                  type="text"
                  value={draftTitle}
                  onChange={(e) => setDraftTitle(e.target.value)}
                  placeholder="Artwork title (e.g. Sunday Sketch)"
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-black/30 border border-white/60 dark:border-white/15 text-xs outline-none"
                />

                <div className="grid grid-cols-2 gap-2">
                  <div className="flex items-center gap-1 p-1 rounded-xl bg-white/60 dark:bg-black/25 border border-white/60 dark:border-white/15">
                    <button
                      type="button"
                      onClick={() => setDraftArtist('his')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        draftArtist === 'his'
                          ? 'bg-blue-700 text-white'
                          : 'text-warmText-body dark:text-[#C5B2BA]'
                      }`}
                    >
                      By Him
                    </button>
                    <button
                      type="button"
                      onClick={() => setDraftArtist('her')}
                      className={`flex-1 py-1.5 rounded-lg text-xs font-semibold cursor-pointer ${
                        draftArtist === 'her'
                          ? 'bg-pink-600 text-white'
                          : 'text-warmText-body dark:text-[#C5B2BA]'
                      }`}
                    >
                      By Her
                    </button>
                  </div>

                  <input
                    type="text"
                    value={draftDate}
                    onChange={(e) => setDraftDate(e.target.value)}
                    placeholder="Date (e.g. Dec 2026)"
                    className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-black/30 border border-white/60 dark:border-white/15 text-xs outline-none"
                  />
                </div>

                {/* Medium Input + Quick Presets */}
                <div className="space-y-1.5">
                  <input
                    type="text"
                    value={draftMedium}
                    onChange={(e) => setDraftMedium(e.target.value)}
                    placeholder="Medium (Procreate, Pencil, Watercolor...)"
                    className="w-full px-3.5 py-2 rounded-xl bg-white/70 dark:bg-black/30 border border-white/60 dark:border-white/15 text-xs outline-none"
                  />
                  <div className="flex flex-wrap gap-1.5">
                    {MEDIUM_PRESETS.map((preset) => (
                      <button
                        key={preset}
                        type="button"
                        onClick={() => setDraftMedium(preset)}
                        className={`px-2.5 py-1 rounded-full text-[11px] border transition-colors cursor-pointer ${
                          draftMedium === preset
                            ? primaryButtonClass
                            : 'bg-white/40 dark:bg-white/5 border-white/50 dark:border-white/12 text-warmText-body dark:text-[#C5B2BA]'
                        }`}
                      >
                        {preset}
                      </button>
                    ))}
                  </div>
                </div>

                <textarea
                  rows={3}
                  value={draftNote}
                  onChange={(e) => setDraftNote(e.target.value)}
                  placeholder="Curator's note or dedication..."
                  className="w-full px-3.5 py-2.5 rounded-xl bg-white/70 dark:bg-black/30 border border-white/60 dark:border-white/15 text-xs outline-none resize-none"
                />

                {/* Pin as Featured Toggle */}
                <button
                  type="button"
                  onClick={() => setDraftFeatured((prev) => !prev)}
                  className={`inline-flex items-center gap-2 px-3 py-1.5 rounded-full text-xs font-medium border transition-colors cursor-pointer ${
                    draftFeatured
                      ? primaryButtonClass
                      : 'bg-white/40 dark:bg-white/5 border-white/50 dark:border-white/15 text-warmText-body dark:text-[#C5B2BA]'
                  }`}
                >
                  <Star className={`w-3.5 h-3.5 ${draftFeatured ? 'fill-current' : ''}`} />
                  <span>{draftFeatured ? 'Pinned as Featured Piece' : 'Pin as Featured Piece'}</span>
                </button>
              </div>

              {formError && (
                <p className="relative z-10 text-xs text-red-600 dark:text-red-300">
                  {formError}
                </p>
              )}

              {/* Footer Actions */}
              <div className="relative z-10 flex items-center justify-between gap-2 pt-2">
                {editingId ? (
                  <button
                    type="button"
                    onClick={() => {
                      if (!confirmDelete) {
                        setConfirmDelete(true);
                      } else {
                        handleDeleteArtwork(editingId);
                      }
                    }}
                    className={`inline-flex items-center gap-1.5 px-3.5 py-2 rounded-full text-xs font-semibold border transition-colors cursor-pointer ${
                      confirmDelete
                        ? 'bg-red-600 text-white border-red-500'
                        : 'border-red-300/60 dark:border-red-500/30 text-red-600 dark:text-red-300 hover:bg-red-500/10'
                    }`}
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                    <span>{confirmDelete ? 'Confirm Delete' : 'Delete'}</span>
                  </button>
                ) : (
                  <span />
                )}

                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={closeModal}
                    className="px-4 py-2 rounded-full text-xs font-medium border border-white/50 dark:border-white/15 cursor-pointer"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={!draftImageUrl.trim() || isProcessingImage}
                    className={`px-5 py-2 rounded-full text-xs font-semibold border cursor-pointer disabled:opacity-45 ${primaryButtonClass}`}
                  >
                    {editingId ? 'Save Changes' : 'Hang on Wall'}
                  </button>
                </div>
              </div>
            </form>
          </div>
        )}
      </div>
    </>
  );
}
