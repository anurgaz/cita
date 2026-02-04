import logo from "@/assets/d5dbe8a88fd98f1653f3958049b7069a131afa30.png";

interface AppHeaderProps {
  currentStep: number;
  totalSteps: number;
  stepTitle?: string;
  onStepClick?: (step: number) => void;
}

export function AppHeader({
  currentStep,
  totalSteps,
  stepTitle,
  onStepClick,
}: AppHeaderProps) {
  return (
    <div className="bg-[rgb(244,203,203)] text-white rounded-t-3xl px-6 py-4 relative">
      <div className="flex items-center justify-between min-h-[80px]">
        <div className="flex items-center gap-3">
          <img
            src={logo}
            alt="Cita Logo"
            className="w-16 h-16 object-contain"
          />
        </div>
        <div className="flex gap-2">
          {Array.from(
            { length: totalSteps },
            (_, i) => i + 1,
          ).map((step) => {
            const canClick = onStepClick && step < currentStep;
            return (
              <button
                key={step}
                onClick={() => canClick && onStepClick(step)}
                disabled={!canClick}
                className={`w-12 h-12 sm:w-16 sm:h-16 rounded-xl flex items-center justify-center text-xl font-bold transition-all shadow-sm ${step === currentStep
                  ? "bg-[#ff3131] text-white transform scale-105"
                  : step < currentStep
                    ? "bg-white text-[#ff3131] cursor-pointer hover:bg-[#ff3131]/10"
                    : "bg-white text-[#ff3131] opacity-50"
                  }`}
              >
                {step}
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}
