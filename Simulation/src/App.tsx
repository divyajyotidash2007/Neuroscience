// ============================================================
// App.tsx — Intentia: Full-Screen 3D Workspace with Step-Driven
// Floating Pop-Up Windows, Cinematic FPP Head-Cam Transitions,
// Industrial 6-DOF Cobots, and PhysioNet EDF/Annotation Playback
// ============================================================

import React from 'react';
import { Scene3D } from './components/three/Scene3D';
import { TopHUDBar } from './components/ui/TopHUDBar';
import { FloatingWindow } from './components/ui/FloatingWindow';
import { NeuralVisionForcePanel } from './components/ui/NeuralVisionForcePanel';
import { PhysioNetEEGTopomapModal } from './components/ui/PhysioNetEEGTopomapModal';
import { GNNConfidencePanel } from './components/ui/GNNConfidencePanel';
import { ResizableConsole } from './components/ui/ResizableConsole';
import { useIntentiaStore } from './store/useIntentiaStore';
import './App.css';

const App: React.FC = () => {
  const windowModals = useIntentiaStore((s: any) => s.windowModals);
  const setWindowModal = useIntentiaStore((s: any) => s.setWindowModal);

  return (
    <div className="app full-workspace">
      {/* 1. Full-Screen 3D Viewport (100vw x 100vh) */}
      <main className="full-screen-viewport">
        <Scene3D />
      </main>

      {/* 2. Floating Top HUD Bar (Workflow ribbon, camera toggle, dataset dropdown, modal dock) */}
      <TopHUDBar />

      {/* 3. Floating Pop-Up Windows */}

      {/* Pop-Up 1: Neural Vision CNN & Receptor Force Calculator Window */}
      <FloatingWindow
        id="modal-vision-physics"
        title="Neural Vision CNN & Receptor Force Calculator"
        stepBadge="STEP 2: VISION"
        icon="◎"
        isOpen={windowModals.visionPhysics}
        onClose={() => setWindowModal('visionPhysics', false)}
        defaultPosition={{ x: 30, y: 64 }}
        defaultWidth={430}
      >
        <NeuralVisionForcePanel />
      </FloatingWindow>

      {/* Pop-Up 2: PhysioNet Annotated EEG Stream & 2D Contralateral Topomap Window */}
      <FloatingWindow
        id="modal-physionet-topomap"
        title="PhysioNet Motor Imagery Stream & 2D Scalp Topomap"
        stepBadge="STEP 3: EEG & ERD"
        icon="◈"
        isOpen={windowModals.physioNetTopomap}
        onClose={() => setWindowModal('physioNetTopomap', false)}
        defaultPosition={{ x: 45, y: 64 }}
        defaultWidth={580}
      >
        <PhysioNetEEGTopomapModal />
      </FloatingWindow>

      {/* Pop-Up 3: Cortical GNN Graph Connectivity & Confidence Matcher Window */}
      <FloatingWindow
        id="modal-gnn-confidence"
        title="Cortical GNN Spatial Connectivity & Fusion Gate"
        stepBadge="STEP 4: GNN GATE"
        icon="⬡"
        isOpen={windowModals.gnnConfidence}
        onClose={() => setWindowModal('gnnConfidence', false)}
        defaultPosition={{ x: Math.max(20, window.innerWidth - 440), y: 64 }}
        defaultWidth={410}
      >
        <GNNConfidencePanel />
      </FloatingWindow>

      {/* 4. Resizable Bottom Console Drawer (120px to 450px) */}
      <ResizableConsole />
    </div>
  );
};

export default App;
