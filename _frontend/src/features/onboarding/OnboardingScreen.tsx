"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { Check } from "lucide-react";

import { ONBOARDING_SLIDES } from "./slides";

interface OnboardingScreenProps {
  /** Para onde voltar ao terminar ou pular; rever pela Ajuda retorna à Ajuda. */
  destinoFinal?: string;
}

export function OnboardingScreen({ destinoFinal = "/" }: OnboardingScreenProps) {
  const router = useRouter();
  const [step, setStep] = useState(0);
  const slide = ONBOARDING_SLIDES[step];
  const isLast = step === ONBOARDING_SLIDES.length - 1;

  function next() {
    if (isLast) {
      router.replace(destinoFinal);
    } else {
      setStep((current) => current + 1);
    }
  }

  function skip() {
    router.replace(destinoFinal);
  }

  return (
    <main className="screen onboarding">
      <header className="onboarding__top">
        <span className="sr-only">Passo {step + 1} de {ONBOARDING_SLIDES.length}</span>
        <span aria-hidden="true">{slide.eyebrow}</span>
        <button className="onboarding__skip" onClick={skip}>Pular</button>
      </header>

      <section className="onboarding__content" aria-live="polite" aria-label="Conteúdo da etapa" tabIndex={0}>
        <OnboardingArtwork step={step} />
        <div className="onboarding__copy">
          <h1>{slide.title}</h1>
          <p>{slide.body}</p>
          {slide.foot ? <p className="onboarding__foot">{slide.foot}</p> : null}
        </div>
      </section>

      <footer className="onboarding__footer">
        <div className="onboarding__progress" role="img" aria-label={`Passo ${step + 1} de ${ONBOARDING_SLIDES.length}`}>
          {ONBOARDING_SLIDES.map((item, index) => (
            <span key={item.title} className={index === step ? "onboarding__dot onboarding__dot--active" : "onboarding__dot"} />
          ))}
        </div>
        <button className="button button--primary" onClick={next}>{slide.cta}</button>
      </footer>
    </main>
  );
}

function OnboardingArtwork({ step }: { step: number }) {
  return (
    <div className={`onboarding__art onboarding__art--${step}`} aria-hidden="true">
      <div className="onboarding__art-orb" />
      {step === 0 ? (
        <>
          <div className="onboarding__photo-card">
            <span className="onboarding__spot" />
            <span className="onboarding__photo-line" />
            <strong>Achei uma mancha!</strong>
          </div>
          <div className="onboarding__lens"><span /></div>
        </>
      ) : null}
      {step === 1 ? (
        <>
          <div className="onboarding__room-list">
            {["Sala", "Cozinha", "Quarto 1", "Banheiro"].map((room, index) => (
              <div key={room} className="onboarding__room-row">
                {index < 2 ? <Check size={16} strokeWidth={3} /> : <span className={index === 2 ? "onboarding__room-current" : "onboarding__room-empty"} />}
                <strong>{room}</strong>
              </div>
            ))}
          </div>
          <div className="onboarding__lens"><span /></div>
          <div className="onboarding__speech">Agora o Quarto 1</div>
        </>
      ) : null}
      {step === 2 ? (
        <>
          <div className="onboarding__report-card">
            <span className="onboarding__report-mark">V</span>
            <span className="onboarding__report-line onboarding__report-line--long" />
            <span className="onboarding__report-line onboarding__report-line--short" />
            <span className="onboarding__report-photo" />
            <span className="onboarding__report-line onboarding__report-line--medium" />
          </div>
          <div className="onboarding__sent"><Check size={16} strokeWidth={3} /> Pronto para compartilhar</div>
        </>
      ) : null}
    </div>
  );
}
