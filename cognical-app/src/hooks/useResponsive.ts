import { useState, useEffect } from 'react';

export interface BreakpointConfig {
  sm: number;
  md: number;
  lg: number;
  xl: number;
  '2xl': number;
}

const defaultBreakpoints: BreakpointConfig = {
  sm: 640,
  md: 768,
  lg: 1024,
  xl: 1280,
  '2xl': 1536,
};

export type BreakpointKey = keyof BreakpointConfig;

export const useResponsive = (breakpoints: BreakpointConfig = defaultBreakpoints) => {
  const [windowSize, setWindowSize] = useState({
    width: typeof window !== 'undefined' ? window.innerWidth : 1024,
    height: typeof window !== 'undefined' ? window.innerHeight : 768,
  });

  const [currentBreakpoint, setCurrentBreakpoint] = useState<BreakpointKey>('lg');

  useEffect(() => {
    const handleResize = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      
      setWindowSize({ width, height });

      // 确定当前断点
      if (width >= breakpoints['2xl']) {
        setCurrentBreakpoint('2xl');
      } else if (width >= breakpoints.xl) {
        setCurrentBreakpoint('xl');
      } else if (width >= breakpoints.lg) {
        setCurrentBreakpoint('lg');
      } else if (width >= breakpoints.md) {
        setCurrentBreakpoint('md');
      } else {
        setCurrentBreakpoint('sm');
      }
    };

    handleResize(); // 初始化
    window.addEventListener('resize', handleResize);

    return () => window.removeEventListener('resize', handleResize);
  }, [breakpoints]);

  const isBreakpoint = (breakpoint: BreakpointKey) => {
    return windowSize.width >= breakpoints[breakpoint];
  };

  const isMobile = !isBreakpoint('md');
  const isTablet = isBreakpoint('md') && !isBreakpoint('lg');
  const isDesktop = isBreakpoint('lg');

  return {
    windowSize,
    currentBreakpoint,
    isBreakpoint,
    isMobile,
    isTablet,
    isDesktop,
    breakpoints,
  };
};

// 响应式类名生成器
export const useResponsiveClasses = () => {
  const { isMobile, isTablet, isDesktop } = useResponsive();

  const getResponsiveClass = (mobileClass: string, tabletClass?: string, desktopClass?: string) => {
    if (isMobile) return mobileClass;
    if (isTablet && tabletClass) return tabletClass;
    if (isDesktop && desktopClass) return desktopClass;
    return mobileClass;
  };

  const getGridCols = (mobile: number, tablet?: number, desktop?: number) => {
    const cols = isMobile ? mobile : (isTablet && tablet) ? tablet : desktop || mobile;
    return `grid-cols-${cols}`;
  };

  const getSpacing = (mobile: string, tablet?: string, desktop?: string) => {
    if (isMobile) return mobile;
    if (isTablet && tablet) return tablet;
    if (isDesktop && desktop) return desktop;
    return mobile;
  };

  return {
    isMobile,
    isTablet,
    isDesktop,
    getResponsiveClass,
    getGridCols,
    getSpacing,
  };
};