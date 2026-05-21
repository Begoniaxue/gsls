import React, { useState, useEffect } from 'react';
import { ParticleSystem } from '../particles/ParticleSystem';
import { ParticleBehavior, PartialPhysicsConfig } from '../types';
import { Vec3 } from '../utils/math';

interface ControlPanelProps {
  particleSystem: ParticleSystem | null;
  stats: {
    fps: number;
    avgFPS: number;
    activeParticles: number;
    maxParticles: number;
    useGPUCompute: boolean;
    behavior: ParticleBehavior;
  };
}

const behaviorNames: Record<ParticleBehavior, string> = {
  [ParticleBehavior.EMITTER]: '喷射',
  [ParticleBehavior.EXPLOSION]: '爆炸',
  [ParticleBehavior.VORTEX]: '漩涡',
  [ParticleBehavior.DRIFT]: '飘散',
  [ParticleBehavior.FOLLOW]: '跟随',
  [ParticleBehavior.RANDOM]: '随机',
};

export const ControlPanel: React.FC<ControlPanelProps> = ({ particleSystem, stats }) => {
  const [particleCount, setParticleCount] = useState(200000);
  const [emissionRate, setEmissionRate] = useState(2000);
  const [gravity, setGravity] = useState(-9.8);
  const [windX, setWindX] = useState(0);
  const [windY, setWindY] = useState(0);
  const [windZ, setWindZ] = useState(0);
  const [friction, setFriction] = useState(0.01);
  const [bounce, setBounce] = useState(0.5);
  const [behavior, setBehavior] = useState<ParticleBehavior>(ParticleBehavior.EMITTER);
  const [useGPUCompute, setUseGPUCompute] = useState(true);
  const [collisionEnabled, setCollisionEnabled] = useState(true);
  const [particleCollision, setParticleCollision] = useState(false);
  const [showPanel, setShowPanel] = useState(true);
  
  useEffect(() => {
    if (particleSystem) {
      particleSystem.setParticleCount(particleCount);
      particleSystem.emitter.setRate(emissionRate);
      const physicsConfig: PartialPhysicsConfig = {
        gravity: { y: gravity },
        wind: { x: windX, y: windY, z: windZ },
        friction,
        bounce,
        collisionEnabled,
        particleCollision
      };
      particleSystem.setPhysicsConfig(physicsConfig);
      particleSystem.setBehavior(behavior);
      particleSystem.setUseGPUCompute(useGPUCompute);
    }
  }, [particleSystem, particleCount, emissionRate, gravity, windX, windY, windZ, friction, bounce, behavior, useGPUCompute, collisionEnabled, particleCollision]);
  
  const handleReset = () => {
    if (particleSystem) {
      particleSystem.clearParticles();
    }
  };
  
  const handleExplosion = () => {
    if (particleSystem) {
      particleSystem.applyExplosion(
        new Vec3(0, 5, 0),
        50,
        15
      );
    }
  };
  
  return (
    <div style={{
      position: 'absolute',
      top: showPanel ? 20 : 80,
      right: 20,
      width: 320,
      maxHeight: showPanel ? 'calc(100vh - 40px)' : 'auto',
      overflow: 'hidden',
      zIndex: 100,
      pointerEvents: 'auto'
    }}>
      <div style={{
        background: 'rgba(15, 15, 25, 0.95)',
        backdropFilter: 'blur(10px)',
        borderRadius: 12,
        border: '1px solid rgba(255, 255, 255, 0.1)',
        color: '#fff',
        fontFamily: 'system-ui, -apple-system, sans-serif',
        fontSize: 13,
        boxShadow: '0 8px 32px rgba(0, 0, 0, 0.5)',
        overflow: showPanel ? 'auto' : 'hidden',
        maxHeight: showPanel ? 'calc(100vh - 40px)' : 'auto'
      }}>
        <div 
          onClick={() => setShowPanel(!showPanel)}
          style={{
            padding: '12px 16px',
            borderBottom: showPanel ? '1px solid rgba(255, 255, 255, 0.1)' : 'none',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            cursor: 'pointer',
            userSelect: 'none'
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span style={{ fontSize: 16 }}>⚡</span>
            <span style={{ fontWeight: 600 }}>粒子系统控制面板</span>
          </div>
          <span style={{ transform: showPanel ? 'rotate(180deg)' : 'none', transition: 'transform 0.2s' }}>▼</span>
        </div>
        
        {showPanel && (
          <div style={{ padding: 16 }}>
            <div style={{
              background: 'rgba(0, 0, 0, 0.3)',
              borderRadius: 8,
              padding: 12,
              marginBottom: 16
            }}>
              <div style={{ marginBottom: 8, fontWeight: 600, color: '#60a5fa' }}>📊 性能监控</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8 }}>
                <div>
                  <div style={{ color: '#94a3b8', fontSize: 11 }}>当前 FPS</div>
                  <div style={{ 
                    color: stats.fps >= 50 ? '#4ade80' : stats.fps >= 30 ? '#fbbf24' : '#f87171',
                    fontWeight: 700,
                    fontSize: 18
                  }}>
                    {stats.fps.toFixed(0)}
                  </div>
                </div>
                <div>
                  <div style={{ color: '#94a3b8', fontSize: 11 }}>平均 FPS</div>
                  <div style={{ fontWeight: 700, fontSize: 18 }}>{stats.avgFPS.toFixed(0)}</div>
                </div>
                <div>
                  <div style={{ color: '#94a3b8', fontSize: 11 }}>活跃粒子</div>
                  <div style={{ fontWeight: 700, fontSize: 18, color: '#a78bfa' }}>
                    {(stats.activeParticles / 1000).toFixed(0)}K
                  </div>
                </div>
                <div>
                  <div style={{ color: '#94a3b8', fontSize: 11 }}>最大粒子</div>
                  <div style={{ fontWeight: 700, fontSize: 18, color: '#c084fc' }}>
                    {(stats.maxParticles / 1000).toFixed(0)}K
                  </div>
                </div>
              </div>
            </div>
            
            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 8, fontWeight: 600, color: '#60a5fa' }}>🎮 行为模式</div>
              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6 }}>
                {Object.entries(behaviorNames).map(([value, label]) => (
                  <button
                    key={value}
                    onClick={() => setBehavior(value as ParticleBehavior)}
                    style={{
                      padding: '6px 10px',
                      background: behavior === value ? 'linear-gradient(135deg, #6366f1, #8b5cf6)' : 'rgba(255, 255, 255, 0.05)',
                      border: `1px solid ${behavior === value ? 'rgba(255, 255, 255, 0.3)' : 'rgba(255, 255, 255, 0.1)'}`,
                      borderRadius: 6,
                      color: '#fff',
                      cursor: 'pointer',
                      fontSize: 12,
                      transition: 'all 0.15s'
                    }}
                  >
                    {label}
                  </button>
                ))}
              </div>
            </div>
            
            <div style={{ marginBottom: 16 }}>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={useGPUCompute}
                  onChange={(e) => setUseGPUCompute(e.target.checked)}
                  style={{ width: 16, height: 16 }}
                />
                <span>GPU 并行计算</span>
                <span style={{ 
                  color: useGPUCompute ? '#4ade80' : '#f87171',
                  fontSize: 11,
                  marginLeft: 'auto'
                }}>
                  {useGPUCompute ? '开启' : '关闭'}
                </span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={collisionEnabled}
                  onChange={(e) => setCollisionEnabled(e.target.checked)}
                  style={{ width: 16, height: 16 }}
                />
                <span>场景碰撞</span>
              </label>
              <label style={{ display: 'flex', alignItems: 'center', gap: 8, cursor: 'pointer' }}>
                <input
                  type="checkbox"
                  checked={particleCollision}
                  onChange={(e) => setParticleCollision(e.target.checked)}
                  style={{ width: 16, height: 16 }}
                />
                <span>粒子间碰撞</span>
                <span style={{ color: '#fbbf24', fontSize: 11, marginLeft: 'auto' }}>性能敏感</span>
              </label>
            </div>
            
            <div style={{ marginBottom: 16 }}>
              <div style={{ marginBottom: 8, fontWeight: 600, color: '#60a5fa' }}>⚙️ 粒子参数</div>
              
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: '#94a3b8' }}>粒子数量</span>
                  <span>{(particleCount / 1000).toFixed(0)}K</span>
                </div>
                <input
                  type="range"
                  min="10000"
                  max="1000000"
                  step="10000"
                  value={particleCount}
                  onChange={(e) => setParticleCount(Number(e.target.value))}
                  style={{ width: '100%', height: 6 }}
                />
              </div>
              
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: '#94a3b8' }}>发射速率</span>
                  <span>{emissionRate}/秒</span>
                </div>
                <input
                  type="range"
                  min="100"
                  max="10000"
                  step="100"
                  value={emissionRate}
                  onChange={(e) => setEmissionRate(Number(e.target.value))}
                  style={{ width: '100%', height: 6 }}
                />
              </div>
              
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: '#94a3b8' }}>重力</span>
                  <span>{gravity.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="-20"
                  max="20"
                  step="0.5"
                  value={gravity}
                  onChange={(e) => setGravity(Number(e.target.value))}
                  style={{ width: '100%', height: 6 }}
                />
              </div>
              
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: '#94a3b8' }}>风力 X</span>
                  <span>{windX.toFixed(1)}</span>
                </div>
                <input
                  type="range"
                  min="-10"
                  max="10"
                  step="0.5"
                  value={windX}
                  onChange={(e) => setWindX(Number(e.target.value))}
                  style={{ width: '100%', height: 6 }}
                />
              </div>
              
              <div style={{ marginBottom: 12 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: '#94a3b8' }}>摩擦力</span>
                  <span>{friction.toFixed(3)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="0.1"
                  step="0.001"
                  value={friction}
                  onChange={(e) => setFriction(Number(e.target.value))}
                  style={{ width: '100%', height: 6 }}
                />
              </div>
              
              <div style={{ marginBottom: 4 }}>
                <div style={{ display: 'flex', justifyContent: 'space-between', marginBottom: 4 }}>
                  <span style={{ color: '#94a3b8' }}>弹力</span>
                  <span>{bounce.toFixed(2)}</span>
                </div>
                <input
                  type="range"
                  min="0"
                  max="1"
                  step="0.05"
                  value={bounce}
                  onChange={(e) => setBounce(Number(e.target.value))}
                  style={{ width: '100%', height: 6 }}
                />
              </div>
            </div>
            
            <div style={{ display: 'flex', gap: 8 }}>
              <button
                onClick={handleExplosion}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: 'linear-gradient(135deg, #f59e0b, #d97706)',
                  border: 'none',
                  borderRadius: 6,
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: 12
                }}
              >
                💥 爆炸效果
              </button>
              <button
                onClick={handleReset}
                style={{
                  flex: 1,
                  padding: '10px',
                  background: 'linear-gradient(135deg, #ef4444, #dc2626)',
                  border: 'none',
                  borderRadius: 6,
                  color: '#fff',
                  fontWeight: 600,
                  cursor: 'pointer',
                  fontSize: 12
                }}
              >
                🗑️ 清空粒子
              </button>
            </div>
            
            <div style={{
              marginTop: 16,
              padding: 12,
              background: 'rgba(99, 102, 241, 0.1)',
              borderRadius: 8,
              border: '1px solid rgba(99, 102, 241, 0.2)',
              fontSize: 11,
              color: '#94a3b8',
              lineHeight: 1.6
            }}>
              <div style={{ fontWeight: 600, color: '#a5b4fc', marginBottom: 6 }}>🎯 操作说明</div>
              <div>• <strong>左键拖动</strong>：旋转相机</div>
              <div>• <strong>Shift + 左键</strong>：平移相机</div>
              <div>• <strong>右键拖动</strong>：平移相机</div>
              <div>• <strong>滚轮</strong>：缩放</div>
              <div>• <strong>点击</strong>：生成粒子</div>
              <div>• <strong>Ctrl + 点击</strong>：大量生成</div>
              <div>• <strong>Shift + 点击</strong>：爆炸效果</div>
              <div>• <strong>空格</strong>：爆炸</div>
              <div>• <strong>C</strong>：清空粒子</div>
              <div>• <strong>G</strong>：开关重力</div>
              <div>• <strong>W</strong>：开关风力</div>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
