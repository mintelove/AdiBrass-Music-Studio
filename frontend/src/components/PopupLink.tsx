import React from 'react';
import { Link, useLocation, useNavigate, type LinkProps, type Location } from 'react-router-dom';

type BackgroundState = { backgroundLocation?: Location };

/**
 * Returns a navigation helper that opens sub-pages inside the global
 * transparent GlassPopup while keeping the underlying page mounted and
 * preserving its scroll, filters, search query, and pagination state.
 */
export function usePopupNavigate() {
  const navigate = useNavigate();
  const location = useLocation();

  return (to: string, options?: { replace?: boolean }) => {
    const state = location.state as BackgroundState | null;
    const backgroundLocation = state?.backgroundLocation || location;
    navigate(to, {
      replace: options?.replace ?? Boolean(state?.backgroundLocation),
      state: { backgroundLocation },
    });
  };
}

/**
 * Drop-in replacement for react-router <Link> that opens the destination
 * inside a transparent GlassPopup over the current dashboard/page.
 */
export const PopupLink: React.FC<LinkProps> = ({ to, state, ...rest }) => {
  const location = useLocation();
  const currentState = location.state as BackgroundState | null;
  const backgroundLocation = currentState?.backgroundLocation || location;

  return (
    <Link
      to={to}
      state={{
        ...(typeof state === 'object' && state ? state : {}),
        backgroundLocation,
      }}
      {...rest}
    />
  );
};
