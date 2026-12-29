import { useCallback, useEffect, useMemo, useState } from 'react';
import { fetchBfsTrace, fetchGraphPresets } from './api/bfsClient';
import { generateBfsTrace } from './bfs/engine';
import { computeBotanicalTreeLayout, computeRadialBfsLayout } from './bfs/layout';
import { GRAPH_PRESETS } from './bfs/presets';
import { BfsStep, CameraPreset, GraphPreset, LabelMode, VisualMode } from './bfs/types';
import { BfsViewport } from './components/BfsViewport';
import { ControlDock } from './components/ControlDock';
import { HeaderBadge } from './components/HeaderBadge';
import { OutputPanel } from './components/OutputPanel';

export default function App() {
  const [presets, setPresets] = useState<GraphPreset[]>(GRAPH_PRESETS);
  const [presetId, setPresetId] = useState<string>(GRAPH_PRESETS[0].id);
  const preset = useMemo(
    () => presets.find((p) => p.id === presetId) ?? presets[0],
    [presets, presetId],
  );

  const [startId, setStartId] = useState<string>(GRAPH_PRESETS[0].defaultStartId);
  const [stepIndex, setStepIndex] = useState<number>(1);
  const [isPlaying, setIsPlaying] = useState<boolean>(false);
  const [speed, setSpeed] = useState<number>(1);
  const [labelMode, setLabelMode] = useState<LabelMode>('all');
  const [visualMode, setVisualMode] = useState<VisualMode>('tree');
  const [treeOnly, setTreeOnly] = useState<boolean>(false);
  const [cameraPreset, setCameraPreset] = useState<CameraPreset>('hero');
  const [cameraTrigger, setCameraTrigger] = useState<number>(0);
  const [dockCollapsed, setDockCollapsed] = useState<boolean>(false);
  const [outputPanelVisible, setOutputPanelVisible] = useState<boolean>(true);
  const [apiTrace, setApiTrace] = useState<{
    key: string;
    steps: BfsStep[];
  } | null>(null);

  // Sync canonical graph presets from backend API (silently falls back if standalone/offline)
  useEffect(() => {
    const controller = new AbortController();
    fetchGraphPresets(controller.signal)
      .then((remotePresets) => {
        setPresets(remotePresets);
      })
      .catch(() => {
        // Standalone frontend deployment without backend keeps bundled presets
      });
    return () => controller.abort();
  }, []);

  const localSteps = useMemo(
    () => generateBfsTrace(preset, startId),
    [preset, startId],
  );

  const traceKey = `${preset.id}:${startId}`;
  useEffect(() => {
    const controller = new AbortController();
    fetchBfsTrace(preset.id, startId, controller.signal)
      .then((data) => {
        setApiTrace({ key: `${data.presetId}:${data.startId}`, steps: data.steps });
      })
      .catch(() => {
        // Preserve deterministic client trace when backend is unavailable
      });
    return () => controller.abort();
  }, [preset.id, startId]);

  const steps = apiTrace && apiTrace.key === traceKey ? apiTrace.steps : localSteps;

  const layout = useMemo(
    () =>
      visualMode === 'tree'
        ? computeBotanicalTreeLayout(preset, startId)
        : computeRadialBfsLayout(preset, startId),
    [preset, startId, visualMode],
  );

  const safeStepIndex = Math.min(Math.max(0, stepIndex), steps.length - 1);
  const currentStep = steps[safeStepIndex];

  // Auto-advance timer when playing
  useEffect(() => {
    if (!isPlaying) return;
    if (safeStepIndex >= steps.length - 1) {
      setIsPlaying(false);
      return;
    }
    const intervalMs = Math.max(260, Math.round(980 / speed));
    const id = window.setTimeout(() => {
      setStepIndex((prev) => Math.min(prev + 1, steps.length - 1));
    }, intervalMs);
    return () => window.clearTimeout(id);
  }, [isPlaying, safeStepIndex, steps.length, speed]);

  // Automatically reveal the Final Output summary whenever traversal finishes
  useEffect(() => {
    if (currentStep.kind === 'complete') {
      setOutputPanelVisible(true);
    }
  }, [currentStep.kind]);

  const handleTogglePlay = useCallback(() => {
    setIsPlaying((playing) => {
      if (!playing && safeStepIndex >= steps.length - 1) {
        setStepIndex(0);
        return true;
      }
      return !playing;
    });
  }, [safeStepIndex, steps.length]);

  const handleStepBack = useCallback(() => {
    setIsPlaying(false);
    setStepIndex((prev) => Math.max(0, prev - 1));
  }, []);

  const handleStepForward = useCallback(() => {
    setIsPlaying(false);
    setStepIndex((prev) => Math.min(steps.length - 1, prev + 1));
  }, [steps.length]);

  const handleReset = useCallback(() => {
    setIsPlaying(false);
    setStepIndex(0);
  }, []);

  const handlePresetChange = useCallback(
    (nextId: string) => {
      const nextPreset = presets.find((p) => p.id === nextId) ?? presets[0];
      setIsPlaying(false);
      setPresetId(nextPreset.id);
      setStartId(nextPreset.defaultStartId);
      setStepIndex(1);
      setCameraTrigger((n) => n + 1);
    },
    [presets],
  );

  const handleStartChange = useCallback((nextStart: string) => {
    setIsPlaying(false);
    setStartId(nextStart);
    setStepIndex(1);
  }, []);

  const handleCameraPreset = useCallback((cam: CameraPreset) => {
    setCameraPreset(cam);
    setCameraTrigger((n) => n + 1);
  }, []);

  // Keyboard shortcuts: Space play/pause, arrows step, R reset, H hide/show dock
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (target && ['INPUT', 'SELECT', 'TEXTAREA'].includes(target.tagName)) {
        return;
      }
      if (e.code === 'Space') {
        e.preventDefault();
        handleTogglePlay();
      } else if (e.code === 'ArrowRight') {
        e.preventDefault();
        handleStepForward();
      } else if (e.code === 'ArrowLeft') {
        e.preventDefault();
        handleStepBack();
      } else if (e.code === 'KeyR') {
        handleReset();
      } else if (e.code === 'KeyH') {
        setDockCollapsed((c) => !c);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleTogglePlay, handleStepForward, handleStepBack, handleReset]);

  return (
    <main
      className="relative w-screen h-screen overflow-hidden bg-[#e6ecf2]"
      data-bfs-step={safeStepIndex}
      data-bfs-kind={currentStep.kind}
      data-bfs-preset={preset.id}
    >
      <BfsViewport
        preset={preset}
        startId={startId}
        layout={layout}
        step={currentStep}
        visualMode={visualMode}
        labelMode={labelMode}
        treeOnly={treeOnly}
        cameraPreset={cameraPreset}
        cameraTrigger={cameraTrigger}
        onSelectStartVertex={handleStartChange}
      />

      <HeaderBadge
        preset={preset}
        startId={startId}
        step={currentStep}
        totalSteps={steps.length}
      />

      <OutputPanel
        preset={preset}
        startId={startId}
        step={currentStep}
        visible={outputPanelVisible}
        onDismiss={() => setOutputPanelVisible(false)}
        onShow={() => setOutputPanelVisible(true)}
        onReplay={() => {
          setStepIndex(0);
          setIsPlaying(true);
        }}
      />

      <ControlDock
        presets={presets}
        preset={preset}
        startId={startId}
        step={currentStep}
        totalSteps={steps.length}
        isPlaying={isPlaying}
        speed={speed}
        labelMode={labelMode}
        visualMode={visualMode}
        treeOnly={treeOnly}
        cameraPreset={cameraPreset}
        collapsed={dockCollapsed}
        onToggleCollapse={() => setDockCollapsed((c) => !c)}
        onTogglePlay={handleTogglePlay}
        onStepBack={handleStepBack}
        onStepForward={handleStepForward}
        onReset={handleReset}
        onSeekStep={(idx) => {
          setIsPlaying(false);
          setStepIndex(idx);
        }}
        onSpeedChange={setSpeed}
        onPresetChange={handlePresetChange}
        onStartChange={handleStartChange}
        onLabelModeChange={setLabelMode}
        onVisualModeChange={(m) => {
          setVisualMode(m);
          setCameraPreset('hero');
          setCameraTrigger((n) => n + 1);
        }}
        onToggleTreeOnly={() => setTreeOnly((t) => !t)}
        onCameraPreset={handleCameraPreset}
      />
    </main>
  );
}
