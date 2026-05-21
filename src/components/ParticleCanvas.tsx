import React, { useEffect, useRef, useState, useCallback } from 'react';
import { WebGPURenderer } from '../webgpu/WebGPURenderer';
import { Camera } from '../scene/Camera';
import { LightManager } from '../scene/Light';
import { ParticleSystem } from '../particles/ParticleSystem';
import { InputManager } from '../input/InputManager';
import { ControlPanel } from './ControlPanel';
import { ParticleBehavior } from '../types';
import { Vec3 } from '../utils/math';

export const ParticleCanvas: React.FC = () => {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const rendererRef = useRef<WebGPURenderer | null>(null);
  const cameraRef = useRef<Camera | null>(null);
  const lightManagerRef = useRef<LightManager | null>(null);
  const particleSystemRef = useRef<ParticleSystem | null>(null);
  const inputManagerRef = useRef<InputManager | null>(null);
  const animationFrameRef = useRef<number>(0);
  const lastTimeRef = useRef<number>(0);
  
  const [isWebGPUSupported, setIsWebGPUSupported] = useState<boolean>(true);
  const [error, setError] = useState<string>('');
  const [isLoading, setIsLoading] = useState<boolean>(true);
  const [stats, setStats] = useState({
    fps: 0,
    avgFPS: 60,
    activeParticles: 0,
    maxParticles: 200000,
    useGPUCompute: true,
    behavior: ParticleBehavior.EMITTER as ParticleBehavior
  });
  
  const animate = useCallback((currentTime: number) => {
    if (!rendererRef.current || !particleSystemRef.current || !cameraRef.current || !inputManagerRef.current) {
      return;
    }
    
    const deltaTime = Math.min((currentTime - lastTimeRef.current) / 1000, 0.1);
    lastTimeRef.current = currentTime;
    
    rendererRef.current.resize();
    cameraRef.current.setAspect(rendererRef.current.width / rendererRef.current.height);
    cameraRef.current.update();
    
    inputManagerRef.current.update(deltaTime);
    particleSystemRef.current.update(deltaTime);
    
    particleSystemRef.current.render();
    
    if (particleSystemRef.current.frameCount % 10 === 0) {
      const newStats = particleSystemRef.current.getStats();
      setStats(newStats);
    }
    
    animationFrameRef.current = requestAnimationFrame(animate);
  }, []);
  
  useEffect(() => {
    if (!canvasRef.current) return;
    
    const init = async () => {
      try {
        if (!navigator.gpu) {
          throw new Error('您的浏览器不支持 WebGPU。请使用最新版本的 Chrome 或 Edge 浏览器。');
        }
        
        const canvas = canvasRef.current;
        if (!canvas) return;
        
        const renderer = new WebGPURenderer(canvas);
        await renderer.init();
        rendererRef.current = renderer;
        
        const camera = new Camera(
          new Vec3(0, 5, 15),
          new Vec3(0, 0, 0),
          60,
          0.1,
          200
        );
        camera.setAspect(renderer.width / renderer.height);
        camera.updateSpherical();
        cameraRef.current = camera;
        
        const lightManager = new LightManager();
        lightManagerRef.current = lightManager;
        
        const particleSystem = new ParticleSystem(renderer, camera, lightManager, 500000);
        await particleSystem.init();
        particleSystemRef.current = particleSystem;
        
        const inputManager = new InputManager(canvas, camera, particleSystem);
        inputManagerRef.current = inputManager;
        
        setIsLoading(false);
        lastTimeRef.current = performance.now();
        animationFrameRef.current = requestAnimationFrame(animate);
        
      } catch (err) {
        console.error('初始化失败:', err);
        setIsWebGPUSupported(false);
        setError(err instanceof Error ? err.message : '初始化失败');
        setIsLoading(false);
      }
    };
    
    init();
    
    return () => {
      if (animationFrameRef.current) {
        cancelAnimationFrame(animationFrameRef.current);
      }
      
      if (inputManagerRef.current) {
        inputManagerRef.current.destroy();
      }
      
      if (particleSystemRef.current) {
        particleSystemRef.current.destroy();
      }
      
      if (rendererRef.current) {
        rendererRef.current.destroy();
      }
    };
  }, [animate]);
  
  if (!isWebGPUSupported) {
    return (
      <div style={{
        position: 'absolute',
        inset: 0,
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        background: 'linear-gradient(135deg, #0f0f1a, #1a1a2e)',
        color: '#fff',
        fontFamily: 'system-ui, -apple-system, sans-serif'
      }}>
        <div style={{
          maxWidth: 500,
          padding: 40,
          textAlign: 'center',
          background: 'rgba(0, 0, 0, 0.5)',
          borderRadius: 16,
          border: '1px solid rgba(255, 255, 255, 0.1)'
        }}>
          <div style={{ fontSize: 64, marginBottom: 20 }}>🚫</div>
          <h2 style={{ marginBottom: 16, color: '#f87171' }}>WebGPU 不支持</h2>
          <p style={{ color: '#94a3b8', lineHeight: 1.8, marginBottom: 20 }}>{error}</p>
          <div style={{
            background: 'rgba(99, 102, 241, 0.1)',
            border: '1px solid rgba(99, 102, 241, 0.3)',
            borderRadius: 8,
            padding: 16,
            textAlign: 'left'
          }}>
            <p style={{ color: '#a5b4fc', marginBottom: 8, fontWeight: 600 }}>解决方案：</p>
            <ul style={{ color: '#94a3b8', margin: 0, paddingLeft: 20, lineHeight: 1.8 }}>
              <li>使用 Chrome 113+ 或 Edge 113+ 浏览器</li>
              <li>在地址栏输入 chrome://flags</li>
              <li>搜索并启用 "WebGPU" 和 "WebGPU Developer Features"</li>
              <li>重启浏览器</li>
            </ul>
          </div>
        </div>
      </div>
    );
  }
  
  return (
    <div style={{ position: 'relative', width: '100%', height: '100%' }}>
      <canvas
        ref={canvasRef}
        style={{
          width: '100%',
          height: '100%',
          display: 'block',
          touchAction: 'none'
        }}
      />
      
      {isLoading && (
        <div style={{
          position: 'absolute',
          inset: 0,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          background: 'linear-gradient(135deg, #0f0f1a, #1a1a2e)',
          zIndex: 200
        }}>
          <div style={{ textAlign: 'center', color: '#fff' }}>
            <div style={{
              width: 60,
              height: 60,
              border: '4px solid rgba(99, 102, 241, 0.3)',
              borderTopColor: '#6366f1',
              borderRadius: '50%',
              animation: 'spin 1s linear infinite',
              margin: '0 auto 20px'
            }} />
            <div style={{ fontSize: 18, fontWeight: 600, marginBottom: 8 }}>
              正在初始化 WebGPU 粒子系统...
            </div>
            <div style={{ color: '#94a3b8', fontSize: 13 }}>
              正在准备百万级粒子渲染管线
            </div>
          </div>
          <style>{`
            @keyframes spin {
              to { transform: rotate(360deg); }
            }
          `}</style>
        </div>
      )}
      
      {!isLoading && particleSystemRef.current && (
        <>
          <ControlPanel 
            particleSystem={particleSystemRef.current} 
            stats={stats}
          />
          
          <div style={{
            position: 'absolute',
            top: 20,
            left: 20,
            background: 'rgba(15, 15, 25, 0.85)',
            backdropFilter: 'blur(10px)',
            padding: '12px 20px',
            borderRadius: 12,
            border: '1px solid rgba(255, 255, 255, 0.1)',
            color: '#fff',
            fontFamily: 'system-ui, -apple-system, sans-serif',
            pointerEvents: 'none',
            zIndex: 100
          }}>
            <div style={{ fontSize: 20, fontWeight: 700, background: 'linear-gradient(135deg, #60a5fa, #a78bfa)', WebkitBackgroundClip: 'text', WebkitTextFillColor: 'transparent' }}>
              WebGPU 3D 粒子系统
            </div>
            <div style={{ fontSize: 12, color: '#94a3b8', marginTop: 4 }}>
              百万级粒子 · GPU 并行计算 · 实例化渲染
            </div>
          </div>
          
          <div style={{
            position: 'absolute',
            bottom: 20,
            left: 20,
            display: 'flex',
            gap: 12,
            zIndex: 100,
            pointerEvents: 'none'
          }}>
            <div style={{
              background: 'rgba(15, 15, 25, 0.85)',
              backdropFilter: 'blur(10px)',
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#fff',
              fontFamily: 'system-ui, -apple-system, sans-serif',
              fontSize: 11,
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}>
              <span style={{ color: '#4ade80' }}>●</span>
              WebGPU
            </div>
            <div style={{
              background: 'rgba(15, 15, 25, 0.85)',
              backdropFilter: 'blur(10px)',
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#fff',
              fontFamily: 'system-ui, -apple-system, sans-serif',
              fontSize: 11,
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}>
              <span style={{ color: '#60a5fa' }}>●</span>
              计算着色器
            </div>
            <div style={{
              background: 'rgba(15, 15, 25, 0.85)',
              backdropFilter: 'blur(10px)',
              padding: '8px 14px',
              borderRadius: 8,
              border: '1px solid rgba(255, 255, 255, 0.1)',
              color: '#fff',
              fontFamily: 'system-ui, -apple-system, sans-serif',
              fontSize: 11,
              display: 'flex',
              alignItems: 'center',
              gap: 6
            }}>
              <span style={{ color: '#a78bfa' }}>●</span>
              实例化渲染
            </div>
          </div>
        </>
      )}
    </div>
  );
};
