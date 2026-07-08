import { Link } from "wouter";
import { AlertCircle, Hammer, Wand2 } from "lucide-react";
import { StudioWorkspaceNav } from "@/components/studio/StudioWorkspaceNav";

export default function NotFound() {
  return (
    <div
      className="min-h-screen w-full flex flex-col bg-slate-950 text-slate-100"
      style={{ backgroundImage: "radial-gradient(ellipse at 50% -10%, hsl(38 60% 22% / 0.25), transparent 55%)" }}
    >
      <StudioWorkspaceNav />
      <div className="flex-1 flex items-center justify-center px-5 py-12">
        <div className="rpg-frame max-w-md w-full p-6 text-center">
          <div className="flex justify-center mb-3">
            <AlertCircle className="h-10 w-10 text-amber-400" />
          </div>
          <h1 className="font-display text-xl font-bold text-amber-100 tracking-wide">
            Workspace Not Found
          </h1>
          <p className="mt-2 text-sm text-slate-400 leading-relaxed">
            This route is not part of the Character Studio. Start in the Foundry to build a
            Warlord, or open the 3D lab to preview gear and animations.
          </p>
          <div className="mt-5 flex flex-col sm:flex-row items-center justify-center gap-2">
            <Link href="/">
              <span className="rpg-btn-tex inline-flex items-center gap-2 px-4 py-2 font-display font-bold text-sm cursor-pointer">
                <Hammer className="w-4 h-4" /> Open Foundry
              </span>
            </Link>
            <Link href="/viewer">
              <span className="inline-flex items-center gap-2 px-4 py-2 rounded-md text-sm font-display uppercase tracking-wider border border-amber-500/30 text-amber-200/80 hover:text-amber-100 hover:border-amber-400/50 transition cursor-pointer">
                <Wand2 className="w-4 h-4" /> Character Studio
              </span>
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
}