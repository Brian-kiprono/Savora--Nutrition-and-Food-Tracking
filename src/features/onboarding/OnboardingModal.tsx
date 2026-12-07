import React, { useState } from 'react';
import { Check } from 'lucide-react';
import {
  COMMON_ALLERGENS,
  CUISINE_PREFERENCES,
  CURRENCIES,
  DIETARY_PREFERENCES,
} from '../../config/app';
import { estimateNutritionTargets } from '../../calculations/nutrition/nutritionEngine';
import { useApp } from '../../app/providers/AppContext';
import {
  ActivityLevel,
  BiologicalSex,
  CurrencyCode,
  MeasurementSystem,
  NutritionGoalType,
  UserProfile,
} from '../../types/nutrition';
import { Modal } from '../../components/ui/Modal';

export const OnboardingModal: React.FC = () => {
  const { profile, onboardingOpen, setOnboardingOpen, updateProfile, notifyToast } = useApp();
  const [step, setStep] = useState(0);

  const [displayName, setDisplayName] = useState(profile.displayName);
  const [goal, setGoal] = useState<NutritionGoalType>(profile.goal);
  const [activityLevel, setActivityLevel] = useState<ActivityLevel>(profile.activityLevel);
  const [measurementSystem, setMeasurementSystem] = useState<MeasurementSystem>(
    profile.measurementSystem
  );
  const [currency, setCurrency] = useState<CurrencyCode>(profile.currency);
  const [age, setAge] = useState<string>(profile.age ? String(profile.age) : '');
  const [biologicalSex, setBiologicalSex] = useState<BiologicalSex>(
    profile.biologicalSex ?? 'unspecified'
  );
  const [heightCm, setHeightCm] = useState<string>(profile.heightCm ? String(profile.heightCm) : '');
  const [weightKg, setWeightKg] = useState<string>(
    profile.currentWeightKg ? String(profile.currentWeightKg) : ''
  );
  const [consentGiven, setConsentGiven] = useState(profile.privacy.consentGiven);
  const [dietaryPreferences, setDietaryPreferences] = useState<string[]>(profile.dietaryPreferences);
  const [allergies, setAllergies] = useState<string[]>(profile.allergies);
  const [preferredCuisines, setPreferredCuisines] = useState<string[]>(profile.preferredCuisines);
  const [hydrationMl, setHydrationMl] = useState<number>(profile.targets.hydrationMl || 2000);

  const toggleItem = (list: string[], setter: (next: string[]) => void, value: string) => {
    setter(list.includes(value) ? list.filter((i) => i !== value) : [...list, value]);
  };

  const handleFinish = async () => {
    const parsedAge = age ? Number(age) : null;
    const parsedHeight = heightCm ? Number(heightCm) : null;
    const parsedWeight = weightKg ? Number(weightKg) : null;

    const draftProfile: UserProfile = {
      ...profile,
      displayName: displayName.trim() || 'Local Profile',
      goal,
      activityLevel,
      measurementSystem,
      currency,
      age: consentGiven && parsedAge ? parsedAge : null,
      biologicalSex: consentGiven ? biologicalSex : 'unspecified',
      heightCm: consentGiven && parsedHeight ? parsedHeight : null,
      currentWeightKg: consentGiven && parsedWeight ? parsedWeight : null,
      dietaryPreferences,
      allergies,
      preferredCuisines,
      trackWeightProgress: Boolean(consentGiven && parsedWeight),
      onboardingCompleted: true,
      privacy: {
        ...profile.privacy,
        consentGiven,
        consentTimestamp: consentGiven ? new Date().toISOString() : undefined,
        storeSensitiveBodyMetrics: Boolean(consentGiven && (parsedWeight || parsedHeight)),
      },
    };

    const estimated = estimateNutritionTargets(draftProfile);
    await updateProfile({
      ...draftProfile,
      targets: estimated
        ? { ...estimated, hydrationMl }
        : { ...profile.targets, hydrationMl },
    });

    setOnboardingOpen(false);
    setStep(0);
    notifyToast('Preferences and nutritional targets updated', 'success');
  };

  const steps = ['Goals & Identity', 'Optional Metrics', 'Diet & Allergies', 'Units & Hydration'];

  return (
    <Modal
      open={onboardingOpen}
      onClose={() => setOnboardingOpen(false)}
      title="Personalize Savora"
      subtitle="All fields are optional. Savora provides general nutritional guidance, never medical advice."
      maxWidthClass="max-w-2xl"
    >
      <div className="space-y-6">
        {/* Stepper */}
        <div className="grid grid-cols-4 gap-2">
          {steps.map((label, idx) => (
            <button
              key={label}
              type="button"
              onClick={() => setStep(idx)}
              className={`text-left p-2 rounded-lg border text-xs transition-colors ${
                idx === step
                  ? 'border-accent bg-accent-subtle text-accent-ink font-medium'
                  : 'border-line text-ink-muted hover:text-ink'
              }`}
            >
              <span className="block truncate">{idx + 1}. {label}</span>
            </button>
          ))}
        </div>

        {step === 0 && (
          <div className="space-y-4">
            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">
                Preferred display name
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                maxLength={80}
                placeholder="e.g., Amina"
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink focus:outline-none focus:border-accent"
              />
            </div>

            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">
                Primary nutrition focus
              </label>
              <select
                value={goal}
                onChange={(e) => setGoal(e.target.value as NutritionGoalType)}
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink focus:outline-none focus:border-accent"
              >
                <option value="general_health">General healthy eating</option>
                <option value="nutritional_awareness">Understanding nutritional intake</option>
                <option value="consistency">Improving dietary consistency</option>
                <option value="maintenance">Maintaining current weight</option>
                <option value="weight_management">Gentle weight management</option>
                <option value="muscle_development">Muscle & strength support</option>
                <option value="weight_gain">Healthy weight gain</option>
              </select>
            </div>

            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">
                Typical daily activity level
              </label>
              <select
                value={activityLevel}
                onChange={(e) => setActivityLevel(e.target.value as ActivityLevel)}
                className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink focus:outline-none focus:border-accent"
              >
                <option value="sedentary">Sedentary (desk-based, minimal exercise)</option>
                <option value="lightly_active">Lightly active (1–3 days/week movement)</option>
                <option value="moderately_active">Moderately active (3–5 days/week)</option>
                <option value="very_active">Very active (daily training or physical work)</option>
                <option value="athlete">Athlete / high-volume training</option>
              </select>
            </div>
          </div>
        )}

        {step === 1 && (
          <div className="space-y-4">
            <div className="p-3.5 rounded-lg bg-surface-subtle border border-line text-xs text-ink-secondary leading-relaxed">
              Why we ask: Age, height, and weight are used solely to estimate general daily energy
              targets via the Mifflin-St Jeor equation. You may skip this entirely and set custom
              targets manually in Settings.
            </div>

            <label className="flex items-start gap-3 p-3 rounded-lg border border-line cursor-pointer">
              <input
                type="checkbox"
                checked={consentGiven}
                onChange={(e) => setConsentGiven(e.target.checked)}
                className="mt-0.5 rounded border-line text-accent focus:ring-accent"
              />
              <span className="text-sm text-ink">
                I consent to storing optional body metrics locally on this device for target
                estimation.
              </span>
            </label>

            {consentGiven && (
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Age (years)
                  </label>
                  <input
                    type="number"
                    min={13}
                    max={110}
                    value={age}
                    onChange={(e) => setAge(e.target.value)}
                    placeholder="Optional"
                    className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Reference sex (for BMR equation)
                  </label>
                  <select
                    value={biologicalSex}
                    onChange={(e) => setBiologicalSex(e.target.value as BiologicalSex)}
                    className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
                  >
                    <option value="unspecified">Prefer not to say</option>
                    <option value="female">Female</option>
                    <option value="male">Male</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Height (cm)
                  </label>
                  <input
                    type="number"
                    min={100}
                    max={250}
                    value={heightCm}
                    onChange={(e) => setHeightCm(e.target.value)}
                    placeholder="e.g. 170"
                    className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-ink-secondary mb-1">
                    Weight (kg)
                  </label>
                  <input
                    type="number"
                    min={25}
                    max={350}
                    step="0.1"
                    value={weightKg}
                    onChange={(e) => setWeightKg(e.target.value)}
                    placeholder="e.g. 68"
                    className="w-full px-3 py-2 text-sm bg-canvas border border-line rounded-lg text-ink"
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {step === 2 && (
          <div className="space-y-5">
            <div>
              <p className="text-sm font-medium text-ink mb-2">Dietary preferences</p>
              <div className="flex flex-wrap gap-2">
                {DIETARY_PREFERENCES.map((pref) => {
                  const active = dietaryPreferences.includes(pref);
                  return (
                    <button
                      key={pref}
                      type="button"
                      onClick={() => toggleItem(dietaryPreferences, setDietaryPreferences, pref)}
                      className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                        active
                          ? 'border-accent bg-accent-subtle text-accent-ink font-medium'
                          : 'border-line text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {pref}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-ink mb-1">Food allergies</p>
              <p className="text-xs text-ink-muted mb-2">
                Recipes containing selected allergens are excluded from meal suggestions.
              </p>
              <div className="flex flex-wrap gap-2">
                {COMMON_ALLERGENS.map((alg) => {
                  const active = allergies.includes(alg);
                  return (
                    <button
                      key={alg}
                      type="button"
                      onClick={() => toggleItem(allergies, setAllergies, alg)}
                      className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                        active
                          ? 'border-rose-500 bg-rose-500/10 text-rose-700 dark:text-rose-300 font-medium'
                          : 'border-line text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {alg}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <p className="text-sm font-medium text-ink mb-2">Preferred cuisines</p>
              <div className="flex flex-wrap gap-2">
                {CUISINE_PREFERENCES.map((c) => {
                  const active = preferredCuisines.includes(c);
                  return (
                    <button
                      key={c}
                      type="button"
                      onClick={() => toggleItem(preferredCuisines, setPreferredCuisines, c)}
                      className={`px-3 py-1.5 text-xs rounded-lg border transition-colors ${
                        active
                          ? 'border-accent bg-accent-subtle text-accent-ink font-medium'
                          : 'border-line text-ink-secondary hover:text-ink'
                      }`}
                    >
                      {c}
                    </button>
                  );
                })}
              </div>
            </div>
          </div>
        )}

        {step === 3 && (
          <div className="space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  Measurement units
                </label>
                <select
                  value={measurementSystem}
                  onChange={(e) => setMeasurementSystem(e.target.value as MeasurementSystem)}
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                >
                  <option value="metric">Metric (g, ml, kg)</option>
                  <option value="imperial">Imperial (oz, fl oz, lb)</option>
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-ink mb-1.5">
                  Grocery currency
                </label>
                <select
                  value={currency}
                  onChange={(e) => setCurrency(e.target.value as CurrencyCode)}
                  className="w-full px-3.5 py-2.5 text-sm bg-canvas border border-line rounded-lg text-ink"
                >
                  {Object.entries(CURRENCIES).map(([code, meta]) => (
                    <option key={code} value={code}>
                      {meta.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-sm font-medium text-ink mb-1.5">
                Daily hydration goal ({hydrationMl} ml)
              </label>
              <input
                type="range"
                min={1000}
                max={4000}
                step={100}
                value={hydrationMl}
                onChange={(e) => setHydrationMl(Number(e.target.value))}
                className="w-full accent-[var(--color-accent)]"
              />
              <p className="text-xs text-ink-muted mt-1">
                Adjustable anytime. Hydration needs vary with climate, activity, and individual physiology.
              </p>
            </div>
          </div>
        )}

        <div className="flex items-center justify-between pt-4 border-t border-line">
          <button
            type="button"
            onClick={() => (step > 0 ? setStep(step - 1) : setOnboardingOpen(false))}
            className="px-4 py-2 text-sm text-ink-secondary hover:text-ink transition-colors"
          >
            {step > 0 ? 'Back' : 'Skip for now'}
          </button>
          <div className="flex items-center gap-2">
            {step < steps.length - 1 ? (
              <button
                type="button"
                onClick={() => setStep(step + 1)}
                className="px-5 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
              >
                Continue
              </button>
            ) : (
              <button
                type="button"
                onClick={handleFinish}
                className="inline-flex items-center gap-2 px-5 py-2 text-sm font-medium bg-accent text-white rounded-lg hover:bg-accent-hover transition-colors"
              >
                <Check className="w-4 h-4" />
                Save preferences
              </button>
            )}
          </div>
        </div>
      </div>
    </Modal>
  );
};
