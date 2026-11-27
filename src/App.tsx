import { lazy, Suspense } from "react";
import Starfield from "./components/Starfield";
import Nav from "./components/Nav";
import MobileBottomNav from "./components/MobileBottomNav";
import Hero from "./components/Hero";
import DailyRitual from "./components/DailyRitual";
import Reading from "./components/Reading";
import Gallery from "./components/Gallery";
import LunarJournal from "./components/LunarJournal";
import Pricing from "./components/Pricing";
import Footer from "./components/Footer";
import { WorkspaceProvider } from "./context/WorkspaceContext";
import { CustomDeckProvider, useCustomDeck } from "./context/CustomDeckContext";
import { AccessProvider, useAccess } from "./context/AccessContext";
import { ThemeProvider } from "./context/ThemeContext";
import { StardustProvider } from "./context/StardustContext";

const CustomDeckStudio = lazy(() => import("./components/CustomDeckStudio"));
const VoiceOracleModal = lazy(() => import("./components/VoiceOracleModal"));
const TarotRealmGame = lazy(() => import("./game/TarotRealmGame"));
const CheckoutModal = lazy(() => import("./components/CheckoutModal"));

function LazyCreatorStudio() {
  const { isStudioOpen } = useCustomDeck();
  if (!isStudioOpen) return null;
  return (
    <Suspense
      fallback={
        <div className="border-y border-gold-700/25 bg-night-900/60 py-14 text-center font-display text-xs uppercase tracking-[0.22em] text-gold-300">
          Abriendo Taller de Láminas…
        </div>
      }
    >
      <CustomDeckStudio />
    </Suspense>
  );
}

function LazyGlobalModals() {
  const { isVoiceOracleOpen, isGameOpen } = useCustomDeck();
  const { checkoutPlan, checkoutTopicPrefill, closeCheckout } = useAccess();

  if (!isVoiceOracleOpen && !isGameOpen && !checkoutPlan) return null;
  return (
    <Suspense fallback={null}>
      {isVoiceOracleOpen && <VoiceOracleModal />}
      {isGameOpen && <TarotRealmGame />}
      {checkoutPlan && (
        <CheckoutModal
          key={`${checkoutPlan.id}-${checkoutTopicPrefill ?? ""}`}
          plan={checkoutPlan}
          initialTopic={checkoutTopicPrefill ?? ""}
          onClose={closeCheckout}
        />
      )}
    </Suspense>
  );
}

export default function App() {
  return (
    <ThemeProvider>
      <StardustProvider>
        <WorkspaceProvider>
          <CustomDeckProvider>
            <AccessProvider>
              <div className="relative min-h-screen overflow-x-clip bg-night-950 text-ivory">
                <a href="#main-content" className="skip-link">
                  Saltar al contenido principal
                </a>
                <Starfield />
                <div className="noise-overlay" aria-hidden="true" />
                <Nav />
                <main id="main-content" tabIndex={-1} className="relative z-10 outline-none">
                  <Hero />
                  <DailyRitual />
                  <Reading />
                  <Gallery />
                  <LazyCreatorStudio />
                  <LunarJournal />
                  <Pricing />
                </main>
                <div className="relative z-10">
                  <Footer />
                </div>
                <MobileBottomNav />
                <LazyGlobalModals />
              </div>
            </AccessProvider>
          </CustomDeckProvider>
        </WorkspaceProvider>
      </StardustProvider>
    </ThemeProvider>
  );
}
