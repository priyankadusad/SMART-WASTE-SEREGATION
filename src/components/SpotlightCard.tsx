import React from 'react';

interface SpotlightCardProps {
  children: React.ReactNode;
  className?: string;
  onClick?: () => void;
}

export const SpotlightCard: React.FC<SpotlightCardProps> = ({
  children,
  className = '',
  onClick,
}) => {
  const handleMouseMove = (e: React.MouseEvent<HTMLElement>) => {
    const rect = e.currentTarget.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;
    e.currentTarget.style.setProperty('--mx', `${x}px`);
    e.currentTarget.style.setProperty('--my', `${y}px`);
  };

  if (onClick) {
    return (
      <button
        type="button"
        onClick={onClick}
        onMouseMove={handleMouseMove}
        className={`tech-card spotlight-card rounded-2xl text-left ${className}`}
      >
        {children}
      </button>
    );
  }

  return (
    <div
      onMouseMove={handleMouseMove}
      className={`tech-card spotlight-card rounded-2xl ${className}`}
    >
      {children}
    </div>
  );
};
