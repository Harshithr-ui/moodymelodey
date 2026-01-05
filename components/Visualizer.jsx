import React, { useEffect, useRef } from 'react';

export const Visualizer = ({ isPlaying, color, analyser }) => {
  const canvasRef = useRef(null);
  const rafId = useRef(null);

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    // Set high res
    const dpr = window.devicePixelRatio || 1;
    const rect = canvas.getBoundingClientRect();
    canvas.width = rect.width * dpr;
    canvas.height = rect.height * dpr;
    ctx.scale(dpr, dpr);

    const bars = 40;
    const barWidth = rect.width / bars;
    let tick = 0;

    const draw = () => {
      // Clear
      ctx.clearRect(0, 0, rect.width, rect.height);
      
      let dataArray = null;
      
      // If we have a real analyser and it's playing, get real data
      if (isPlaying && analyser) {
        const bufferLength = analyser.frequencyBinCount;
        dataArray = new Uint8Array(bufferLength);
        analyser.getByteFrequencyData(dataArray);
      }

      ctx.fillStyle = color;
      
      for (let i = 0; i < bars; i++) {
        let heightPercent = 0.1; // Default min height

        if (isPlaying) {
          if (dataArray) {
             // Real Audio Data
             // Map bar index to frequency index
             const dataIndex = Math.floor((i / bars) * (dataArray.length * 0.7)); // Focus on lower 70% of freqs
             const value = dataArray[dataIndex];
             heightPercent = Math.max(0.1, value / 255);
          } else {
             // Simulated (Spotify Mode) - Organic Sine Waves
             // Create a composite wave from multiple sine functions
             const t = tick * 0.05;
             const x = i * 0.2;
             const wave1 = Math.sin(x + t);
             const wave2 = Math.sin(x * 2 - t * 1.5);
             const wave3 = Math.sin(x * 0.5 + t * 0.5);
             
             // Normalize to 0-1 roughly
             const combined = (wave1 + wave2 + wave3 + 3) / 6; 
             heightPercent = Math.max(0.1, combined * 0.8);
          }
        }

        const h = heightPercent * rect.height;
        const x = i * barWidth;
        const y = rect.height - h;
        const w = barWidth - 2; // gap

        // Rounded top bars
        ctx.beginPath();
        ctx.roundRect(x, y, w, h, [4, 4, 0, 0]);
        ctx.fill();
      }

      tick++;
      rafId.current = requestAnimationFrame(draw);
    };

    draw();

    return () => {
      if (rafId.current) cancelAnimationFrame(rafId.current);
    };
  }, [isPlaying, analyser, color]);

  return (
    <canvas 
      ref={canvasRef} 
      className="w-full h-16 opacity-80"
      style={{ width: '100%', height: '64px' }} 
    />
  );
};
