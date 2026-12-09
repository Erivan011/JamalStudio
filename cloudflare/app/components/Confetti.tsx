'use client';

import * as React from 'react';

type ConfettiProps = {
  count?: number;
  colors?: string[];
  className?: string;
};

export function Confetti({ 
  count = 50, 
  colors = ['#6366f1', '#34d399', '#fb923c', '#ec4899', '#818cf8'],
  className = ''
}: ConfettiProps) {
  const [particles, setParticles] = React.useState<Array<{
    id: number;
    x: number;
    y: number;
    size: number;
    color: string;
    delay: number;
    angle: number;
  }>>([]);

  React.useEffect(() => {
    const newParticles = Array.from({ length: count }, (_, i) => ({
      id: i,
      x: 50 + (Math.random() - 0.5) * 20,
      y: -10 - Math.random() * 10,
      size: 4 + Math.random() * 8,
      color: colors[Math.floor(Math.random() * colors.length)],
      delay: i * 0.02,
      angle: Math.random() * 360
    }));
    setParticles(newParticles);
  }, [count, colors]);

  return (
    <div className={`pointer-events-none absolute inset-0 overflow-hidden ${className}`}>
      {particles.map((particle) => (
        <div
          key={particle.id}
          className="absolute animate-[confetti-fall_3s_ease-out_forwards]"
          style={{
            left: `${particle.x}%`,
            top: `${particle.y}%`,
            width: particle.size,
            height: particle.size,
            backgroundColor: particle.color,
            animationDelay: `${particle.delay}s`,
            transform: `rotate(${particle.angle}deg)`
          }}
        />
      ))}
    </div>
  );
}