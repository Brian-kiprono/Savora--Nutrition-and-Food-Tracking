import React from 'react';
import { ErrorBoundary } from './components/ui/ErrorBoundary';
import { AppProvider, useApp } from './app/providers/AppContext';
import { AppShell } from './app/layout/AppShell';
import { OnboardingModal } from './features/onboarding/OnboardingModal';
import { QuickLogModal } from './features/diary/QuickLogModal';
import { DashboardView } from './features/dashboard/DashboardView';
import { DiaryView } from './features/diary/DiaryView';
import { FoodDatabaseView } from './features/foods/FoodDatabaseView';
import { NutritionAnalysisView } from './features/nutrition/NutritionAnalysisView';
import { MealPlannerView } from './features/meal-planner/MealPlannerView';
import { RecipesView } from './features/recipes/RecipesView';
import { GroceriesView } from './features/groceries/GroceriesView';
import { HydrationView } from './features/hydration/HydrationView';
import { AnalyticsView } from './features/analytics/AnalyticsView';
import { SettingsView } from './features/settings/SettingsView';
import { PrivacyView } from './features/privacy/PrivacyView';

const ActiveRouteView: React.FC = () => {
  const { loading, route } = useApp();

  if (loading) {
    return (
      <div className="space-y-4 animate-pulse">
        <div className="h-8 w-56 bg-surface-subtle rounded-lg" />
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          <div className="lg:col-span-2 h-64 bg-surface border border-line rounded-xl" />
          <div className="h-64 bg-surface border border-line rounded-xl" />
        </div>
      </div>
    );
  }

  switch (route) {
    case 'diary':
      return <DiaryView />;
    case 'foods':
      return <FoodDatabaseView />;
    case 'nutrition':
      return <NutritionAnalysisView />;
    case 'planner':
      return <MealPlannerView />;
    case 'recipes':
      return <RecipesView />;
    case 'groceries':
      return <GroceriesView />;
    case 'hydration':
      return <HydrationView />;
    case 'analytics':
      return <AnalyticsView />;
    case 'settings':
      return <SettingsView />;
    case 'privacy':
      return <PrivacyView />;
    case 'dashboard':
    default:
      return <DashboardView />;
  }
};

export default function App() {
  return (
    <ErrorBoundary>
      <AppProvider>
        <AppShell>
          <ActiveRouteView />
        </AppShell>
        <QuickLogModal />
        <OnboardingModal />
      </AppProvider>
    </ErrorBoundary>
  );
}
