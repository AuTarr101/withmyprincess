'use client';

import React, { useState } from 'react';
import { useApp } from '@/lib/store';
import { MONTH_NAMES, getThailandNow } from '@/lib/mock-data';
import { fetchMemoryMetadata, compressImageFile, createMemoryFromImage } from '@/lib/media-helper';
import MemoryBannerWidget from './MemoryBannerWidget';
import {
  ChevronLeft,
  ChevronRight,
  Camera,
  Loader2,
  Upload,
  Link as LinkIcon,
} from 'lucide-react';

export default function MemoryRankingLog() {
  const { getMonth, saveMonthMemory, theme } = useApp();

  // Month navigation: defaults to current Thailand time (Asia/Bangkok)
  const [selectedYear, setSelectedYear] = useState<number>(() => getThailandNow().year);
  const [selectedMonth, setSelectedMonth] = useState<number>(() => getThailandNow().month);

  const [entryMode, setEntryMode] = useState<'upload' | 'link'>('upload');
  const [inputUrl, setInputUrl] = useState('');
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isEditing, setIsEditing] = useState(false);

  // "Dim the Lights" screening / midnight print mode
  const [isDimmed, setIsDimmed] = useState(false);

  const monthId = `${selectedYear}-${String(selectedMonth).padStart(2, '0')}`;
  const monthData = getMonth(selectedYear, selectedMonth);
  const monthName = MONTH_NAMES[selectedMonth - 1] || 'Month';

  const isAtStart = selectedYear === 2026 && selectedMonth <= 10;

  const handlePrevMonth = () => {
    if (isAtStart) return;
    setIsEditing(false);
    if (selectedMonth === 1) {
      setSelectedMonth(12);
      setSelectedYear((y) => y - 1);
    } else {
      setSelectedMonth((m) => m - 1);
    }
  };

  const handleNextMonth = () => {
    setIsEditing(false);
    if (selectedMonth === 12) {
      setSelectedMonth(1);
      setSelectedYear((y) => y + 1);
    } else {
      setSelectedMonth((m) => m + 1);
    }
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file || isSubmitting) return;

    try {
      setIsSubmitting(true);
      const dataUrl = await compressImageFile(file);
      const metadata = await createMemoryFromImage(dataUrl, file.name, `${monthName} ${selectedYear}`);
      saveMonthMemory(monthId, metadata);
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to upload memory photo:', err);
    } finally {
      setIsSubmitting(false);
      e.target.value = '';
    }
  };

  const handleLogMemory = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!inputUrl.trim() || isSubmitting) return;

    const trimmed = inputUrl.trim();
    try {
      setIsSubmitting(true);
      const metadata = await fetchMemoryMetadata(trimmed);
      saveMonthMemory(monthId, metadata);
      setInputUrl('');
      setIsEditing(false);
    } catch (err) {
      console.error('Failed to extract memory metadata:', err);
      saveMonthMemory(monthId, trimmed);
      setInputUrl('');
      setIsEditing(false);
    } finally {
      setIsSubmitting(false);
    }
  };

  const currentMemory = monthData.memoryLog;
  const hasMemory = Boolean(currentMemory?.url);
  const canvasBg = currentMemory?.canvasColor || '#1A1512';
  const defaultPageBg = theme === 'dark' ? '#140F12' : '#FDFBF7';

  return (
    <div className="max-w-3xl mx-auto py-2 px-2 space-y-6 relative">
      {/* Dynamic Main Page Background (shifts to midnight-black when Dim Lights mode is active) */}
      <div
        className="fixed inset-0 pointer-events-none transition-colors duration-700 -z-30"
        style={{
          backgroundColor: isDimmed
            ? '#040306'
            : hasMemory
            ? canvasBg
            : defaultPageBg,
        }}
      />

      {/* 1. Floating circular tab for month changing */}
      <div
        className={`flex items-center justify-between w-full max-w-md mx-auto px-6 py-3 rounded-full bg-white/95 dark:bg-[#22181E]/95 backdrop-blur-md shadow-md border border-cream-200 dark:border-[#3A2832] text-stone-800 dark:text-rose-100 transition-all duration-500 ${
          isDimmed ? 'opacity-35 hover:opacity-100' : 'opacity-100'
        }`}
      >
        <button
          onClick={handlePrevMonth}
          disabled={isAtStart}
          className="p-1.5 rounded-full hover:bg-cream-100 dark:hover:bg-[#32222B] disabled:opacity-30 disabled:hover:bg-transparent transition-colors text-stone-600 dark:text-rose-200 cursor-pointer disabled:cursor-not-allowed"
          aria-label="Previous Month"
        >
          <ChevronLeft className="w-5 h-5" />
        </button>

        <span className="font-serif text-lg sm:text-xl font-medium tracking-wide text-wine-900 dark:text-rose-100 select-none">
          {monthName} {selectedYear}
        </span>

        <button
          onClick={handleNextMonth}
          className="p-1.5 rounded-full hover:bg-cream-100 dark:hover:bg-[#32222B] transition-colors text-stone-600 dark:text-rose-200 cursor-pointer"
          aria-label="Next Month"
        >
          <ChevronRight className="w-5 h-5" />
        </button>
      </div>

      {/* 2. Floating action bar: Upload Photo or Paste Link */}
      {(!hasMemory || isEditing) && (
        <div className="w-full max-w-2xl mx-auto space-y-3 animate-in fade-in slide-in-from-top-2 duration-300">
          {/* Mode Switcher */}
          <div className="flex items-center justify-center gap-2">
            <button
              type="button"
              onClick={() => setEntryMode('upload')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 cursor-pointer ${
                entryMode === 'upload'
                  ? 'bg-wine-700 text-white shadow-xs'
                  : 'bg-white/60 dark:bg-white/10 text-stone-600 dark:text-rose-200 hover:bg-white/90'
              }`}
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Upload Photo</span>
            </button>
            <button
              type="button"
              onClick={() => setEntryMode('link')}
              className={`px-4 py-1.5 rounded-full text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 cursor-pointer ${
                entryMode === 'link'
                  ? 'bg-wine-700 text-white shadow-xs'
                  : 'bg-white/60 dark:bg-white/10 text-stone-600 dark:text-rose-200 hover:bg-white/90'
              }`}
            >
              <LinkIcon className="w-3.5 h-3.5" />
              <span>Paste Link</span>
            </button>
          </div>

          {entryMode === 'upload' ? (
            <div className="w-full rounded-2xl sm:rounded-full bg-white/95 dark:bg-[#22181E]/95 backdrop-blur-md shadow-md border border-cream-200 dark:border-[#3A2832] p-2 sm:p-2.5 flex items-center justify-between gap-3 transition-all hover:shadow-lg">
              <label className="flex-1 min-w-0 flex items-center gap-3 px-3 sm:px-4 py-1 cursor-pointer text-stone-500 dark:text-stone-400 hover:text-stone-700 dark:hover:text-rose-100 transition-colors">
                <Camera className="w-5 h-5 text-emerald-500 shrink-0" />
                <span className="text-xs sm:text-sm font-medium truncate">
                  {isSubmitting ? 'Compressing & archiving...' : 'Choose memory photo from device...'}
                </span>
                <input
                  type="file"
                  accept="image/*"
                  disabled={isSubmitting}
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
              <label className="px-5 py-2.5 bg-wine-700 hover:bg-wine-800 active:scale-95 text-white rounded-full font-medium text-xs sm:text-sm transition-all shadow-xs cursor-pointer flex items-center gap-2 shrink-0">
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Archiving...</span>
                  </>
                ) : (
                  <>
                    <Upload className="w-4 h-4" />
                    <span>Browse</span>
                  </>
                )}
                <input
                  type="file"
                  accept="image/*"
                  disabled={isSubmitting}
                  className="hidden"
                  onChange={handleFileUpload}
                />
              </label>
            </div>
          ) : (
            <form
              onSubmit={handleLogMemory}
              className="w-full rounded-full bg-white/95 dark:bg-[#22181E]/95 backdrop-blur-md shadow-md border border-cream-200 dark:border-[#3A2832] p-1.5 sm:p-2 flex items-center gap-2 transition-all hover:shadow-lg focus-within:ring-2 focus-within:ring-wine-300"
            >
              <input
                type="url"
                value={inputUrl}
                onChange={(e) => setInputUrl(e.target.value)}
                placeholder={
                  hasMemory
                    ? 'Replace photo with a new image link or video URL...'
                    : 'Paste photo URL or video link to archive your memory...'
                }
                disabled={isSubmitting}
                className="flex-1 bg-transparent px-4 sm:px-6 py-2.5 text-sm sm:text-base text-stone-800 dark:text-rose-100 placeholder-stone-400 dark:placeholder-stone-500 outline-none rounded-full disabled:opacity-50"
                required
              />
              <button
                type="submit"
                disabled={!inputUrl.trim() || isSubmitting}
                className="px-6 sm:px-7 py-2.5 bg-wine-700 hover:bg-wine-800 active:scale-95 text-white rounded-full font-medium text-xs sm:text-sm transition-all disabled:opacity-40 disabled:cursor-not-allowed disabled:active:scale-100 shadow-xs whitespace-nowrap cursor-pointer flex items-center gap-2"
              >
                {isSubmitting ? (
                  <>
                    <Loader2 className="w-4 h-4 animate-spin" />
                    <span>Archiving...</span>
                  </>
                ) : (
                  <span>{hasMemory ? 'Update Photo' : 'Archive Photo'}</span>
                )}
              </button>
            </form>
          )}
        </div>
      )}

      {/* 3. Memory space: MemoryBannerWidget or Clean Minimal Empty State */}
      <div className="pt-2">
        {hasMemory && currentMemory ? (
          <MemoryBannerWidget
            memory={currentMemory}
            monthId={monthId}
            monthName={monthName}
            year={selectedYear}
            isEditing={isEditing}
            onToggleEdit={() => setIsEditing(!isEditing)}
            isDimmed={isDimmed}
            onToggleDim={() => setIsDimmed(!isDimmed)}
          />
        ) : (
          <div className="w-full max-w-2xl mx-auto rounded-3xl bg-white/70 dark:bg-[#1E151A]/75 backdrop-blur-sm border-2 border-dashed border-cream-300 dark:border-[#382630] p-10 sm:p-14 text-center shadow-xs">
            <label className="cursor-pointer group flex flex-col items-center justify-center">
              <input
                type="file"
                accept="image/*"
                className="hidden"
                disabled={isSubmitting}
                onChange={handleFileUpload}
              />
              <div className="w-16 h-16 mb-4 rounded-full bg-emerald-100/70 dark:bg-emerald-950/40 text-emerald-600 dark:text-emerald-400 flex items-center justify-center group-hover:scale-110 transition-transform shadow-xs">
                {isSubmitting ? (
                  <Loader2 className="w-7 h-7 animate-spin" />
                ) : (
                  <Upload className="w-7 h-7 stroke-[1.75]" />
                )}
              </div>
              <p className="font-serif text-xl sm:text-2xl text-stone-700 dark:text-rose-100 font-medium">
                Upload Memory Photo
              </p>
              <p className="text-xs sm:text-sm text-stone-500 dark:text-stone-400 mt-2 max-w-sm">
                Choose a photo from your phone or PC to archive your memory for {monthName} {selectedYear}
              </p>
              <span className="mt-5 inline-flex items-center gap-2 px-6 py-2.5 rounded-full bg-wine-700 hover:bg-wine-800 text-white text-xs sm:text-sm font-semibold shadow-xs transition-all group-hover:shadow-md">
                <Camera className="w-4 h-4" />
                <span>Upload Memory Photo</span>
              </span>
            </label>
          </div>
        )}
      </div>
    </div>
  );
}
