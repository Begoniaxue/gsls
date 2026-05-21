import React from 'react';
import { ParticleCanvas } from './components/ParticleCanvas';

const App: React.FC = () => {
  return (
    <div style={{ width: '100%', height: '100vh', background: '#0a0a0f', overflow: 'hidden' }}>
      <ParticleCanvas />
    </div>
  );
};

export default App;
