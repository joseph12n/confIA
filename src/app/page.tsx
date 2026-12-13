import { PersonalProgressPanel } from "@/components/auth/PersonalProgressPanel";
import { InterviewBooth } from "@/components/interview/InterviewBooth";

export default function HomePage() {
  return (
    <div className="space-y-5">
      <PersonalProgressPanel />
      <InterviewBooth />
    </div>
  );
}
