'use client';

import * as React from 'react';

type DeviceBreakpoint = 'xs' | 'sm' | 'md' | 'lg' | 'xl';

interface Device {
  isMobile: boolean;
  isTablet: boolean;
  isDesktop: boolean;
  breakpoint: DeviceBreakpoint;
  width: number;
  height: number;
}

const getDeviceBreakpoint = (width: number): DeviceBreakpoint => {
  if (width < 640) return 'xs';
  if (width < 768) return 'sm';
  if (width < 1024) return 'md';
  if (width < 1280) return 'lg';
  return 'xl';
};

export function useDevice(): Device {
  const [device, setDevice] = React.useState<Device>(() => {
    if (typeof window === 'undefined') {
      return {
        isMobile: true,
        isTablet: false,
        isDesktop: false,
        breakpoint: 'xs',
        width: 0,
        height: 0
      };
    }
    
    const width = window.innerWidth;
    const breakpoint = getDeviceBreakpoint(width);
    
    return {
      isMobile: breakpoint === 'xs',
      isTablet: breakpoint === 'sm' || breakpoint === 'md',
      isDesktop: breakpoint === 'lg' || breakpoint === 'xl',
      breakpoint,
      width,
      height: window.innerHeight
    };
  });

  React.useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const breakpoint = getDeviceBreakpoint(width);
      
      setDevice({
        isMobile: breakpoint === 'xs',
        isTablet: breakpoint === 'sm' || breakpoint === 'md',
        isDesktop: breakpoint === 'lg' || breakpoint === 'xl',
        breakpoint,
        width,
        height
      });
    };

    window.addEventListener('resize', handleResize);
    window.addEventListener('orientationchange', handleResize);
    
    return () => {
      window.removeEventListener('resize', handleResize);
      window.removeEventListener('orientationchange', handleResize);
    };
  }, []);

  return device;
}

export function useIsMobile(threshold = 1023): boolean {
  const device = useDevice();
  return device.width <= threshold;
}