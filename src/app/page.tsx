import { PersonalProgressPanel } from "@/components/auth/PersonalProgressPanel";
import { InterviewBooth } from "@/components/interview/InterviewBooth";

export default function HomePage() {
  return (
    <div className="niebla-roja flex min-h-[calc(100dvh-4.375rem)] flex-col">
      <PersonalProgressPanel />
      <InterviewBooth />
    </div>
  );
}
