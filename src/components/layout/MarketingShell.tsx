import type { ReactNode } from 'react';
import { Nav } from '../Nav';
import { Footer } from './Footer';
import { ScrollProgress } from '../anim/ScrollProgress';
import { RevealOnScroll } from '../anim/RevealOnScroll';
import { PointerFX } from '../anim/PointerFX';
import { Chatbot } from '../Chatbot';

export function MarketingShell({ children }: { children: ReactNode }) {
  return (
    <div className="dlw-page" style={{ minHeight: '100vh' }}>
      <ScrollProgress />
      <RevealOnScroll />
      <PointerFX />
      <a className="dlw-skip-link" href="#main-content">Skip to content</a>
      <Nav />
      {/* Skip-link target. tabIndex -1 so focus actually lands here rather
          than staying on the link and reading the nav again. */}
      <div id="main-content" tabIndex={-1}>
        {children}
      </div>
      <Footer />
      <Chatbot />
    </div>
  );
}
