// app/page.tsx
import { LandingHeader } from "@/components/landing/sikawal/LandingHeader";
import { LandingHero } from "@/components/landing/sikawal/LandingHero";
import {
  AudienceSection,
  CtaBanner,
  GuideSection,
  PrivacySection,
  StorySection,
} from "@/components/landing/sikawal/LandingSections";
import { LandingFooter } from "@/components/landing/sikawal/LandingFooter";
import { RevealObserver } from "@/components/landing/sikawal/RevealObserver";
import "@/components/landing/sikawal-landing.css";

export default function LandingPage() {
  return (
    <div className="sk">
      <LandingHeader />
      <main id="konten-utama" tabIndex={-1}>
        <LandingHero />
        <PrivacySection />
        <AudienceSection />
        <CtaBanner />
        <StorySection />
        <GuideSection />
      </main>
      <LandingFooter />
      <RevealObserver />
    </div>
  );
}
