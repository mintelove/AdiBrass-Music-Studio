import React from 'react';
import { CinematicSplash } from './CinematicSplash';

interface LoadingScreenProps {
  message?: string;
}

export const LoadingScreen: React.FC<LoadingScreenProps> = ({
  message = 'Preparing Your Studio Experience',
}) => {
  return <CinematicSplash visible message={message} />;
};
