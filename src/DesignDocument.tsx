import React from 'react';
import { FileText, Save, Gamepad2, Layers, Code, Play, ShieldAlert, Sparkles, Smartphone, Coins } from 'lucide-react';

const DocSection = ({ title, icon: Icon, children, color = "nx-cyan" }: {
  title: string;
  icon: React.ComponentType<{ className?: string }>;
  children?: React.ReactNode;
  color?: "nx-cyan" | "nx-magenta" | "nx-green";
}) => {
  const colors = {
    "nx-cyan": "bg-nx-cyan/10 text-nx-cyan border-nx-cyan/20",
    "nx-magenta": "bg-nx-magenta/10 text-nx-magenta border-nx-magenta/20",
    "nx-green": "bg-nx-green/10 text-nx-green border-nx-green/20",
  };

  return (
    <section className="mb-12">
      <div className="flex items-center gap-3 mb-6">
        <div className={`p-2 rounded-lg border ${colors[color]}`}>
          <Icon className="w-5 h-5" />
        </div>
        <h2 className="text-2xl font-display font-bold text-white tracking-tight">{title}</h2>
      </div>
      <div className="space-y-4 text-slate-300 leading-relaxed max-w-4xl">
        {children}
      </div>
    </section>
  );
};

export default function GameDesignDocument() {
  return (
    <div className="max-w-5xl mx-auto py-12 px-8">
      
      {/* Header */}
      <div className="border-b border-nx-border pb-12 mb-12">
        <div className="flex items-center gap-2 mb-4">
          <span className="px-3 py-1 bg-nx-cyan/10 text-nx-cyan border border-nx-cyan/20 rounded-full text-xs font-mono font-bold tracking-widest uppercase">
            Feature #9
          </span>
          <span className="px-3 py-1 bg-white/5 text-white/50 border border-white/10 rounded-full text-xs font-mono tracking-widest uppercase">
            Confidential
          </span>
        </div>
        <h1 className="text-5xl font-display font-extrabold text-white mb-4 tracking-tight">Settings System – Flagship Edition</h1>
        <p className="text-xl text-white/50 font-medium">NumanX Studios • Block Forge • Architecture & GDD</p>
      </div>

      <div className="grid grid-cols-1 gap-8">
        
        <DocSection title="1. Feature System Design" icon={Layers} color="nx-cyan">
          <p>The Advanced Settings Panel acts as the central configuration hub for <strong>Block Forge</strong>. Operating as an independent persistent system, it guarantees that user preferences are loaded instantaneously on game boot and applied globally.</p>
          <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-400">
            <li><strong>Architecture:</strong> Model-View-Presenter (MVP) to decouple UI logic from data persistence.</li>
            <li><strong>Data Model:</strong> A serialized `GameSettings` class representing all user choices.</li>
            <li><strong>Event Bus:</strong> Changes to settings trigger global events (e.g., `OnVolumeChanged`, `OnColorBlindModeUpdated`) allowing active scenes to react without polling.</li>
          </ul>
        </DocSection>

        <DocSection title="2. UI / UX Layout" icon={LayoutTemplate} color="nx-magenta">
          <p>The UI is designed to minimize cognitive load while maximizing the "premium" feel. As seen in the interactive app, the layout utilizes a full-screen blurred overlay to maintain context with the game world.</p>
          <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-400">
            <li><strong>Categorization:</strong> Grouped logically into Audio Dynamics, Game Experience, Accessibility, and System.</li>
            <li><strong>Visual Hierarchy:</strong> Bold, legible typography utilizing <em>Outfit</em> for headers and <em>Inter</em> for precise data.</li>
            <li><strong>Interaction:</strong> Extra-large hitboxes for toggles and sliders, respecting "fat-finger" mobile rules. Selected states are highlighted with NumanX neon accents.</li>
          </ul>
        </DocSection>

        <DocSection title="3. Gameplay Logic & Instant Save" icon={Save} color="nx-green">
          <p>The requirement "Save instantly system" implies zero friction. Users should not need to press an "Apply" button.</p>
          <p className="mt-2"><strong>Implementation logic:</strong> Whenever UI input changes a value, the `SettingsPresenter` immediately updates the `SettingsModel`. This triggers an asynchronous `Save()` operation. A lightweight visual cue (like a transient "SAVED" badge) provides confidence without blocking UI flow.</p>
        </DocSection>

        <DocSection title="4. Unity Implementation Steps" icon={Gamepad} color="nx-cyan">
          <div className="bg-black/30 border border-white/5 p-5 rounded-xl font-mono text-sm mb-4">
            <ol className="list-decimal pl-5 space-y-2 text-slate-300">
              <li>Create `Canvas_Settings` set to Sort Order 100 (always on top).</li>
              <li>Setup `SettingsManager` persistent singleton instantiated from a `Resources/Init` prefab.</li>
              <li>Implement standard Unity UI Toolkit or Canvas components (Sliders with custom handle sprites, toggle buttons utilizing Animator components).</li>
              <li>Bind UI events (`onValueChanged`) directly to the `SettingsManager` public methods.</li>
              <li>Utilize URP (Universal Render Pipeline) Volume overrides for FPS targets and Battery Saver graphics toggling.</li>
            </ol>
          </div>
        </DocSection>

        <DocSection title="5. Scripts Structure" icon={Code} color="nx-magenta">
          <p>A modular structure preventing monolithic coupling:</p>
          <pre className="p-4 bg-[#0a0a0f] rounded-xl border border-nx-border text-sm overflow-x-auto text-slate-300 mt-2">
{`Core/
 ├─ SettingsModel.cs      // Pure C# class mimicking JSON structure
 ├─ SettingsManager.cs    // Singleton MonoBehaviour, handles Disk I/O
UI/
 ├─ SettingsPresenter.cs  // Mediates between Canvas and Manager
 ├─ NXToggle.cs           // Custom UI component for animated toggles
 ├─ NXSlider.cs           // Custom slider logic with haptics
Events/
 └─ SettingsEvents.cs     // Global static Action<float> events`}
          </pre>
        </DocSection>

        <DocSection title="6. Animations / VFX" icon={Sparkles} color="nx-green">
          <p>Every tap must feel premium. We achieve this through Unity UI tweening (e.g., using DOTween).</p>
          <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-400">
            <li><strong>Panel Entrance:</strong> Scale from 0.95 to 1.0 with a slight overshoot (Spring animation) + Alpha fade.</li>
            <li><strong>Toggles:</strong> The thumb circle translates with an elastic ease. The background color crossfades to NumanX Cyan/Magenta.</li>
            <li><strong>Sliders:</strong> Fill trails follow the thumb instantaneously, with a subtle bloom/glow overlay handled by a secondary UI sprite additive shader.</li>
          </ul>
        </DocSection>

        <DocSection title="7. Audio Feedback & Haptics" icon={VolumeIcon} color="nx-cyan">
          <p>Audio is deeply tied to the haptics engine to create "texture" for digital UI.</p>
          <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-400">
            <li><strong>Toggles:</strong> Play a crisp, high-frequency "click" tone combined with a `Light` haptic tap.</li>
            <li><strong>Sliders:</strong> As the slider moves, it plays a pitched marimba UI sound where the pitch shifts relative to the value (0%-100%). Accompanied by continuous micro-haptics.</li>
            <li><strong>Reset Button:</strong> A lower-frequency, bass-heavy warning sound with a `Heavy` haptic rumble.</li>
          </ul>
        </DocSection>

        <DocSection title="8. Optimization for Low-End Devices" icon={Smartphone} color="nx-magenta">
          <p>The "Battery Saver Mode" feature directly serves retention on older Android hardware.</p>
          <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-400">
            <li><strong>Battery Saver Logic:</strong> When enabled, Unity triggers `QualitySettings.vSyncCount = 2` (cap at 30 FPS), disables post-processing (Bloom, DOF), and reduces texture resolution bounds.</li>
            <li><strong>Settings UI Performance:</strong> Instead of heavy real-time blurs, the settings modal utilizes a pre-baked blurred snapshot of the last rendered frame as its background.</li>
          </ul>
        </DocSection>

        <DocSection title="9. Monetization Opportunities" icon={Coins} color="nx-green">
          <p>While a settings menu isn't directly monetizable, it acts as a funnel and retention tool.</p>
          <p className="mt-2 text-slate-400"><strong>Strategy:</strong> Include an "Account/Social" section linking to Discord or X. Offer a one-time reward (e.g., 500 Premium Gems) for users who "Link Discord" or enable Push Notifications. This indirectly boosts LTV via engagement.</p>
        </DocSection>

        <DocSection title="10. Future Upgrade Path" icon={FileText} color="nx-cyan">
          <p>The system is built on scalable principles (JSON serialization over limited `PlayerPrefs`). Future expansions include:</p>
          <div className="flex gap-2 flex-wrap mt-3">
            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded text-xs text-white/50">Cloud Save Integration (Google/Apple)</span>
            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded text-xs text-white/50">Custom UI Themes (Unlockables)</span>
            <span className="px-3 py-1 bg-white/5 border border-white/10 rounded text-xs text-white/50">Detailed Gameplay Metrics toggle</span>
          </div>
        </DocSection>

        <DocSection title="11. QA Checklist" icon={ShieldAlert} color="nx-magenta">
          <div className="bg-red-950/10 border border-red-500/20 p-5 rounded-xl font-mono text-sm">
            <ul className="space-y-2 text-slate-300">
              <li>[ ] Audio bounds check: Drag slider to 0, confirm absolute silence.</li>
              <li>[ ] Cold boot check: Set values, kill app entirely, restart, confirm values persist.</li>
              <li>[ ] Resolution check: Test on 18:9 (modern phone) and 4:3 (iPad) aspect ratios.</li>
              <li>[ ] Performance: Ensure opening settings does NOT cause a GC spike &gt; 15ms.</li>
              <li>[ ] Accessibility: Verify Colorblind modes actually swap materials in the active scene.</li>
            </ul>
          </div>
        </DocSection>

        <DocSection title="12. Premium Polish Ideas" icon={Sparkles} color="nx-green">
          <p>The "NumanX Polish Touch":</p>
          <ul className="list-disc pl-5 mt-2 space-y-1 text-slate-400">
            <li><strong>Gyroscope integration:</strong> The blurred background shifts slightly based on device tilt.</li>
            <li><strong>Dynamic Colors:</strong> The UI accent colors (like the toggle glows) shift to match the dominant color of the current puzzle stage.</li>
          </ul>
        </DocSection>
      </div>

    </div>
  );
}

// Simple mapped icons to avoid massive imports above
const LayoutTemplate = ({...props}) => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><rect width="18" height="18" x="3" y="3" rx="2" ry="2"/><rect width="9" height="18" x="3" y="3"/><path d="M12 9h9"/></svg>;
const Gamepad = ({...props}) => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><line x1="6" x2="10" y1="12" y2="12"/><line x1="8" x2="8" y1="10" y2="14"/><line x1="15" x2="15.01" y1="13" y2="13"/><line x1="18" x2="18.01" y1="11" y2="11"/><rect width="20" height="12" x="2" y="6" rx="2"/></svg>;
const VolumeIcon = ({...props}) => <svg xmlns="http://www.w3.org/2000/svg" width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" {...props}><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.54 8.46a5 5 0 0 1 0 7.07"/><path d="M19.07 4.93a10 10 0 0 1 0 14.14"/></svg>;
