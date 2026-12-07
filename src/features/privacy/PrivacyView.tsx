import React from 'react';
import { ArrowLeft } from 'lucide-react';
import { useApp } from '../../app/providers/AppContext';

export const PrivacyView: React.FC = () => {
  const { navigate } = useApp();

  return (
    <div className="max-w-3xl space-y-6">
      <button
        type="button"
        onClick={() => navigate('settings')}
        className="inline-flex items-center gap-1.5 text-xs font-medium text-accent hover:underline"
      >
        <ArrowLeft className="w-3.5 h-3.5" />
        Back to Settings
      </button>

      <div>
        <h1 className="text-2xl font-bold tracking-tight text-ink">
          Privacy, Terms &amp; Data Handling
        </h1>
        <p className="text-sm text-ink-secondary mt-1">
          Transparent documentation describing how Savora stores and processes nutrition records.
        </p>
      </div>

      <section className="bg-surface border border-line rounded-xl p-5 space-y-3 text-sm text-ink-secondary leading-relaxed">
        <h2 className="text-base font-semibold text-ink">1. Local-First Data Storage</h2>
        <p>
          By default, all food logs, custom foods, recipes, meal plans, grocery lists, hydration entries,
          and optional weight records are stored exclusively in your browser&apos;s IndexedDB database on
          your device. Savora does not transmit personal nutrition logs to external advertising or
          tracking services.
        </p>

        <h2 className="text-base font-semibold text-ink pt-2">2. Optional External Food Search</h2>
        <p>
          When you search for foods online or scan/enter a barcode, your search term or barcode is sent
          through Savora&apos;s server-side proxy to Open Food Facts (and USDA FoodData Central if
          configured by the operator) solely to retrieve nutritional records.
        </p>

        <h2 className="text-base font-semibold text-ink pt-2">3. Optional Cloud Synchronization</h2>
        <p>
          If an operator configures Firebase Authentication and Cloud Firestore credentials and you
          explicitly sign in, your records are stored in owner-isolated Firestore subcollections
          enforced by security rules so only your authenticated user ID can read or write your data.
        </p>

        <h2 className="text-base font-semibold text-ink pt-2">4. Nutritional Information Disclaimer</h2>
        <p>
          Savora provides general nutritional tracking and informational estimates (such as
          Mifflin-St Jeor target calculations and recipe ingredient sums). It is not a medical device,
          does not diagnose or treat health conditions, and missing nutrient values are left blank
          rather than approximated as zero.
        </p>

        <h2 className="text-base font-semibold text-ink pt-2">5. Export &amp; Deletion Control</h2>
        <p>
          You can export a complete JSON copy of your local records or permanently erase all stored data
          at any time from Settings.
        </p>
      </section>
    </div>
  );
};
