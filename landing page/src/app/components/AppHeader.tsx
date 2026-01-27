import logo from "figma:asset/d5dbe8a88fd98f1653f3958049b7069a131afa30.png";

interface AppHeaderProps {
  currentStep: number;
  totalSteps: number;
  stepTitle?: string;
}

export function AppHeader({
  currentStep,
  totalSteps,
  stepTitle,
}: AppHeaderProps) {
  return (
    <div className="bg-[rgb(244,203,203)] text-white rounded-t-3xl px-[15px] py-[0px] m-[0px] h-[180px] overflow-hidden relative">
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-3">
          <img
            src={logo}
            alt="Cita Logo"
            className="w-30 h-30 p-[1px] p-[0px] mt-12"
          />
        </div>
        <div className="flex gap-3 absolute bottom-4 right-4">
          {Array.from(
            { length: totalSteps },
            (_, i) => i + 1,
          ).map((step) => (
            <div
              key={step}
              className={`w-10 h-10 rounded-lg flex items-center justify-center text-sm font-medium transition-all ${
                step === currentStep
                  ? "bg-[#ff3131] text-white"
                  : "bg-white text-[#ff3131]"
              }`}
            >
              {step}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}